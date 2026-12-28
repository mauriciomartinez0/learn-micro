/**
 * Reglas eléctricas del banco de trabajo. No es SPICE: se agrupan los puntos unidos en nodos
 * y se recorren los caminos desde una fuente (pin o 5 V) hasta GND.
 *
 * Puntos ("terminales"):
 *   uno.13, uno.5V, uno.3V3, uno.GND1..3   pines del Arduino Uno
 *   esp32.D23, esp32.VIN, esp32.GND1..2     pines del ESP32 DevKit V1; GND1 está a la izquierda
 *   pico.GP15, pico.3V3, pico.GND18        pines de la Pico; los GND llevan su número físico
 *   bb.a12                                 agujero de la protoboard (fila a-j, columna)
 *   bb.t+3, bb.t-3, bb.b+3, bb.b-3         rieles superior e inferior
 *   l298n.GND, l298n.IN1..4                controlador de motores del carro
 */
export * from './track.ts';
export type Point = string;
export type Wire = { id: string; from: Point; to: Point };
/** Color de un LED, y su nombre. */
export const LED_COLORS = { red: 'rojo', yellow: 'amarillo', green: 'verde' } as const;
export type LedColor = keyof typeof LED_COLORS;
/** Sin color, es rojo. */
export type Led = { id: string; kind: 'led'; anode: Point; cathode: Point; color?: LedColor };
export const ledColor = (p: Led): LedColor => p.color ?? 'red';
export type Resistor = { id: string; kind: 'resistor'; a: Point; b: Point; ohms: number };
/** 220 → «220 Ω»; 1000 → «1 kΩ». */
export const ohmsText = (ohms: number) => (ohms >= 1000 ? `${String(ohms / 1000).replace('.', ',')} kΩ` : `${ohms} Ω`);
/** Botón de cuatro patas, montado sobre el canal central. `at`: su pata de arriba a la izquierda, siempre en la fila e. */
export type Button = { id: string; kind: 'button'; at: Point };
/** Potenciómetro: tres patas seguidas. La de en medio es la que mueve la perilla. */
export type Pot = { id: string; kind: 'pot'; at: Point; ohms: number };
/** HC-SR04: VCC, TRIG, ECHO y GND, en cuatro agujeros seguidos. */
export type Sonar = { id: string; kind: 'sonar'; at: Point };
/** Servo SG90. Su enchufe (GND, 5 V y señal) va en tres agujeros seguidos; `x` y `y` son el centro del cuerpo en el tapete. */
export type Servo = { id: string; kind: 'servo'; at: Point; x: number; y: number };
/** DHT11: VCC, DATA, una pata que no se usa y GND, en cuatro agujeros seguidos. */
export type Dht = { id: string; kind: 'dht'; at: Point };
/** Sensor de línea TCRT5000: VCC, GND, DO y AO, en cuatro agujeros seguidos. DO está en alto sobre negro y en bajo sobre blanco. AO no se usa. */
export type LineSensor = { id: string; kind: 'line'; at: Point };
/** Zumbador activo de 5 V: pita mientras recibe corriente. La pata larga (+) va en `at`, y la corta, tres columnas a la derecha. */
export type Buzzer = { id: string; kind: 'buzzer'; at: Point };
/**
 * Controlador de motores L298N, con los dos motores y la batería del carro ya conectados. IN1 e IN2 mueven el motor
 * izquierdo; IN3 e IN4, el derecho: con uno en alto y el otro en bajo gira, y con los dos iguales para.
 */
export type Driver = { id: string; kind: 'driver' };
export const DRIVER_LEGS = ['GND', 'IN1', 'IN2', 'IN3', 'IN4'] as const;
export type MotorLeg = Exclude<(typeof DRIVER_LEGS)[number], 'GND'>;
export type Part = Led | Resistor | Button | Pot | Sonar | Servo | Dht | LineSensor | Buzzer | Driver;
/** Viene puesta con la lección: no se mueve ni se quita. */
export const isGiven = (p: Part): p is Driver => p.kind === 'driver';
export type Circuit = { parts: Part[]; wires: Wire[] };
/**
 * Lo que el estudiante mueve con la mano, por pieza: el botón (1 pulsado), la perilla (de 0 a 1), los centímetros que
 * hay delante del HC-SR04, los grados alrededor del DHT11 y lo que hay bajo un sensor de línea (1 negro). No es parte del circuito.
 */
export type Controls = Record<string, number>;
export const FIRST_CONTROL: Partial<Record<Part['kind'], number>> = { button: 0, pot: 0.5, sonar: 20, dht: 24, line: 0 };
/** El DHT11 mide también la humedad, en %: va aparte, con esta clave. */
export const humidityKey = (id: string) => `${id}/humedad`;
export const humidityOf = (controls: Controls, id: string) => controls[humidityKey(id)] ?? 60;

