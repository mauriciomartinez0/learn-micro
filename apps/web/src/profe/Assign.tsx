import { useState } from 'react';
import { ROUTES } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { lessonId } from '../cards';
import { dueText } from '../lib/account';
import { Note } from './bits';
import { LESSON_INFO, people, useCall, type ClassDetail } from './data';

const plural = (n: number) => (n === 1 ? '1 lección' : `${n} lecciones`);
export const Chip = ({ id }: { id: string }) => <span className="chip" data-channel={LESSON_INFO[id].route.channel}>{LESSON_INFO[id].route.channel}</span>;

/** Asignar no abre ni cierra nada: resalta las lecciones a toda la clase. */
export function Assign({ c, onChange }: { c: ClassDetail; onChange: () => void }) {
  const call = useCall();
  const [routeId, setRoute] = useState('uno');
  const [picked, setPicked] = useState<string[]>([]);
  const [due, setDue] = useState('');
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const route = ROUTES.find((r) => r.id === routeId)!;
  const flip = (id: string) => { setSaid(null); setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };
  const send = async (method: string, path: string, body?: unknown, text = '') => {
    setBusy(true);
    const r = await call(method, `clases/${c.id}/asignadas${path}`, body);
    setBusy(false);
    setSaid(r.fail ? { text: r.fail.error, bad: true } : { text });
    if (!r.fail) { onChange(); if (body) { setPicked([]); setDue(''); } }
  };
  return (
    <div className="two">
      <section aria-labelledby="asignar">
        <h2 id="asignar" className="big">Asignar lecciones</h2>
        <p className="lead">Elige de cualquier ruta. Las lecciones siguen abiertas: asignar solo las resalta.</p>
        <div className="route-tabs" role="group" aria-label="Ruta">{ROUTES.map((r) => <button key={r.id} aria-pressed={r.id === routeId} onClick={() => setRoute(r.id)}><span className="chip" data-channel={r.channel}>{r.channel}</span>{r.name}</button>)}</div>
        <ul className="pick-list">{route.lessons.map((l, i) => {
          const id = lessonId(route, i); const given = c.assigned.find((a) => a.lesson === id);
          return (
            <li key={id} data-on={picked.includes(id) || undefined}>
              <label><input type="checkbox" checked={picked.includes(id)} onChange={() => flip(id)} /><span className="mono">{LESSON_INFO[id].number}</span><span><b>{l.title}</b><small>{l.detail}</small></span></label>
              {given && <><span className="suggested"><Icon name="flag" />Asignada{given.due && ` · ${dueText(given.due)}`}</span><button className="link" disabled={busy} aria-label={`Quitar ${l.title} de las asignadas`} onClick={() => send('DELETE', `/${id}`, undefined, 'Ya no está asignada.')}>Quitar</button></>}
            </li>
          );
        })}</ul>
      </section>
      <div className="side">
        <section className="card" aria-labelledby="vas">
          <h2 id="vas">{picked.length ? `Vas a asignar ${plural(picked.length)}` : 'Elige las lecciones'}</h2>
          {picked.length > 0 && <ul className="picked">{picked.map((id) => <li key={id}><Chip id={id} />{LESSON_INFO[id].number} {LESSON_INFO[id].title}</li>)}</ul>}
          <p className="to"><b>Para</b>Toda la clase {c.name} · {people(c.students.length)}</p>
          <div className="field"><label htmlFor="f-due">Fecha límite (opcional)</label><input id="f-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} /><p className="help">Es un recordatorio. Nada se cierra después.</p></div>
          <button className="btn action" disabled={!picked.length || busy} onClick={() => send('PUT', '', { lessons: picked, due: due || null }, `Listo: ${plural(picked.length)} para ${c.name}.`)}>{picked.length ? `Asignar ${plural(picked.length)}` : 'Asignar'}</button>
          {said && <p className={said.bad ? 'bad' : 'good'} role="status"><Icon name={said.bad ? 'alert' : 'check'} size={18} />{said.text}</p>}
        </section>
        <Note icon="bulb" tone="hint" title="Cómo lo ve el estudiante"><p>La lección aparece con la marca «Asignada» y la fecha, si pusiste una.</p></Note>
      </div>
    </div>
  );
}
