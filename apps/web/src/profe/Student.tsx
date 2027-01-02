import { useEffect, useMemo, useState } from 'react';
import { issueOf, ROUTES } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { Still } from '../bench/Still';
import { lessonId } from '../cards';
import { fromWork, showCode } from '../lib/account';
import { LESSONS } from '../lib/lessons';
import { emptyBench, type Bench } from '../lib/progress';
import { ReadOnly } from '../panels/CodePanel';
import { Ask, Copy, Loading, MarkBox, MARKS, Select, Trouble } from './bits';
import { ago, LESSON_INFO, times, useCall, useLoad, type ClassDetail } from './data';
import { markOf } from './Summary';

type Detail = { id: number; nick: string; classId: number; seenAt: number; reset: boolean; note: string; work: Parameters<typeof fromWork>[0] };
const list = new Intl.ListFormat('es');
const firstOf = (route: string) => `${route}-01`;

/** El circuito y el código de una lección, para mirar. Sin código guardado, es el de la lección. */
export function Look({ lesson: id, bench, code, title }: { lesson: string; bench?: Bench; code?: string; title: string }) {
  const entry = LESSONS[id];
  const tour = entry.lesson.steps.some((s) => s.finds);
  return (
    <>
      <section className="look-circuit" aria-label="Circuito">
        <div className="look-head"><h2>{title}</h2><span className="tag">Solo lectura</span></div>
        <div className="mat still-box"><Still lesson={entry.lesson} bench={bench ?? emptyBench()} name={tour ? 'La placa de la lección' : 'Circuito del estudiante'} /></div>
        {tour && <p className="soft">En esta lección se explora la placa: no se arma un circuito.</p>}
      </section>
      <section className="look-code" aria-label="Código">
        <div className="look-head"><h2>Su código</h2><span className="tag">Solo lectura</span></div>
        <div className="editor"><header className="bar"><Icon name="code" /><h3 className="mono">{entry.lesson.file}</h3>{code === undefined && <span>Sin cambios</span>}</header><ReadOnly code={code ?? entry.original} file={entry.lesson.file} /></div>
      </section>
    </>
  );
}