/** De un LED: cada lección las explica con sus propios pines y columnas. */
export type LedIssueCode =
  | 'short' | 'led-no-resistor' | 'resistor-bypassed' | 'led-reversed' | 'led-shorted'
  | 'led-no-ground' | 'led-no-source' | 'led-always-on' | 'wrong-pin';
/** De las demás piezas: se explican igual en todas las lecciones. */
export type PartIssueCode =
  | 'button-short' | 'pot-short' | 'over-voltage' | 'power-reversed' | 'no-power' | 'no-signal'
  | 'part-wrong-pin' | 'button-no-ground' | 'sonar-swapped' | 'lines-swapped' | 'weak-echo' | 'buzzer-reversed';
export type IssueCode = LedIssueCode | PartIssueCode;
export type Issue = { code: IssueCode; part?: string; pin?: string; expectedPin?: string; /** De un sensor o del controlador, qué pata. */ leg?: 'TRIG' | 'ECHO' | 'DATA' | MotorLeg; /** De dos sensores de línea, cuál. */ side?: Side };
/** En qué pin espera el programa a cada pieza. */
export type Uses = { led?: string; /** Varios LED, cada color en su pin. */ lights?: Partial<Record<LedColor, string>>; button?: string; pot?: string; servo?: string; buzzer?: string; trig?: string; echo?: string; /** DATA de un DHT11. */ data?: string; motors?: Record<MotorLeg, string>; /** DO de cada sensor de línea del carro. */ lines?: Record<Side, string> };
/** El lado del carro. */
export type Side = 'left' | 'right';
const columnOf = (p: Point) => Number(/\d+$/.exec(p)?.[0] ?? 0);
/** Los sensores de línea: el que está más a la izquierda en el protoboard va en el lado izquierdo del carro. */
export const lineSensors = (parts: Part[]) => parts.filter((p): p is LineSensor => p.kind === 'line').sort((a, b) => columnOf(a.at) - columnOf(b.at));

/** Camino que enciende un LED: desde `source` hasta GND. `ohms` es la resistencia que tiene siempre, aunque se gire una perilla. */
export type LedPath = {
  led: string; source: string; ohms: number; mA: number | null;
  /** Lo que queda para la resistencia, sin lo que se llevan los LED. */
  volts: number;
  /** Botones que deben estar pulsados. */
  buttons: string[];
  /** Perillas que dejan pasar más o menos: la mitad 0 va de la primera pata a la de en medio. */
  pots: { id: string; half: 0 | 1; ohms: number }[];
};
export type Analysis = {
  issues: Issue[]; paths: LedPath[];
  /** Piezas que están donde el programa las espera, por tipo. */
  used: Partial<Record<Part['kind'], string>>;
  /** De los LED que el programa distingue por color, los que están en su sitio. */
  lights: Partial<Record<LedColor, string>>;
  /** Están todas las que el programa necesita. */
  complete: boolean;
};

/** Desde qué parte de su voltaje lee un pin que está en alto. */
export const READS_HIGH = 0.6;
export const LED_FORWARD_V = 2;
/** Con menos, un zumbador de 5 V no suena. */
export const BUZZER_MIN_V = 3;
/** Con menos de esto, a 5 V pasan más de los 20 mA habituales de un LED. A 3,3 V sobra margen. */
export const MIN_SAFE_OHMS = 150;

export type BoardId = 'uno' | 'esp32' | 'pico';
type Spec = {
  /** Voltaje de un pin digital en alto. */
  volts: number;
  gpio: RegExp;
  /** Salidas de corriente fija, que el programa no controla. */
  supplies: Record<string, number>;
  /** Pines que en la placa son el mismo punto. */
  aliases: Record<string, string>;
};
export const BOARDS: Record<BoardId, Spec> = {
  uno: { volts: 5, gpio: /^(\d+|A\d|SDA|SCL)$/, supplies: { '5V': 5, IOREF: 5, '3V3': 3.3 }, aliases: { IOREF: '5V', SDA: 'A4', SCL: 'A5' } },
  // VIN recibe los 5 V del USB a través de un diodo, igual que VSYS en la Pico.
  esp32: { volts: 3.3, gpio: /^(D\d+|[TR]X[02]|V[PN])$/, supplies: { VIN: 5, '3V3': 3.3 }, aliases: {} },
  // VSYS recibe los 5 V del USB a través de un diodo: en la placa mide unas décimas menos.
  pico: { volts: 3.3, gpio: /^GP\d+$/, supplies: { VBUS: 5, VSYS: 5, '3V3': 3.3 }, aliases: {} },
};
/** Separa `pico.GP15` en placa y pin. Es nulo en los agujeros del protoboard. */
export function parsePin(p: Point): { board: BoardId; pin: string } | null {
  const [board, pin] = p.split('.');
  return pin !== undefined && board in BOARDS ? { board: board as BoardId, pin } : null;
}
/** Nombre del pin como se lee en la placa: los GND no llevan número. */
export const pinName = (p: Point) => (parsePin(p)?.pin ?? p).replace(/^GND\d+$/, 'GND');
export const isGround = (p: Point) => /^A?GND\d*$/.test(parsePin(p)?.pin ?? '');
/** Voltaje de una salida de corriente fija, o nulo. */
export const supplyVolts = (p: Point) => { const q = parsePin(p); return q ? BOARDS[q.board].supplies[q.pin] ?? null : null; };
const SPECIAL: Record<string, number> = { SDA: 18, SCL: 19, TX0: 1, RX0: 3, TX2: 17, RX2: 16, VP: 36, VN: 39 };
/** Número con el que el simulador conoce un pin. En el Uno, A0 a A5 son del 14 al 19. */
export function gpioNumber(pin: string): number | null {
  const m = /^(A|D|GP)?(\d+)$/.exec(pin);
  return m ? Number(m[2]) + (m[1] === 'A' ? 14 : 0) : SPECIAL[pin] ?? null;
}
export const isGpio = (p: Point) => { const q = parsePin(p); return !!q && BOARDS[q.board].gpio.test(q.pin); };
const isSource = (p: Point) => isGpio(p) || supplyVolts(p) !== null;

