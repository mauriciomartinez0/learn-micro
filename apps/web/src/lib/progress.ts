import { isGiven, LED_COLORS, parsePin, type Circuit, type Part, type Point, type Wire } from '@learn-micro/core-circuit';
import { ROUTES, type Tries } from '@learn-micro/lessons';
import { placeOf } from '../bench/places';
import { fits, isPoint, isRigid, LIMIT, onDriver, onMat } from '../bench/points';
import { MAX_CODE } from './compile';

export type XY = { x: number; y: number };
/** `bends`: dobleces que puso el estudiante, de `from` a `to`. Sin ellos, el cable se traza solo. */
export type BenchWire = Wire & { tone: number; bends?: XY[] };
export const MAX_BENDS = 12;
export type Bench = { parts: Part[]; wires: BenchWire[] };
export type Progress = { version: 1; done: string[]; benches: Record<string, Bench>; /** Programas cambiados por el estudiante. */ code: Record<string, string>; /** Partes de la placa que ya encontró, en las lecciones que lo piden. */ found: Record<string, string[]>; tries?: Record<string, Tries>; /** La última lección que abrió. */ last?: string };

const KEY = 'learn-micro';
export const emptyBench = (): Bench => ({ parts: [], wires: [] });
export const empty = (): Progress => ({ version: 1, done: [], benches: {}, code: {}, found: {} });

/** Placa de una lección. La da su ruta: la de Robótica usa el Uno. */
const boardOf = (lesson: string) => ROUTES.find((r) => r.id === lesson.split('-')[0])?.board;
const inBench = (lesson: string) => (p: unknown): p is Point => { const board = boardOf(lesson); return isPoint(p) && (parsePin(p)?.board ?? board) === board; };
const isOhms = (n: unknown) => typeof n === 'number' && n > 0;
function isPart(p: Part, isPoint: ReturnType<typeof inBench>) {
  if (typeof p?.id !== 'string') return false;
  if (isGiven(p)) return true;
  if (p.kind === 'led') return isPoint(p.anode) && isPoint(p.cathode) && (p.color === undefined || Object.hasOwn(LED_COLORS, p.color));
  if (p.kind === 'resistor') return isPoint(p.a) && isPoint(p.b) && isOhms(p.ohms);
  if (!isRigid(p) || typeof p.at !== 'string' || !fits(p)) return false;
  if (p.kind === 'servo') { const m = onMat(p); return m.x === p.x && m.y === p.y; }
  return p.kind !== 'pot' || isOhms(p.ohms);
}
const isBend = (b: XY) => [b?.x, b?.y].every((n) => typeof n === 'number' && Math.abs(n) < 5000);
const isWire = (w: BenchWire, isPoint: ReturnType<typeof inBench>) => typeof w?.id === 'string' && isPoint(w.from) && isPoint(w.to) && Number.isInteger(w.tone)
  && (w.bends === undefined || (Array.isArray(w.bends) && w.bends.length <= MAX_BENDS && w.bends.every(isBend)));

const isCount = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) < 10_000;
const isTries = (t: Tries) => isCount(t?.n) && !!t.errors && Object.entries(t.errors).every(([code, at]) => /^[a-z-]{1,40}$/.test(code) && Array.isArray(at) && at.length <= KEPT_TRIES && at.every(isCount));
const KEPT_TRIES = 20;
/** Suma un intento con los errores que tenía el circuito. De cada error se recuerdan los últimos. */
export function addTry(t: Tries | undefined, codes: string[]): Tries {
  const n = Math.min((t?.n ?? 0) + 1, 9999);
  const errors = { ...t?.errors };
  for (const code of new Set(codes)) errors[code] = [...(errors[code] ?? []), n].slice(-KEPT_TRIES);
  return { n, errors };
}

const LESSON = /^[a-z][a-z\d]*-\d\d$/;
const entries = (o: unknown) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o as Record<string, unknown>) : []);
const unique = (xs: { id: string }[]) => new Set(xs.map((x) => x.id)).size === xs.length;

/** Valida un progreso. `clean` es falso si hubo que descartar algo. */
export function readProgress(raw: unknown): { progress: Progress; clean: boolean } | null {
  const r = raw as Partial<Record<keyof Progress, unknown>> | null;
  if (r?.version !== 1) return null;
  const progress = empty();
  let clean = Array.isArray(r.done) && !!r.benches && typeof r.benches === 'object';
  for (const d of Array.isArray(r.done) ? r.done : []) {
    if (typeof d === 'string' && LESSON.test(d) && !progress.done.includes(d)) progress.done.push(d); else clean = false;
  }
  for (const [id, b] of entries(r.benches)) {
    const { parts, wires } = (b ?? {}) as Partial<Circuit>;
    if (!LESSON.test(id) || !Array.isArray(parts) || !Array.isArray(wires)) { clean = false; continue; }
    // Los pines deben ser de la placa de esa lección. Y de algunas piezas solo caben una o dos.
    const valid = inBench(id);
    const bench = { parts: parts.filter((p) => isPart(p, valid)).filter((p, i, all) => all.slice(0, i).filter((q) => q.kind === p.kind).length < (LIMIT[p.kind]?.most ?? Infinity)), wires: (wires as BenchWire[]).filter((w) => isWire(w, valid)) };
    // Sin controlador, un cable hasta sus pines no se vería.
    if (!bench.parts.some(isGiven)) bench.wires = bench.wires.filter((w) => !onDriver(w.from) && !onDriver(w.to));
    if (bench.parts.length !== parts.length || bench.wires.length !== wires.length || !unique(bench.parts) || !unique(bench.wires)) clean = false;
    progress.benches[id] = bench;
  }
  for (const [id, c] of entries(r.code)) {
    if (LESSON.test(id) && typeof c === 'string' && c.length <= MAX_CODE) progress.code[id] = c; else clean = false;
  }
  for (const [id, f] of entries(r.found)) {
    if (!LESSON.test(id) || !Array.isArray(f)) { clean = false; continue; }
    const board = boardOf(id);
    progress.found[id] = [...new Set(f)].filter((x) => typeof x === 'string' && board && placeOf(board, x));
    if (progress.found[id].length !== f.length) clean = false;
  }
  for (const [id, t] of entries(r.tries)) {
    if (LESSON.test(id) && isTries(t as Tries)) (progress.tries ??= {})[id] = t as Tries; else clean = false;
  }
  if (r.last !== undefined) { if (typeof r.last === 'string' && LESSON.test(r.last)) progress.last = r.last; else clean = false; }
  return { progress, clean };
}
/** Lee el progreso guardado. Lo que no sea válido se descarta en vez de romper la página. */
export function loadProgress(): Progress {
  try { return readProgress(JSON.parse(localStorage.getItem(KEY) ?? 'null'))?.progress ?? empty(); } catch { return empty(); }
}

export const FILE_NAME = 'progreso-learn-micro.json';
const MAX_FILE = 1_000_000;
export function exportProgress(p: Progress) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = FILE_NAME; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
/** Un archivo se acepta entero o no se acepta: importar a medias haría perder trabajo sin avisar. */
export async function readFile(file: File): Promise<Progress | null> {
  if (file.size > MAX_FILE) return null;
  try { const r = readProgress(JSON.parse(await file.text())); return r?.clean ? r.progress : null; } catch { return null; }
}
export function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* Sin almacenamiento, la lección sigue funcionando. */ }
}
