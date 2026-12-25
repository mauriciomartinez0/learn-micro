import { terminals, type Part, type Point } from '@learn-micro/core-circuit';

/** Posición de cada agujero y pin en el tapete (704x680, como en Penpot). */
export type Spot = { id: Point; x: number; y: number; name: string };
export const PITCH = 14;
export const COLS = 17;
const ROWS: Record<string, number> = { a: 93, b: 107, c: 121, d: 135, e: 149, f: 191, g: 205, h: 219, i: 233, j: 247 };
export const HEADER_TOP = 358;
export const HEADER_BOTTOM = 624;

const header = (y: number, x0: number, pins: (string | null)[]): Spot[] =>
  pins.flatMap((p, i) => (p ? [{ id: `uno.${p}`, x: x0 + i * PITCH, y, name: `Pin ${p.replace(/^GND\d$/, 'GND')}` }] : []));

export const HOLES: Spot[] = Object.entries(ROWS).flatMap(([row, y]) =>
  Array.from({ length: COLS }, (_, i) => ({ id: `bb.${row}${i + 1}`, x: 233 + i * PITCH, y, name: `Columna ${i + 1}, fila ${row}` })));
export const PINS: Spot[] = [
  ...header(HEADER_TOP, 284.6, ['SCL', 'SDA', 'AREF', 'GND1', '13', '12', '11', '10', '9', '8']),
  ...header(HEADER_TOP, 433, ['7', '6', '5', '4', '3', '2', '1', '0']),
  ...header(HEADER_BOTTOM, 335, [null, 'IOREF', 'RESET', '3V3', '5V', 'GND2', 'GND3', 'VIN']),
  ...header(HEADER_BOTTOM, 461, ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']),
];
export const SPOTS = [...HOLES, ...PINS];
const byId = new Map(SPOTS.map((s) => [s.id, s]));
export const spot = (p: Point) => byId.get(p)!;
export const isPoint = (p: unknown): p is Point => typeof p === 'string' && byId.has(p);

export function nearest(x: number, y: number, within: number, among = SPOTS): Spot | null {
  let best: Spot | null = null;
  let bestD = within;
  for (const s of among) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= bestD) { best = s; bestD = d; }
  }
  return best;
}

/** Punto más cercano en una dirección, para moverse con las flechas. */
export function neighbor(from: Point, dx: number, dy: number): Point {
  const a = spot(from);
  let best = a;
  let score = Infinity;
  for (const s of SPOTS) {
    const along = (s.x - a.x) * dx + (s.y - a.y) * dy;
    const off = Math.abs((s.x - a.x) * dy) + Math.abs((s.y - a.y) * dx);
    // En horizontal no se sale de la fila.
    if (along < 1 || (dx !== 0 && off > 5)) continue;
    const v = along + off * 3;
    if (v < score) { best = s; score = v; }
  }
  return best.id;
}

const RESISTOR_SPAN = 5;
export type Tool = 'led' | 'resistor';

/** Coloca una pieza con su primera pata en `at` (en el LED, la larga). La ajusta si se sale del protoboard. */
export function place(kind: Tool, at: Point, id: string, flipped = false): Part | null {
  const m = /^bb\.([a-j])(\d+)$/.exec(at);
  if (!m) return null;
  const span = kind === 'led' ? (flipped ? 1 : -1) : RESISTOR_SPAN;
  const col = Math.min(COLS - Math.max(0, span), Math.max(1 - Math.min(0, span), Number(m[2])));
  const hole = (c: number) => `bb.${m[1]}${c}`;
  return kind === 'led'
    ? { id, kind, anode: hole(col), cathode: hole(col + span) }
    : { id, kind, a: hole(col), b: hole(col + span), ohms: 220 };
}
export const firstLeg = (p: Part) => (p.kind === 'led' ? p.anode : p.a);
export const isFlipped = (p: Part) => p.kind === 'led' && spot(p.anode).x < spot(p.cathode).x;

const ROW_NAMES = 'abcdefghij';
const cell = (p: Point) => { const m = /^bb\.([a-j])(\d+)$/.exec(p)!; return { row: ROW_NAMES.indexOf(m[1]), col: Number(m[2]) }; };

/** Lleva la primera pata a otro agujero sin cambiar la forma de la pieza, y la mantiene dentro del protoboard. */
export function movePart(part: Part, to: Point): Part {
  const [a, b] = terminals(part).map(cell);
  const dr = b.row - a.row;
  const dc = b.col - a.col;
  const goal = cell(to);
  const row = Math.min(9 - Math.max(0, dr), Math.max(-Math.min(0, dr), goal.row));
  const col = Math.min(COLS - Math.max(0, dc), Math.max(1 - Math.min(0, dc), goal.col));
  const hole = (r: number, c: number) => `bb.${ROW_NAMES[r]}${c}`;
  return part.kind === 'led'
    ? { ...part, anode: hole(row, col), cathode: hole(row + dr, col + dc) }
    : { ...part, a: hole(row, col), b: hole(row + dr, col + dc) };
}
/** Largo de la resistencia entre patas: ni más corta que su cuerpo ni más larga que sus alambres. */
export const fitsResistor = (a: Point, b: Point) => {
  const d = Math.hypot(spot(a).x - spot(b).x, spot(a).y - spot(b).y);
  return d >= 3 * PITCH && d <= 9 * PITCH;
};
/** Mueve la pieza un agujero. */
export function nudge(part: Part, dx: number, dy: number): Part {
  const c = cell(firstLeg(part));
  const row = Math.min(9, Math.max(0, c.row + dy));
  const col = Math.min(COLS, Math.max(1, c.col + dx));
  return movePart(part, `bb.${ROW_NAMES[row]}${col}`);
}