/** Nodo interno al que pertenece un punto antes de poner cables. */
export function strip(p: Point): string {
  const q = parsePin(p);
  if (q) return `${q.board}.${isGround(p) ? 'GND' : BOARDS[q.board].aliases[q.pin] ?? q.pin}`;
  const rail = /^bb\.([tb][+-])\d+$/.exec(p);
  if (rail) return `rail.${rail[1]}`;
  const hole = /^bb\.([a-j])(\d+)$/.exec(p);
  if (hole) return `col.${hole[1] <= 'e' ? 'top' : 'bottom'}.${hole[2]}`;
  return p;
}

export class Nets {
  private parent = new Map<string, string>();
  readonly points = new Set<Point>();
  /** `pressed`: une también lo que unen los botones al pulsarlos. */
  constructor(c: Circuit, pressed = false) {
    for (const w of c.wires) this.join(w.from, w.to);
    for (const p of c.parts) {
      const t = terminals(p);
      for (const x of t) this.add(x);
      // Las dos patas de cada lado del botón son la misma pieza de metal.
      if (p.kind === 'button') { this.join(t[0], t[2]); this.join(t[1], t[3]); if (pressed) this.join(t[0], t[1]); }
    }
  }
  private root(s: string): string {
    const up = this.parent.get(s) ?? s;
    if (up === s) return s;
    const r = this.root(up);
    this.parent.set(s, r);
    return r;
  }
  private add(p: Point) { this.points.add(p); }
  private join(a: Point, b: Point) {
    this.add(a); this.add(b);
    this.parent.set(this.root(strip(a)), this.root(strip(b)));
  }
  of(p: Point) { return this.root(strip(p)); }
  same(a: Point, b: Point) { return this.of(a) === this.of(b); }
}

/** El agujero que está `n` columnas a la derecha. */
const beside = (p: Point, n: number, row?: string) => { const m = /^bb\.([a-j])(\d+)$/.exec(p)!; return `bb.${row ?? m[1]}${Number(m[2]) + n}`; };
/** Dónde está cada pata. LED: larga y corta. Botón: arriba y abajo del canal. Los demás, de izquierda a derecha. */
export function terminals(p: Part): Point[] {
  switch (p.kind) {
    case 'led': return [p.anode, p.cathode];
    case 'resistor': return [p.a, p.b];
    case 'button': return ['e', 'f'].flatMap((row) => [beside(p.at, 0, row), beside(p.at, 2, row)]);
    case 'pot': case 'servo': return [0, 1, 2].map((n) => beside(p.at, n));
    case 'sonar': case 'dht': case 'line': return [0, 1, 2, 3].map((n) => beside(p.at, n));
    case 'buzzer': return [p.at, beside(p.at, 3)];
    case 'driver': return DRIVER_LEGS.map((leg) => `l298n.${leg}`);
  }
}

/** Por dónde pasa la corriente dentro de una pieza. */
type Link = { part: Part; a: Point; b: Point; half?: 0 | 1 };
function links(part: Part): Link[] {
  const [a, b, c] = terminals(part);
  if (part.kind === 'pot') return [{ part, a, b, half: 0 }, { part, a: b, b: c, half: 1 }];
  // Por un zumbador pasa corriente, pero no sirve de camino para otra pieza.
  return isModule(part) || part.kind === 'buzzer' || part.kind === 'driver' ? [] : [{ part, a, b }];
}
type Step = { link: Link; forward: boolean };

