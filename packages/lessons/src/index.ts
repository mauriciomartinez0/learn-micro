import { analyze, isUnfinished, strip, terminals, type BoardId, type Circuit, type Issue, type LedIssueCode, type Part, type Point, type Wire } from '@learn-micro/core-circuit';
import { isPartIssue, partHelp } from './parts-help.ts';

export type Step = {
  text: string;
  /** Pieza o cable del circuito de la solución que se coloca en este paso. Sin él, el paso es ejecutar. */
  adds?: string;
};
export type Help = { title: string; body: string; fix?: string; /** Paso cuya guía resuelve el problema. */ step?: number };
export type Lesson = {
  id: string;
  number: string;
  board: BoardId;
  title: string;
  intro: string;
  /** Pin que usa el programa. */
  pin: string;
  file: string;
  steps: Step[];
  solution: Circuit;
  help: Record<LedIssueCode, Help>;
  success: { running: string; done: string };
  /** Dato que evita un error común. Se muestra con los pasos mientras no haya otro aviso. */
  tip?: { title: string; body: string };
  theory: { title: string; body: string; formula?: string[] }[];
  pins: { pin: string; use: string }[];
};

const upperHalf = (p: Point) => p.replace(/^bb\.([f-j])(\d+)$/, (_, row: string, col: string) => `bb.${'edcba'['fghij'.indexOf(row)]}${col}`);
const same = (a: Point, b: Point) => strip(a) === strip(b);
const samePair = (a: [Point, Point], b: [Point, Point], ordered: boolean) =>
  (same(a[0], b[0]) && same(a[1], b[1])) || (!ordered && same(a[0], b[1]) && same(a[1], b[0]));

function hasPart(c: Circuit, want: Part, map: (p: Point) => Point) {
  // Un botón va siempre sobre el canal: no cambia de mitad.
  const legs = terminals(want).map(want.kind === 'button' ? (p) => p : map);
  return c.parts.some((p) => {
    if (p.kind !== want.kind || (p.kind === 'resistor' && want.kind === 'resistor' && p.ohms !== want.ohms)) return false;
    const mine = terminals(p);
    return p.kind === 'resistor' ? samePair([p.a, p.b], [legs[0], legs[1]], false) : mine.every((t, i) => same(t, legs[i]));
  });
}
const hasWire = (c: Circuit, want: Wire, map: (p: Point) => Point) =>
  c.wires.some((w) => samePair([w.from, w.to], [map(want.from), map(want.to)], false));

/** ¿Funciona el circuito, aunque no use las mismas columnas que la guía? */
export const isWired = (lesson: Lesson, c: Circuit) => {
  const { issues, paths } = analyze(c, lesson.pin, lesson.board);
  // Una pieza de más, a medio conectar, no estropea la lección.
  return issues.every(isUnfinished) && paths.length > 0;
};

/** Pasos de cableado hechos. Vale montarlo en cualquiera de las dos mitades de la protoboard, pero todo en la misma. */
export function doneSteps(lesson: Lesson, c: Circuit): boolean[] {
  const wired = isWired(lesson, c);
  const inHalf = (map: (p: Point) => Point) => lesson.steps.map(({ adds }) => {
    if (!adds) return false;
    if (wired) return true;
    const part = lesson.solution.parts.find((p) => p.id === adds);
    if (part) return hasPart(c, part, map);
    const wire = lesson.solution.wires.find((w) => w.id === adds);
    return !!wire && hasWire(c, wire, map);
  });
  const lower = inHalf((p) => p);
  const upper = inHalf(upperHalf);
  const count = (d: boolean[]) => d.filter(Boolean).length;
  // En empate manda la primera pieza colocada: es a la que se conectan las demás.
  if (count(upper) === count(lower)) return upper.indexOf(true) !== -1 && upper.indexOf(true) < lower.indexOf(true) ? upper : lower;
  return count(upper) > count(lower) ? upper : lower;
}

/** Explica un problema de este circuito. */
export const helpFor = (lesson: Lesson, i: Issue, c: Circuit): Help => {
  if (isPartIssue(i)) return partHelp(i, c.parts.find((p) => p.id === i.part)?.kind, lesson.board);
  const h = lesson.help[i.code as LedIssueCode];
  const fill = (s: string) => s.replaceAll('{pin}', i.pin ?? '').replaceAll('{esperado}', i.expectedPin ?? '');
  return { ...h, title: fill(h.title), body: fill(h.body), fix: h.fix && fill(h.fix) };
};
export { uno02 } from './uno-02/lesson.ts';
export { esp3202 } from './esp32-02/lesson.ts';
export { pico02 } from './pico-02/lesson.ts';
export { floatingHelp } from './parts-help.ts';
export { ROUTES, type Route } from './routes.ts';
