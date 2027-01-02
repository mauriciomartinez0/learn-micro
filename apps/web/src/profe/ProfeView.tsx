import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icon } from '../art/icons';
import { Logo } from '../art/Logo';
import { ask, showCode, type Fail } from '../lib/account';
import { Menu } from '../panels/Menu';
import type { Theme } from '../panels/Settings';
import { Assign } from './Assign';
import { Ask, Blank, Copy, Loading, Note, Trouble } from './bits';
import { ClassSettings } from './ClassSettings';
import { joinUrl, lessonName, people, Teacher, useCall, useLoad, type ClassCard, type ClassDetail } from './data';
import { Deliveries } from './Deliveries';
import { Student } from './Student';
import { Summary } from './Summary';
import './profe.css';

type Me = { kind: 'teacher'; name: string; email: string };
/** Con qué vuelve de Google si no pudo entrar. */
const REASONS: Record<string, string> = {
  cancelado: 'No terminaste de entrar. Prueba otra vez.',
  'sin-permiso': 'Esa cuenta de Google no está en la lista de profes. Entra con otra, o pide que la agreguen a quien administra Learn Micro.',
  fallo: 'No pudimos entrar con Google. Prueba otra vez en un momento.',
};

/** El panel del profesor. `path`: lo que sigue a `#/profe/` en la dirección. */
export default function ProfeView({ path, theme, setTheme }: { path: string; theme: Theme; setTheme: (t: Theme) => void }) {
  const [me, setMe] = useState<Me | null>();
  const [fail, setFail] = useState<Fail | null>(null);
  const look = useCallback(async () => {
    setFail(null);
    const r = await ask<Me>('GET', 'profe/yo');
    if (!r.fail) setMe(r.data); else if (r.fail.status === 401) setMe(null); else setFail(r.fail);
  }, []);
  useEffect(() => { look(); }, [look]);
  // El enlace que tocó pudo desaparecer: el foco pasa a lo nuevo.
  useEffect(() => { if (document.activeElement === document.body) { scrollTo(0, 0); document.querySelector<HTMLElement>('.profe main')?.focus({ preventScroll: true }); } }, [path]);
  const teacher = useMemo(() => ({ call: async (method: string, path: string, body?: unknown) => { const r = await ask(method, path, body); if (r.fail?.status === 401) setMe(null); return r; } }) as React.ContextType<typeof Teacher>, []);
  const leave = async () => { await ask('POST', 'profe/salir'); setMe(null); location.hash = '#/profe'; };

  if (me === null) return <Door reason={REASONS[path]} />;
  const [first, id, tab = '', ...rest] = path.split('/');
  return (
    <Teacher value={teacher}>
      <div className="profe">
        <Top me={me} theme={theme} setTheme={setTheme} onLeave={leave} />
        {fail ? <main className="page" tabIndex={-1}><Trouble fail={fail} title="No pudimos abrir tu panel" retry={look} /></main>
          : !me ? <main className="page" tabIndex={-1}><Loading name="Abriendo tu panel" /></main>
          : first === 'nueva' ? <main className="page" tabIndex={-1}><ClassForm /></main>
          : first === 'clase' && /^\d+$/.test(id ?? '') ? <OneClass key={id} id={Number(id)} tab={tab} rest={rest} />
          : <main className="page" tabIndex={-1}><Classes /></main>}
      </div>
    </Teacher>
  );
}

const Door = ({ reason }: { reason?: string }) => (
  <div className="door">
    <div className="door-brand"><a href="#/" aria-label="Learn Micro, ir al inicio"><Logo size={100} /></a><p className="door-name">Learn <b>Micro</b></p><p>Panel del profe: mira el avance de tu clase y dónde se traban.</p></div>
    <main>
      <h1>Entrar como profe</h1>
      {reason && <Note icon="alert" tone="error" title="No pudiste entrar"><p>{reason}</p></Note>}
      <a className="btn outline" href="/api/aula/profe/google">Continuar con Google</a>
      <p className="soft">Tus estudiantes no necesitan cuenta: entran con el código de la clase.</p>
      <a className="link" href="#/clase">Soy estudiante</a>
    </main>
  </div>
);

