import { memo } from 'react';
import { isGround, parsePin, supplyVolts, type BoardId, type Part, type Point } from '@learn-micro/core-circuit';
import { Esp32BoardArt, PicoArt, ProtoArt, UnoArt } from '../art/art';
import type { BenchWire, XY } from '../lib/progress';
import { ESP32, HEADER_BOTTOM, HEADER_TOP, HOLES, PICO, PINS, SIDE, isFlipped, pinLabel, sideOf, spot, type Spot } from './points';

export const Protoboard = memo(() => (
  <g>
    <ProtoArt />
    <g className="proto-label">
      {[1, 5, 10, 15].map((c) => <text key={c} x={spot(`bb.a${c}`).x} y={85} textAnchor="middle">{c}</text>)}
      {HOLES.filter((h) => /[a-j]1$/.test(h.id) && !/11$/.test(h.id)).map((h) => <text key={h.id} x={220} y={h.y + 3} textAnchor="middle">{h.id[3]}</text>)}
    </g>
  </g>
));

type BoardProps = { on: boolean; tx: boolean };
const Uno = memo(({ on, tx }: BoardProps) => (
  <g>
    <UnoArt />
    <g className="pin-label">
      {PINS.uno.map((p) => (p.y === HEADER_TOP
        ? <text key={p.id} transform={`translate(${p.x + 3} 368) rotate(-90)`} textAnchor="end">{pinLabel(p.id)}</text>
        : <text key={p.id} transform={`translate(${p.x + 3} ${HEADER_BOTTOM - 10}) rotate(-90)`}>{pinLabel(p.id)}</text>))}
    </g>
    <text x={401} y={451} className="board-name">UNO</text>
    <g className="led-label">
      <rect x={336} y={398.4} width={9} height={6} fill={on ? '#ffc928' : '#e7ecee'} /><text x={347.6} y={404}>L</text>
      <rect x={336.6} y={425.5} width={8} height={5} fill={tx ? '#ffc928' : '#e7ecee'} /><text x={347.6} y={431}>TX</text>
      <rect x={336.6} y={439.5} width={8} height={5} fill="#e7ecee" /><text x={347.6} y={445}>RX</text>
      <rect x={506} y={428.3} width={8} height={5} fill="#9adb6a" /><text x={517} y={434}>ON</text>
    </g>
  </g>
));

/** Los nombres van a los lados de la placa: a la izquierda terminan junto a ella y a la derecha empiezan. */
const beside = (s: Spot) => { const b = sideOf(s.id)!; return s.x === b.left ? { x: b.x - 6, end: true } : { x: b.x + b.w + 6, end: false }; };
const SideLabels = ({ board }: { board: keyof typeof SIDE }) => (
  <g className="pin-label side">
    {PINS[board].map((p) => { const { x, end } = beside(p); return <text key={p.id} x={x} y={p.y + 3.8} textAnchor={end ? 'end' : undefined}>{pinLabel(p.id)}</text>; })}
  </g>
);
const Pico = memo(({ on }: BoardProps) => (
  <g>
    <PicoArt />
    <rect x={576.5} y={87.4} width={7.7} height={5.6} fill={on ? '#c8ff7a' : '#5d8a43'} />
    {on && <circle cx={580.4} cy={90.2} r={10} fill="#c8ff7a" opacity={0.35} />}
    <SideLabels board="pico" />
  </g>
));
/** El LED rojo indica que hay corriente; el azul está unido a D2. */
const Esp32 = memo(({ on }: BoardProps) => (
  <g>
    <Esp32BoardArt />
    <rect x={-31.6} y={190} width={9.8} height={7} fill="#ff6b5e" />
    <rect x={38.4} y={190} width={9.8} height={7} fill={on ? '#8fd0ff' : '#2d5f86'} />
    {on && <circle cx={43.3} cy={193.5} r={12} fill="#4fb3ff" opacity={0.4} />}
    <SideLabels board="esp32" />
  </g>
));
export const BoardView: Record<BoardId, React.ComponentType<BoardProps>> = { uno: Uno, esp32: Esp32, pico: Pico };

