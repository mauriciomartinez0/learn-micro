import { DRIVER_LEGS, isGiven, parsePin, pinName, terminals, type BoardId, type Driver, type LedColor, type Part, type Point } from '@learn-micro/core-circuit';
import type { XY } from '../lib/progress';

/** Posición de cada agujero y pin en el tapete. El protoboard no se mueve; la placa va debajo (Uno) o al lado (ESP32 y Pico). */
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
const UNO: Spot[] = [
  ...header(HEADER_TOP, 284.6, ['SCL', 'SDA', 'AREF', 'GND1', '13', '12', '11', '10', '9', '8']),
  ...header(HEADER_TOP, 433, ['7', '6', '5', '4', '3', '2', '1', '0']),
  ...header(HEADER_BOTTOM, 335, [null, 'IOREF', 'RESET', '3V3', '5V', 'GND2', 'GND3', 'VIN']),
  ...header(HEADER_BOTTOM, 461, ['A0', 'A1', 'A2', 'A3', 'A4', 'A5']),
];

/** La Pico: 20 pines por lado, numerados de arriba abajo por la izquierda y de abajo arriba por la derecha. */
export const PICO = { x: 552, y: 72, w: 116.2, h: 281.4, left: 561.1, right: 659.1 };
const PICO_LEFT = ['GP0', 'GP1', 'GND', 'GP2', 'GP3', 'GP4', 'GP5', 'GND', 'GP6', 'GP7', 'GP8', 'GP9', 'GND', 'GP10', 'GP11', 'GP12', 'GP13', 'GND', 'GP14', 'GP15'];
const PICO_RIGHT = ['VBUS', 'VSYS', 'GND', '3V3_EN', '3V3', 'VREF', 'GP28', 'AGND', 'GP27', 'GP26', 'RUN', 'GP22', 'GND', 'GP21', 'GP20', 'GP19', 'GP18', 'GND', 'GP17', 'GP16'];
const side = (x: number, pins: string[], number: (row: number) => number): Spot[] => pins.map((p, i) => ({
  id: `pico.${p === 'GND' ? `GND${number(i)}` : p}`, x, y: 79.7 + i * PITCH, name: `${p} (pin ${number(i)})`,
}));

/** El ESP32 DevKit V1 de 30 pines, a la izquierda del protoboard. */
export const ESP32 = { x: -68, y: 22, w: 154, h: 285.6, left: -61, right: 79 };
const ESP32_LEFT = ['EN', 'VP', 'VN', 'D34', 'D35', 'D32', 'D33', 'D25', 'D26', 'D27', 'D14', 'D12', 'D13', 'GND1', 'VIN'];
const ESP32_RIGHT = ['D23', 'D22', 'TX0', 'RX0', 'D21', 'D19', 'D18', 'D5', 'TX2', 'RX2', 'D4', 'D2', 'D15', 'GND2', '3V3'];
const devkit = (x: number, pins: string[]): Spot[] => pins.map((p, i) => ({
  id: `esp32.${p}`, x, y: 69.6 + i * PITCH, name: p === 'GND1' ? 'GND de la izquierda' : p === 'GND2' ? 'GND de la derecha' : `Pin ${p}`,
}));
/** Placas que van al lado del protoboard: sus dos columnas de pines y sus bordes. */
export const SIDE = { esp32: ESP32, pico: PICO };
export const sideOf = (p: Point) => { const b = parsePin(p)?.board; return b && b !== 'uno' ? SIDE[b] : null; };

