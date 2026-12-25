import type { Circuit, Part, Wire } from '@learn-micro/core-circuit';
import { isPoint } from '../bench/points';

export type XY = { x: number; y: number };
/** `bends`: dobleces que puso el estudiante, de `from` a `to`. Sin ellos, el cable se traza solo. */
export type BenchWire = Wire & { tone: number; bends?: XY[] };
export const MAX_BENDS = 12;
export type Bench = { parts: Part[]; wires: BenchWire[] };
export type Progress = { version: 1; done: string[]; benches: Record<string, Bench> };

const KEY = 'learn-micro';
export const emptyBench = (): Bench => ({ parts: [], wires: [] });
const empty = (): Progress => ({ version: 1, done: [], benches: {} });

const isPart = (p: Part) => typeof p?.id === 'string' && (p.kind === 'led'
  ? isPoint(p.anode) && isPoint(p.cathode)
  : p.kind === 'resistor' && isPoint(p.a) && isPoint(p.b) && typeof p.ohms === 'number' && p.ohms > 0);
const isBend = (b: XY) => [b?.x, b?.y].every((n) => typeof n === 'number' && Math.abs(n) < 5000);
const isWire = (w: BenchWire) => typeof w?.id === 'string' && isPoint(w.from) && isPoint(w.to) && Number.isInteger(w.tone)
  && (w.bends === undefined || (Array.isArray(w.bends) && w.bends.length <= MAX_BENDS && w.bends.every(isBend)));

/** Lee el progreso guardado. Lo que no sea válido se descarta en vez de romper la página. */
export function loadProgress(): Progress {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw?.version !== 1) return empty();
    const benches: Progress['benches'] = {};
    for (const [id, b] of Object.entries((raw.benches ?? {}) as Record<string, Circuit>)) {
      if (Array.isArray(b?.parts) && Array.isArray(b?.wires)) {
        benches[id] = { parts: b.parts.filter(isPart), wires: (b.wires as BenchWire[]).filter(isWire) };
      }
    }
    return { version: 1, done: Array.isArray(raw.done) ? raw.done.filter((d: unknown) => typeof d === 'string') : [], benches };
  } catch { return empty(); }
}
export function saveProgress(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* Sin almacenamiento, la lección sigue funcionando. */ }
}
export function clearProgress() {
  try { localStorage.removeItem(KEY); } catch { /* nada que borrar */ }
}
