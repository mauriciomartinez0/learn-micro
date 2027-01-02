import { useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icon } from '../art/icons';
import { Logo } from '../art/Logo';
import { Account, showCode, type AccountState, type Fail } from '../lib/account';
import { LESSONS } from '../lib/lessons';

/** `renovar`: el profesor restableció su PIN y pone uno nuevo con el código temporal. */
type Mode = 'nueva' | 'pin' | 'renovar';
const MODES = { nueva: 'unirme', pin: 'entrar', renovar: 'renovar' } as const;
type Field = 'code' | 'nick' | 'temporary' | 'pin';
const FIELD: Record<string, Field> = { codigo: 'code', cerrada: 'code', llena: 'code', apodo: 'nick', temporal: 'temporary', pin: 'pin', espera: 'pin' };
const ORDER: Field[] = ['code', 'nick', 'temporary', 'pin'];

const clock = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`);

function Text({ id, label, help, bad, ...input }: { id: Field; label: string; help: string; bad?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field" data-bad={!!bad || undefined}>
      <label htmlFor={`f-${id}`}>{label}</label>
      <input id={`f-${id}`} autoComplete="off" autoCorrect="off" spellCheck={false} aria-invalid={!!bad} aria-describedby={`h-${id}`} {...input} />
      <Hint id={id} bad={bad}>{help}</Hint>
    </div>
  );
}
const Hint = ({ id, bad, children }: { id: Field; bad?: string; children: ReactNode }) => <p id={`h-${id}`} className="help" role={bad ? 'alert' : undefined}>{bad ? <><Icon name="alert" size={18} />{bad}</> : children}</p>;

/** Un solo campo, dibujado en cuatro casillas. No es de tipo contraseña: en un computador compartido, el navegador ofrecería guardarla. */
function Pin({ label, help, value, onChange, bad, startShown }: { label: string; help: string; value: string; onChange: (v: string) => void; bad?: string; startShown: boolean }) {
  const [shown, setShown] = useState(startShown);
  return (
    <div className="field" data-bad={!!bad || undefined}>
      <div className="pin-head"><label htmlFor="f-pin">{label}</label><button type="button" className="link" onClick={() => setShown(!shown)}><Icon name={shown ? 'eye-off' : 'eye'} size={22} />{shown ? 'Ocultar' : 'Mostrar'}</button></div>
      <div className="pin">
        <input id="f-pin" inputMode="numeric" autoComplete="off" value={value} aria-invalid={!!bad} aria-describedby="h-pin" onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        <span aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} data-here={i === Math.min(value.length, 3) || undefined}>{value[i] && (shown ? value[i] : '•')}</i>)}</span>
      </div>
      <Hint id="pin" bad={bad}>{help}</Hint>
    </div>
  );
}

const go = () => { location.hash = '#/'; };

/** Entrar a una clase con su código, un apodo y un PIN. `code`: viene en la dirección si el profesor compartió el enlace. */
export function JoinView({ code }: { code: string }) {
  const account = useContext(Account);
  const [ids, setIds] = useState<string[] | null>(null);
  return (
    <div className="join">
      <header className="site-top"><a className="brand" href="#/" aria-label="Learn Micro, ir al inicio"><Logo size={32} /><span className="wordmark">Learn <b>Micro</b></span></a></header>
      <main>
        {!account ? <><h1>Las clases llegan pronto</h1><p className="lead">Mientras tanto, puedes hacer todas las lecciones sin cuenta.</p><a className="btn action" href="#/">Ir al inicio</a></>
          : ids ? <Mine ids={ids} account={account} />
          : account.me && account.saving !== 'cerrada' ? <Inside account={account} />
          : <Form account={account} code={code} onAsk={(ids) => (ids.length ? setIds(ids) : go())} />}
      </main>
    </div>
  );
}

function Form({ account, code: shared, onAsk }: { account: AccountState; code: string; onAsk: (ids: string[]) => void }) {
  const before = account.me ?? account.last;
  const [mode, setMode] = useState<Mode>(before ? 'pin' : 'nueva');
  const [form, setForm] = useState({ code: showCode(shared || before?.code || ''), nick: before?.nick ?? '', temporary: '', pin: '' });
  const [fail, setFail] = useState<(Partial<Fail> & { field?: Field; error: string }) | null>(null);
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => setNow(Date.now()), 250);
    return () => clearTimeout(t);
  }, [left, now]);

  const edit = (field: Field) => (v: string) => {
    setForm((f) => ({ ...f, [field]: v }));
    if (fail?.field === field || !fail?.field) setFail(null);
    // La espera es de ese apodo en esa clase.
    if (field === 'code' || field === 'nick') setUntil(0);
  };
  const choose = (m: Mode) => { setMode(m); setFail(null); setForm((f) => ({ ...f, temporary: '', pin: '' })); };
  const refuse = (f: Partial<Fail> & { error: string }) => {
    const field = f.reason ? FIELD[f.reason] : undefined;
    setFail({ ...f, field });
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(field ? `#f-${field}` : '.general')?.focus());
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || left) return;
    const blank: Record<Field, string | false> = {
      code: !form.code.trim() && 'Escribe el código que te dio tu profe.',
      nick: !form.nick.trim() && 'Escribe tu apodo o tu número de lista.',
      temporary: mode === 'renovar' && !form.temporary.trim() && 'Escribe el código temporal que te dio tu profe.',
      pin: form.pin.length < 4 && 'El PIN son cuatro números.',
    };
    const first = ORDER.find((f) => blank[f]);
    if (first) { setFail({ field: first, error: blank[first] as string }); box.current?.querySelector<HTMLElement>(`#f-${first}`)?.focus(); return; }
    setBusy(true);
    const r = await account.enter(MODES[mode], form);
    setBusy(false);
    if ('ask' in r) return onAsk(r.ask);
    if (r.fail.reason === 'restablecer') { choose('renovar'); return; }
    // El código temporal ya se usó: ese apodo tiene PIN.
    if (r.fail.wait) { setUntil(Date.now() + r.fail.wait * 1000); setNow(Date.now()); }
    if (r.fail.reason === 'pin' && mode !== 'nueva') setForm((f) => ({ ...f, pin: '' }));
    refuse(r.fail);
  };
  const bad = (field: Field) => (fail?.field === field ? fail.error : undefined);

  return (
    <form ref={box} onSubmit={submit} noValidate>
      <h1>Únete a tu clase</h1>
      <p className="lead">{mode === 'nueva' ? 'Tu profe te da el código. No necesitas correo.' : mode === 'pin' ? 'Entra con tu código, tu apodo y tu PIN.' : 'Tu profe restableció tu PIN. Crea uno nuevo con el código temporal que te dio.'}</p>
      <div className="segmented" role="group" aria-label="¿Ya entraste antes?">
        <button type="button" aria-pressed={mode === 'nueva'} onClick={() => choose('nueva')}>Primera vez</button>
        <button type="button" aria-pressed={mode !== 'nueva'} onClick={() => choose('pin')}>Ya tengo PIN</button>
      </div>
      <Text id="code" label="Código de la clase" help="Seis letras y números, sin importar mayúsculas." className="code" autoCapitalize="characters" value={form.code} bad={bad('code')} maxLength={12} onChange={(e) => edit('code')(e.target.value)} />
      <Text id="nick" label="Apodo o número de lista" help="No escribas tu nombre completo." value={form.nick} bad={bad('nick')} maxLength={40} onChange={(e) => edit('nick')(e.target.value)} />
      {mode === 'renovar' && <Text id="temporary" label="Código temporal" help="Sirve una sola vez, durante un día." className="code" autoCapitalize="characters" value={form.temporary} bad={bad('temporary')} maxLength={12} onChange={(e) => edit('temporary')(e.target.value)} />}
      <Pin key={mode} label={mode === 'nueva' ? 'Crea un PIN de 4 dígitos' : mode === 'pin' ? 'Escribe tu PIN' : 'Crea un PIN nuevo'} startShown={mode !== 'pin'} help={mode === 'pin' ? 'El de 4 dígitos que creaste la primera vez.' : 'Lo usarás cada vez que entres. Evita 1234.'} value={form.pin} bad={bad('pin')} onChange={edit('pin')} />
      {fail && !fail.field && <div className="notice error general" role="alert" tabIndex={-1}><Icon name="alert" size={22} /><div><h3>No pudiste entrar</h3><p>{fail.error}</p></div></div>}
      <button className="btn action" disabled={left > 0} aria-disabled={busy}>{busy ? 'Entrando…' : left ? `Espera ${clock(left)}` : 'Entrar a la clase'}</button>
      {mode === 'pin'
        ? <div className="notice hint"><Icon name="bulb" size={22} /><div><h3>¿Olvidaste tu PIN?</h3><p>Pide a tu profe que lo restablezca: te da un código temporal para crear otro. Tu avance no se borra.</p><button type="button" className="link" onClick={() => choose('renovar')}>Ya tengo el código temporal</button></div></div>
        : <div className="notice hint"><Icon name="bulb" size={22} /><div><h3>Qué ve tu profe</h3><p>Tu apodo, tus lecciones, tus circuitos, tus programas y dónde te trabaste. Tu PIN no lo ve.</p></div></div>}
      <a className="link" href="#/">Prefiero seguir sin clase</a>
      <a className="link" href="#/profe">¿Eres profe? Entra aquí</a>
    </form>
  );
}