/** Todos los caminos simples entre dos nodos, pasando por componentes. */
function routes(from: string, to: string, parts: Part[], nets: Nets): Step[][] {
  const all = parts.flatMap(links);
  const found: Step[][] = [];
  const walk = (node: string, seen: Set<string>, steps: Step[]) => {
    if (node === to) { found.push(steps); return; }
    for (const link of all) {
      if (steps.some((s) => s.link === link)) continue;
      const a = nets.of(link.a);
      const b = nets.of(link.b);
      if (a === b) continue;
      const next = a === node ? b : b === node ? a : null;
      if (next === null || seen.has(next)) continue;
      walk(next, new Set(seen).add(next), [...steps, { link, forward: a === node }]);
    }
  };
  walk(from, new Set([from]), []);
  return found;
}

/** Algo que pone voltaje en un punto, con la resistencia que lleva por dentro. */
export type Drive = { at: Point; volts: number; ohms: number };
const CLOSED = 0.1;
/** Un LED apagado apenas conduce, pero basta para que el punto no quede al aire. */
const LED_LEAK = 1e7;

/**
 * Voltaje en cada punto, contando resistencias, perillas y botones. Sirve para saber qué lee un pin, no para simular:
 * los LED no cuentan como carga.
 */
export class Grid {
  private nets: Nets;
  private links: Link[];
  private board: BoardId;
  constructor(c: Circuit, board: BoardId, { leds = true } = {}) {
    this.board = board;
    this.nets = new Nets(c);
    this.links = c.parts.filter((p) => leds || p.kind !== 'led').flatMap(links);
  }
  /** El resultado es nulo donde no llega ninguna fuente: ese punto está al aire. */
  solve(controls: Controls, drives: Drive[] = []): (p: Point) => number | null {
    const { nets, board } = this;
    const { supplies } = BOARDS[board];
    const index = new Map<string, number>();
    const node = (p: Point) => { const n = nets.of(p); if (!index.has(n)) index.set(n, index.size); return index.get(n)!; };
    const sources = [
      { at: `${board}.GND`, volts: 0, ohms: 0.01 }, ...Object.entries(supplies).map(([pin, volts]) => ({ at: `${board}.${pin}`, volts, ohms: 0.1 })), ...drives,
    ].map((d) => ({ n: node(d.at), volts: d.volts, g: 1 / d.ohms }));
    const edges = this.links.flatMap(({ part, a, b, half }) => {
      const turn = controls[part.id] ?? FIRST_CONTROL[part.kind] ?? 0;
      const ohms = part.kind === 'resistor' ? part.ohms : part.kind === 'led' ? LED_LEAK
        : part.kind === 'pot' ? Math.max(1, part.ohms * (half ? 1 - turn : turn)) : part.kind === 'button' && turn ? CLOSED : 0;
      return ohms ? [{ a: node(a), b: node(b), g: 1 / ohms }] : [];
    });
    const size = index.size;
    const fed = new Set(sources.map((s) => s.n));
    for (let grew = true; grew;) {
      grew = false;
      for (const e of edges) if (fed.has(e.a) !== fed.has(e.b)) { fed.add(e.a); fed.add(e.b); grew = true; }
    }
    // Corriente que entra = corriente que sale, en cada nodo.
    const m = Array.from({ length: size }, (_, i) => { const row = new Array<number>(size + 1).fill(0); if (!fed.has(i)) row[i] = 1; return row; });
    for (const s of sources) { m[s.n][s.n] += s.g; m[s.n][size] += s.g * s.volts; }
    for (const { a, b, g } of edges) if (a !== b && fed.has(a)) { m[a][a] += g; m[b][b] += g; m[a][b] -= g; m[b][a] -= g; }
    for (let i = 0; i < size; i++) {
      for (let r = i + 1; r < size; r++) {
        const k = m[r][i] / m[i][i];
        if (k) for (let c = i; c <= size; c++) m[r][c] -= k * m[i][c];
      }
    }
    const volts = new Array<number>(size).fill(0);
    for (let i = size - 1; i >= 0; i--) volts[i] = (m[i][size] - m[i].slice(i + 1, size).reduce((sum, v, k) => sum + v * volts[i + 1 + k], 0)) / m[i][i];
    return (p) => { const n = index.get(nets.of(p)); return n === undefined || !fed.has(n) ? null : volts[n]; };
  }
}

