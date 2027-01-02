import { useMemo } from 'react';
import { analyze, isGiven, isUnfinished } from '@learn-micro/core-circuit';
import { withGiven, type Lesson } from '@learn-micro/lessons';
import type { Bench } from '../lib/progress';
import { frameFor } from './Flat';
import { BoardView, dressed, partBox, PartView, PinTags, Protoboard, tagShifts, WireTag, WireView } from './pieces';

/** Las piezas pegadas al protoboard van debajo de los cables. */
const under = (kind: string) => kind === 'resistor' || kind === 'button' || kind === 'driver';

/** Un circuito guardado, para mirar: no se mueve nada. Marca las piezas que tienen un problema. */
export function Still({ lesson, bench: saved, name }: { lesson: Lesson; bench: Bench; name: string }) {
  const bench = useMemo(() => withGiven(lesson, saved), [lesson, saved]);
  const wires = useMemo(() => dressed(bench), [bench]);
  const f = useMemo(() => frameFor(lesson.board, { parts: bench.parts, wires }), [lesson, bench, wires]);
  const wrong = useMemo(() => new Set(analyze(bench, lesson.uses, lesson.board).issues.filter((i) => !isUnfinished(i)).map((i) => i.part)), [lesson, bench]);
  const Board = BoardView[lesson.board];
  const shifts = tagShifts(wires);
  const parts = [...bench.parts].sort((p, q) => partBox(p).y - partBox(q).y);
  return (
    <svg className="still" viewBox={`${f.x - f.w / 2} ${f.y - f.h / 2} ${f.w} ${f.h}`} role="img" aria-label={name}>
      <Protoboard /><Board on={false} tx={false} />
      {parts.filter((p) => under(p.kind)).map((p) => <PartView key={p.id} part={p} />)}
      {wires.map((w) => <WireView key={w.id} wire={w} selected={false} />)}
      {wires.map((w) => <WireTag key={w.id} wire={w} shift={shifts.get(w.id)} />)}
      <PinTags wires={bench.wires} />
      {parts.filter((p) => !under(p.kind)).map((p) => <PartView key={p.id} part={p} />)}
      {parts.filter((p) => wrong.has(p.id) && !isGiven(p)).map((p) => { const b = partBox(p); return <circle key={p.id} className="danger-ring" cx={b.x + b.w / 2} cy={b.y + Math.min(47, b.h / 2)} r={Math.min(62, Math.max(44, b.w / 2 + 12))} />; })}
    </svg>
  );
}