/** En este navegador ya había avance sin cuenta: puede ser suyo o de quien usó antes el computador. */
function Mine({ ids, account }: { ids: string[]; account: AccountState }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  const say = (mine: boolean) => { account.answer(ids, mine); go(); };
  return (
    <>
      <h1 ref={title} tabIndex={-1}>¿Este avance es tuyo?</h1>
      <p className="lead">En este navegador hay lecciones hechas sin cuenta:</p>
      <ul className="found-list">{ids.map((id) => <li key={id}><span>{LESSONS[id]?.lesson.title ?? id}</span><b>{account.own.done.includes(id) ? 'Completada' : 'En curso'}</b></li>)}</ul>
      <button className="btn action" onClick={() => say(true)}>Sí, pasarlo a mi cuenta</button>
      <button className="btn outline" onClick={() => say(false)}>No es mío</button>
      <p className="help">Si es de otra persona, se queda aquí tal como está.</p>
    </>
  );
}

const Inside = ({ account }: { account: AccountState }) => (
  <>
    <h1>Ya estás en {account.me!.class}</h1>
    <p className="lead">Entraste como {account.me!.nick}. Tu avance se guarda en tu cuenta.</p>
    <a className="btn action" href="#/">Seguir con mis lecciones</a>
    <button className="btn outline" onClick={account.leave}>Salir de mi cuenta</button>
  </>
);
