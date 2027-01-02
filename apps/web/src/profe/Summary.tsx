import { useState } from 'react';
import { ISSUES, issueOf, isStuck, ROUTES, type Route } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { lessonId } from '../cards';
import { showCode } from '../lib/account';
import { Blank, Copy, MarkBox, MARKS, Note, Select, type Mark } from './bits';
import { ago, byNick, LESSON_INFO, people, times, type ClassDetail, type Pupil } from './data';

type Work = Pupil['work'][number];
export const markOf = (w?: Work): Mark => (!w ? 'todo' : w.done ? 'done' : isStuck(w.done, w.tries) ? 'stuck' : 'doing');
/** El error más reciente de una lección. */
const lastError = (w: Work) => Object.entries(w.tries?.errors ?? {}).sort(([, a], [, b]) => b.at(-1)! - a.at(-1)!).map(([code]) => issueOf(code)?.name).find(Boolean);
const SHOW = { todos: 'todos', ayuda: 'necesitan ayuda', nada: 'sin empezar', fin: 'ya terminaron' };

/** Cómo va toda la clase, lección por lección. */
export function Summary({ c }: { c: ClassDetail }) {
  const worked = c.students.flatMap((s) => s.work.map((w) => w.lesson.split('-')[0]));
  const first = c.assigned[0]?.lesson.split('-')[0];
  // Se abre en la ruta donde más se ha trabajado.
  const [routeId, setRoute] = useState(() => [...ROUTES].sort((a, b) => worked.filter((x) => x === b.id).length - worked.filter((x) => x === a.id).length)[0].id);
  const [show, setShow] = useState<keyof typeof SHOW>('todos');
  const route = ROUTES.find((r) => r.id === (worked.length ? routeId : first ?? routeId))!;
  if (!c.students.length) return <Blank title="Aún no entra nadie" actions={<Copy className="btn action" text={showCode(c.code)}>Copiar código</Copy>}>Comparte el código {showCode(c.code)}. El avance aparece cuando entre el primer estudiante.</Blank>;
  const ids = route.lessons.map((_, i) => lessonId(route, i));
  const at = (s: Pupil, id: string) => s.work.find((w) => w.lesson === id);
  const rows = [...c.students].sort(byNick).filter((s) => {
    const marks = ids.map((id) => markOf(at(s, id)));
    return show === 'todos' || (show === 'ayuda' ? marks.includes('stuck') : show === 'nada' ? marks.every((m) => m === 'todo') : marks.every((m) => m === 'done'));
  });
  const base = `#/profe/clase/${c.id}/estudiante`;
  const stuck = c.students.flatMap((s) => s.work.filter((w) => markOf(w) === 'stuck').map((w) => ({ s, w }))).sort((a, b) => b.w.tries!.n - a.w.tries!.n);
  const common = (Object.keys(ISSUES) as (keyof typeof ISSUES)[]).map((code) => ({ code, n: c.students.filter((s) => s.work.some((w) => w.tries?.errors[code])).length })).filter((e) => e.n).sort((a, b) => b.n - a.n).slice(0, 4);
  return (
    <div className="two">
      <section className="card" aria-labelledby="avance">
        <div className="card-head"><h2 id="avance">Avance por lección</h2>
          <Select plain label="Ruta" value={route.id} onChange={setRoute}>{ROUTES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
          <Select plain label="Ver" value={show} onChange={(v) => setShow(v as keyof typeof SHOW)}>{Object.entries(SHOW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </div>
        <ul className="legend" aria-hidden="true">{(Object.keys(MARKS) as Mark[]).map((m) => <li key={m}><MarkBox mute state={m} />{MARKS[m]}</li>)}</ul>
        <div className="grid-scroll" tabIndex={0} role="region" aria-labelledby="avance">
          <table className="grid">
            <thead><tr><th scope="col">Estudiante</th>{ids.map((id) => <th key={id} scope="col" title={LESSON_INFO[id].title}><b>{LESSON_INFO[id].number}</b>{LESSON_INFO[id].short}</th>)}<th scope="col">Última vez</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}>
                <th scope="row"><a href={`${base}/${s.id}`}>{s.nick}</a></th>
                {ids.map((id) => { const w = at(s, id); return <td key={id}>{w ? <a href={`${base}/${s.id}/${id}`}><MarkBox state={markOf(w)} /></a> : <MarkBox state="todo" />}</td>; })}
                <td>{ago(s.seenAt)}</td>
              </tr>
            ))}</tbody>
          </table>
          {!rows.length && <p className="soft none">Nadie está en ese grupo.</p>}
        </div>
        <p className="foot">{rows.length === c.students.length ? people(rows.length) : `${rows.length} de ${people(c.students.length)}`}<span>Orden: apodo</span></p>
      </section>
      <div className="side">
        <section className="card" aria-labelledby="ayuda">
          <h2 id="ayuda">{stuck.length > 0 && <Icon name="alert" size={20} />}Necesitan ayuda</h2>
          {stuck.length ? <ul className="help-list">{stuck.slice(0, 6).map(({ s, w }) => <li key={`${s.id}-${w.lesson}`}><div><b>{s.nick}</b><span>{name(w.lesson, route)}{lastError(w) && ` · ${lastError(w)}`} · {times(w.tries!.n)}</span></div><a className="link" href={`${base}/${s.id}/${w.lesson}`} aria-label={`Ver a ${s.nick}`}>Ver</a></li>)}</ul> : <p className="soft">Nadie se ha trabado. Aparece aquí quien lleve 3 intentos o más sin terminar una lección.</p>}
          {stuck.length > 6 && <p className="soft">Y {stuck.length - 6} más.</p>}
        </section>
        <section className="card" aria-labelledby="errores">
          <h2 id="errores">Errores de conexión más comunes</h2>
          {common.length ? <ul className="bars">{common.map((e) => <li key={e.code}><span>{ISSUES[e.code].name}</span><span>{people(e.n)}</span><i style={{ '--part': e.n / common[0].n } as React.CSSProperties} /></li>)}</ul> : <p className="soft">Todavía no hay errores anotados.</p>}
        </section>
        {common.length > 0 && <Note icon="bulb" tone="hint" title="Para la próxima clase"><p>{ISSUES[common[0].code].review}</p></Note>}
      </div>
    </div>
  );
}
/** «Lección 02», con la ruta si no es la que se está viendo. */
const name = (id: string, here: Route) => { const l = LESSON_INFO[id]; return !l ? id : l.route.id === here.id ? `Lección ${l.number}` : `${l.route.name} ${l.number}`; };
