import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { PART_PAGES, ROUTES } from '@learn-micro/lessons';
import { JoinView } from './clase/JoinView';
import { SessionNotice } from './clase/session';
import { HomeView } from './HomeView';
import { LessonView } from './LessonView';
import { LibraryView } from './LibraryView';
import { Account, AULA, useAccount } from './lib/account';
import { LESSONS } from './lib/lessons';
import { saveEsp32 } from './lib/offline';
import { empty } from './lib/progress';
import type { Theme } from './panels/Settings';
import { RoutesView } from './RoutesView';

// Un estudiante no necesita bajar el panel del profesor.
const ProfeView = lazy(() => import('./profe/ProfeView'));

const readTheme = (): Theme => { try { return localStorage.getItem('learn-micro:tema') === 'oscuro' ? 'oscuro' : 'claro'; } catch { return 'claro'; } };

/** La dirección dice qué se ve: `#/pico-02` es una lección, `#/rutas/pico`, sus lecciones, `#/componentes/led`, una pieza, `#/clase`, unirse a una clase, y `#/profe`, el panel del profesor. Sin nada, el inicio. */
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
  const account = useAccount();
  const { progress, setProgress } = account;
  const [theme, setTheme] = useState<Theme>(readTheme);
  const path = useHash();
  const entry = Object.hasOwn(LESSONS, path) ? LESSONS[path] : null;
  const [section, item = ''] = path.split('/');
  const route = ROUTES.find((r) => r.id === item && r.board) ?? ROUTES[0];

  const open = entry?.lesson.id;
  useEffect(() => { if (open) setProgress((p) => (p.last === open ? p : { ...p, last: open })); }, [open, setProgress]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('learn-micro:tema', theme); } catch { /* sin almacenamiento */ }
  }, [theme]);
  // Al pasar de una pantalla a otra, el foco va al título: el lector de pantalla lo anuncia y Tab sigue desde ahí.
  const heavy = entry?.lesson.board === 'esp32';
  useEffect(() => { if (heavy) saveEsp32(); }, [heavy]);
  const screen = open ?? (section === 'rutas' || section === 'componentes' || section === 'clase' || (AULA && section === 'profe') ? section : 'inicio');
  const part = PART_PAGES.find((p) => p.slug === item);
  const title = entry ? entry.lesson.title : screen === 'rutas' ? 'Rutas de lecciones' : screen === 'componentes' ? (part ? `${part.name} · Componentes` : 'Componentes') : screen === 'clase' ? 'Únete a tu clase' : screen === 'profe' ? 'Panel del profe' : null;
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
  const site = { ...shared, onErase: () => setProgress(empty()), onImport: setProgress };
  return (
    <Account value={AULA ? account : null}>
      {entry ? <LessonView key={entry.lesson.id} entry={entry} setProgress={setProgress} {...shared} />
        : screen === 'rutas' ? <RoutesView route={route} {...site} />
        : screen === 'componentes' ? <LibraryView slug={item} {...site} />
        : screen === 'clase' ? <JoinView code={item} />
        : screen === 'profe' ? <Suspense fallback={null}><ProfeView path={path.split('/').slice(1).join('/')} theme={theme} setTheme={setTheme} /></Suspense>
        : <HomeView {...site} />}
      {screen !== 'clase' && screen !== 'profe' && <SessionNotice />}
    </Account>
  );
}
