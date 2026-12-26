import {
  CPU, avrInstruction, AVRTimer, timer0Config, timer1Config, timer2Config, AVRIOPort, portBConfig, portCConfig,
  portDConfig, AVRUSART, usart0Config, AVRADC, adcConfig, PinState,
} from 'avr8js';
import type { Machine, SerialLine } from './machine.ts';

export const FREQ = 16_000_000;
const FLASH_BYTES = 0x8000;

export function parseHex(hex: string): Uint16Array {
  const bytes = new Uint8Array(FLASH_BYTES).fill(0xff);
  let ended = false;
  for (const raw of hex.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (!/^:([0-9a-f]{2}){5,}$/i.test(line)) throw new Error('HEX no válido');
    const b = Uint8Array.from(line.slice(1).match(/../g)!, (h) => parseInt(h, 16));
    if (b.length !== b[0] + 5) throw new Error('HEX no válido');
    if (b.reduce((sum, x) => sum + x, 0) & 0xff) throw new Error('Suma de comprobación incorrecta');
    if (b[3] === 1) { ended = true; break; }
    const at = (b[1] << 8) | b[2];
    if (b[3] === 0) {
      if (at + b[0] > FLASH_BYTES) throw new Error('El programa no cabe en el Uno');
      bytes.set(b.subarray(4, 4 + b[0]), at);
    }
  }
  if (!ended) throw new Error('HEX incompleto');
  return new Uint16Array(bytes.buffer);
}

/** Arduino Uno: ejecuta un HEX ya compilado. Los pines van de 0 a 13 y A0-A5 son 14-19. */
export class Uno implements Machine {
  readonly cpu: CPU;
  onSerial: (line: SerialLine) => void = () => {};
  onPin: (pin: number, high: boolean, ms: number) => void = () => {};
  private usart: AVRUSART;
  private adc: AVRADC;
  private ports: AVRIOPort[];
  private bytes: number[] = [];
  private lineStart = 0;
  private rx: number[] = [];

  constructor(hex: string) {
    this.cpu = new CPU(parseHex(hex));
    for (const c of [timer0Config, timer1Config, timer2Config]) new AVRTimer(this.cpu, c);
    this.ports = [portDConfig, portBConfig, portCConfig].map((c) => new AVRIOPort(this.cpu, c));
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.usart = new AVRUSART(this.cpu, usart0Config, FREQ);
    this.usart.onByteTransmit = (b) => this.receive(b);
    this.usart.onRxComplete = () => this.feed();
    this.ports.forEach((port, i) => port.addListener((now, before) => {
      for (let bit = 0; bit < 8; bit++) if ((now ^ before) & (1 << bit)) this.onPin([0, 8, 14][i] + bit, !!(now & (1 << bit)), this.ms);
    }));
  }

  get clock() { return (this.cpu.cycles / FREQ) * 1000; }
  /** El programa empieza en cuanto la placa tiene corriente. */
  get ms() { return this.clock; }

  private at(pin: number): [AVRIOPort, number] {
    return pin < 8 ? [this.ports[0], pin] : pin < 14 ? [this.ports[1], pin - 8] : [this.ports[2], pin - 14];
  }
  setInput(pin: number, high: boolean) { const [port, bit] = this.at(pin); port.setPin(bit, high); }
  setAnalog(channel: number, volts: number) { this.adc.channelValues[channel] = volts; }
  isHigh(pin: number) { const [port, bit] = this.at(pin); return port.pinState(bit) === PinState.High; }
  /** Un bit por pin: 1 si el programa lo tiene como salida en alto. */
  levels() { let mask = 0; for (let p = 0; p < 20; p++) if (this.isHigh(p)) mask |= 1 << p; return mask; }

  /** Envía texto a la placa, como hace el monitor serial. */
  send(text: string) { this.rx.push(...new TextEncoder().encode(text)); this.feed(); }
  private feed() {
    if (this.rx.length && this.usart.rxEnable && !this.usart.rxBusy && this.usart.writeByte(this.rx[0])) this.rx.shift();
  }
  private receive(byte: number) {
    if (!this.bytes.length) this.lineStart = this.ms;
    if (byte !== 10) this.bytes.push(byte);
    // Sin salto de línea también se muestra, para no acumular sin límite.
    if (byte === 10 || this.bytes.length >= 240) {
      const text = new TextDecoder().decode(Uint8Array.from(this.bytes)).replace(/\r$/, '');
      this.bytes = [];
      this.onSerial({ ms: this.lineStart, text });
    }
  }

  runTo(clock: number) { const { cpu } = this; const end = (clock * FREQ) / 1000; while (cpu.cycles < end) { avrInstruction(cpu); cpu.tick(); } }
  runMs(ms: number) { this.runTo(this.clock + ms); }
}
