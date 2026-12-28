import { useId, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { BEAM, BOX, CAR, LINE, SQUARE, stripeOf, type CarPose, type Track, type TrackPoint } from '@learn-micro/core-circuit';
import { CarArt } from '../art/art';

export type TrackProps = {
  track: Track; car: CarPose; trail: TrackPoint[]; running: boolean;
  /** Cuántas marcas lleva, contando la meta. Con cajas, cuántas veces ha esquivado. Con línea, qué parte ha recorrido, en %. */
  passed: number;
  /** Se alejó de la línea. */
  lost: boolean;
  /** Dónde están ahora las cajas. */
  boxes: TrackPoint[];
  onBox: (i: number, to: TrackPoint) => void;
};
/** Aire alrededor de la pista, en centímetros. */
const EDGE = 4;
/** Lo que se mueve una caja con cada flecha. */
const NUDGE = 5;
/** Veces que hay que esquivar. */
export const DODGES = 3;

/** Dónde está el carro, para quien no ve la pista. */
export const spoken = ({ track, car, passed }: Pick<TrackProps, 'track' | 'car' | 'passed'>) => {
  const n = track.marks.length;
  const where = track.line ? `El carro lleva el ${passed} por ciento de la línea negra.` : track.boxes ? `El carro ha esquivado ${passed} de ${DODGES} veces.`
    : passed > n ? 'El carro llegó a la meta.' : passed ? `El carro pasó por ${passed} de ${n} marcas.` : 'El carro aún no pasa por ninguna marca.';
  return `Pista de ${track.w} por ${track.h} centímetros. ${where} Está a ${Math.round(car.x)} centímetros de la izquierda y a ${Math.round(car.y)} de arriba.`;
};
export const boxName = (p: TrackPoint, i: number) => `Caja ${i + 1}, a ${Math.round(p.x)} centímetros de la izquierda y ${Math.round(p.y)} de arriba. Muévela con las flechas.`;
/** Las flechas mueven una caja. */
export const boxKey = (e: KeyboardEvent, p: TrackPoint, move: (to: TrackPoint) => void) => {
  const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!by) return;
  e.preventDefault(); e.stopPropagation();
  move({ x: p.x + by[0] * NUDGE, y: p.y + by[1] * NUDGE });
};