/** Voltaje fijo de un punto: 0 en GND, lo que dé una salida de corriente, o nulo. */
function fixedVolts(nets: Nets, board: BoardId, p: Point): number | null {
  if (nets.same(p, `${board}.GND`)) return 0;
  return Object.entries(BOARDS[board].supplies).find(([pin]) => nets.same(p, `${board}.${pin}`))?.[1] ?? null;
}
/** Lleva su propia electrónica: necesita corriente y GND para funcionar. */
export type Module = Sonar | Servo | Dht | LineSensor;
export const isModule = (p: Part): p is Module => p.kind === 'sonar' || p.kind === 'servo' || p.kind === 'dht' || p.kind === 'line';
/** `least`: con cuántos voltios funciona. */
function supplyOf(p: Module) {
  const t = terminals(p);
  switch (p.kind) {
    case 'sonar': return { plus: t[0], minus: t[3], signals: [t[1], t[2]], least: 5 };
    case 'servo': return { plus: t[1], minus: t[0], signals: [t[2]], least: 5 };
    case 'dht': return { plus: t[0], minus: t[3], signals: [t[1]], least: 3 };
    case 'line': return { plus: t[0], minus: t[1], signals: [t[2]], least: 3 };
  }
}
/** ¿Tiene GND y el voltaje que necesita? */
export function isPowered(c: Circuit, p: Module, board: BoardId, nets = new Nets(c)) {
  const { plus, minus, least } = supplyOf(p);
  return (fixedVolts(nets, board, plus) ?? 0) >= least && fixedVolts(nets, board, minus) === 0;
}
/** Con qué responde un sensor alimentado a 5 V: el HC-SR04 por ECHO, el DHT11 por DATA y el de línea por DO. */
export const ECHO: Pick<Drive, 'volts' | 'ohms'> = { volts: 5, ohms: 50 };
const ANSWERS: Partial<Record<Part['kind'], number>> = { sonar: 2, dht: 1, line: 2 };

/** Lo que está mal en botones, perillas, sensores y servos. */
function partIssues(c: Circuit, board: BoardId, nets: Nets, closed: Nets): Issue[] {
  const issues: Issue[] = [];
  const { volts, supplies } = BOARDS[board];
  const gpios = [...nets.points].filter(isGpio);
  const wired = (p: Point, own: Part) => c.wires.some((w) => nets.same(w.from, p)) || c.parts.some((q) => q !== own && terminals(q).some((t) => nets.same(t, p)));

  const live = Object.keys(supplies).map((s) => `${board}.${s}`).filter((s) => fixedVolts(nets, board, s) !== 0);
  const joined = live.find((s) => closed.same(s, `${board}.GND`) || live.some((o) => supplyVolts(o) !== supplyVolts(s) && !nets.same(o, s) && closed.same(o, s)));
  if (joined) issues.push({ code: 'button-short', part: c.parts.find((p) => p.kind === 'button' && closed.same(p.at, joined))?.id, pin: pinName(joined) });

  for (const p of c.parts) {
    if (p.kind === 'pot') {
      const [a, w, b] = terminals(p).map((t) => fixedVolts(closed, board, t));
      if (w !== null && [a, b].some((end) => end !== null && end !== w)) issues.push({ code: 'pot-short', part: p.id });
    } else if (isModule(p)) {
      const { plus, minus } = supplyOf(p);
      if (fixedVolts(nets, board, plus) === 0 && (fixedVolts(nets, board, minus) ?? 0) > 0) issues.push({ code: 'power-reversed', part: p.id });
    } else if (p.kind === 'driver' && fixedVolts(nets, board, terminals(p)[0])) issues.push({ code: 'power-reversed', part: p.id });
  }
  // A un pin de 3,3 V no le pueden llegar 5 V: se prueba lo peor, con los botones pulsados y las perillas en cada extremo.
  if (volts < 5) {
    const grid = new Grid(c, board, { leds: false });
    const worst = (drives: Drive[]) => [0, 1].map((turn) => grid.solve(Object.fromEntries(c.parts.map((p) => [p.id, p.kind === 'button' ? 1 : turn])), drives));
    const over = (at: (p: Point) => number | null, p: Point) => (at(p) ?? 0) > volts + 0.3;
    const alone = worst([]);
    const heard = c.parts.flatMap((p) => { const leg = ANSWERS[p.kind]; return leg !== undefined && fixedVolts(nets, board, terminals(p)[0]) === 5 ? [{ id: p.id, at: worst([{ at: terminals(p)[leg], ...ECHO }]) }] : []; });
    for (const pin of gpios.filter((p) => fixedVolts(nets, board, p) === null)) {
      if (alone.some((v) => over(v, pin))) issues.push({ code: 'over-voltage', pin: pinName(pin), part: c.parts.find((p) => p.kind === 'pot' || p.kind === 'button')?.id });
      else {
        const loud = heard.find((s) => s.at.some((v) => over(v, pin)));
        if (loud) issues.push({ code: 'over-voltage', pin: pinName(pin), part: loud.id });
      }
    }
  }
  // Lo que falta por conectar. De una pieza sin ningún cable no se dice nada: aún no se está usando.
  for (const p of c.parts) {
    if (p.kind === 'led' || p.kind === 'resistor') continue;
    const legs = terminals(p);
    if (!legs.some((t) => wired(t, p))) continue;
    if (p.kind === 'button' || p.kind === 'buzzer') { if (!wired(legs[0], p) || !wired(legs[1], p)) issues.push({ code: 'no-signal', part: p.id }); continue; }
    if (p.kind === 'pot') {
      if (!wired(legs[1], p)) issues.push({ code: 'no-signal', part: p.id });
      else if (gpios.some((g) => nets.same(g, legs[1])) && [legs[0], legs[2]].some((t) => !wired(t, p))) issues.push({ code: 'no-power', part: p.id });
      continue;
    }
    if (issues.some((i) => i.part === p.id)) continue;
    if (p.kind === 'driver') {
      const [gnd, ...inputs] = legs;
      if (!nets.same(gnd, `${board}.GND`)) issues.push({ code: 'no-power', part: p.id });
      else if (!inputs.every((t) => wired(t, p))) issues.push({ code: 'no-signal', part: p.id });
      continue;
    }
    if (!isPowered(c, p, board, nets)) issues.push({ code: 'no-power', part: p.id });
    else if (!supplyOf(p).signals.every((t) => gpios.some((g) => nets.same(g, t) || routes(nets.of(t), nets.of(g), c.parts, nets).length > 0))) issues.push({ code: 'no-signal', part: p.id });
  }
  return issues;
}

