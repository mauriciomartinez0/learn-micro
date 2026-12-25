/**
 * Reglas eléctricas del banco de trabajo. No es SPICE: se agrupan los puntos unidos en nodos
 * y se recorren los caminos desde una fuente (pin o 5 V) hasta GND.
 *
 * Puntos ("terminales"):
 *   uno.13, uno.5V, uno.3V3, uno.GND1..3   pines de la placa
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
/** Con menos de esto, la corriente pasa de los 20 mA habituales de un LED a 5 V. */
export const MIN_SAFE_OHMS = 150;

export const isGround = (p: Point) => /^uno\.GND\d*$/.test(p);
const supplyVolts = (p: Point) => (p === 'uno.5V' || p === 'uno.IOREF' ? 5 : p === 'uno.3V3' ? 3.3 : null);
/** Pines que en el Uno son el mismo punto. */
const ALIASES: Record<Point, Point> = { 'uno.IOREF': 'uno.5V', 'uno.SDA': 'uno.A4', 'uno.SCL': 'uno.A5' };
const isGpio = (p: Point) => /^uno\.(\d+|A\d|SDA|SCL)$/.test(p);
const isSource = (p: Point) => isGpio(p) || supplyVolts(p) !== null;

/** Nodo interno al que pertenece un punto antes de poner cables. */
export function strip(p: Point): string {
  if (isGround(p)) return 'uno.GND';
  if (ALIASES[p]) return ALIASES[p];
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

export function analyze(c: Circuit, expectedPin?: string): Analysis {
  const nets = new Nets(c);
  const issues: Issue[] = [];
  const paths: LedPath[] = [];
  const sources = [...nets.points].filter(isSource);
  const gnd = nets.of('uno.GND1');

  for (const s of sources) {
    const clash = nets.of(s) === gnd || (supplyVolts(s) === null && ['uno.5V', 'uno.3V3'].some((v) => nets.same(s, v)));
    if (clash) issues.push({ code: 'short', pin: s });
  }
  if (nets.same('uno.5V', 'uno.3V3')) issues.push({ code: 'short', pin: 'uno.5V' });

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
      const volts = (supplyVolts(source) ?? 5) - leds * LED_FORWARD_V;
      // Solo se da un número si la rama es única; en paralelo no se inventa.
      const mA = lit.length === 1 && ohms > 0 ? Math.max(0, (volts / ohms) * 1000) : null;
      paths.push({ led: led.id, source, ohms, mA });
    }
    const mine = paths.filter((p) => p.led === led.id);
    const bare = mine.find((p) => p.ohms < MIN_SAFE_OHMS);
    if (bare) {
      const bypassed = mine.some((p) => p.ohms >= MIN_SAFE_OHMS) || c.parts.some((p) => p.kind === 'resistor' && nets.same(p.a, p.b));
      issues.push({ code: bypassed ? 'resistor-bypassed' : 'led-no-resistor', part: led.id, pin: bare.source.slice(4) });
    }
    if (mine.some((p) => supplyVolts(p.source) !== null)) issues.push({ code: 'led-always-on', part: led.id });
    else if (expectedPin && !mine.some((p) => p.source === `uno.${expectedPin}`)) {
      issues.push({ code: 'wrong-pin', part: led.id, pin: mine[0].source.slice(4), expectedPin });
    }
  }
  return { issues, paths };
}

/** Errores con los que no se debe dar corriente al circuito. */
export const isDangerous = (i: Issue) => i.code === 'short' || i.code === 'led-no-resistor' || i.code === 'resistor-bypassed';
