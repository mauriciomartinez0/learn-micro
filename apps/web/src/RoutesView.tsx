import type { Route } from '@learn-micro/lessons';
import { LessonCard, lessonId, RouteCards, stateOf } from './cards';
import { SavedIn } from './clase/session';
import { countDone, Slots } from './panels/Header';
import type { SettingsProps } from './panels/Settings';
import { Site } from './Site';

type Props = { route: Route } & SettingsProps;

/** Elegir placa y lección. */
export function RoutesView({ route, ...settings }: Props) {
  const { progress } = settings;
  const next = route.lessons.findIndex((_, i) => stateOf(progress, lessonId(route, i)) === 'todo');
  return (
    <Site here="rutas" {...settings}>
      <h1>Rutas de lecciones</h1>
      <RouteCards progress={progress} here={route} />
      <section aria-labelledby="ruta">
        <div className="route-head">
          <h2 id="ruta">{route.name}</h2>
          <p>{route.tagline}</p>
          <p className="saved">{countDone(route, progress.done)} de {route.total} completadas · <SavedIn /> <Slots route={route} done={progress.done} /></p>
        </div>
        <ol className="lesson-cards">{route.lessons.map((l, i) => <LessonCard key={l.title} route={route} index={i} progress={progress} suggested={i === next} />)}</ol>
        {route.lessons.length < route.total && <p className="more">Las demás lecciones de esta ruta se están preparando.</p>}
      </section>
    </Site>
  );
}