/** Busca, de cada tipo de pieza que usa el programa, una que esté en su sitio. Si no la hay, dice qué le pasa a las que hay. */
function placement(c: Circuit, uses: Uses, board: BoardId, nets: Nets, paths: LedPath[]) {
  const issues: Issue[] = [];
  const used: Analysis['used'] = {};
  const gpios = [...nets.points].filter(isGpio);
  const on = (p: Point, pin: string) => nets.same(p, `${board}.${pin}`);
  const found = (p: Point) => gpios.find((g) => nets.same(g, p));
  const wrong = (part: string, p: Point, expectedPin: string, leg?: Issue['leg']): Issue[] => {
    const pin = found(p);
    return on(p, expectedPin) ? [] : [{ code: 'part-wrong-pin', part, pin: pin && pinName(pin), expectedPin, ...(leg && { leg }) }];
  };
  const wired = (p: Point) => c.wires.some((w) => nets.same(w.from, p));

  /** Lo que le falta a una pieza para estar en su sitio. Vacío: lo está. Nulo: está a medias y ya se avisa aparte. */
  const problems = (p: Part): Issue[] | null => {
    const t = terminals(p);
    if (p.kind === 'button' && uses.button) {
      const [mine, other] = on(t[0], uses.button) ? [t[0], t[1]] : [t[1], t[0]];
      if (!wired(mine) || !wired(other)) return null;
      const lost = wrong(p.id, found(mine) ? mine : other, uses.button);
      return lost.length ? lost : nets.same(other, `${board}.GND`) ? [] : [{ code: 'button-no-ground', part: p.id, pin: uses.button }];
    }
    if (p.kind === 'pot' && uses.pot) {
      if (![t[0], t[1], t[2]].every(wired)) return null;
      const ends = [t[0], t[2]].map((e) => fixedVolts(nets, board, e));
      const lost = wrong(p.id, t[1], uses.pot);
      return lost.length || (ends.includes(0) && ends.some((v) => v)) ? lost : [{ code: 'no-power', part: p.id }];
    }
    if (p.kind === 'sonar' && uses.trig && uses.echo) {
      if (on(t[1], uses.echo) && on(t[2], uses.trig)) return [{ code: 'sonar-swapped', part: p.id, pin: uses.echo, expectedPin: uses.trig }];
      // Con una placa de 3,3 V, ECHO llega a su pin a través de resistencias.
      const heard = routes(nets.of(t[2]), nets.of(`${board}.${uses.echo}`), c.parts, nets).length > 0;
      if (!isPowered(c, p, board, nets) || !wired(t[1]) || (!heard && !wired(t[2]))) return null;
      const arrives = heard ? new Grid(c, board, { leds: false }).solve({}, [{ at: t[2], ...ECHO }])(`${board}.${uses.echo}`) ?? 0 : 0;
      return [...wrong(p.id, t[1], uses.trig, 'TRIG'), ...(!heard ? wrong(p.id, t[2], uses.echo, 'ECHO') : arrives < BOARDS[board].volts * READS_HIGH ? [{ code: 'weak-echo' as const, part: p.id, pin: uses.echo }] : [])];
    }
    if (p.kind === 'dht' && uses.data) return isPowered(c, p, board, nets) && wired(t[1]) ? wrong(p.id, t[1], uses.data, 'DATA') : null;
    if (p.kind === 'buzzer' && uses.buzzer) {
      const touched = (x: Point) => wired(x) || c.parts.some((q) => q !== p && terminals(q).some((y) => nets.same(x, y)));
      if (!t.every(touched)) return null;
      const reaches = (x: Point, y: Point) => nets.same(x, y) || routes(nets.of(x), nets.of(y), c.parts, nets).length > 0;
      const [pin, gnd] = [`${board}.${uses.buzzer}`, `${board}.GND`];
      if (reaches(t[0], gnd) && !reaches(t[1], gnd)) return [{ code: 'buzzer-reversed', part: p.id, expectedPin: uses.buzzer }];
      return !reaches(t[0], pin) ? wrong(p.id, t[0], uses.buzzer) : reaches(t[1], gnd) ? [] : [{ code: 'no-power', part: p.id }];
    }
    if (p.kind === 'driver' && uses.motors) {
      const { motors } = uses;
      const [gnd, ...inputs] = t;
      if (!nets.same(gnd, `${board}.GND`) || !inputs.every(wired)) return null;
      return (Object.keys(motors) as MotorLeg[]).flatMap((leg) => wrong(p.id, `l298n.${leg}`, motors[leg], leg));
    }
    if (p.kind === 'servo' && uses.servo) return isPowered(c, p, board, nets) && wired(t[2]) ? wrong(p.id, t[2], uses.servo) : null;
    return null;
  };
  /** Los del carro van en pareja: cada lado, en su pin. */
  const lineProblems = (floor: LineSensor[], pins: Record<Side, string>): Issue[] => {
    const [left, right] = floor.map((p) => terminals(p)[2]);
    if (left && right && on(left, pins.right) && on(right, pins.left)) return [{ code: 'lines-swapped', part: floor[0].id, pin: pins.right, expectedPin: pins.left }];
    return floor.slice(0, 2).flatMap((p, i) => {
      const side: Side = i || (floor.length < 2 && on(left, pins.right)) ? 'right' : 'left';
      const t = terminals(p);
      return isPowered(c, p, board, nets) && wired(t[2]) ? wrong(p.id, t[2], pins[side]).map((x) => ({ ...x, side })) : [];
    });
  };
  const lit = uses.led && paths.find((p) => p.source === `${board}.${uses.led}`);
  if (lit) used.led = lit.led;
  const lights: Analysis['lights'] = {};
  const wanted = Object.entries(uses.lights ?? {}) as [LedColor, string][];
  for (const [color, expectedPin] of wanted) {
    const mine = c.parts.filter((p): p is Led => p.kind === 'led' && ledColor(p) === color).map((led) => ({ id: led.id, from: paths.filter((p) => p.led === led.id && isGpio(p.source)).map((p) => p.source) }));
    const good = mine.find((l) => l.from.includes(`${board}.${expectedPin}`));
    if (good) lights[color] = good.id;
    else for (const l of mine) if (l.from.length) issues.push({ code: 'wrong-pin', part: l.id, pin: pinName(l.from[0]), expectedPin });
  }
  for (const kind of ['button', 'pot', 'sonar', 'servo', 'dht', 'buzzer', 'driver'] as const) {
    const all = c.parts.filter((p) => p.kind === kind).map((p) => ({ id: p.id, wrong: problems(p) }));
    const good = all.find((p) => p.wrong?.length === 0);
    if (good) used[kind] = good.id; else issues.push(...all.flatMap((p) => p.wrong ?? []));
  }
  const floor = lineSensors(c.parts);
  if (uses.lines) issues.push(...lineProblems(floor, uses.lines));
  const complete = (!uses.lines || (floor.length >= 2 && floor.every((p) => isPowered(c, p, board, nets) && wired(terminals(p)[2])) && !lineProblems(floor, uses.lines).length)) && (['led', 'button', 'pot', 'servo', 'buzzer'] as const).every((k) => !uses[k] || used[k]) && (!uses.trig || !!used.sonar) && (!uses.data || !!used.dht) && (!uses.motors || !!used.driver) && wanted.every(([color]) => lights[color]);
  return { issues, used, lights, complete };
}