/** Todo lo de un estudiante: sus lecciones, el circuito, el código, una nota y su PIN. */
export function Student({ c, id, lesson, onChange }: { c: ClassDetail; id: number; lesson?: string; onChange: () => void }) {
  const call = useCall();
  const { data, fail, load } = useLoad<Detail>(`estudiantes/${id}`);
  const progress = useMemo(() => data && fromWork(data.work), [data]);
  const [asking, setAsking] = useState(false);
  const [temporary, setTemporary] = useState<{ code: string; until: number } | null>(null);
  if (!data || !progress) return fail ? <Trouble fail={fail} title="No pudimos abrir a ese estudiante" retry={load}><a className="btn outline" href={`#/profe/clase/${c.id}`}>Volver a {c.name}</a></Trouble> : <Loading name="Cargando su avance" />;
  const open = lesson && Object.hasOwn(LESSONS, lesson) ? lesson : data.work.at(-1)?.lesson ?? c.assigned[0]?.lesson ?? 'uno-01';
  const { route, number } = LESSON_INFO[open];
  const base = `#/profe/clase/${c.id}/estudiante/${id}`;
  const workOf = (id: string) => { const w = data.work.find((w) => w.lesson === id); return w && { lesson: id, done: w.done, tries: progress.tries?.[id] }; };
  const tries = progress.tries?.[open];
  const errors = Object.entries(tries?.errors ?? {}).flatMap(([code, at]) => { const e = issueOf(code); return e ? [{ code, name: e.name, at }] : []; }).sort((a, b) => b.at.at(-1)! - a.at.at(-1)!);
  return (
    <div className="pupil">
      <div className="pupil-side">
        <a className="link" href={`#/profe/clase/${c.id}`}>Volver a {c.name}</a>
        <h2 className="pupil-name">{data.nick}</h2>
        <p className="soft">Última vez: {ago(data.seenAt).toLowerCase()}</p>
        <div className="card">
          <Select label="Ruta" value={route.id} onChange={(r) => { location.hash = `${base}/${data.work.findLast((w) => w.lesson.startsWith(`${r}-`))?.lesson ?? firstOf(r)}`; }}>{ROUTES.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
          <ul className="pupil-lessons">{route.lessons.map((l, i) => {
            const id = lessonId(route, i); const w = workOf(id); const m = markOf(w);
            return <li key={id}><a href={`${base}/${id}`} aria-current={id === open ? 'true' : undefined}><MarkBox mute state={m} /><span><b>{LESSON_INFO[id].number} {l.title}</b>{MARKS[m]}{w?.tries && ` · ${times(w.tries.n)}`}</span></a></li>;
          })}</ul>
        </div>
        <div className="card pin-card"><div><b>PIN</b><span>{data.reset ? 'Falta que cree el nuevo.' : 'Tú no lo ves.'}</span></div><button className="btn outline" onClick={() => setAsking(true)}>Restablecer PIN</button></div>
      </div>
      <div className="look">
        <Look lesson={open} bench={progress.benches[open]} code={progress.code[open]} title={`${workOf(open) ? 'Circuito' : 'Sin empezar'} · Lección ${number}`} />
      </div>
      <section className="card pupil-errors" aria-labelledby="sus-errores">
        <h2 id="sus-errores">{errors.length > 0 && <Icon name="alert" size={20} />}Errores en esta lección</h2>
        {errors.length ? <ul>{errors.map((e) => <li key={e.code}><span>{e.name}</span><span>{e.at.length === 1 ? 'Intento' : 'Intentos'} {list.format(e.at.map(String))}{e.at.at(-1)! < tries!.n && ', ya corregido'}</span></li>)}</ul> : <p className="soft">{tries ? 'Ninguno en sus intentos.' : 'Todavía no la ha ejecutado.'}</p>}
      </section>
      <PrivateNote id={id} note={data.note} />
      {asking && <Ask title={`¿Restablecer el PIN de ${data.nick}?`} yes="Restablecer PIN" onClose={() => setAsking(false)} onYes={async () => { const r = await call<{ code: string; until: number }>('POST', `estudiantes/${id}/pin`); if (r.fail) return r.fail; setAsking(false); setTemporary(r.data); load(); onChange(); }}>
        <p>Su PIN actual deja de servir y se cierra su sesión. Su avance no se borra.</p>
        <p className="soft">Te damos un código temporal para que cree un PIN nuevo. Tú no ves ni el anterior ni el nuevo.</p>
      </Ask>}
      {temporary && <Ask title={`Código temporal de ${data.nick}`} closeName="Listo" onClose={() => setTemporary(null)}>
        <p className="big-code">{showCode(temporary.code)}</p>
        <p>Dáselo solo a {data.nick}. En «Unirme a una clase» elige «Ya tengo PIN» y luego «Ya tengo el código temporal».</p>
        <p className="soft">Sirve una sola vez, hasta mañana a las {new Date(temporary.until).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })}. Cuando cierres esto no se vuelve a mostrar.</p>
        <Copy text={showCode(temporary.code)}>Copiar código</Copy>
      </Ask>}
    </div>
  );
}

function PrivateNote({ id, note }: { id: number; note: string }) {
  const call = useCall();
  const [text, setText] = useState(note);
  const [said, setSaid] = useState('');
  const [kept, setKept] = useState(note);
  useEffect(() => { setText(note); setKept(note); }, [note]);
  return (
    <section className="note" aria-labelledby="nota">
      <label id="nota" htmlFor="f-note">Nota privada del profe</label>
      <textarea id="f-note" value={text} maxLength={2000} rows={3} onChange={(e) => { setText(e.target.value); setSaid(''); }} />
      <div className="row"><button className="btn primary" disabled={text === kept} onClick={async () => { const r = await call('PATCH', `estudiantes/${id}`, { note: text }); if (r.fail) setSaid(r.fail.error); else { setKept(text); setSaid('Guardada'); } }}>Guardar nota</button><span className="soft" role="status">{said || 'El estudiante no la ve.'}</span></div>
    </section>
  );
}
