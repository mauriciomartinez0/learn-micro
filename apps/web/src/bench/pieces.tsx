import { memo } from 'react';
import type { Part, Point } from '@learn-micro/core-circuit';
import { ProtoArt, UnoArt } from '../art/art';
import type { BenchWire } from '../lib/progress';
import { HEADER_BOTTOM, HEADER_TOP, HOLES, PINS, isFlipped, spot } from './points';

const LABEL: Record<string, string> = { 1: 'TX 1', 0: 'RX 0', 11: '~11', 10: '~10', 9: '~9', 6: '~6', 5: '~5', 3: '~3' };
const pinLabel = (id: Point) => { const n = id.slice(4).replace(/^GND\d$/, 'GND'); return LABEL[n] ?? n; };

export const Protoboard = memo(() => (
  <g>
    <ProtoArt />
    <g className="proto-label">
      {[1, 5, 10, 15].map((c) => <text key={c} x={spot(`bb.a${c}`).x} y={85} textAnchor="middle">{c}</text>)}
      {HOLES.filter((h) => /[a-j]1$/.test(h.id) && !/11$/.test(h.id)).map((h) => <text key={h.id} x={220} y={h.y + 3} textAnchor="middle">{h.id[3]}</text>)}
    </g>
  </g>
));

export const Uno = memo(({ on, tx, rx }: { on: boolean; tx: boolean; rx: boolean }) => (
  <g>
    <UnoArt />
    <g className="pin-label">
      {PINS.map((p) => (p.y === HEADER_TOP
        ? <text key={p.id} transform={`translate(${p.x + 3} 368) rotate(-90)`} textAnchor="end">{pinLabel(p.id)}</text>
        : <text key={p.id} transform={`translate(${p.x + 3} ${HEADER_BOTTOM - 10}) rotate(-90)`}>{pinLabel(p.id)}</text>))}
    </g>
    <text x={401} y={451} className="board-name">UNO</text>
    <g className="led-label">
      <rect x={336} y={398.4} width={9} height={6} fill={on ? '#ffc928' : '#e7ecee'} /><text x={347.6} y={404}>L</text>
      <rect x={336.6} y={425.5} width={8} height={5} fill={tx ? '#ffc928' : '#e7ecee'} /><text x={347.6} y={431}>TX</text>
      <rect x={336.6} y={439.5} width={8} height={5} fill={rx ? '#ffc928' : '#e7ecee'} /><text x={347.6} y={445}>RX</text>
      <rect x={506} y={428.3} width={8} height={5} fill="#9adb6a" /><text x={517} y={434}>ON</text>
    </g>
  </g>
));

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
  return (
    <g transform={`translate(${(a.x + b.x) / 2} ${a.y})`}>
      <path d={`M${(a.x - b.x) / 2} 0H${(b.x - a.x) / 2}`} stroke="#8d989c" strokeWidth={2.5} />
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
  const w = Math.abs(a.x - b.x);
  return part.kind === 'led' ? { x: x - 13, y: a.y - 82, w: w + 26, h: 86 } : { x: x - 4, y: a.y - 9, w: w + 8, h: 18 };
}

const SIGNALS = ['--cable-senal-1', '--cable-senal-2', '--cable-senal-3', '--cable-senal-4', '--cable-senal-5'];
export const wireRole = (w: { from: Point; to: Point }) => {
  const ends = `${w.from} ${w.to}`;
  return ends.includes('uno.GND') ? 'gnd' : /uno\.(5V|3V3|IOREF)/.test(ends) ? 'vcc' : 'signal';
};
const LANES = [317, 309, 325, 293, 333];

type XY = { x: number; y: number };
export function wirePath(a: XY, b: XY, lane: number) {
  if (Math.abs(a.x - b.x) < 1) return `M${a.x} ${a.y}V${b.y}`;
  const [top, low] = a.y <= b.y ? [a, b] : [b, a];
  const level = low.y - top.y < 30;
  const mid = level ? low.y + 14 : top.y < 280 && low.y > 340 ? lane : (top.y + low.y) / 2;
  const dir = Math.sign(low.x - top.x);
  const after = level ? -1 : 1;
  const r = Math.min(10, Math.abs(low.x - top.x) / 2, Math.abs(mid - top.y), Math.abs(low.y - mid));
  return `M${top.x} ${top.y}V${mid - r}Q${top.x} ${mid} ${top.x + dir * r} ${mid}H${low.x - dir * r}Q${low.x} ${mid} ${low.x} ${mid + after * r}V${low.y}`;
}

export function WireView({ wire, tagged, selected }: { wire: BenchWire; tagged: boolean; selected: boolean }) {
  const a = spot(wire.from);
  const b = spot(wire.to);
  const role = wireRole(wire);
  const d = wirePath(a, b, role === 'gnd' ? 301 : LANES[wire.tone % LANES.length]);
  const color = role === 'gnd' ? 'var(--cable-gnd)' : role === 'vcc' ? 'var(--cable-vcc)' : `var(${SIGNALS[wire.tone % SIGNALS.length]})`;
  const pin = [a, b].find((s) => s.id.startsWith('uno.'));
  const hole = pin === a ? b : a;
  const text = pin && (role === 'gnd' ? '− GND' : role === 'vcc' ? `+ ${pinLabel(pin.id)}` : `S${wire.tone + 1} · ${/^\d/.test(pin.id.slice(4)) ? 'D' : ''}${pin.id.slice(4)}`);
  const w = (text?.length ?? 0) * 7.7 + 13;
  // GND a la izquierda y las señales a la derecha, para que no se monten.
  const tagX = !pin ? 0 : role === 'gnd' ? Math.min(hole.x, pin.x) - 21 - w : Math.max(hole.x + 11, pin.x + 22);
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
        <g transform={`translate(${tagX} 292)`} className="wire-tag">
          <rect width={w} height={22} rx={4} fill={color} stroke={role === 'gnd' ? '#fff' : '#10201c'} strokeWidth={1.5} />
          <text x={w / 2} y={15.5} textAnchor="middle" fill={role === 'signal' ? '#10201c' : '#fff'}>{text}</text>
        </g>
      )}
    </g>
  );
}
