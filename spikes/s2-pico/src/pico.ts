import { GPIOPinState, LogLevel, ConsoleLogger, RP2040, USBCDC } from 'rp2040js';

const NS = 1e9 / 125e6;
const RAM = 0x20000000, FLASH = 0x10000000;
/** Atajos para la memoria, que es casi todo el trabajo. Lo demás sigue por rp2040js. */
class Chip extends RP2040 {
  private ram = new DataView(this.sram.buffer, this.sram.byteOffset, this.sram.byteLength);
  private rom = new DataView(this.flash.buffer, this.flash.byteOffset, this.flash.byteLength);
  private top = this.sram.length - 3;
  override readUint32(a: number) { const r = (a >>> 0) - RAM; return r >= 0 && r < this.top && !(a & 3) ? this.ram.getUint32(r, true) : super.readUint32(a); }
  override readUint16(a: number) {
    const f = a - FLASH;
    if (f >= 0 && f < 0x1ffffe) return this.rom.getUint16(f, true);
    return super.readUint16(a);
  }
  override writeUint32(a: number, v: number) { const r = (a >>> 0) - RAM; if (r >= 0 && r < this.top) this.ram.setUint32(r, v, true); else super.writeUint32(a, v); }
  override writeUint16(a: number, v: number) { const r = (a >>> 0) - RAM; if (r >= 0 && r < this.top) this.ram.setUint16(r, v, true); else super.writeUint16(a, v); }
  override writeUint8(a: number, v: number) { const r = (a >>> 0) - RAM; if (r >= 0 && r < this.top) this.sram[r] = v; else super.writeUint8(a, v); }
}
export type Line = { ms: number; text: string };

/** Raspberry Pi Pico con MicroPython. El programa entra por el REPL, como hace Thonny. */
export class Pico {
  readonly chip: RP2040;
  readonly clock;
  onSerial: (l: Line) => void = () => {};
  onPin: (pin: number, high: boolean, ms: number) => void = () => {};
  onEnd: (error: string) => void = () => {};
  insns = 0;
  /** Cuánto dura cada instrucción frente a la placa real. Más de 1 = CPU más lenta con el reloj en hora. */
  slow = 1;
  private cdc: USBCDC;
  private out: number[] = [];
  private raw = '';
  private mode: 'boot' | 'idle' | 'ok' | 'run' | 'error' = 'boot';
  private error = '';
  private bytes: number[] = [];
  private t0 = 0;

  constructor(rom: Uint8Array, firmware: Uint8Array) {
    this.chip = new Chip();
    this.clock = this.chip.clock as RP2040['clock'] & { nanosToNextAlarm: number; tick(ns: number): void };
    this.chip.logger = new ConsoleLogger(LogLevel.Error, false);
    this.chip.loadBootrom(new Uint32Array(rom.slice().buffer));
    this.chip.flash.set(firmware, 0);
    this.cdc = new USBCDC(this.chip.usbCtrl);
    this.cdc.onDeviceConnected = () => this.type('\r\n');
    this.cdc.onSerialData = (b) => { for (const x of b) this.receive(x); };
    this.chip.core.PC = 0x10000000;
    for (let p = 0; p < 29; p++) this.chip.gpio[p].addListener((s) => this.onPin(p, s === GPIOPinState.High, this.ms));
  }
  /** Milisegundos desde que empezó el programa. */
  get ms() { return this.clock.nanos / 1e6 - this.t0; }
  isHigh(pin: number) { return this.chip.gpio[pin].value === GPIOPinState.High; }
  setInput(pin: number, high: boolean) { this.chip.gpio[pin].setInputValue(high); }
  setAnalog(channel: number, volts: number) { this.chip.adc.channelValues[channel] = Math.round((volts / 3.3) * 4095); }

  type(text: string) { this.out.push(...new TextEncoder().encode(text)); }
  /** Reinicia el intérprete y ejecuta el programa. */
  start(code: string) { this.raw = ''; this.mode = 'idle'; this.type(`\r\x03\x01${''}`); this.next = code; }
  private next = '';
  get running() { return this.mode === 'run'; }
  get ready() { return this.mode === 'idle'; }

  private receive(b: number) {
    const c = String.fromCharCode(b);
    if (this.mode === 'boot' || this.mode === 'idle') {
      this.raw = (this.raw + c).slice(-200);
      if (this.mode === 'boot' && this.raw.endsWith('>>> ')) this.mode = 'idle';
      if (this.next && this.raw.endsWith('raw REPL; CTRL-B to exit\r\n>')) { this.raw = ''; this.mode = 'ok'; this.type(this.next + '\x04'); this.next = ''; }
    } else if (this.mode === 'ok') {
      this.raw += c;
      if (this.raw.endsWith('OK')) { this.mode = 'run'; this.t0 = this.clock.nanos / 1e6; this.bytes = []; }
    } else if (this.mode === 'run') {
      if (b === 4) { this.flush(); this.mode = 'error'; this.error = ''; } else if (b === 10) this.flush(); else this.bytes.push(b);
    } else if (b === 4) { this.mode = 'idle'; this.raw = ''; this.onEnd(this.error); } else this.error += c;
  }
  private flush() {
    if (!this.bytes.length) return;
    const text = new TextDecoder().decode(Uint8Array.from(this.bytes)).replace(/\r$/, '');
    this.bytes = [];
    this.onSerial({ ms: this.ms, text });
  }
  /** Avanza el reloj simulado; dormida, la placa salta directo a la siguiente alarma. */
  runNanos(ns: number) {
    const { clock, chip } = this, core = chip.core, step = NS * (this.mode === 'run' ? this.slow : 1), end = clock.nanos + ns;
    while (clock.nanos < end) {
      if (this.out.length && this.cdc.txFIFO.empty) for (const b of this.out.splice(0, 60)) this.cdc.sendSerialByte(b);
      for (let i = 0; i < 256 && clock.nanos < end; i++) {
        if (core.waiting) { clock.tick(Math.min(clock.nanosToNextAlarm || 1e6, end - clock.nanos)); }
        else { clock.tick(core.executeInstruction() * step); this.insns++; }
      }
    }
  }
}
