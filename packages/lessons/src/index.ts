import { analyze, isGiven, isUnfinished, LED_COLORS, ledColor, Nets, terminals, type BoardId, type Circuit, type Controls, type Issue, type LedIssueCode, type Part, type Point, type Track, type Uses, type Wire } from '@learn-micro/core-circuit';
import type { Goal } from './goal.ts';
import { LED_HELP } from './led-help.ts';
import { isPartIssue, partHelp } from './parts-help.ts';

export type Step = {
  text: string;
  /** Piezas o cables del circuito de la solución que se colocan en este paso. Sin ellos, el paso es ejecutar. */
  adds?: string | string[];
  /** Partes de la placa: el paso queda hecho al tocar cualquiera de ellas. */
  finds?: string[];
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
  /** Con qué empieza una pieza que se mueve con la mano, si no es con lo de siempre: a cuántos centímetros está el objeto. */
  first?: Partial<Record<Part['kind'], number>>;
  /** Por dónde se mueve el carro, en las lecciones que lo llevan. */
  track?: Track;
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

/** Lo que se mueve con la mano, contando con qué empieza en esta lección lo que nadie ha tocado. */
export const handsOn = (lesson: Lesson, c: Circuit, controls: Controls): Controls => ({
  ...Object.fromEntries(c.parts.flatMap((p) => { const v = lesson.first?.[p.kind]; return v === undefined ? [] : [[p.id, v]]; })), ...controls,
});

/** El circuito con las piezas que ya vienen puestas en la lección. */
export function withGiven<C extends Circuit>(lesson: Lesson, c: C): C {
  const given = lesson.solution.parts.filter((g) => isGiven(g) && !c.parts.some((p) => p.kind === g.kind));
  return given.length ? { ...c, parts: [...given, ...c.parts] } : c;
}

export const itemsOf = ({ adds }: Step) => (adds === undefined ? [] : [adds].flat());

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
    // El color solo importa en las lecciones que lo piden.
    if (p.kind === 'led' && want.kind === 'led' && want.color && ledColor(p) !== want.color) return false;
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

/** Qué piezas y cables de la solución ya están. Vale montarlo en cualquiera de las dos mitades de la protoboard, pero todo en la misma. */
function placed(lesson: Lesson, c: Circuit): Set<string> {
  const ids = lesson.steps.flatMap(itemsOf);
  if (isWired(lesson, c)) return new Set(ids);
  const metal = new Nets({ parts: c.parts.filter((p) => p.kind === 'button'), wires: [] });
  const same: Same = (a, b) => metal.same(a, b);
  const inHalf = (map: (p: Point) => Point) => ids.map((id) => {
    const part = lesson.solution.parts.find((p) => p.id === id);
    if (part) return hasPart(c, part, map, same);
    const wire = lesson.solution.wires.find((w) => w.id === id);
    return !!wire && hasWire(c, wire, map, same);
  });
  const shown = inHalf((p) => p);
  const other = inHalf(otherHalf);
  const count = (d: boolean[]) => d.filter(Boolean).length;
  // En empate manda la primera pieza colocada: es a la que se conectan las demás.
  const best = count(other) !== count(shown) ? (count(other) > count(shown) ? other : shown)
    : other.indexOf(true) !== -1 && other.indexOf(true) < shown.indexOf(true) ? other : shown;
  return new Set(ids.filter((_, i) => best[i]));
}
/** Pasos de cableado hechos. */
export function doneSteps(lesson: Lesson, c: Circuit): boolean[] {
  const there = placed(lesson, c);
  return lesson.steps.map((s) => !!s.adds && itemsOf(s).every((id) => there.has(id)));
}
/** Lo que falta poner en un paso. */
export function missing(lesson: Lesson, c: Circuit, step: number): string[] {
  const there = placed(lesson, c);
  return itemsOf(lesson.steps[step]).filter((id) => !there.has(id));
}

/** Explica un problema de este circuito. */
export const helpFor = (lesson: Lesson, i: Issue, c: Circuit): Help => {
  const part = c.parts.find((p) => p.id === i.part);
  // Si la pieza es de la lección, el primer paso que falta es el que lo arregla.
  const left = lesson.solution.parts.some((p) => p.kind === part?.kind) ? doneSteps(lesson, c).slice(0, -1).indexOf(false) : -1;
  const first = left === -1 ? {} : { step: left };
  if (isPartIssue(i)) return { ...first, ...partHelp(i, part?.kind, lesson.board) };
  const code = i.code as LedIssueCode;
  const h = lesson.help?.[code] ?? LED_HELP[code];
  const name = part?.kind === 'led' && lesson.uses.lights ? `LED ${LED_COLORS[ledColor(part)]}` : 'LED';
  const fill = (s: string) => s.replaceAll('{LED}', name).replaceAll('{pin}', i.pin ?? '').replaceAll('{esperado}', i.expectedPin ?? '');
  // Cuando sobra un cable, no hay paso que lo arregle.
  const extra = code === 'short' || code === 'resistor-bypassed';
  return { ...(!extra && first), ...h, title: fill(h.title), body: fill(h.body), fix: h.fix && fill(h.fix) };
};
export { ISSUES, issueOf, isStuck, STUCK, type Tries } from './tries.ts';
export { uno01 } from './uno-01/lesson.ts';
export { uno02 } from './uno-02/lesson.ts';
export { uno03 } from './uno-03/lesson.ts';
export { uno04 } from './uno-04/lesson.ts';
export { uno05 } from './uno-05/lesson.ts';
export { uno06 } from './uno-06/lesson.ts';
export { uno07 } from './uno-07/lesson.ts';
export { uno08 } from './uno-08/lesson.ts';
export { esp3201 } from './esp32-01/lesson.ts';
export { esp3202 } from './esp32-02/lesson.ts';
export { esp3203 } from './esp32-03/lesson.ts';
export { esp3204 } from './esp32-04/lesson.ts';
export { esp3205 } from './esp32-05/lesson.ts';
export { esp3206 } from './esp32-06/lesson.ts';
export { pico01 } from './pico-01/lesson.ts';
export { pico02 } from './pico-02/lesson.ts';
export { pico03 } from './pico-03/lesson.ts';
export { pico04 } from './pico-04/lesson.ts';
export { pico05 } from './pico-05/lesson.ts';
export { pico06 } from './pico-06/lesson.ts';
export { robot01 } from './robot-01/lesson.ts';
export { robot02 } from './robot-02/lesson.ts';
export { robot03 } from './robot-03/lesson.ts';
export { robot04 } from './robot-04/lesson.ts';
export { robot05 } from './robot-05/lesson.ts';
export { floatingHelp } from './parts-help.ts';
export { goalText, observe, reached, UNSEEN, watch, type Goal, type Now, type Seen } from './goal.ts';
export { ROUTES, type Route } from './routes.ts';
export { PART_PAGES, type Leg, type PartPage } from './parts.ts';
export { upNext } from './resume.ts';
