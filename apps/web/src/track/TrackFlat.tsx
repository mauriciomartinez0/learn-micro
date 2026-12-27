import { useId } from 'react';
import { CAR, SQUARE, type CarPose, type Track, type TrackPoint } from '@learn-micro/core-circuit';
import { CarArt } from '../art/art';

export type TrackProps = {
  track: Track; car: CarPose; trail: TrackPoint[]; running: boolean;
  /** Cuántas marcas lleva, contando la meta. */
  passed: number;
};
/** Aire alrededor de la pista, en centímetros. */
const EDGE = 4;

/** Dónde está el carro, para quien no ve la pista. */
export const spoken = ({ track, car, passed }: Pick<TrackProps, 'track' | 'car' | 'passed'>) => {
  const n = track.marks.length;
  const where = passed > n ? 'El carro llegó a la meta.' : passed ? `El carro pasó por ${passed} de ${n} marcas.` : 'El carro aún no pasa por ninguna marca.';
  return `Pista de ${track.w} por ${track.h} centímetros. ${where} Está a ${Math.round(car.x)} centímetros de la izquierda y a ${Math.round(car.y)} de arriba.`;
};

/** La pista vista desde arriba. Las medidas del dibujo son centímetros. */
export function TrackFlat({ track, car, trail, running, passed }: TrackProps) {
  const { w, h, start, marks, end } = track;
  const id = useId();
  return (
    <div className="track">
      <svg viewBox={`${-EDGE} ${-EDGE} ${w + 2 * EDGE} ${h + 2 * EDGE}`} role="img" aria-label={spoken({ track, car, passed })}>
        <defs>
          <pattern id={id} width={SQUARE} height={SQUARE} patternUnits="userSpaceOnUse"><path d={`M${SQUARE} 0V${SQUARE}H0`} className="track-grid" /></pattern>
        </defs>
        <rect x={-2} y={-2} width={w + 4} height={h + 4} rx={3} className="track-wall" />
        <rect width={w} height={h} rx={1} className="track-floor" />
        <rect width={w} height={h} rx={1} fill={`url(#${id})`} />
        <g className="track-scale"><path d={`M${w - 2 * SQUARE} ${h - 4}V${h - 2}H${w - SQUARE}V${h - 4}`} /><text x={w - 1.5 * SQUARE} y={h - 4.5} textAnchor="middle">20 cm</text></g>
        <g transform={`translate(${start.x} ${start.y}) rotate(${start.angle})`}><rect x={-CAR.w / 2 - 1.5} y={-CAR.l / 2 - 1.5} width={CAR.w + 3} height={CAR.l + 3} rx={3} className="track-start" /></g>
        <text x={start.x} y={start.y + CAR.l / 2 + 7} textAnchor="middle" className="track-name">Salida</text>
        <Goal {...end} /><text x={end.x} y={end.y + SQUARE / 2 + 6} textAnchor="middle" className="track-name">Meta</text>
        {trail.length > 1 && <polyline points={trail.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')} className="track-trail" />}
        {marks.map((m, i) => <g key={i} className="track-mark" data-passed={i < passed || undefined} transform={`translate(${m.x} ${m.y})`}><circle r={5.5} /><text y={2.7} textAnchor="middle">{i + 1}</text></g>)}
        <g className="track-car" data-running={running || undefined} style={{ transform: `translate(${car.x}px, ${car.y}px) rotate(${car.angle}deg)` }}><CarArt roll={car.roll} /></g>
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
