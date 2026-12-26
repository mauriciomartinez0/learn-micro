import { analyze, isUnfinished, Nets, terminals, type BoardId, type Circuit, type Issue, type LedIssueCode, type Part, type Point, type Uses, type Wire } from '@learn-micro/core-circuit';
import type { Goal } from './goal.ts';
import { LED_HELP } from './led-help.ts';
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
  /** En qué pines espera el programa cada pieza. */
  uses: Uses;
  goal: Goal;
  file: string;
  steps: Step[];
  solution: Circuit;
  /** Cambia los textos comunes de un LED, para nombrar las columnas y los pasos de esta lección. */
  help?: Partial<Record<LedIssueCode, Help>>;
  success: { running: string; done: string };
  /** Dato que evita un error común. Se muestra con los pasos mientras no haya otro aviso. */
  tip?: { title: string; body: string };
  theory: { title: string; body: string; formula?: string[]; /** Explica por qué el LED lleva resistencia: sale también al faltar una. */ ohm?: boolean }[];
  pins: { pin: string; use: string }[];
};

const ROWS = 'abcdefghij';
/** El mismo agujero en la otra mitad del protoboard. */
const otherHalf = (p: Point) => p.replace(/^bb\.([a-j])(\d+)$/, (_, row: string, col: string) => `bb.${ROWS[9 - ROWS.indexOf(row)]}${col}`);
/** Dos puntos son el mismo si están en la misma columna, o si los une el metal de un botón. */
type Same = (a: Point, b: Point) => boolean;
const samePair = (same: Same, a: [Point, Point], b: [Point, Point], ordered: boolean) =>
  (same(a[0], b[0]) && same(a[1], b[1])) || (!ordered && same(a[0], b[1]) && same(a[1], b[0]));

function hasPart(c: Circuit, want: Part, map: (p: Point) => Point, same: Same) {
  // Un botón va siempre sobre el canal: no cambia de mitad.
  const legs = terminals(want).map(want.kind === 'button' ? (p) => p : map);
  return c.parts.some((p) => {
    if (p.kind !== want.kind || (p.kind === 'resistor' && want.kind === 'resistor' && p.ohms !== want.ohms)) return false;
    const mine = terminals(p);
    return p.kind === 'resistor' ? samePair(same, [p.a, p.b], [legs[0], legs[1]], false) : mine.every((t, i) => same(t, legs[i]));
  });
}
const hasWire = (c: Circuit, want: Wire, map: (p: Point) => Point, same: Same) =>
  c.wires.some((w) => samePair(same, [w.from, w.to], [map(want.from), map(want.to)], false));

/** ¿Funciona el circuito, aunque no use las mismas columnas que la guía? */
export const isWired = (lesson: Lesson, c: Circuit) => {
  const { issues, complete } = analyze(c, lesson.uses, lesson.board);
  // Una pieza de más, a medio conectar, no estropea la lección.
  return issues.every(isUnfinished) && complete;
};

/** Pasos de cableado hechos. Vale montarlo en cualquiera de las dos mitades de la protoboard, pero todo en la misma. */
export function doneSteps(lesson: Lesson, c: Circuit): boolean[] {
  const wired = isWired(lesson, c);
  const metal = new Nets({ parts: c.parts.filter((p) => p.kind === 'button'), wires: [] });
  const same: Same = (a, b) => metal.same(a, b);
  const inHalf = (map: (p: Point) => Point) => lesson.steps.map(({ adds }) => {
    if (!adds) return false;
    if (wired) return true;
    const part = lesson.solution.parts.find((p) => p.id === adds);
    if (part) return hasPart(c, part, map, same);
    const wire = lesson.solution.wires.find((w) => w.id === adds);
    return !!wire && hasWire(c, wire, map, same);
  });
  const shown = inHalf((p) => p);
  const other = inHalf(otherHalf);
  const count = (d: boolean[]) => d.filter(Boolean).length;
  // En empate manda la primera pieza colocada: es a la que se conectan las demás.
  if (count(other) === count(shown)) return other.indexOf(true) !== -1 && other.indexOf(true) < shown.indexOf(true) ? other : shown;
  return count(other) > count(shown) ? other : shown;
}

/** Explica un problema de este circuito. */
export const helpFor = (lesson: Lesson, i: Issue, c: Circuit): Help => {
  if (isPartIssue(i)) {
    const kind = c.parts.find((p) => p.id === i.part)?.kind;
    // Si la pieza es de la lección, el primer paso que falta es el que lo arregla.
    const left = lesson.solution.parts.some((p) => p.kind === kind) ? doneSteps(lesson, c).slice(0, -1).indexOf(false) : -1;
    return { ...partHelp(i, kind, lesson.board), ...(left !== -1 && { step: left }) };
  }
  const code = i.code as LedIssueCode;
  const h = lesson.help?.[code] ?? LED_HELP[code];
  const fill = (s: string) => s.replaceAll('{pin}', i.pin ?? '').replaceAll('{esperado}', i.expectedPin ?? '');
  return { ...h, title: fill(h.title), body: fill(h.body), fix: h.fix && fill(h.fix) };
};
export { uno02 } from './uno-02/lesson.ts';
export { uno04 } from './uno-04/lesson.ts';
export { uno05 } from './uno-05/lesson.ts';
export { uno06 } from './uno-06/lesson.ts';
export { uno07 } from './uno-07/lesson.ts';
export { esp3202 } from './esp32-02/lesson.ts';
export { pico02 } from './pico-02/lesson.ts';
export { floatingHelp } from './parts-help.ts';
export { GOALS, observe, reached, UNSEEN, watch, type Goal, type Now, type Seen } from './goal.ts';
export { ROUTES, type Route } from './routes.ts';