export const PINS: Record<BoardId, Spot[]> = {
  uno: UNO,
  esp32: [...devkit(ESP32.left, ESP32_LEFT), ...devkit(ESP32.right, ESP32_RIGHT)],
  pico: [...side(PICO.left, PICO_LEFT, (i) => i + 1), ...side(PICO.right, PICO_RIGHT, (i) => 40 - i)],
};
/** Todo lo que se puede conectar en un tapete con esa placa. */
export const SPOTS: Record<BoardId, Spot[]> = { uno: [...HOLES, ...PINS.uno], esp32: [...HOLES, ...PINS.esp32], pico: [...HOLES, ...PINS.pico] };
/** El controlador de motores, a la derecha del protoboard. A escala: mide 43 mm por lado. */
export const DRIVER = { x: 506, y: 30, w: 237, h: 237 };
/** Sus pines, desde su esquina: GND es un borne de tornillo; las órdenes van en una fila, entre los dos puentes. */
export const DRIVER_AT = { gnd: 68, ena: 134, in1: 148, enb: 204, y: 217 };
const DRIVER_PINS: Spot[] = DRIVER_LEGS.map((leg, i) => ({
  id: `l298n.${leg}`, x: DRIVER.x + (i ? DRIVER_AT.in1 + (i - 1) * PITCH : DRIVER_AT.gnd), y: DRIVER.y + DRIVER_AT.y, name: `${leg} del controlador`,
}));
export const onDriver = (p: Point) => p.startsWith('l298n.');
/** Todo lo que se puede conectar con lo que hay en el tapete. */
export const spotsOf = (board: BoardId, parts: Part[]) => (parts.some(isGiven) ? [...SPOTS[board], ...DRIVER_PINS] : SPOTS[board]);
const byId = new Map([...HOLES, ...DRIVER_PINS, ...Object.values(PINS).flat()].map((s) => [s.id, s]));
export const spot = (p: Point) => byId.get(p)!;
export const isPoint = (p: unknown): p is Point => typeof p === 'string' && byId.has(p);

const LABEL: Record<string, string> = { 1: 'TX 1', 0: 'RX 0', 11: '~11', 10: '~10', 9: '~9', 6: '~6', 5: '~5', 3: '~3' };
/** El nombre impreso junto al pin. */
export const pinLabel = (p: Point) => { const n = pinName(p); return parsePin(p)?.board === 'uno' ? LABEL[n] ?? n : n; };
/** El pin de una regleta que queda junto a un punto. */
export function pinAt(board: BoardId, x: number, y: number) {
  if (board === 'uno') return nearest(x, y < 480 ? HEADER_TOP : HEADER_BOTTOM, 7.5, PINS.uno);
  const { left, right } = SIDE[board];
  return nearest(x < (left + right) / 2 ? left : right, y, 7.5, PINS[board]);
}

export function nearest(x: number, y: number, within: number, among: Spot[]): Spot | null {
  let best: Spot | null = null;
  let bestD = within;
  for (const s of among) {
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= bestD) { best = s; bestD = d; }
  }
  return best;
}

