import { ROUTES } from './routes.ts';

const IDS = ROUTES.filter((r) => r.board).map((r) => r.lessons.map((_, i) => `${r.id}-${String(i + 1).padStart(2, '0')}`));

/** Las lecciones sin terminar, en el orden en que conviene seguir: desde la última que se abrió, el resto de su ruta y luego las demás rutas. */
export function upNext(done: string[], last?: string): string[] {
  const at = Math.max(0, IDS.findIndex((ids) => ids.includes(last ?? '')));
  const here = Math.max(0, IDS[at].indexOf(last ?? ''));
  const own = [...IDS[at].slice(here), ...IDS[at].slice(0, here)];
  return [...own, ...IDS.slice(at + 1).flat(), ...IDS.slice(0, at).flat()].filter((id) => !done.includes(id));
}
