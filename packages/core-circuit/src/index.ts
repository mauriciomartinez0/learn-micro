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
 */
export type Point = string;
export type Wire = { id: string; from: Point; to: Point };
export type Led = { id: string; kind: 'led'; anode: Point; cathode: Point };
export type Resistor = { id: string; kind: 'resistor'; a: Point; b: Point; ohms: number };
export type Part = Led | Resistor;
export type Circuit = { parts: Part[]; wires: Wire[] };

export type IssueCode =
  | 'short' | 'led-no-resistor' | 'resistor-bypassed' | 'led-reversed' | 'led-shorted'
  | 'led-no-ground' | 'led-no-source' | 'led-always-on' | 'wrong-pin';
export type Issue = { code: IssueCode; part?: string; pin?: string; expectedPin?: string };

/** Camino que enciende un LED: desde `source` hasta GND, con su resistencia total en serie. */
export type LedPath = { led: string; source: string; ohms: number; mA: number | null };
export type Analysis = { issues: Issue[]; paths: LedPath[] };

export const LED_FORWARD_V = 2;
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
  constructor(c: Circuit) {
    for (const w of c.wires) this.join(w.from, w.to);
    for (const p of c.parts) for (const t of terminals(p)) this.add(t);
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

export const terminals = (p: Part): [Point, Point] => (p.kind === 'led' ? [p.anode, p.cathode] : [p.a, p.b]);

type Step = { part: Part; forward: boolean };

/** Todos los caminos simples entre dos nodos, pasando por componentes. */
function routes(from: string, to: string, parts: Part[], nets: Nets): Step[][] {
  const found: Step[][] = [];
  const walk = (node: string, seen: Set<string>, steps: Step[]) => {
    if (node === to) { found.push(steps); return; }
    for (const part of parts) {
      if (steps.some((s) => s.part === part)) continue;
      const [a, b] = terminals(part).map((t) => nets.of(t));
      if (a === b) continue;
      const next = a === node ? b : b === node ? a : null;
      if (next === null || seen.has(next)) continue;
      walk(next, new Set(seen).add(next), [...steps, { part, forward: a === node }]);
    }
  };
  walk(from, new Set([from]), []);
  return found;
}

export function analyze(c: Circuit, expectedPin?: string, board: BoardId = 'uno'): Analysis {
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

  const live = sources.filter((s) => nets.of(s) !== gnd);
  const all = live.flatMap((source) => routes(nets.of(source), gnd, c.parts, nets).map((steps) => ({ source, steps })));

  for (const led of c.parts.filter((p): p is Led => p.kind === 'led')) {
    if (nets.same(led.anode, led.cathode)) { issues.push({ code: 'led-shorted', part: led.id }); continue; }
    const through = all.filter((r) => r.steps.some((s) => s.part === led));
    if (!through.length) {
      const reaches = (goal: string) => [led.anode, led.cathode].some((t) => {
        const others = c.parts.filter((p) => p !== led);
        return nets.of(t) === goal || routes(nets.of(t), goal, others, nets).length > 0;
      });
      // Se avisa de un problema a la vez: primero de dónde sale la corriente, luego por dónde vuelve.
      if (!live.some((s) => reaches(nets.of(s)))) issues.push({ code: 'led-no-source', part: led.id });
      else if (!reaches(gnd)) issues.push({ code: 'led-no-ground', part: led.id });
      else issues.push({ code: 'led-no-source', part: led.id });
      continue;
    }
    const lit = through.filter((r) => r.steps.every((s) => s.part.kind !== 'led' || s.forward));
    if (!lit.length) { issues.push({ code: 'led-reversed', part: led.id }); continue; }

    for (const { source, steps } of lit) {
      const ohms = steps.reduce((sum, s) => sum + (s.part.kind === 'resistor' ? s.part.ohms : 0), 0);
      const leds = steps.filter((s) => s.part.kind === 'led').length;
      const volts = (supplyVolts(source) ?? BOARDS[board].volts) - leds * LED_FORWARD_V;
      // Solo se da un número si la rama es única; en paralelo no se inventa.
      const mA = lit.length === 1 && ohms > 0 ? Math.max(0, (volts / ohms) * 1000) : null;
      paths.push({ led: led.id, source, ohms, mA });
    }
    const mine = paths.filter((p) => p.led === led.id);
    const bare = mine.find((p) => p.ohms < MIN_SAFE_OHMS);
    if (bare) {
      const bypassed = mine.some((p) => p.ohms >= MIN_SAFE_OHMS) || c.parts.some((p) => p.kind === 'resistor' && nets.same(p.a, p.b));
      issues.push({ code: bypassed ? 'resistor-bypassed' : 'led-no-resistor', part: led.id, pin: pinName(bare.source) });
    }
    if (mine.some((p) => supplyVolts(p.source) !== null)) issues.push({ code: 'led-always-on', part: led.id });
    else if (expectedPin && !mine.some((p) => p.source === `${board}.${expectedPin}`)) {
      issues.push({ code: 'wrong-pin', part: led.id, pin: pinName(mine[0].source), expectedPin });
    }
  }
  return { issues, paths };
}

/** Errores con los que no se debe dar corriente al circuito. */
export const isDangerous = (i: Issue) => i.code === 'short' || i.code === 'led-no-resistor' || i.code === 'resistor-bypassed';