/** Con la placa al lado, los cables pasan sobre los nombres: el del pin conectado se repite encima, con fondo. */
export function PinTags({ wires }: { wires: BenchWire[] }) {
  const pins = [...new Set(wires.flatMap((w) => [w.from, w.to]))].filter(sideOf);
  return (
    <g className="pin-label side" pointerEvents="none">
      {pins.map((id) => {
        const s = spot(id);
        const { x, end } = beside(s);
        const w = pinLabel(id).length * 6.75 + 6;
        return <g key={id}><rect x={end ? x - w + 3 : x - 3} y={s.y - 7} width={w} height={14} rx={2} fill="#10201c" /><text x={x} y={s.y + 3.8} textAnchor={end ? 'end' : undefined}>{pinLabel(id)}</text></g>;
      })}
    </g>
  );
}

function Led({ part, lit }: { part: Extract<Part, { kind: 'led' }>; lit: boolean }) {
  const a = spot(part.anode);
  const k = spot(part.cathode);
  const x = (a.x + k.x) / 2;
  const plus = isFlipped(part) ? -1 : 1;
  return (
    <g transform={`translate(${x} ${a.y})`}>
      {lit && <><circle cy={-63} r={52} fill="#ff4d42" opacity={0.22} /><circle cy={-63} r={34} fill="#ff8a80" opacity={0.4} /></>}
      <path d="M-7 -37V0M7 -37V0" stroke="#8d989c" strokeWidth={2.5} />
      <text x={plus * 15} y={-20} textAnchor="middle" className="led-plus">+</text>
      <path d="M-15 -64A15 15 0 0 1 15 -64V-38H-15Z" fill={lit ? '#ff3b30' : '#c6403a'} />
      <rect x={-19} y={-41} width={38} height={8} rx={2} fill={lit ? '#ff3b30' : '#c6403a'} />
      <rect x={-19} y={-36} width={38} height={4} rx={2} opacity={0.25} />
      <rect x={-9} y={-71} width={4} height={14} rx={2} fill="#fff" opacity={0.7} />
    </g>
  );
}
function Resistor({ part }: { part: Extract<Part, { kind: 'resistor' }> }) {
  const a = spot(part.a);
  const b = spot(part.b);
  const half = Math.hypot(b.x - a.x, b.y - a.y) / 2;
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${angle})`}>
      <path d={`M${-half} 0H${half}`} stroke="#8d989c" strokeWidth={2.5} />
      <rect x={-20} y={-6} width={40} height={12} rx={5} fill="#e5cfa0" />
      <rect x={-15} y={-6} width={4} height={12} fill="#d32f2f" />
      <rect x={-7} y={-6} width={4} height={12} fill="#d32f2f" />
      <rect x={1} y={-6} width={4} height={12} fill="#7a4a21" />
      <rect x={10} y={-6} width={4} height={12} fill="#cfa53a" />
    </g>
  );
}
export const PartView = ({ part, lit = false }: { part: Part; lit?: boolean }) =>
  (part.kind === 'led' ? <Led part={part} lit={lit} /> : <Resistor part={part} />);

/** Caja de la pieza en el tapete, para seleccionar y colocar avisos. */
export function partBox(part: Part) {
  const [a, b] = part.kind === 'led' ? [spot(part.anode), spot(part.cathode)] : [spot(part.a), spot(part.b)];
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const w = Math.abs(a.x - b.x);
  const h = Math.abs(a.y - b.y);
  return part.kind === 'led' ? { x: x - 13, y: a.y - 82, w: w + 26, h: 86 } : { x: x - 6, y: y - 9, w: w + 12, h: h + 18 };
}

const SIGNALS = ['--cable-senal-1', '--cable-senal-2', '--cable-senal-3', '--cable-senal-4', '--cable-senal-5'];
export const wireRole = (w: { from: Point; to: Point }) => {
  const ends = [w.from, w.to];
  return ends.some(isGround) ? 'gnd' : ends.some((p) => supplyVolts(p) !== null) ? 'vcc' : 'signal';
};
const LANES = [317, 309, 325, 293, 333];

/** Por dónde pasan los cables de cada placa: entre ella y el protoboard, por fuera, por debajo de la placa y del protoboard. */
const PATHS = {
  esp32: { near: ESP32.right, gap: [180, 187, 194, 201, 173, 166], beyond: -108, out: -8, below: 330, under: 304, above: 12 },
  pico: { near: PICO.left, gap: [484, 491, 498, 505, 512, 519], beyond: 722, out: 8, below: PICO.y + PICO.h + 19, under: 282, above: 60 },
};
/** Con la placa al lado: un cable sale del agujero hacia arriba o abajo y entra al pin de costado, sin cruzar la placa. */
function sideBends(a: Spot, b: Spot, n: number): XY[] {
  const isPin = (s: Spot) => !!parsePin(s.id);
  const path = PATHS[parsePin((isPin(a) ? a : b).id)!.board as keyof typeof PATHS];
  const below = path.below + n * 7;
  const lane = (pin: Spot) => (pin.x === path.near ? path.gap[n] : path.beyond + n * path.out);
  if (isPin(a) && isPin(b)) {
    return a.x === b.x ? [{ x: lane(a), y: a.y }, { x: lane(a), y: b.y }]
      : [{ x: lane(a), y: a.y }, { x: lane(a), y: below }, { x: lane(b), y: below }, { x: lane(b), y: b.y }];
  }
  const [hole, pin] = isPin(a) ? [b, a] : [a, b];
  const up = hole.y < 160;
  const near = pin.x === path.near;
  const y = up ? (near ? 60 : path.above) - n * 7 : near ? path.under + n * 7 : below;
  // Si el pin queda por encima o por debajo del protoboard, basta con un doblez.
  const direct = near && (up || hole.y < 200 ? pin.y < 72 : pin.y > 282);
  const bends = direct ? [{ x: hole.x, y: pin.y }] : [{ x: hole.x, y }, { x: lane(pin), y }, { x: lane(pin), y: pin.y }];
  return hole === a ? bends : bends.reverse();
}
/** Recorrido automático: baja, cruza por su carril y vuelve a bajar. */
function autoBends(a: XY, b: XY, lane: number): XY[] {
  if (Math.abs(a.x - b.x) < 1) return [];
  const [top, low] = a.y <= b.y ? [a, b] : [b, a];
  const mid = low.y - top.y < 30 ? low.y + 14 : top.y < 280 && low.y > 340 ? lane : (top.y + low.y) / 2;
  return [{ x: a.x, y: mid }, { x: b.x, y: mid }];
}
/** Línea por los puntos dados, con las esquinas redondeadas. */
export function roundPath(points: XY[]) {
  const p = points.filter((q, i) => i === 0 || Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y) > 0.5);
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const toward = (q: XY, r: number) => { const l = Math.hypot(q.x - p[i].x, q.y - p[i].y); return `${p[i].x + ((q.x - p[i].x) * r) / l} ${p[i].y + ((q.y - p[i].y) * r) / l}`; };
    const r = Math.min(10, ...[p[i - 1], p[i + 1]].map((q) => Math.hypot(q.x - p[i].x, q.y - p[i].y) / 2));
    d += `L${toward(p[i - 1], r)}Q${p[i].x} ${p[i].y} ${toward(p[i + 1], r)}`;
  }
  return `${d}L${p[p.length - 1].x} ${p[p.length - 1].y}`;
}
/** El cable que se está llevando, desde un punto fijo hasta el puntero. */
export const pendingPath = (board: BoardId, from: Spot, to: XY) => {
  if (board !== 'uno') return roundPath([from, parsePin(from.id) ? { x: to.x, y: from.y } : { x: from.x, y: to.y }, to]);
  return roundPath([from, ...autoBends(from, to, 309), to]);
};

/** Todos los puntos del cable, de `from` a `to`. */
export function wirePoints(w: BenchWire): XY[] {
  const a = spot(w.from);
  const b = spot(w.to);
  const role = wireRole(w);
  const auto = () => ([a, b].some((s) => sideOf(s.id))
    ? sideBends(a, b, role === 'gnd' ? 0 : role === 'vcc' ? 1 : 2 + (w.tone % 4))
    : autoBends(a, b, role === 'gnd' ? 301 : LANES[w.tone % LANES.length]));
  return [a, ...(w.bends ?? auto()), b].map(({ x, y }) => ({ x, y }));
}
function toSegment(p: XY, a: XY, b: XY) {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l2 ? Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
}
/** Tramo del cable más cercano a un punto. */
export function segmentAt(points: XY[], p: XY) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < points.length - 1; i++) { const d = toSegment(p, points[i], points[i + 1]); if (d < bestD) { best = i; bestD = d; } }
  return best;
}
/** Un doblez se alinea con sus vecinos o con la cuadrícula, para que el cable quede recto. */
export function snapBend(p: XY, before: XY, after: XY): XY {
  const axis = (v: number, ...marks: number[]) => marks.find((m) => Math.abs(m - v) < 6) ?? Math.round(v / 7) * 7;
  return { x: axis(p.x, before.x, after.x), y: axis(p.y, before.y, after.y) };
}
/** Quita los dobleces que ya no doblan nada. */
export const tidyBends = (points: XY[]) => points.slice(1, -1).filter((p, i) => toSegment(p, points[i], points[i + 2]) > 3);

/** Centro del tramo horizontal más largo. */
function longestRun(points: XY[]): XY {
  let best = points[0];
  let length = -1;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const l = Math.abs(a.x - b.x) - 3 * Math.abs(a.y - b.y);
    if (l > length) { length = l; best = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  }
  return best;
}

export function WireView({ wire, tagged, selected }: { wire: BenchWire; tagged: boolean; selected: boolean }) {
  const a = spot(wire.from);
  const b = spot(wire.to);
  const role = wireRole(wire);
  const points = wirePoints(wire);
  const d = roundPath(points);
  const color = role === 'gnd' ? 'var(--cable-gnd)' : role === 'vcc' ? 'var(--cable-vcc)' : `var(${SIGNALS[wire.tone % SIGNALS.length]})`;
  const pin = [a, b].find((s) => parsePin(s.id));
  const hole = pin === a ? b : a;
  const text = pin && (role === 'gnd' ? '− GND' : role === 'vcc' ? `+ ${pinLabel(pin.id)}` : `S${wire.tone + 1} · ${/^\d/.test(parsePin(pin.id)!.pin) ? 'D' : ''}${parsePin(pin.id)!.pin}`);
  const w = (text?.length ?? 0) * 7.7 + 13;
  // GND a la izquierda y las señales a la derecha, para que no se monten.
  // Si el cable está doblado, la etiqueta va junto a su punto más saliente.
  const far = points.reduce((m, p) => ((role === 'gnd' ? p.x < m.x : p.x > m.x) ? p : m));
  // Con la placa al lado, va junto al tramo horizontal más largo: GND encima y las señales debajo.
  const run = pin && sideOf(pin.id) ? longestRun(points) : null;
  const tagY = run ? run.y + (role === 'gnd' ? -33 : 11) : wire.bends?.length ? far.y - 11 : 292;
  const tagX = !pin ? 0 : run ? run.x - w / 2 : wire.bends?.length ? far.x + (role === 'gnd' ? -11 - w : 11) : role === 'gnd' ? Math.min(hole.x, pin.x) - 21 - w : Math.max(hole.x + 11, pin.x + 22);
  return (
    <g>
      {selected && <path d={d} fill="none" stroke="var(--accion)" strokeWidth={14} strokeLinecap="round" opacity={0.55} />}
      <path d={d} fill="none" stroke={role === 'gnd' ? '#fff' : '#10201c'} strokeWidth={8} strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
      {role === 'gnd' && <path d={d} fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" strokeDasharray="6 6" />}
      {[a, b].map((s) => (
        <g key={s.id}><rect x={s.x - 4} y={s.y - 4} width={8} height={8} rx={1.5} fill="#10201c" /><rect x={s.x - 1.5} y={s.y - 1.5} width={3} height={3} fill="#e0b64a" /></g>
      ))}
      <path d={d} fill="none" stroke="transparent" strokeWidth={16} />
      {pin && tagged && (
        <g transform={`translate(${tagX} ${tagY})`} className="wire-tag">
          <rect width={w} height={22} rx={4} fill={color} stroke={role === 'gnd' ? '#fff' : '#10201c'} strokeWidth={1.5} />
          <text x={w / 2} y={15.5} textAnchor="middle" fill={role === 'signal' ? '#10201c' : '#fff'}>{text}</text>
        </g>
      )}
    </g>
  );
}
