import {
  CPU, avrInstruction, AVRTimer, timer0Config, timer1Config, timer2Config, AVRIOPort, portBConfig, portCConfig,
  portDConfig, AVRUSART, usart0Config, AVRADC, adcConfig, PinState,
} from 'avr8js';
import { DhtLine, dhtReply } from './dht.ts';
import { SONAR_US, type Dht, type Machine, type SerialLine, type Sonar } from './machine.ts';
import { Scope } from './scope.ts';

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
  private scope = new Scope();
  private sonar: Sonar | null = null;
  private trigAt = 0;
  private dht: Dht | null = null;
  private dhtLine = new DhtLine();
  /** Cambia al empezar o cortar una respuesta: los niveles de la anterior ya no llegan. */
  private dhtTurn = 0;
  /** Voltaje de los pines a los que no les llega nada. */
  private loose: (number | null)[] = new Array(20).fill(0);

  constructor(hex: string) {
    this.cpu = new CPU(parseHex(hex));
    for (const c of [timer0Config, timer1Config, timer2Config]) new AVRTimer(this.cpu, c);
    this.ports = [portDConfig, portBConfig, portCConfig].map((c) => new AVRIOPort(this.cpu, c));
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.usart = new AVRUSART(this.cpu, usart0Config, FREQ);
    this.usart.onByteTransmit = (b) => this.receive(b);
    this.usart.onRxComplete = () => this.feed();
    this.ports.forEach((port, i) => {
      const base = [0, 8, 14][i];
      let outputs = 0;
      port.addListener(() => {
        let next = 0;
        for (let bit = 0; bit < 8; bit++) {
          const state = port.pinState(bit);
          if (base + bit === this.dht?.pin) this.watchDht(this.dht, state === PinState.Low);
          if (state === PinState.High) next |= 1 << bit;
          else if (state !== PinState.Low && base + bit < 20) this.float(base + bit);
        }
        for (let bit = 0; bit < 8; bit++) if ((next ^ outputs) & (1 << bit)) this.edge(base + bit, !!(next & (1 << bit)));
        outputs = next;
      });
    });
  }

  get clock() { return (this.cpu.cycles / FREQ) * 1000; }
  /** El programa empieza en cuanto la placa tiene corriente. */
  get ms() { return this.clock; }

  private at(pin: number): [AVRIOPort, number] {
    return pin < 8 ? [this.ports[0], pin] : pin < 14 ? [this.ports[1], pin - 8] : [this.ports[2], pin - 14];
  }
  setPin(pin: number, volts: number, high: boolean) { this.loose[pin] = null; this.put(pin, volts, high); }
  release(pin: number, noise: number) { this.loose[pin] = noise; this.float(pin); }
  pulled(pin: number) { const [port, bit] = this.at(pin); return port.pinState(bit) === PinState.InputPullUp; }
  output(pin: number) { const [port, bit] = this.at(pin); const s = port.pinState(bit); return s === PinState.High ? true : s === PinState.Low ? false : null; }
  private put(pin: number, volts: number, high: boolean) {
    const [port, bit] = this.at(pin);
    port.setPin(bit, high);
    if (pin >= 14) this.adc.channelValues[pin - 14] = volts;
  }
  private float(pin: number) {
    const noise = this.loose[pin];
    if (noise === null) return;
    const volts = this.pulled(pin) ? 5 : noise;
    this.put(pin, volts, volts > 2.5);
  }
  setSonar(sonar: Sonar | null) {
    if (sonar?.echo !== this.sonar?.echo && sonar) this.setPin(sonar.echo, 0, false);
    this.sonar = sonar;
  }
  setDht(dht: Dht | null) {
    if (dht?.pin !== this.dht?.pin) { this.dhtTurn++; this.dhtLine = new DhtLine(); if (dht) this.setPin(dht.pin, 5, true); }
    this.dht = dht;
  }
  private watchDht(dht: Dht, low: boolean) {
    if (low) { this.dhtTurn++; this.put(dht.pin, 5, true); }
    if (!this.dhtLine.asked(low, this.ms)) return;
    const turn = ++this.dhtTurn;
    let at = 0;
    for (const [high, us] of dhtReply(dht)) {
      this.cpu.addClockEvent(() => { if (turn === this.dhtTurn) this.put(dht.pin, high ? 5 : 0, high); }, Math.round((at * FREQ) / 1e6));
      at += us;
    }
  }
  pulse(pin: number) { return this.scope.pulse(pin, this.ms); }
  highFor(pin: number) { return this.scope.highFor(pin, this.ms); }
  duties() { return this.scope.duties(); }
  private edge(pin: number, high: boolean) {
    const { cpu, sonar } = this;
    this.scope.edge(pin, high, this.ms);
    if (sonar && pin === sonar.trig) {
      if (high) this.trigAt = cpu.cycles;
      else if (cpu.cycles - this.trigAt >= (SONAR_US.trigger * FREQ) / 1e6) this.ping(sonar);
    }
    this.onPin(pin, high, this.ms);
  }
  private ping({ echo, us }: Sonar) {
    const cycles = (us: number) => Math.round((us * FREQ) / 1e6);
    this.cpu.addClockEvent(() => {
      this.put(echo, 5, true);
      this.cpu.addClockEvent(() => this.put(echo, 0, false), cycles(us));
    }, cycles(SONAR_US.delay));
  }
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
