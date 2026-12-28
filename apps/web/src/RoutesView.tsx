import { ROUTES, type Route } from '@learn-micro/lessons';
import { ButtonThumb, BuzzerThumb, DhtThumb, Esp32Art, LedThumb, PicoArt, PotThumb, RobotArt, ServoThumb, SonarThumb, UnoArt } from './art/art';
import { LED_ART } from './art/led';
import { Icon } from './art/icons';
import { Logo } from './art/Logo';
import { LESSONS } from './lib/lessons';
import type { Progress } from './lib/progress';
import { countDone, Slots } from './panels/Header';
import { Settings, type SettingsProps } from './panels/Settings';

const BOARD_ART: Record<string, { box: string; Art: () => React.JSX.Element }> = {
  uno: { box: '146 344 413 300', Art: UnoArt },
  esp32: { box: '0 0 44 83.2', Art: Esp32Art },
  pico: { box: '552 72 116.2 287', Art: PicoArt },
  robot: { box: '0 0 78.4 82.3', Art: RobotArt },
};
const Led = () => <g transform="translate(56 0) scale(-1 1)"><LedThumb /></g>;
const Three = () => <>{(['red', 'yellow', 'green'] as const).map((c, i) => <g key={c} transform={`translate(${(i - 1) * 25})`}><LedThumb fill={LED_ART[c].thumb} /></g>)}</>;
const Car = () => <g transform="translate(7 0) scale(.54)"><RobotArt /></g>;
const Dodger = () => <><g transform="translate(0 5) scale(.48)"><RobotArt /></g><g transform="translate(39 3)"><rect y="1.5" width="16" height="16" rx="1.5" fill="#8a5a2b" /><rect width="16" height="16" rx="1.5" fill="#c98f4e" /><path d="M8 0V16" stroke="#e3bd87" strokeWidth="3" /></g></>;
const Follower = () => <><path d="M17.7 20V11Q17.7 3 25.7 3H37Q45 3 45 11V45" fill="none" stroke="currentColor" strokeWidth="4" /><g transform="translate(2 12) scale(.4)"><RobotArt /></g></>;
const LESSON_ART: Record<string, () => React.JSX.Element> = {
  'uno-02': Led, 'uno-03': Three, 'uno-04': ButtonThumb, 'uno-05': PotThumb, 'uno-06': SonarThumb, 'uno-07': ServoThumb, 'uno-08': DhtThumb, 'esp32-02': Led, 'esp32-03': ButtonThumb, 'esp32-04': PotThumb, 'esp32-05': SonarThumb, 'esp32-06': DhtThumb, 'pico-02': () => <LedThumb />,
  'pico-03': ButtonThumb, 'pico-04': PotThumb, 'pico-05': ServoThumb, 'pico-06': DhtThumb, 'robot-01': BuzzerThumb, 'robot-02': ServoThumb, 'robot-03': Car, 'robot-04': Dodger, 'robot-05': Follower,
};
const BoardArt = ({ id }: { id: string }) => { const { box, Art } = BOARD_ART[id]; return <svg viewBox={box} aria-hidden="true"><Art /></svg>; };

/** ¿Hay algo empezado en esa lección? */
const started = (p: Progress, id: string) => id in p.code || !!(p.found[id]?.length || p.benches[id]?.parts.length || p.benches[id]?.wires.length);

function LessonCard({ route, index, progress }: { route: Route; index: number; progress: Progress }) {
  const { title, detail } = route.lessons[index];
  const number = String(index + 1).padStart(2, '0');
  const id = `${route.id}-${number}`;
  const Art = LESSON_ART[id];
  const ready = Object.hasOwn(LESSONS, id);
  const state = !ready ? 'soon' : progress.done.includes(id) ? 'done' : started(progress, id) ? 'doing' : 'todo';
  const body = (
    <>
      <span className="card-top">
        <span className="number">{number}</span>
        <span className="state">
          {state === 'done' && <><Icon name="check" />Completada</>}
          {state === 'doing' && <><Icon name="arrow" />En curso</>}
          {state === 'todo' && 'Por hacer'}
          {state === 'soon' && 'Próximamente'}
        </span>
      </span>
      <span className="card-art">{Art ? <svg viewBox={id === 'uno-03' ? '-10 0 76 44.8' : '0 0 56 44.8'} aria-hidden="true"><Art /></svg> : index === 0 && <BoardArt id={route.id} />}</span>
      <strong>{title}</strong>
      <span className="detail">{detail}</span>
    </>
  );
  return <li>{ready ? <a className="lesson-card" data-state={state} href={`#/${id}`}>{body}</a> : <div className="lesson-card" data-state={state}>{body}</div>}</li>;
}

type Props = { route: Route } & SettingsProps;

/** Elegir placa y lección. */
export function RoutesView({ route, ...settings }: Props) {
  const { progress } = settings;
  return (
    <div className="routes">
      <header className="site-top"><Logo size={36} /><span className="wordmark">Learn <b>Micro</b></span><Settings {...settings} wide /></header>
      <main>
        <h1>Rutas de lecciones</h1>
        <nav aria-label="Placas">
          <ul className="route-cards">
            {ROUTES.map((r) => {
              const body = (
                <>
                  <span className="route-art"><BoardArt id={r.id} /></span>
                  <span className="route-text">
                    <span className="chip" data-channel={r.channel}>{r.channel}</span>
                    <strong>{r.name}</strong>
                    <span className="count">{r.board ? `${countDone(r, progress.done)} de ${r.total} lecciones` : `${r.total} lecciones`}</span>
                    <span className="go">{!r.board ? 'Próximamente' : r === route ? <><Icon name="check" />Ruta activa</> : 'Ver ruta'}</span>
                  </span>
                </>
              );
              return <li key={r.id}>{r.board ? <a className="route-card" href={`#/rutas/${r.id}`} aria-current={r === route || undefined}>{body}</a> : <div className="route-card" data-soon>{body}</div>}</li>;
            })}
          </ul>
        </nav>
        <section aria-labelledby="ruta">
          <div className="route-head">
            <h2 id="ruta">{route.name}</h2>
            <p>{route.tagline}</p>
            <p className="saved">{countDone(route, progress.done)} de {route.total} completadas · se guarda en este navegador <Slots route={route} done={progress.done} /></p>
          </div>
          <ol className="lesson-cards">{route.lessons.map((l, i) => <LessonCard key={l.title} route={route} index={i} progress={progress} />)}</ol>
          {route.lessons.length < route.total && <p className="more">Las demás lecciones de esta ruta se están preparando.</p>}
        </section>
      </main>
    </div>
  );
}
