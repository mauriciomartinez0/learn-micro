import { useEffect, useRef, useState } from 'react';
import { ROUTES } from '@learn-micro/lessons';
import { LessonView } from './LessonView';
import { LESSONS } from './lib/lessons';
import { empty, loadProgress, saveProgress } from './lib/progress';
import type { Theme } from './panels/Settings';
import { RoutesView } from './RoutesView';

const readTheme = (): Theme => { try { return localStorage.getItem('learn-micro:tema') === 'oscuro' ? 'oscuro' : 'claro'; } catch { return 'claro'; } };

/** La dirección dice qué se ve: `#/pico-02` es una lección y `#/rutas/pico`, sus lecciones. */
function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const read = () => setHash(location.hash);
    addEventListener('hashchange', read);
    return () => removeEventListener('hashchange', read);
  }, []);
  return hash.replace(/^#\/?/, '');
}

export function App() {
  const [progress, setProgress] = useState(loadProgress);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const path = useHash();
  const entry = Object.hasOwn(LESSONS, path) ? LESSONS[path] : null;
  const route = ROUTES.find((r) => path === `rutas/${r.id}` && r.board) ?? ROUTES[0];

  useEffect(() => { saveProgress(progress); }, [progress]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('learn-micro:tema', theme); } catch { /* sin almacenamiento */ }
  }, [theme]);
  // Al pasar de una pantalla a otra, el foco va al título: el lector de pantalla lo anuncia y Tab sigue desde ahí.
  const screen = entry ? entry.lesson.id : 'rutas';
  const shown = useRef(screen);
  useEffect(() => {
    document.title = `${entry ? entry.lesson.title : 'Rutas de lecciones'} · Learn Micro`;
    if (shown.current === screen) return;
    shown.current = screen;
    scrollTo(0, 0);
    const h1 = document.querySelector('h1');
    h1?.setAttribute('tabindex', '-1');
    h1?.focus({ preventScroll: true });
  }, [screen]);

  const shared = { progress, theme, setTheme };
  return entry
    ? <LessonView key={entry.lesson.id} entry={entry} setProgress={setProgress} {...shared} />
    : <RoutesView route={route} onErase={() => setProgress(empty())} onImport={setProgress} {...shared} />;
}
