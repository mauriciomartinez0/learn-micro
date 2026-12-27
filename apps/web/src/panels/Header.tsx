import type { Lesson, Route } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { Logo } from '../art/Logo';
import { BOARD_UI } from '../lib/lessons';
import { Settings, type SettingsProps } from './Settings';

/** Lecciones hechas de una ruta, de un vistazo. */
export function Slots({ route, done, here }: { route: Route; done: string[]; here?: string }) {
  return (
    <span className="slots" aria-hidden="true">
      {Array.from({ length: route.total }, (_, i) => {
        const n = String(i + 1).padStart(2, '0');
        return <i key={n} data-done={done.includes(`${route.id}-${n}`) || undefined} data-here={n === here || undefined} />;
      })}
    </span>
  );
}
export const countDone = (route: Route, done: string[]) => done.filter((d) => d.startsWith(`${route.id}-`)).length;

export function Header({ lesson, route, step, ...settings }: { lesson: Lesson; route: Route; step: number } & SettingsProps) {
  const { done } = settings.progress;
  return (
    <header className="top">
      <a className="back" href={`#/rutas/${route.id}`} aria-label="Volver a las rutas"><Icon name="back" /></a>
      <Logo />
      <div className="crumbs"><span className="chip" data-channel={route.channel}>{route.channel}</span><span>{route.name}</span><i>/</i><strong>Lección {lesson.number}</strong></div>
      <div className="mobile-title"><span className="mono">{route.id === lesson.board ? BOARD_UI[lesson.board].short : route.name} · Lección {lesson.number}</span><strong>{lesson.title}</strong></div>
      <span className="mono step-count">{step} de {lesson.steps.length}</span>
      <div className="route"><span>{countDone(route, done)} de {route.total} completadas</span><Slots route={route} done={done} here={lesson.number} /></div>
      <Settings {...settings} />
    </header>
  );
}
