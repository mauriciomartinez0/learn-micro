import { CPU, avrInstruction, AVRTimer, timer0Config, timer1Config, timer2Config, AVRIOPort,
  portBConfig, portCConfig, portDConfig, AVRUSART, usart0Config, AVRADC, adcConfig, PinState } from 'avr8js';

export const FREQ = 16_000_000;

export function parseHex(hex: string): Uint16Array {
  const bytes = new Uint8Array(0x8000).fill(0xff);
  for (const raw of hex.split('\n')) {
    const l = raw.trim();
    if (!l) continue;
    if (l[0] !== ':') throw new Error('HEX no válido');
    const b = Uint8Array.from(l.slice(1).match(/../g)!, (h) => parseInt(h, 16));
    if (b.reduce((a, x) => a + x, 0) & 0xff) throw new Error('Suma de comprobación incorrecta');
    if (b[3] === 1) break;
    if (b[3] === 0) bytes.set(b.subarray(4, 4 + b[0]), (b[1] << 8) | b[2]);
  }
  return new Uint16Array(bytes.buffer);
}

export type PinEvent = { pin: number; high: boolean; ms: number };

export class Uno {
  cpu: CPU; usart: AVRUSART; adc: AVRADC;
  ports: Record<'B' | 'C' | 'D', AVRIOPort>;
  onSerial: (line: string, ms: number) => void = () => {};
  onPin: (e: PinEvent) => void = () => {};
  /** Distancia del HC-SR04 en cm (TRIG y ECHO configurables) */
  sonar: { trig: number; echo: number; cm: number } | null = null;
  servoDeg: Record<number, number> = {};
  duty: Record<number, number> = {};
  private rise: Record<number, number> = {};
  private fall: Record<number, number> = {};
  private timers: AVRTimer[];

  constructor(hex: string) {
    this.cpu = new CPU(parseHex(hex));
    this.timers = [timer0Config, timer1Config, timer2Config].map((c) => new AVRTimer(this.cpu, c));
    this.ports = { B: new AVRIOPort(this.cpu, portBConfig), C: new AVRIOPort(this.cpu, portCConfig), D: new AVRIOPort(this.cpu, portDConfig) };
    this.usart = new AVRUSART(this.cpu, usart0Config, FREQ);
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.usart.onLineTransmit = (l) => this.onSerial(l.replace(/\r$/, ''), this.ms);
    for (const [name, base] of [['D', 0], ['B', 8]] as const) {
      this.ports[name].addListener((v, old) => {
        for (let i = 0; i < 8; i++) if ((v ^ old) & (1 << i)) this.edge(base + i, !!(v & (1 << i)));
      });
    }
  }
  get ms() { return (this.cpu.cycles / FREQ) * 1000; }
  private pin(n: number) { return n < 8 ? [this.ports.D, n] as const : [this.ports.B, n - 8] as const; }
  setInput(n: number, high: boolean) { const [p, i] = this.pin(n); p.setPin(i, high); }
  setAnalog(ch: number, volts: number) { this.adc.channelValues[ch] = volts; }
  isHigh(n: number) { const [p, i] = this.pin(n); return p.pinState(i) === PinState.High; }

  private edge(n: number, high: boolean) {
    const c = this.cpu.cycles;
    if (high) {
      if (this.rise[n] !== undefined && this.fall[n] !== undefined) {
        const period = c - this.rise[n];
        this.duty[n] = (this.fall[n] - this.rise[n]) / period;
      }
      this.rise[n] = c;
    } else {
      this.fall[n] = c;
      const us = ((c - (this.rise[n] ?? c)) / FREQ) * 1e6;
      // Pulso de servo: 544..2400 us = 0..180 grados (rango de la librería Servo)
      if (us > 400 && us < 2600) this.servoDeg[n] = Math.max(0, Math.min(180, ((us - 544) / (2400 - 544)) * 180));
      if (this.sonar && n === this.sonar.trig && us >= 9) this.ping(this.sonar);
    }
    this.onPin({ pin: n, high, ms: this.ms });
  }
  private ping(s: { echo: number; cm: number }) {
    const t = (us: number) => Math.round((us * FREQ) / 1e6);
    this.cpu.addClockEvent(() => {
      this.setInput(s.echo, true);
      this.cpu.addClockEvent(() => this.setInput(s.echo, false), t(s.cm * 58));
    }, t(460));
  }
  /** Avanza hasta `target` ciclos */
  runTo(target: number) {
    const cpu = this.cpu;
    while (cpu.cycles < target) { avrInstruction(cpu); cpu.tick(); }
  }
  runMs(ms: number) { this.runTo(this.cpu.cycles + (ms * FREQ) / 1000); }
}
