import { useMemo, useState } from 'react';
import { isWired } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { fromWork } from '../lib/account';
import { LESSONS } from '../lib/lessons';
import { emptyBench } from '../lib/progress';
import { Blank, Loading, Note, Select, Trouble } from './bits';
import { ago, byNick, daysAgo, LESSON_INFO, lessonName, times, useCall, useLoad, type ClassDetail, type DeliveryRow, type DeliveryState } from './data';
import { Look } from './Student';

const STATE: Record<DeliveryState, { name: string; icon: 'clock' | 'check' | 'reset'; tone: string }> = { 'por-revisar': { name: 'Por revisar', icon: 'clock', tone: 'waiting' }, revisada: { name: 'Revisada', icon: 'check', tone: 'good' }, cambio: { name: 'Pediste un cambio', icon: 'reset', tone: 'waiting' } };
const DAYS = { '7': 'Últimos 7 días', '30': 'Últimos 30 días', todas: 'Todas' };

/** Las lecciones que entregó la clase. Con `at`, se revisa una. */
export function Deliveries({ c, at: [student, lesson], onChange }: { c: ClassDetail; at: string[]; onChange: () => void }) {
  const { data, fail, load } = useLoad<DeliveryRow[]>(`clases/${c.id}/entregas`);
  const [seen, setSeen] = useState(false);
  const [which, setWhich] = useState({ lesson: '', student: '', days: 'todas' });
  const base = `#/profe/clase/${c.id}/entregas`;
  if (!data) return fail ? <Trouble fail={fail} title="No pudimos cargar las entregas" retry={load} /> : <Loading name="Cargando las entregas" />;
  const waiting = data.filter((d) => d.state === 'por-revisar');
  if (student && lesson) return <Review key={`${student}-${lesson}`} student={Number(student)} lesson={lesson} queue={waiting} base={base} onDone={() => { load(); onChange(); }} />;
  const rows = (seen ? data.filter((d) => d.state !== 'por-revisar').reverse() : waiting)
    .filter((d) => (!which.lesson || d.lesson === which.lesson) && (!which.student || d.student === Number(which.student)) && (which.days === 'todas' || daysAgo(d.sentAt) < Number(which.days)));
  const nicks = [...new Map(data.map((d) => [d.student, d])).values()].sort(byNick);
  const filtered = which.lesson || which.student || which.days !== 'todas';
  return (
    <section aria-labelledby="entregas">
      <h2 id="entregas" className="big">Entregas</h2>
      <div className="filters">
        <div className="segmented" role="group" aria-label="Cuáles">{[[false, `Por revisar (${waiting.length})`], [true, `Revisadas (${data.length - waiting.length})`]].map(([v, name]) => <button key={String(v)} aria-pressed={seen === v} onClick={() => setSeen(v as boolean)}>{name}</button>)}</div>
        <Select label="Lección" value={which.lesson} onChange={(v) => setWhich({ ...which, lesson: v })}><option value="">Todas</option>{[...new Set(data.map((d) => d.lesson))].sort().map((id) => <option key={id} value={id}>{LESSON_INFO[id]?.route.name} {lessonName(id)}</option>)}</Select>
        <Select label="Estudiante" value={which.student} onChange={(v) => setWhich({ ...which, student: v })}><option value="">Todos</option>{nicks.map((d) => <option key={d.student} value={d.student}>{d.nick}</option>)}</Select>
        <Select label="Fecha" value={which.days} onChange={(v) => setWhich({ ...which, days: v })}>{Object.entries(DAYS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
      </div>
      {rows.length ? (
        <div className="grid-scroll card flush">
          <table className="rows">
            <thead><tr><th scope="col">Estudiante</th><th scope="col">Lección</th><th scope="col">Entregada</th><th scope="col">Intentos</th><th scope="col">Estado</th><th><span className="sr-only">Abrir</span></th></tr></thead>
            <tbody>{rows.map((d) => <tr key={`${d.student}-${d.lesson}`}><th scope="row">{d.nick}</th><td>{lessonName(d.lesson)}</td><td>{ago(d.sentAt)}</td><td>{d.tries}</td><td><span className={STATE[d.state].tone}><Icon name={STATE[d.state].icon} size={18} />{STATE[d.state].name}</span></td><td><a className="link" href={`${base}/${d.student}/${d.lesson}`} aria-label={`${seen ? 'Ver' : 'Revisar'} a ${d.nick}, ${lessonName(d.lesson)}`}>{seen ? 'Ver' : 'Revisar'}</a></td></tr>)}</tbody>
          </table>
        </div>
      ) : filtered ? <p className="soft none">Ninguna entrega coincide con esos filtros.</p>
        : <Blank art={false} title={seen ? 'Todavía no has revisado entregas' : 'No hay entregas por revisar'} actions={<><a className="btn action" href={`#/profe/clase/${c.id}/asignar`}>Asignar lecciones</a>{!seen && data.length > 0 && <button className="btn outline" onClick={() => setSeen(true)}>Ver revisadas</button>}</>}>Cuando un estudiante entregue una lección, aparece aquí.</Blank>}
    </section>
  );
}

type Full = Omit<DeliveryRow, 'student'> & { comment: string; bench?: unknown; code?: string };
function Review({ student, lesson, queue, base, onDone }: { student: number; lesson: string; queue: DeliveryRow[]; base: string; onDone: () => void }) {
  const call = useCall();
  const { data, fail, load } = useLoad<Full>(`estudiantes/${student}/entregas/${lesson}`);
  const [comment, setComment] = useState<string | null>(null);
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  const own = useMemo(() => data && fromWork([{ lesson, done: true, bench: data.bench, code: data.code }]), [data, lesson]);
  if (!data || !own) return fail ? <Trouble fail={fail} title="No pudimos abrir esa entrega" retry={load}><a className="btn outline" href={base}>Volver a Entregas</a></Trouble> : <Loading name="Abriendo la entrega" />;
  const at = queue.findIndex((d) => d.student === student && d.lesson === lesson);
  const go = (d?: DeliveryRow) => (d ? `${base}/${d.student}/${d.lesson}` : base);
  const { lesson: l } = LESSONS[lesson];
  const bench = own.benches[lesson] ?? emptyBench();
  const text = comment ?? data.comment;
  const send = async (state: DeliveryState) => {
    setBusy(true); setBad('');
    const r = await call('PATCH', `estudiantes/${student}/entregas/${lesson}`, { state, comment: text });
    setBusy(false);
    if (r.fail) { setBad(r.fail.error); return; }
    onDone();
    // Sigue con la próxima, sin volver a la lista.
    location.hash = go(queue[at + 1] ?? queue[at - 1]);
  };
  return (
    <div className="review">
      <div className="review-head"><a className="link" href={base}>Volver a Entregas</a><h2>{data.nick} · {LESSON_INFO[lesson].route.name}, lección {LESSON_INFO[lesson].number}</h2><p className="soft">Entregada {ago(data.sentAt).toLowerCase()} · {times(data.tries)} · {STATE[data.state].name}</p></div>
      <div className="look"><Look lesson={lesson} bench={bench} code={own.code[lesson]} title={LESSON_INFO[lesson].title} /></div>
      {!l.steps.some((s) => s.finds) && (isWired(l, bench) ? <Note icon="check" tone="ok" title="El circuito es el de la lección" /> : <Note icon="bulb" tone="hint" title="El circuito no es igual al de la lección"><p>Lo pudo cambiar después de terminarla. Mira si aún cumple.</p></Note>)}
      <section className="comment" aria-labelledby="comentario">
        <h2 id="comentario">Tu comentario</h2>
        <textarea aria-labelledby="comentario" rows={7} maxLength={1000} value={text} onChange={(e) => { setComment(e.target.value); setBad(''); }} />
        <p className="help">Solo lo ve este estudiante.</p>
        {bad && <p className="bad" role="alert"><Icon name="alert" size={18} />{bad}</p>}
        <button className="btn action" aria-disabled={busy} onClick={() => !busy && send('revisada')}>Marcar como revisada</button>
        <button className="btn outline" aria-disabled={busy} onClick={() => !busy && send('cambio')}>Pedir un cambio</button>
        {at !== -1 && queue.length > 1 && <nav className="pager" aria-label="Entregas por revisar">{at > 0 ? <a className="link" href={go(queue[at - 1])}>Anterior</a> : <span />}<span>{at + 1} de {queue.length} por revisar</span>{at < queue.length - 1 ? <a className="link" href={go(queue[at + 1])}>Siguiente</a> : <span />}</nav>}
      </section>
    </div>
  );
}