/** La línea y la franja donde termina, como trazos. La meta se nombra un poco más allá. */
export function lineArt(line: TrackPoint[]) {
  const { dx, dy, ends: [a, b] } = stripeOf(line);
  const end = line[line.length - 1];
  return { path: `M${line.map((p) => `${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('L')}`, stripe: `M${a.x} ${a.y}L${b.x} ${b.y}`, name: { x: end.x + dx * 9, y: end.y + dy * 9 + 2 } };
}

/** Lo que abarca el sensor hasta lo primero que encuentra. */
function beam(gap: number) {
  const a = (BEAM.half * Math.PI) / 180;
  const [dx, y] = [BEAM.eye + gap * Math.sin(a), -CAR.l / 2 - gap * Math.cos(a)];
  return `M${-BEAM.eye} ${-CAR.l / 2}L${-dx} ${y}A${gap} ${gap} 0 0 1 ${dx} ${y}L${BEAM.eye} ${-CAR.l / 2}Z`;
}

/** La pista vista desde arriba. Las medidas del dibujo son centímetros. */
export function TrackFlat({ track, car, trail, running, passed, boxes, onBox }: TrackProps) {
  const { w, h, start, marks, end } = track;
  const line = track.line && lineArt(track.line);
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  /** La caja que se lleva, y dónde se agarró. */
  const held = useRef<{ i: number; dx: number; dy: number } | null>(null);
  const at = (e: PointerEvent) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
  const place = { transform: `translate(${car.x}px, ${car.y}px) rotate(${car.angle}deg)` };
  const carry = (e: PointerEvent, i: number) => { const k = held.current; if (k?.i !== i) return; const q = at(e); onBox(i, { x: q.x + k.dx, y: q.y + k.dy }); };
  const drop = () => { held.current = null; };
  return (
    <div className="track">
      <svg ref={svg} viewBox={`${-EDGE} ${-EDGE} ${w + 2 * EDGE} ${h + 2 * EDGE}`} role={track.boxes ? 'group' : 'img'} aria-label={spoken({ track, car, passed })}>
        <defs>
          <pattern id={id} width={SQUARE} height={SQUARE} patternUnits="userSpaceOnUse"><path d={`M${SQUARE} 0V${SQUARE}H0`} className="track-grid" /></pattern>
        </defs>
        <rect x={-2} y={-2} width={w + 4} height={h + 4} rx={3} className="track-wall" />
        <rect width={w} height={h} rx={1} className="track-floor" />
        <rect width={w} height={h} rx={1} fill={`url(#${id})`} />
        {line && <><path d={line.path} className="track-line" strokeWidth={LINE.width} /><path d={line.stripe} className="track-line" strokeWidth={LINE.depth} /><text {...line.name} textAnchor="middle" className="track-name">Meta</text></>}
        <g className="track-scale"><path d={`M${w - 2 * SQUARE} ${h - 4}V${h - 2}H${w - SQUARE}V${h - 4}`} /><text x={w - 1.5 * SQUARE} y={h - 4.5} textAnchor="middle">20 cm</text></g>
        <g transform={`translate(${start.x} ${start.y}) rotate(${start.angle})`}><rect x={-CAR.w / 2 - 1.5} y={-CAR.l / 2 - 1.5} width={CAR.w + 3} height={CAR.l + 3} rx={3} className="track-start" /></g>
        <text x={start.x} y={start.y + CAR.l / 2 + 7} textAnchor="middle" className="track-name">Salida</text>
        {end && <><Goal {...end} /><text x={end.x} y={end.y + SQUARE / 2 + 6} textAnchor="middle" className="track-name">Meta</text></>}
        {trail.length > 1 && <polyline points={trail.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')} className="track-trail" />}
        {marks.map((m, i) => <g key={i} className="track-mark" data-passed={i < passed || undefined} transform={`translate(${m.x} ${m.y})`}><circle r={5.5} /><text y={2.7} textAnchor="middle">{i + 1}</text></g>)}
        {car.gap !== null && <g className="track-beam" data-running={running || undefined} style={place}><path d={beam(car.gap)} /></g>}
        {boxes.map((p, i) => (
          <g
            key={i} className="track-box" transform={`translate(${p.x} ${p.y})`} tabIndex={0} role="button" aria-label={boxName(p, i)}
            onPointerDown={(e) => { const q = at(e); held.current = { i, dx: p.x - q.x, dy: p.y - q.y }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => carry(e, i)} onPointerUp={(e) => { carry(e, i); drop(); }} onPointerCancel={drop} onKeyDown={(e) => boxKey(e, p, (to) => onBox(i, to))}
          >
            <rect x={-BOX / 2 - 3} y={-BOX / 2 - 3} width={BOX + 6} height={BOX + 6} fill="transparent" />
            <rect x={-BOX / 2} y={-BOX / 2} width={BOX} height={BOX} rx={0.8} className="side" />
            <path d={`M0 ${-BOX / 2}V${BOX / 2}`} className="tape" />
          </g>
        ))}
        <g className="track-car" data-running={running || undefined} data-hit={car.hit || undefined} style={place}><CarArt roll={car.roll} sensor={car.gap !== null} dark={car.dark} /></g>
      </svg>
    </div>
  );
}

/** Un cuadro de banderas a cuadros. */
const CELLS = 5;
function Goal({ x, y }: TrackPoint) {
  const size = SQUARE / CELLS;
  return (
    <g transform={`translate(${x - SQUARE / 2} ${y - SQUARE / 2})`}>
      <rect width={SQUARE} height={SQUARE} fill="#fff" />
      {Array.from({ length: CELLS * CELLS }, (_, i) => i).filter((i) => i % 2 === 0).map((i) => <rect key={i} x={(i % CELLS) * size} y={Math.floor(i / CELLS) * size} width={size} height={size} fill="#10201c" />)}
    </g>
  );
}