/** Punto más cercano en una dirección, para moverse con las flechas. */
export function neighbor(from: Point, dx: number, dy: number, among: Spot[]): Point {
  const a = spot(from);
  let best = a;
  let score = Infinity;
  for (const s of among) {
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
/** Lo que el estudiante pone, mueve y quita. */
export type Loose = Exclude<Part, Driver>;
/** Lo que se toma del cajón. En las lecciones con varios colores, cada LED es una pieza distinta. */
export type Tool = Loose['kind'] | `led-${LedColor}` | `resistor-${(typeof MORE_OHMS)[number]}`;
/** Resistencias que hay además de la de 220 Ω. */
export const MORE_OHMS = [1000, 2000] as const;
export const toolKind = (t: Tool) => t.split('-')[0] as Loose['kind'];
export const toolOf = (p: Loose): Tool => {
  if (p.kind === 'led' && p.color) return `led-${p.color}`;
  const ohms = p.kind === 'resistor' && MORE_OHMS.find((o) => o === p.ohms);
  return ohms ? `resistor-${ohms}` : p.kind;
};
/** Cómo se ponen las piezas nuevas: el LED con la pata larga a la izquierda, la resistencia de pie sobre el canal. */
export type Pose = { flipped: boolean; upright: boolean };
/** Piezas de forma fija: cuántas columnas ocupan a la derecha de su primera pata. */
const REACH = { button: 2, pot: 2, sonar: 3, servo: 2, dht: 3, line: 3, buzzer: 3 };
export type Rigid = Extract<Part, { at: Point }>;
export const isRigid = (p: Part): p is Rigid => p.kind in REACH;
/** De estas solo caben tantas por circuito. */
export const LIMIT: Partial<Record<Part['kind'], { most: number; text: string }>> = {
  sonar: { most: 1, text: 'Solo cabe un HC-SR04.' }, dht: { most: 1, text: 'Solo cabe un DHT11.' }, line: { most: 2, text: 'Solo caben dos sensores de línea.' }, driver: { most: 1, text: '' },
};

/** Dónde queda el cuerpo de un servo recién puesto: al lado libre del protoboard. */
const SERVO_HOME: Record<BoardId, XY> = { uno: { x: 552, y: 212 }, esp32: { x: 552, y: 212 }, pico: { x: 134, y: 212 } };
/** Hasta dónde se puede llevar el cuerpo de un servo. */
const MAT = { x: [-220, 820], y: [-40, 700] } as const;
const within = (v: number, [a, b]: readonly [number, number]) => Math.min(b, Math.max(a, v));
export const onMat = ({ x, y }: XY): XY => ({ x: Math.round(within(x, MAT.x)), y: Math.round(within(y, MAT.y)) });

const ROW_NAMES = 'abcdefghij';
const cell = (p: Point) => { const m = /^bb\.([a-j])(\d+)$/.exec(p); return m && { row: ROW_NAMES.indexOf(m[1]), col: Number(m[2]) }; };
const hole = (row: number, col: number) => `bb.${ROW_NAMES[row]}${col}`;
/** El botón siempre va montado sobre el canal: sus patas de arriba, en la fila e. */
const BUTTON_ROW = ROW_NAMES.indexOf('e');
const rigidAt = (kind: Rigid['kind'], row: number, col: number) => hole(kind === 'button' ? BUTTON_ROW : row, Math.min(COLS - REACH[kind], Math.max(1, col)));
/** ¿Está en un sitio donde cabe? */
export const fits = (p: Rigid) => { const c = cell(p.at); return !!c && rigidAt(p.kind, c.row, c.col) === p.at; };

/** Una resistencia de pie va de una mitad a la otra: en vertical, dentro de la misma columna, no serviría de nada. */
const CROSS = 3;
const upright = (id: string, row: number, col: number, ohms: number): Part => { const r = Math.min(4, Math.max(2, row)); return { id, kind: 'resistor', a: hole(r, col), b: hole(r + CROSS, col), ohms }; };

/** Coloca una pieza con su primera pata en `at` (en el LED, la larga). La ajusta si se sale del protoboard. */
export function place(tool: Tool, at: Point, id: string, board: BoardId, pose: Pose): Part | null {
  const c = cell(at);
  if (!c) return null;
  const kind = toolKind(tool);
  const { flipped } = pose;
  const ohms = Number(tool.split('-')[1]) || 220;
  if (kind === 'resistor' && pose.upright) return upright(id, c.row, c.col, ohms);
  if (kind === 'led' || kind === 'resistor') {
    const span = kind === 'resistor' ? RESISTOR_SPAN : flipped ? 1 : -1;
    const col = Math.min(COLS - Math.max(0, span), Math.max(1 - Math.min(0, span), c.col));
    const [first, second] = [hole(c.row, col), hole(c.row, col + span)];
    const color = tool.slice(4) as LedColor | '';
    return kind === 'led' ? { id, kind, anode: first, cathode: second, ...(color && { color }) } : { id, kind, a: first, b: second, ohms };
  }
  const where = rigidAt(kind, c.row, c.col);
  if (kind === 'servo') return { id, kind, at: where, ...SERVO_HOME[board] };
  return kind === 'pot' ? { id, kind, at: where, ohms: 10_000 } : { id, kind, at: where };
}
export const firstLeg = (p: Part) => terminals(p)[0];
const isUpright = (p: Part) => p.kind === 'resistor' && spot(p.a).x === spot(p.b).x;
/** Cómo pone las piezas esta lección. */
export const poseOf = (parts: Part[]): Pose => ({ flipped: parts.some(isFlipped), upright: parts.some(isUpright) });
/** Gira la pieza: el LED cambia de lado, la resistencia se acuesta o se pone de pie sobre el canal. */
export function turned(p: Part, board: BoardId): Part {
  if (p.kind === 'led') return { ...p, anode: p.cathode, cathode: p.anode };
  if (p.kind !== 'resistor') return p;
  return { ...place('resistor', p.a, p.id, board, { flipped: false, upright: !isUpright(p) }), ohms: p.ohms } as Part;
}
export const isFlipped = (p: Part) => p.kind === 'led' && spot(p.anode).x < spot(p.cathode).x;

/** Lleva la primera pata a otro agujero sin cambiar la forma de la pieza, y la mantiene dentro del protoboard. */
export function movePart(part: Part, to: Point): Part {
  const goal = cell(to)!;
  if (isGiven(part)) return part;
  if (isRigid(part)) return { ...part, at: rigidAt(part.kind, goal.row, goal.col) };
  const [a, b] = terminals(part).map((t) => cell(t)!);
  const dr = b.row - a.row;
  const dc = b.col - a.col;
  const row = Math.min(9 - Math.max(0, dr), Math.max(-Math.min(0, dr), goal.row));
  const col = Math.min(COLS - Math.max(0, dc), Math.max(1 - Math.min(0, dc), goal.col));
  return part.kind === 'led'
    ? { ...part, anode: hole(row, col), cathode: hole(row + dr, col + dc) }
    : { ...part, a: hole(row, col), b: hole(row + dr, col + dc) };
}

/** Cuerpo del potenciómetro, igual en 2D y 3D: va detrás de sus patas. */
export const POT = { size: 50, gap: 12, knob: 18.6 };
export const knobAt = (p: Extract<Part, { kind: 'pot' }>): XY => { const [, mid] = terminals(p).map(spot); return { x: mid.x, y: mid.y - POT.gap - POT.size / 2 }; };
/** La perilla gira 270 grados: de abajo a la izquierda, pasando por arriba, hasta abajo a la derecha. */
export const SWEEP = 270;
/** Posición de la perilla, de 0 a 1, cuando se lleva hacia ese punto. No salta de un tope al otro. */
export function turnAt(p: Extract<Part, { kind: 'pot' }>, to: XY, now: number) {
  const c = knobAt(p);
  if (Math.hypot(to.x - c.x, to.y - c.y) < 3) return now;
  const angle = (Math.atan2(to.x - c.x, c.y - to.y) * 180) / Math.PI;
  const turn = Math.round(Math.min(1, Math.max(0, angle / SWEEP + 0.5)) * 100) / 100;
  return Math.abs(turn - now) > 0.6 ? Math.round(now) : turn;
}
/** Largo de la resistencia entre patas: ni más corta que su cuerpo ni más larga que sus alambres. */
export const fitsResistor = (a: Point, b: Point) => {
  const d = Math.hypot(spot(a).x - spot(b).x, spot(a).y - spot(b).y);
  return d >= 3 * PITCH && d <= 9 * PITCH;
};
/** Mueve la pieza un agujero. */
export function nudge(part: Part, dx: number, dy: number): Part {
  const c = cell(firstLeg(part))!;
  const row = Math.min(9, Math.max(0, c.row + dy));
  const col = Math.min(COLS, Math.max(1, c.col + dx));
  return movePart(part, `bb.${ROW_NAMES[row]}${col}`);
}