function Top({ me, theme, setTheme, onLeave }: { me?: Me; theme: Theme; setTheme: (t: Theme) => void; onLeave: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  return (
    <header className="site-top">
      <a className="brand" href="#/profe" aria-label="Learn Micro, mis clases"><Logo size={36} /><span className="wordmark">Learn <b>Micro</b></span><span className="profe-tag mono">Profe</span></a>
      <nav className="site-nav" aria-label="Páginas"><a href="#/profe" aria-current="page"><Icon name="list" size={20} />Mis clases</a><a href="#/rutas"><Icon name="search" size={20} />Lecciones</a></nav>
      <Menu open={open} setOpen={setOpen} box={box} theme={theme} setTheme={setTheme} wide>
        {me && <><div className="menu-row"><span>Profe</span><strong>{me.name}</strong></div><p>{me.email}</p><button className="btn outline" onClick={onLeave}>Cerrar sesión</button></>}
      </Menu>
    </header>
  );
}

function Classes() {
  const { data, fail, load } = useLoad<ClassCard[]>('clases', 60);
  const [old, setOld] = useState(false);
  if (!data) return fail ? <Trouble fail={fail} title="No pudimos cargar tus clases" retry={load} /> : <Loading name="Cargando tus clases" />;
  if (!data.length) return <Blank title="Crea tu primera clase" actions={<a className="btn action" href="#/profe/nueva">Crear clase</a>}>Ponle un nombre, comparte el código y tus estudiantes entran con un apodo.</Blank>;
  const open = data.filter((c) => c.open);
  const closed = data.filter((c) => !c.open);
  const list = (cs: ClassCard[]) => <ul className="class-cards">{cs.map((c) => <li key={c.id}><OneCard c={c} /></li>)}</ul>;
  return (
    <>
      <div className="profe-head"><h1>Mis clases</h1><a className="btn action" href="#/profe/nueva">Crear clase</a></div>
      {open.length ? list(open) : <p className="soft">No tienes clases abiertas.</p>}
      {closed.length > 0 && <div className="archived"><span>{closed.length === 1 ? '1 clase archivada' : `${closed.length} clases archivadas`}</span><button className="link" aria-expanded={old} onClick={() => setOld(!old)}>{old ? 'Ocultar archivadas' : 'Ver archivadas'}</button></div>}
      {old && list(closed)}
    </>
  );
}
const OneCard = ({ c }: { c: ClassCard }) => (
  <>
    <div className="class-name"><h2>{c.name}</h2><span>{people(c.students)}</span></div>
    <p>{!c.assigned.length ? 'Sin lecciones asignadas' : c.assigned.length === 1 ? `Asignada: ${lessonName(c.assigned[0].lesson)}` : `${c.assigned.length} lecciones asignadas`}</p>
    {c.toReview > 0 && <p className="waiting"><Icon name="clock" />{c.toReview === 1 ? '1 entrega por revisar' : `${c.toReview} entregas por revisar`}</p>}
    {!c.students ? <p className="soft">Aún no entra nadie</p> : c.stuck ? <p className="bad"><Icon name="alert" size={18} />{c.stuck === 1 ? '1 necesita ayuda' : `${c.stuck} necesitan ayuda`}</p> : <p className="good"><Icon name="check" />Nadie se ha trabado</p>}
    <a className="btn outline" href={`#/profe/clase/${c.id}`} aria-label={`Abrir ${c.name}`}>Abrir clase</a>
  </>
);

/** Crear una clase, o ver su código y cambiar sus datos. */
function ClassForm({ c, onChange }: { c?: ClassDetail; onChange?: () => void }) {
  const call = useCall();
  const [name, setName] = useState(c?.name ?? '');
  const [seats, setSeats] = useState(String(c?.seats ?? ''));
  const [fail, setFail] = useState<Fail | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [asking, setAsking] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setFail(null); setSaved(false);
    const body = { name, seats: seats.trim() ? Number(seats) : null };
    const r = await call<{ id: number }>(c ? 'PATCH' : 'POST', c ? `clases/${c.id}` : 'clases', body);
    setBusy(false);
    if (r.fail) setFail(r.fail); else if (c) { setSaved(true); onChange!(); } else location.hash = `#/profe/clase/${r.data.id}/codigo`;
  };
  const field = (id: string, label: string, help: string, reason: string, input: ReactNode) => <div className="field" data-bad={fail?.reason === reason || undefined}><label htmlFor={id}>{label}</label>{input}<p className="help" role={fail?.reason === reason ? 'alert' : undefined}>{fail?.reason === reason ? <><Icon name="alert" size={18} />{fail.error}</> : help}</p></div>;
  return (
    <div className="class-form">
      <form onSubmit={save} noValidate>
        {c && <a className="link" href={`#/profe/clase/${c.id}`}>Volver a {c.name}</a>}
        <h1>{c ? 'Tu clase' : 'Crear clase'}</h1>
        {field('c-name', 'Nombre de la clase', 'Tus estudiantes ven este nombre.', 'nombre', <input id="c-name" value={name} maxLength={40} autoComplete="off" onChange={(e) => { setName(e.target.value); setSaved(false); }} />)}
        {field('c-seats', 'Cupos (opcional)', 'Nadie más puede entrar al llegar al cupo.', 'cupos', <input id="c-seats" value={seats} inputMode="numeric" maxLength={2} autoComplete="off" onChange={(e) => { setSeats(e.target.value.replace(/\D/g, '')); setSaved(false); }} />)}
        {fail && !fail.reason && <p className="bad" role="alert"><Icon name="alert" size={18} />{fail.error}</p>}
        <div className="row"><button className="btn action" aria-disabled={busy}>{busy ? 'Guardando…' : c ? 'Guardar cambios' : 'Guardar clase'}</button><a className="btn outline" href={c ? `#/profe/clase/${c.id}` : '#/profe'}>{c ? 'Abrir clase' : 'Cancelar'}</a>{saved && <span className="good" role="status"><Icon name="check" />Guardado</span>}</div>
        <Note icon="bulb" tone="hint" title="Solo apodo o número de lista"><p>No pedimos correo, nombre completo ni foto. Se guardan el avance, los circuitos y los programas de cada lección.</p></Note>
      </form>
      <section className="code-panel" aria-labelledby="codigo">
        <h2 id="codigo">Código de ingreso</h2>
        {c ? <><p className="big-code">{showCode(c.code)}</p><div className="row"><Copy text={showCode(c.code)}>Copiar código</Copy><Copy text={joinUrl(c.code)}>Copiar enlace</Copy><button className="btn outline" onClick={() => setAsking(true)}>Cambiar código</button></div></> : <p className="code-soon">Aparece aquí al guardar la clase.</p>}
        <h3>Cómo entran tus estudiantes</h3>
        <ol><li>Abren Learn Micro y tocan «Unirme a una clase».</li><li>Escriben el código.</li><li>Ponen un apodo o su número de lista y crean un PIN de 4 dígitos.</li></ol>
        <p className="soft">Si cambias el código, el anterior deja de servir. Nadie sale de la clase ni pierde su avance, pero para volver a entrar hace falta el nuevo.</p>
      </section>
      {asking && c && <Ask title="¿Cambiar el código?" yes="Cambiar código" onClose={() => setAsking(false)} onYes={async () => { const r = await call('PATCH', `clases/${c.id}`, { code: 'nuevo' }); if (r.fail) return r.fail; setAsking(false); onChange!(); }}><p>El código {showCode(c.code)} deja de servir ahora mismo. Tendrás que compartir el nuevo con toda la clase.</p></Ask>}
    </div>
  );
}

