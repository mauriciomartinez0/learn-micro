import { BOARDS, BUZZER_MIN_V, ECHO, FIRST_CONTROL, gpioNumber, Grid, humidityOf, isGpio, isModule, isPowered, Nets, parsePin, READS_HIGH, terminals, type BoardId, type Buzzer, type Circuit, type Controls, type Dht, type Drive, type Point, type Servo, type Sonar } from '@learn-micro/core-circuit';
import type { Machine } from './machine.ts';

/** Resistencia de un pin de salida. */
const OUT_OHMS = 25;
/** Por debajo de la primera parte se lee bajo; por encima de la segunda, alto; en medio, lo que se leía antes. */
const LOW = 0.3;
const HIGH = READS_HIGH;
/** Un botón se queda pulsado al menos esto: un clic muy corto también cuenta. */
const MIN_PRESS_MS = 30;
/** Velocidad del SG90 sin carga: 60 grados en 0,12 s. */
const DEGREES_PER_MS = 0.5;
/** Pulsos de la librería Servo de Arduino para 0 y 180 grados. */
const SERVO_US = [544, 2400] as const;
const US_PER_CM = 58;
/** Con pulsos más cortos que esto, un zumbador suena seguido: son los de `tone` o los de un PWM. */
const BUZZ_US = 5000;
/** Dos pitidos más separados que esto ya no llevan un ritmo. */
const RHYTHM_MS = 2000;
/** El programa aún puede no haber configurado sus pines. */
const SETTLE_MS = 300;

type Pin = { at: Point; n: number; /** Solo un botón pulsado le dice qué leer. */ loose: boolean; /** Va a un sensor o a un servo: sin corriente, se queda en bajo. */ quiet: boolean };

type Sounder = { id: string; legs: Point[]; pin: number | null; /** Le llega corriente fija. */ fed: boolean; /** Su pata corta está en GND. */ back: boolean; on: boolean; /** Sonó desde la última vez que se preguntó. */ heard: boolean; start: number; every: number | null };

/** Une la placa con lo que hay en el protoboard: le hace llegar botones, perillas y sensores, mueve los servos y hace sonar los zumbadores. */
export class Harness {
  private circuit: Circuit = { parts: [], wires: [] };
  private controls: Controls = {};
  private grid: Grid;
  private pins: Pin[] = [];
  private sonar: { id: string; trig: number; echo: number } | null = null;
  private dht: { id: string; pin: number } | null = null;
  private servos: { id: string; pin: number | null; angle: number }[] = [];
  private sounders: Sounder[] = [];
  private loud = false;
  private changes: [ms: number, on: boolean][] = [];
  private reads = new Map<number, boolean>();
  private pressed = new Map<string, number>();
  private last = '';
  private clock: number;
  private seed = 1;
  private machine: Machine;
  private board: BoardId;

  constructor(machine: Machine, board: BoardId) {
    this.machine = machine; this.board = board; this.clock = machine.clock;
    this.grid = new Grid(this.circuit, board);
  }

