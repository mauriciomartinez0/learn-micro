import { GPIOPinState, RP2040, USBCDC, type Logger } from 'rp2040js';
import { readFault } from './faults.ts';
import type { Fault, Machine, SerialLine } from './machine.ts';

const NS_PER_CYCLE = 1e9 / 125e6;
const RAM = 0x20000000;
const FLASH = 0x10000000;
const PINS = 29;
/**
 * Cuántas veces más lenta va la CPU que en la placa real. El reloj sigue en hora: `sleep`, PWM y los pulsos duran lo
 * mismo. Sin esto, un programa sin pausas no alcanza el tiempo real (ADR 0002).
 */
const SLOW = 12;
const MAX_SLOW = 40;
/** Un texto sin salto de línea (lo que pide `input`) se muestra tras esta pausa. */
const PROMPT_MS = 300;
const MAX_LINE = 240;

/** Atajos para la memoria, que es casi todo el trabajo. Lo demás sigue por rp2040js. */
class Chip extends RP2040 {
  private ram = new DataView(this.sram.buffer, this.sram.byteOffset, this.sram.byteLength);
  private rom = new DataView(this.flash.buffer, this.flash.byteOffset, this.flash.byteLength);
  private top = this.sram.length - 3;
  override readUint32(a: number) { const r = (a >>> 0) - RAM; return r >= 0 && r < this.top && !(a & 3) ? this.ram.getUint32(r, true) : super.readUint32(a); }
  override readUint16(a: number) { const f = a - FLASH; return f >= 0 && f < 0x1ffffe ? this.rom.getUint16(f, true) : super.readUint16(a); }
  override writeUint32(a: number, v: number) { const r = (a >>> 0) - RAM; if (r >= 0 && r < this.top) this.ram.setUint32(r, v, true); else super.writeUint32(a, v); }
  override writeUint16(a: number, v: number) { const r = (a >>> 0) - RAM; if (r >= 0 && r < this.top) this.ram.setUint16(r, v, true); else super.writeUint16(a, v); }
  override writeUint8(a: number, v: number) { const r = (a >>> 0) - RAM; if (r >= 0 && r < this.top) this.sram[r] = v; else super.writeUint8(a, v); }
}
/** Sin caracteres de control: para el REPL son órdenes. */
const plain = (s: string) => s.replace(/[\x00-\x08\x0b-\x1f]/g, '');
const quiet: Logger = { debug() {}, info() {}, warn() {}, error() {} };

/** Raspberry Pi Pico con MicroPython oficial. El programa entra por el REPL «raw», como hace Thonny. */
export class Pico implements Machine {
  onSerial: (l: SerialLine) => void = () => {};
  onPin: (pin: number, high: boolean, ms: number) => void = () => {};
  onEnd: (fault: Fault | null) => void = () => {};
  private slow = SLOW;
  private chip = new Chip();
  private time = this.chip.clock as RP2040['clock'] & { nanosToNextAlarm: number; tick(ns: number): void };
  private cdc = new USBCDC(this.chip.usbCtrl);
  private mode: 'boot' | 'idle' | 'enter' | 'run' | 'error' | 'ended' = 'boot';
  private code: string | null = null;
  /** Lo último que dijo el REPL, para saber en qué punto está. */
  private tail = '';
  private outbox: number[] = [];
  /** Lo escrito antes de que empiece el programa. */
  private early = '';
  private bytes: number[] = [];
  private lineStart = 0;
  private lastByte = 0;
  private t0 = 0;

  constructor(rom: Uint8Array, firmware: Uint8Array) {
    const { chip, cdc } = this;
    chip.logger = quiet;
    chip.loadBootrom(new Uint32Array(rom.slice().buffer));
    chip.flash.set(firmware, 0);
    cdc.onDeviceConnected = () => this.type('\r\n');
    cdc.onSerialData = (b) => { for (const x of b) this.receive(x); };
    chip.core.PC = FLASH;
    for (let p = 0; p < PINS; p++) chip.gpio[p].addListener((s) => this.onPin(p, s === GPIOPinState.High, this.ms));
    for (let i = 0; i < 2000 && this.mode === 'boot'; i++) this.runTo(this.clock + 1);
    if (this.mode === 'boot') throw new Error('MicroPython no arrancó');
  }

