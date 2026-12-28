import { useEffect, useRef, useState } from 'react';
import { PART_PAGES, ROUTES } from '@learn-micro/lessons';
import { HomeView } from './HomeView';
import { LessonView } from './LessonView';
import { LibraryView } from './LibraryView';
import { LESSONS } from './lib/lessons';
import { saveEsp32 } from './lib/offline';
import { empty, loadProgress, saveProgress } from './lib/progress';
import type { Theme } from './panels/Settings';
import { RoutesView } from './RoutesView';

const readTheme = (): Theme => { try { return localStorage.getItem('learn-micro:tema') === 'oscuro' ? 'oscuro' : 'claro'; } catch { return 'claro'; } };

/** La dirección dice qué se ve: `#/pico-02` es una lección, `#/rutas/pico`, sus lecciones, y `#/componentes/led`, una pieza. Sin nada, el inicio. */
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
  const [section, item = ''] = path.split('/');
  const route = ROUTES.find((r) => r.id === item && r.board) ?? ROUTES[0];

  useEffect(() => { saveProgress(progress); }, [progress]);
  const open = entry?.lesson.id;
  useEffect(() => { if (open) setProgress((p) => (p.last === open ? p : { ...p, last: open })); }, [open]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('learn-micro:tema', theme); } catch { /* sin almacenamiento */ }
  }, [theme]);
  // Al pasar de una pantalla a otra, el foco va al título: el lector de pantalla lo anuncia y Tab sigue desde ahí.
  const heavy = entry?.lesson.board === 'esp32';
  useEffect(() => { if (heavy) saveEsp32(); }, [heavy]);
  const screen = open ?? (section === 'rutas' || section === 'componentes' ? section : 'inicio');
  const part = PART_PAGES.find((p) => p.slug === item);
  const title = entry ? entry.lesson.title : screen === 'rutas' ? 'Rutas de lecciones' : screen === 'componentes' ? (part ? `${part.name} · Componentes` : 'Componentes') : null;
  useEffect(() => { document.title = title ? `${title} · Learn Micro` : 'Learn Micro · Arma circuitos sin quemar nada'; }, [title]);
  const shown = useRef(screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    scrollTo(0, 0);
    const h1 = document.querySelector('h1');
    h1?.setAttribute('tabindex', '-1');
    h1?.focus({ preventScroll: true });
  }, [screen]);

  const shared = { progress, theme, setTheme };
  if (entry) return <LessonView key={entry.lesson.id} entry={entry} setProgress={setProgress} {...shared} />;
  const site = { ...shared, onErase: () => setProgress(empty()), onImport: setProgress };
  return screen === 'rutas' ? <RoutesView route={route} {...site} /> : screen === 'componentes' ? <LibraryView slug={item} {...site} /> : <HomeView {...site} />;
}