/** Lo que está mal en un circuito, y por dónde se enciende cada LED. `uses`: en qué pines espera el programa sus piezas. */
export function analyze(c: Circuit, uses: Uses = {}, board: BoardId = 'uno'): Analysis {
  const nets = new Nets(c);
  const issues: Issue[] = [];
  const paths: LedPath[] = [];
  const sources = [...nets.points].filter(isSource);
  const gnd = nets.of(`${board}.GND`);
  const supplies = Object.keys(BOARDS[board].supplies).map((s) => `${board}.${s}`);

  for (const s of sources) {
    // Unir una salida fija con otra, o con un pin, solo es seguro si dan lo mismo por ser el mismo punto.
    const clash = nets.of(s) === gnd || supplies.some((v) => strip(v) !== strip(s) && nets.same(s, v) && (supplyVolts(s) ?? Infinity) > supplyVolts(v)!);
    if (clash) issues.push({ code: 'short', pin: pinName(s) });
  }
  const others = partIssues(c, board, nets, new Nets(c, true));
  issues.push(...others.filter(isDangerous));

  const live = sources.filter((s) => nets.of(s) !== gnd);
  const all = live.flatMap((source) => routes(nets.of(source), gnd, c.parts, nets).map((steps) => ({ source, steps })));

  for (const led of c.parts.filter((p): p is Led => p.kind === 'led')) {
    if (nets.same(led.anode, led.cathode)) { issues.push({ code: 'led-shorted', part: led.id }); continue; }
    const through = all.filter((r) => r.steps.some((s) => s.link.part === led));
    if (!through.length) {
      const reaches = (goal: string) => [led.anode, led.cathode].some((t) => {
        const rest = c.parts.filter((p) => p !== led);
        return nets.of(t) === goal || routes(nets.of(t), goal, rest, nets).length > 0;
      });
      // Se avisa de un problema a la vez: primero de dónde sale la corriente, luego por dónde vuelve.
      if (!live.some((s) => reaches(nets.of(s)))) issues.push({ code: 'led-no-source', part: led.id });
      else if (!reaches(gnd)) issues.push({ code: 'led-no-ground', part: led.id });
      else issues.push({ code: 'led-no-source', part: led.id });
      continue;
    }
    const lit = through.filter((r) => r.steps.every((s) => s.link.part.kind !== 'led' || s.forward));
    if (!lit.length) { issues.push({ code: 'led-reversed', part: led.id }); continue; }

    for (const { source, steps } of lit) {
      const passed = steps.map((s) => s.link);
      const pots = passed.flatMap(({ part, half }) => (part.kind === 'pot' ? [{ id: part.id, half: half!, ohms: part.ohms }] : []));
      // Girando la perilla, media resistencia puede quedar en cero; las dos mitades juntas siempre suman lo mismo.
      const ohms = passed.reduce((sum, { part }) => sum + (part.kind === 'resistor' ? part.ohms : 0), 0)
        + pots.filter((p) => p.half && pots.some((q) => q.id === p.id && !q.half)).reduce((sum, p) => sum + p.ohms, 0);
      const leds = passed.filter((l) => l.part.kind === 'led').length;
      const volts = (supplyVolts(source) ?? BOARDS[board].volts) - leds * LED_FORWARD_V;
      // Solo se da un número si la rama es única; en paralelo no se inventa.
      const mA = lit.length === 1 && ohms > 0 ? Math.max(0, (volts / ohms) * 1000) : null;
      paths.push({ led: led.id, source, ohms, mA, volts, buttons: passed.filter((l) => l.part.kind === 'button').map((l) => l.part.id), pots });
    }
    const mine = paths.filter((p) => p.led === led.id);
    const bare = mine.find((p) => p.ohms < MIN_SAFE_OHMS);
    if (bare) {
      const bypassed = mine.some((p) => p.ohms >= MIN_SAFE_OHMS) || c.parts.some((p) => p.kind === 'resistor' && nets.same(p.a, p.b));
      issues.push({ code: bypassed ? 'resistor-bypassed' : 'led-no-resistor', part: led.id, pin: pinName(bare.source) });
    }
    if (mine.some((p) => supplyVolts(p.source) !== null && !p.buttons.length)) issues.push({ code: 'led-always-on', part: led.id });
    else if (uses.led && !mine.some((p) => p.source === `${board}.${uses.led}`)) {
      issues.push({ code: 'wrong-pin', part: led.id, pin: pinName(mine[0].source), expectedPin: uses.led });
    }
  }
  const place = placement(c, uses, board, nets, paths);
  issues.push(...place.issues, ...others.filter((i) => !isDangerous(i)));
  return { issues, paths, used: place.used, lights: place.lights, complete: place.complete };
}

