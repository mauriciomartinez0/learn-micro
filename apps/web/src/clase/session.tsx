import { useContext, useState } from 'react';
import { ROUTES } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { Account, dueText, type AccountState } from '../lib/account';

/** Dónde queda guardado lo que hace. */
export function SavedIn() {
  const me = useContext(Account)?.me;
  return <>{me ? `se guarda en tu cuenta de ${me.class}` : 'se guarda en este navegador'}</>;
}

/** En el inicio: unirse a una clase, volver a entrar, o en cuál está. */
export function ClassStrip() {
  const account = useContext(Account);
  if (!account) return null;
  const { me, last, leave } = account;
  return (
    <section className="class-strip" aria-label="Tu clase">
      <Icon name="flag" size={22} />
      {me ? <><p><b>{me.class}</b> · {me.nick}</p><p>Tu avance se guarda en tu cuenta y lo ve tu profe.</p><button className="btn outline" onClick={leave}>Salir de mi cuenta</button><Tasks account={account} /></>
        : last ? <><p><b>Se cerró tu sesión en {last.class}</b></p><p>¿Eres {last.nick}? Entra con tu PIN y sigue donde quedaste.</p><button className="btn outline" onClick={leave}>No soy yo</button><a className="btn primary" href="#/clase">Entrar</a></>
        : <><p><b>¿Tu profe te dio un código?</b></p><p>Así tu avance te sigue a cualquier computador.</p><a className="btn outline" href="#/clase">Unirme a una clase</a></>}
    </section>
  );
}

/** Lo que le pidió su profesor y aún no hace. */
function Tasks({ account: { assigned, deliveries, progress } }: { account: AccountState }) {
  const changes = deliveries.filter((d) => d.state === 'cambio');
  const left = assigned.filter((a) => !progress.done.includes(a.lesson));
  if (!changes.length && !left.length) return null;
  const name = (id: string) => { const [route, n] = id.split('-'); const r = ROUTES.find((r) => r.id === route)!; return `${r.name} ${n}: ${r.lessons[Number(n) - 1].title}`; };
  return (
    <ul className="tasks" aria-label="De tu profe">
      {changes.map((d) => <li key={d.lesson}><a href={`#/${d.lesson}`}>{name(d.lesson)}</a> Tu profe pide un cambio</li>)}
      {left.map((a) => <li key={a.lesson}><a href={`#/${a.lesson}`}>{name(a.lesson)}</a> Asignada{a.due && ` · para el ${dueText(a.due)}`}</li>)}
    </ul>
  );
}

const HANDED = {
  'por-revisar': { title: 'Entregada', body: 'Tu profe todavía no la revisa. Si cambias algo, puedes entregarla otra vez.' },
  revisada: { title: 'Tu profe la revisó', body: 'No dejó comentarios.' },
  cambio: { title: 'Tu profe pide un cambio', body: '' },
};
/** En una lección terminada, dentro de una clase: entregarla y leer la respuesta del profesor. */
export function HandIn({ lesson }: { lesson: string }) {
  const account = useContext(Account);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  if (!account?.me || !account.progress.done.includes(lesson)) return null;
  const sent = account.deliveries.find((d) => d.lesson === lesson);
  const go = async () => { if (busy) return; setBusy(true); setFail(''); const f = await account.deliver(lesson); setBusy(false); if (f) setFail(f.error); };
  return (
    <section className={`hand-in${sent?.state === 'cambio' ? ' change' : ''}`} aria-labelledby="entregar">
      <h3 id="entregar"><Icon name={!sent ? 'flag' : sent.state === 'revisada' ? 'check' : sent.state === 'cambio' ? 'reset' : 'clock'} size={20} />{sent ? HANDED[sent.state].title : 'Entrégala a tu profe'}</h3>
      {sent?.comment ? <blockquote>{sent.comment}</blockquote> : <p>{sent ? HANDED[sent.state].body : 'Le llega una copia de tu circuito y tu código, como están ahora.'}</p>}
      {fail && <p className="bad" role="alert">{fail}</p>}
      <button className={`btn ${!sent || sent.state === 'cambio' ? 'primary' : 'outline'}`} aria-disabled={busy} onClick={go}>{busy ? 'Entregando…' : sent ? 'Entregar otra vez' : 'Entregar a mi profe'}</button>
      <span className="sr-only" role="status">{sent?.state === 'por-revisar' && 'Entregada'}</span>
    </section>
  );
}

/** La sesión se cerró con algo sin guardar: se avisa encima de lo que esté haciendo, sin sacarlo de ahí. */
export function SessionNotice() {
  const account = useContext(Account);
  const [hidden, setHidden] = useState(false);
  if (!account?.me || account.saving !== 'cerrada' || hidden) return null;
  return (
    <div className="session-notice" role="status">
      <p><b>Tu sesión se cerró.</b> Lo último quedó aquí: entra otra vez para guardarlo.</p>
      <a className="btn action small" href="#/clase">Entrar</a><button className="btn outline small" onClick={() => setHidden(true)}>Después</button>
    </div>
  );
}