  get clock() { return this.time.nanos / 1e6; }
  get ms() { return this.t0 ? this.clock - this.t0 : 0; }
  isHigh(pin: number) { return this.chip.gpio[pin].value === GPIOPinState.High; }
  /** Un bit por GPIO: el bit 15 es GP15, y el 25, el LED de la placa. */
  levels() { let mask = 0; for (let p = 0; p < PINS; p++) if (this.isHigh(p)) mask |= 1 << p; return mask; }
  setInput(pin: number, high: boolean) { this.chip.gpio[pin].setInputValue(high); }
  /** Voltaje en GP26, GP27 o GP28 (canales 0 a 2). */
  setAnalog(channel: number, volts: number) { this.chip.adc.channelValues[channel] = Math.round((Math.min(3.3, Math.max(0, volts)) / 3.3) * 4095); }

  /**
   * Ejecuta el programa. Se llama una vez: para reiniciar se crea otra placa, como al desconectarla.
   * Vacío, el REPL entendería que se pide reiniciar; por eso va un `pass`.
   */
  start(code: string) { this.code = plain(code).trim() ? plain(code) : 'pass'; this.mode = 'idle'; this.tail = ''; this.type('\r\x03\x01'); }
  /** Lo que escribe el estudiante. */
  send(text: string) {
    if (this.mode === 'run') this.type(plain(text));
    else if (this.mode === 'idle' || this.mode === 'enter') this.early += plain(text);
  }
  ease() { this.slow = Math.min(MAX_SLOW, this.slow + 1); }

  private type(text: string) { for (const b of new TextEncoder().encode(text)) this.outbox.push(b); }
  private receive(b: number) {
    if (this.mode === 'run') {
      if (b === 4) { this.flush(); this.mode = 'error'; this.bytes = []; return; }
      this.lastByte = this.clock;
      if (b === 10) { this.flush(true); return; }
      if (!this.bytes.length) this.lineStart = this.ms;
      this.bytes.push(b);
      if (this.bytes.length >= MAX_LINE) this.flush();
      return;
    }
    if (this.mode === 'error') {
      if (b !== 4) { this.bytes.push(b); return; }
      const traceback = this.text();
      this.mode = 'ended';
      this.onEnd(traceback ? readFault(traceback, this.code ?? '') : null);
      return;
    }
    this.tail = (this.tail + String.fromCharCode(b)).slice(-40);
    if (this.mode === 'boot' && this.tail.endsWith('>>> ')) this.mode = 'idle';
    else if (this.mode === 'idle' && this.code !== null && this.tail.endsWith('raw REPL; CTRL-B to exit\r\n>')) { this.mode = 'enter'; this.tail = ''; this.type(`${this.code}\x04`); }
    else if (this.mode === 'enter' && this.tail.endsWith('OK')) { this.mode = 'run'; this.t0 = this.clock; this.type(this.early); this.early = ''; }
  }
  private text() {
    const t = new TextDecoder().decode(Uint8Array.from(this.bytes)).replace(/\r$/, '');
    this.bytes = [];
    return t;
  }
  private flush(newline = false) {
    if (!this.bytes.length && !newline) return;
    const ms = this.bytes.length ? this.lineStart : this.ms;
    this.onSerial({ ms, text: this.text() });
  }

  /** Dormida, la placa salta directo a la siguiente alarma. */
  runTo(clock: number) {
    const { time, chip, cdc, outbox } = this;
    const { core } = chip;
    const end = clock * 1e6;
    while (time.nanos < end) {
      if (outbox.length && cdc.txFIFO.empty) for (const b of outbox.splice(0, 60)) cdc.sendSerialByte(b);
      const step = NS_PER_CYCLE * (this.mode === 'run' ? this.slow : 1);
      for (let i = 0; i < 256 && time.nanos < end; i++) {
        if (core.waiting) time.tick(Math.min(time.nanosToNextAlarm || 1e6, end - time.nanos));
        else time.tick(core.executeInstruction() * step);
      }
    }
    if (this.mode === 'run' && this.bytes.length && this.clock - this.lastByte > PROMPT_MS) this.flush();
  }
  runMs(ms: number) { this.runTo(this.clock + ms); }
}