/** Con esta corriente, el ojo ya ve un LED a pleno brillo. */
const FULL_MA = 5;
/** Brillo de un LED por ese camino, de 0 a 1, según los botones y las perillas. `power`: qué parte del tiempo está encendida su fuente. */
export function brightness(p: LedPath, controls: Controls, power = 1) {
  if (p.buttons.some((id) => !controls[id])) return 0;
  const mids = p.pots.reduce((sum, { id, half, ohms }) => { const turn = controls[id] ?? 0.5; return sum + ohms * (half ? 1 - turn : turn); }, 0);
  const whole = p.pots.filter((q) => q.half && p.pots.some((r) => r.id === q.id && !r.half)).reduce((sum, q) => sum + q.ohms, 0);
  const ohms = p.ohms - whole + mids;
  return power * Math.min(1, Math.max(0, ohms > 0 ? ((p.volts / ohms) * 1000) / FULL_MA : 1));
}
/** Brillo de un LED ahora, sumando sus caminos. `power`: qué parte del tiempo está en alto un pin. */
export const glow = (paths: LedPath[], led: string, controls: Controls, power: (source: Point) => number) =>
  Math.max(0, ...paths.filter((p) => p.led === led).map((p) => brightness(p, controls, supplyVolts(p.source) !== null ? 1 : power(p.source))));

const DANGEROUS: IssueCode[] = ['short', 'led-no-resistor', 'resistor-bypassed', 'button-short', 'pot-short', 'over-voltage', 'power-reversed'];
/** Errores con los que no se debe dar corriente al circuito. */
export const isDangerous = (i: Issue) => DANGEROUS.includes(i.code);
/** A una pieza le falta algo, pero lo demás funciona. */
export const isUnfinished = (i: Issue) => i.code === 'no-power' || i.code === 'no-signal';
