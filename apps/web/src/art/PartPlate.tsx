import { useLayoutEffect, useRef, useState } from 'react';
import type { Part } from '@learn-micro/core-circuit';
import type { Leg, PartPage } from '@learn-micro/lessons';
import { roundPath } from '../bench/pieces';
import { ButtonThumb, BuzzerThumb, DhtThumb, DriverArt, LedThumb, LineThumb, PotThumb, ResistorThumb, ServoThumb, SonarThumb } from './art';
import { bands } from './resistor';

const DriverThumb = () => <g transform="translate(8.4 1) scale(.165)"><DriverArt /></g>;
export const PART_ART: Record<Part['kind'], () => React.JSX.Element> = {
  led: () => <LedThumb />, resistor: () => <ResistorThumb />, button: ButtonThumb, pot: PotThumb, sonar: SonarThumb, servo: ServoThumb, dht: DhtThumb, line: LineThumb, buzzer: BuzzerThumb, driver: DriverThumb,
};
/** Dónde termina cada pata en el dibujo de 56 x 44,8. En la resistencia, el pie de cada franja. */
const row = (y: number, ...xs: number[]): [number, number][] => xs.map((x) => [x, y]);
const ENDS: Record<Part['kind'], [number, number][]> = {
  led: [[24.27, 43.87], [31.73, 41.06]], resistor: row(28, 20.3, 25.9, 31.5, 37.8), button: row(39.2, 17.96, 38.03), pot: row(42.93, 18.9, 28, 37.1),
  sonar: row(42.93, 21.93, 26.6, 31.27, 35.93), servo: [[6.53, 28.93], [6.53, 31.73], [6.53, 34.53]], dht: row(43.87, 21, 25.67, 30.33, 35), line: row(43.5, 21, 25.67, 30.33, 35),
  buzzer: [[23.33, 42.93], [32.67, 40.13]], driver: row(36.8, 19.62, 32.82, 35.13, 37.44, 39.75),
};
const BANDS = [...bands(220).tones, '#cfa53a'];
const SIGNALS = ['--cable-senal-1', '--cable-senal-2', '--cable-senal-3', '--cable-senal-4'];
const HEIGHT = 308;
const TAG = 263;

/** La pieza en grande, con el nombre de cada pata. Con poco ancho, los nombres se juntan y se acortan. */
export function PartPlate({ page }: { page: PartPage }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useLayoutEffect(() => {
    const read = () => setWidth(Math.min(600, Math.max(260, box.current!.clientWidth)));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const tight = width < 480;
  const side = page.kind === 'servo';
  const scale = side && tight ? (width < 330 ? 2.8 : 3.4) : page.kind === 'driver' ? 4.6 : 5.15;
  // Los cables del servo salen por la izquierda: sus nombres van a ese lado.
  const x0 = side ? width - 48 * scale - (tight ? 8 : 53) : width / 2 - 28 * scale;
  const y0 = side && tight ? 30 : page.kind === 'driver' ? 12 : -10;
  let signals = 0;
  const legs = page.legs.map((leg, i) => {
    const [x, y] = ENDS[page.kind][i];
    const n = leg.role === 'signal' ? signals++ : 0;
    const name = leg.role === 'band' ? leg.pin! : leg.name;
    const text = side && tight ? name : leg.role === 'vcc' ? `+ ${name}` : leg.role === 'gnd' ? `− ${name}` : leg.role === 'signal' && !tight ? `S${n + 1} · ${name}` : name;
    const color = leg.tone ?? (leg.role === 'vcc' ? 'var(--cable-vcc)' : leg.role === 'gnd' ? 'var(--cable-gnd)' : leg.role === 'band' ? BANDS[i] : `var(${SIGNALS[n]})`);
    return { leg, x: x0 + x * scale, y: y0 + y * scale, text, color, w: text.length * 7.7 + 13 };
  }).filter((l) => l.leg.role !== 'none');
  const total = legs.reduce((sum, l) => sum + l.w, 0);
  const gap = side ? (tight ? 8 : 24) : Math.min(60, (width - 20 - total) / Math.max(1, legs.length - 1));
  // Con poco ancho, el último nombre puede quedar en parte debajo del servo: solo su cable debe bajar por fuera.
  let left = side ? legs[0].x - 12 + (tight ? legs.at(-1)!.w / 2 : 0) - total - gap * (legs.length - 1) : (width - total - gap * (legs.length - 1)) / 2;
  const placed = legs.map((l) => { const at = left; left += l.w + gap; return { ...l, at, to: at + l.w / 2 }; });
  /** Los de fuera cruzan más arriba, para que ningún cable pase sobre otro. */
  const lane = (i: number) => {
    const goesLeft = placed[i].to < placed[i].x;
    const same = placed.filter((p) => p.to < p.x === goesLeft);
    const order = same.indexOf(placed[i]);
    return Math.max(...placed.map((p) => p.y)) + 13 + 12 * (goesLeft ? order : same.length - 1 - order);
  };
  const path = (p: (typeof placed)[number], i: number) => roundPath(side || Math.abs(p.to - p.x) < 1
    ? [{ x: p.x, y: p.y }, { x: p.to, y: p.y }, { x: p.to, y: TAG }] : [{ x: p.x, y: p.y }, { x: p.x, y: lane(i) }, { x: p.to, y: lane(i) }, { x: p.to, y: TAG }]);
  const Art = PART_ART[page.kind];
  return (
    <div className="plate mat" ref={box}>
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} width={width} height={HEIGHT} aria-hidden="true">
        <g transform={`translate(${x0} ${y0}) scale(${scale})`}><Art /></g>
        {placed.map((p, i) => { const d = path(p, i); return <Cable key={p.leg.name} d={d} color={p.color} role={p.leg.role} />; })}
        {placed.map((p) => (
          <g key={p.leg.name} transform={`translate(${p.at} ${TAG})`} className="wire-tag">
            <rect width={p.w} height={22} rx={4} fill={p.leg.role === 'vcc' || p.leg.role === 'band' ? '#fff' : p.color} stroke={p.leg.role === 'vcc' ? 'var(--cable-vcc)' : p.leg.role === 'gnd' ? '#fff' : '#10201c'} strokeWidth={1.5} />
            <text x={p.w / 2} y={15.5} textAnchor="middle" fill={p.leg.role === 'vcc' ? '#B3261E' : p.leg.role === 'gnd' ? '#fff' : '#10201c'}>{p.text}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
const Cable = ({ d, color, role }: { d: string; color: string; role: Leg['role'] }) => (
  <g fill="none" strokeLinecap="round">
    <path d={d} stroke={role === 'gnd' ? '#fff' : '#10201c'} strokeWidth={role === 'band' ? 6 : 8} /><path d={d} stroke={color} strokeWidth={role === 'band' ? 3.5 : 5} />
    {role === 'gnd' && <path d={d} stroke="#fff" strokeWidth={1.4} strokeDasharray="6 6" />}
  </g>
);