const TABS = [['', 'Resumen'], ['asignar', 'Asignar'], ['entregas', 'Entregas'], ['ajustes', 'Ajustes']] as const;
function OneClass({ id, tab, rest }: { id: number; tab: string; rest: string[] }) {
  // Con el resumen a la vista, se pone al día solo.
  const { data: c, fail, load } = useLoad<ClassDetail>(`clases/${id}`, 30);
  const base = `#/profe/clase/${id}`;
  if (c && tab === 'codigo') return <main className="page" tabIndex={-1}><ClassForm c={c} onChange={load} /></main>;
  const here = tab === 'estudiante' ? '' : tab;
  const body = !c ? null
    : tab === 'estudiante' ? <Student key={rest[0]} c={c} id={Number(rest[0])} lesson={rest[1]} onChange={load} />
    : tab === 'asignar' ? <Assign c={c} onChange={load} />
    : tab === 'entregas' ? <Deliveries c={c} at={rest} onChange={load} />
    : tab === 'ajustes' ? <ClassSettings c={c} onChange={load} />
    : <Summary c={c} />;
  return (
    <>
      <div className="class-bar">
        <h1>{c?.name ?? 'Tu clase'}</h1>{c && <span>{people(c.students.length)}</span>}
        {c && <a className="code-chip" href={`${base}/codigo`} aria-label={`Código ${showCode(c.code)}. Ver y compartir`}>Código <b className="mono">{showCode(c.code)}</b></a>}
        <nav className="segmented" aria-label="Partes de la clase">{TABS.map(([t, name]) => <a key={t} href={t ? `${base}/${t}` : base} aria-current={here === t ? 'page' : undefined}>{name}{t === 'ajustes' && <span className="more-name">&nbsp;de clase</span>}{t === 'entregas' && !!c?.toReview && ` (${c.toReview})`}</a>)}</nav>
      </div>
      <main className="page" tabIndex={-1}>{body ?? (fail ? <Trouble fail={fail} title={fail.status === 404 ? 'Esa clase no existe' : 'No pudimos cargar el avance'} retry={load}><a className="btn outline" href="#/profe">Volver a Mis clases</a></Trouble> : <Loading name="Cargando el avance" />)}</main>
    </>
  );
}