  /** Cambia lo que hay en el protoboard. Los servos siguen donde estaban. */
  adopt(circuit: Circuit, controls: Controls) {
    const { board, machine } = this;
    this.circuit = circuit;
    this.controls = { ...controls };
    this.grid = new Grid(circuit, board);
    const ends = [...circuit.wires.flatMap((w) => [w.from, w.to]), ...circuit.parts.flatMap(terminals)];
    const buttons = (value: number) => this.grid.solve({ ...this.controls, ...Object.fromEntries(circuit.parts.filter((p) => p.kind === 'button').map((p) => [p.id, value])) });
    const [up, down] = [buttons(0), buttons(1)];
    const found = new Map(ends.filter(isGpio).map((at) => [gpioNumber(parsePin(at)!.pin)!, at]));
    for (const { n } of this.pins) if (!found.has(n)) { machine.release(n, 0); this.reads.delete(n); }
    const nets = new Nets(circuit);
    const modules = circuit.parts.filter(isModule).flatMap(terminals);
    this.pins = [...found].map(([n, at]) => ({ n, at, quiet: modules.some((t) => nets.same(t, at)), loose: up(at) === null && down(at) !== null }));

    const sonar = circuit.parts.find((p): p is Sonar => p.kind === 'sonar' && isPowered(circuit, p, board));
    const [, trig, echo] = sonar ? terminals(sonar) : [];
    const trigPin = sonar && this.pinDriving(trig);
    // A ECHO lo escucha el pin que nota la diferencia entre sus dos voltajes, aunque haya resistencias en medio.
    const echoPin = sonar && this.pins.find((p) => p.n !== trigPin && this.follows({ at: echo, ...ECHO }, p.at))?.n;
    this.sonar = sonar && trigPin !== undefined && echoPin !== undefined ? { id: sonar.id, trig: trigPin, echo: echoPin } : null;
    const dht = circuit.parts.find((p): p is Dht => p.kind === 'dht' && isPowered(circuit, p, board));
    const dataPin = dht && this.pinDriving(terminals(dht)[1]);
    this.dht = dht && dataPin !== undefined ? { id: dht.id, pin: dataPin } : null;
    this.aim();

    const old = this.servos;
    this.servos = circuit.parts.filter((p): p is Servo => p.kind === 'servo').map((p) => ({
      id: p.id, angle: old.find((s) => s.id === p.id)?.angle ?? 0, pin: isPowered(circuit, p, board) ? this.pinDriving(terminals(p)[2]) ?? null : null,
    }));
    const silent = { fed: false, back: false, on: false, heard: false, start: -Infinity, every: null };
    this.sounders = circuit.parts.filter((p): p is Buzzer => p.kind === 'buzzer').map((p) => {
      const before = this.sounders.find((s) => s.id === p.id) ?? silent;
      return { ...before, id: p.id, legs: terminals(p), pin: this.pinDriving(p.at) ?? null };
    });
    this.last = '';
  }
  control(id: string, value: number) {
    const part = this.circuit.parts.find((p) => p.id === id);
    if (part?.kind === 'button') {
      if (value) this.pressed.set(id, this.machine.clock + MIN_PRESS_MS);
      else if (this.pressed.has(id)) { this.controls = { ...this.controls, [id]: this.controls[id] ? -1 : 0 }; return; }
    }
    this.controls = { ...this.controls, [id]: value };
    if (part?.kind !== 'button' && part?.kind !== 'pot') this.aim();
  }

  private follows(drive: Drive, to: Point) {
    const v = BOARDS[this.board].volts;
    const at = (volts: number) => this.grid.solve(this.controls, [{ ...drive, volts }])(to);
    return (at(drive.volts) ?? 0) >= v * HIGH && (at(0) ?? v) <= v * LOW;
  }
  private pinDriving(to: Point) { return this.pins.find((p) => this.follows({ at: p.at, volts: BOARDS[this.board].volts, ohms: OUT_OHMS }, to))?.n; }
  /** Lo que miden los sensores ahora. */
  private aim() {
    const { sonar, dht, controls } = this;
    this.machine.setSonar(sonar && { trig: sonar.trig, echo: sonar.echo, us: Math.round((controls[sonar.id] ?? FIRST_CONTROL.sonar!) * US_PER_CM) });
    this.machine.setDht(dht && { pin: dht.pin, celsius: controls[dht.id] ?? FIRST_CONTROL.dht!, humidity: humidityOf(controls, dht.id) });
  }

  /** El sensor manda en ese pin: no se le pone encima lo que diga el circuito. */
  private busy(n: number) { return n === this.sonar?.echo || n === this.dht?.pin; }

