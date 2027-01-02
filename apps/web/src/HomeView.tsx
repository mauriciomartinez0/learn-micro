import { doneSteps, ROUTES, upNext, withGiven } from '@learn-micro/lessons';
import { Icon } from './art/icons';
import { BoardArt, LessonCard, RouteCards, started, stateOf } from './cards';
import { ClassStrip, SavedIn } from './clase/session';
import { LESSONS } from './lib/lessons';
import { emptyBench, type Progress } from './lib/progress';
import { countDone, Slots } from './panels/Header';
import type { SettingsProps } from './panels/Settings';
import { Site } from './Site';

/** El dibujo de la portada mide 1440 x 303. De cada placa: dónde empieza, cuánto ocupa, y de dónde sale, a qué altura cruza y a dónde llega su cable. */
const SCENE = { w: 1440, h: 303, tag: 109, art: 157 };
const BOARDS: Record<string, { x: number; w: number; from: number; lane: number; plug: number; color: string }> = {
  uno: { x: 52, w: 295, from: 580, lane: 69, plug: 200, color: '#FFC928' },
  esp32: { x: 481, w: 132, from: 610, lane: 89, plug: 547, color: '#5CC8E8' },
  pico: { x: 842, w: 102, from: 640, lane: 89, plug: 893, color: '#F59AC0' },
  robot: { x: 1145, w: 190, from: 670, lane: 69, plug: 1240, color: '#9ADB6A' },
};
const cable = ({ from, lane, plug }: (typeof BOARDS)[string]) => {
  const r = plug > from ? 12 : -12;
  return `M${from} 4V${lane - 12}Q${from} ${lane} ${from + r} ${lane}H${plug - r}Q${plug} ${lane} ${plug} ${lane + 12}V152`;
};
const percent = (n: number, of: number) => `${(n / of) * 100}%`;

const Hero = () => (
  <section className="hero mat">
    <h1>Arma circuitos sin quemar nada</h1>
    <p><span className="long">Conecta piezas, escribe el código y mira cómo responde la placa. Todo en el navegador.</span><span className="brief">Conecta, programa y mira qué pasa.</span></p>
    <div className="hero-actions"><a className="btn action" href="#/uno-01">Empezar con Arduino</a><a className="btn ghost" href="#/rutas">Ver todas las rutas</a></div>
    <nav className="scene" aria-label="Placas">
      <svg viewBox={`0 0 ${SCENE.w} ${SCENE.h}`} aria-hidden="true">
        {Object.values(BOARDS).map((b) => (
          <g key={b.plug} fill="none"><path d={cable(b)} stroke="#10201c" strokeWidth="9" /><path d={cable(b)} stroke={b.color} strokeWidth="6" /><path d={`M${b.from} 0V13M${b.plug} 147V158`} stroke="#10201c" strokeWidth="12" /></g>
        ))}
      </svg>
      {ROUTES.map((r) => {
        const b = BOARDS[r.id];
        const height = SCENE.h - SCENE.tag;
        return (
          <a key={r.id} className="scene-board" href={`#/rutas/${r.id}`} style={{ left: percent(b.x, SCENE.w), width: percent(b.w, SCENE.w), top: percent(SCENE.tag, SCENE.h) }}>
            <span className="scene-tag" style={{ left: `calc(${percent(b.plug - b.x, b.w)} + 18px)` }}><span className="chip" data-channel={r.channel}>{r.channel}</span>{r.name}</span>
            <span className="scene-art" style={{ top: percent(SCENE.art - SCENE.tag, height) }}><BoardArt id={r.id} /></span>
          </a>
        );
      })}
    </nav>
  </section>
);

/** En qué paso va una lección empezada. Nulo si no ha hecho ninguno. */
function stepAt(p: Progress, id: string) {
  const { lesson } = LESSONS[id];
  const placed = doneSteps(lesson, withGiven(lesson, p.benches[id] ?? emptyBench()));
  const done = lesson.steps.map((s, i) => (s.finds ? s.finds.some((f) => p.found[id]?.includes(f)) : placed[i]));
  const at = done.indexOf(false);
  return done.includes(true) && at !== -1 ? { number: at + 1, of: done.length, text: lesson.steps[at].text } : null;
}
const place = (id: string) => { const [route, number] = id.split('-'); return { route: ROUTES.find((r) => r.id === route)!, index: Number(number) - 1 }; };

/** La página de inicio: qué es esto y por dónde seguir. */
export function HomeView(settings: SettingsProps) {
  const { progress } = settings;
  // Los progresos de antes no dicen cuál fue la última: se toma la del último circuito.
  const last = progress.last ?? Object.keys(progress.benches).at(-1) ?? progress.done.at(-1);
  const [now, ...later] = upNext(progress.done, last);
  const { route, index } = place(now ?? 'uno-01');
  const cards = later.slice(0, 3);
  const suggested = cards.find((id) => stateOf(progress, id) === 'todo');
  const step = now ? stepAt(progress, now) : null;
  const going = !!now && (started(progress, now) || last === now);
  return (
    <Site here="inicio" banner={<Hero />} {...settings}>
      <ClassStrip />
      <section aria-labelledby="seguir">
        <div className="route-head">
          <h2 id="seguir">{!last ? 'Empieza por aquí' : now ? 'Sigue donde quedaste' : '¡Lo terminaste todo!'}</h2>
          {now && <p className="saved">{route.name}: {countDone(route, progress.done)} de {route.total} completadas · <SavedIn /> <Slots route={route} done={progress.done} /></p>}
        </div>
        <div className="resume">
          <div className="resume-now">
            <p className="mono">{now ? `${route.name} · Lección ${now.split('-')[1]}` : `${progress.done.length} lecciones completadas`}</p>
            <h3>{now ? route.lessons[index].title : 'Ya sabes armar y programar circuitos'}</h3>
            <p>{!now ? 'Puedes volver a cualquier lección, cambiar su programa y probar tus ideas.' : step ? <><b>Paso {step.number} de {step.of}.</b> {step.text}</> : LESSONS[now].lesson.intro}</p>
            <a className="btn action" href={now ? `#/${now}` : '#/rutas'}>{!now ? 'Ver las rutas' : going ? 'Continuar' : 'Empezar'}<Icon name="arrow" /></a>
          </div>
          {cards.length > 0 && <ol className="lesson-cards">{cards.map((id) => { const at = place(id); return <LessonCard key={id} {...at} progress={progress} suggested={id === suggested} chip={at.route !== route} />; })}</ol>}
        </div>
      </section>
      <section className="home-routes" aria-labelledby="placas"><h2 id="placas">Elige tu placa</h2><RouteCards progress={progress} /></section>
    </Site>
  );
}