  /** Antes de cada tramo: lo que cambió en el circuito llega a los pines. */
  before() {
    const { machine, board } = this;
    for (const [id, until] of this.pressed) {
      if (machine.clock < until) continue;
      this.pressed.delete(id);
      if (this.controls[id] === -1) this.controls = { ...this.controls, [id]: 0 };
    }
    const outs = this.pins.map((p) => machine.output(p.n));
    const now = `${outs.join()} ${JSON.stringify(this.controls)}`;
    const same = now === this.last;
    this.last = now;
    const volts = BOARDS[board].volts;
    const at = same ? null : this.grid.solve(this.controls, this.pins.flatMap((p, i) => (outs[i] === null ? [] : [{ at: p.at, volts: outs[i] ? volts : 0, ohms: OUT_OHMS }])));
    if (at) for (const s of this.sounders) { const [plus, minus] = s.legs.map(at); s.back = minus !== null && minus < 0.5; s.fed = plus !== null && minus !== null && plus - minus >= BUZZER_MIN_V; }
    this.listen();
    this.pins.forEach(({ n, at: point, quiet }, i) => {
      if (this.busy(n) || outs[i] !== null) return;
      const v = at ? at(point) : undefined;
      if (v === undefined ? !this.reads.has(n) : v === null) { this.reads.delete(n); machine.release(n, quiet ? 0 : this.noise() * volts); return; }
      if (v === undefined || v === null) return;
      const before = this.reads.get(n) ?? false;
      const high = v >= volts * HIGH || (v > volts * LOW && before);
      this.reads.set(n, high);
      machine.setPin(n, Math.min(v, volts), high);
    });
  }
  /** Después de cada tramo: los servos avanzan hacia donde se les pidió. */
  after() {
    const passed = (this.machine.clock - this.clock) * DEGREES_PER_MS;
    this.clock = this.machine.clock;
    for (const s of this.servos) {
      const us = s.pin === null ? null : this.machine.pulse(s.pin);
      if (us === null || us < 400 || us > 2600) continue;
      const goal = Math.min(180, Math.max(0, ((us - SERVO_US[0]) / (SERVO_US[1] - SERVO_US[0])) * 180));
      s.angle += Math.min(passed, Math.max(-passed, goal - s.angle));
    }
  }
  /** Anota cuándo empieza y termina cada pitido. */
  private listen() {
    const { ms, clock } = this.machine;
    for (const s of this.sounders) {
      const us = s.pin === null ? null : this.machine.pulse(s.pin);
      const on = s.fed || (s.back && us !== null && us < BUZZ_US);
      if (on && !s.on) { const gap = clock - s.start; s.every = gap <= RHYTHM_MS ? gap : null; s.start = clock; }
      s.on = on;
      s.heard ||= on;
    }
    const loud = this.sounders.some((s) => s.on);
    if (loud !== this.loud) this.changes.push([ms, loud]);
    this.loud = loud;
  }
  /** Cada zumbador: si ha sonado desde la última vez que se preguntó, y cada cuántos milisegundos empieza un pitido. */
  buzzers(): [id: string, on: boolean, every: number | null][] {
    return this.sounders.map((s) => { const on = s.on || s.heard; s.heard = false; return [s.id, on, this.machine.clock - s.start <= RHYTHM_MS ? s.every : null]; });
  }
  /** Cuándo empezó y terminó el sonido, desde la última vez que se preguntó. */
  beeps() { return this.changes.splice(0); }
  /** Ángulo de cada servo. */
  angles(): [string, number][] { return this.servos.map((s) => [s.id, Math.round(s.angle)]); }
  /** Pines que quedan al aire con el botón suelto, y el programa no les puso resistencia interna. */
  floating(): string[] {
    if (this.machine.ms < SETTLE_MS) return [];
    return this.pins.filter((p) => p.loose && !this.busy(p.n) && this.machine.output(p.n) === null && !this.machine.pulled(p.n)).map((p) => parsePin(p.at)!.pin);
  }
  private noise() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
}
