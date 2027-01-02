import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon, type IconName } from '../art/icons';
import type { Fail } from '../lib/account';

export type Mark = 'done' | 'doing' | 'stuck' | 'todo';
export const MARKS: Record<Mark, string> = { done: 'Completada', doing: 'En curso', stuck: 'Necesita ayuda', todo: 'Sin empezar' };
/** Cómo va una lección. El nombre lo lee el lector de pantalla. */
export const MarkBox = ({ state, mute }: { state: Mark; mute?: boolean }) => <span className="mark-box" data-state={state}>{state === 'done' && <Icon name="check" />}{state === 'stuck' && '!'}{!mute && <span className="sr-only">{MARKS[state]}</span>}</span>;

export function Select({ label, value, onChange, children, plain }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; /** El nombre va dentro, no encima. */ plain?: boolean }) {
  return <label className={plain ? 'select plain' : 'select'}><span>{label}{plain && ':'}</span><span className="select-box"><select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select><Icon name="down" /></span></label>;
}

/** Copia y lo dice un momento. */
export function Copy({ text, children, className = 'btn outline' }: { text: string; children: string; className?: string }) {
  const [said, setSaid] = useState<'' | 'Copiado' | 'No se pudo'>('');
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(''), 2000); return () => clearTimeout(t); }, [said]);
  return <button className={className} onClick={() => navigator.clipboard?.writeText(text).then(() => setSaid('Copiado'), () => setSaid('No se pudo')) ?? setSaid('No se pudo')}><span role="status">{said || children}</span></button>;
}

/** Una pregunta antes de hacer algo. Sin `yes`, solo informa. */
export function Ask({ title, children, yes, danger, ready = true, onYes, onClose, closeName = 'Cancelar' }: { title: string; children: ReactNode; yes?: string; danger?: boolean; ready?: boolean; onYes?: () => Promise<Fail | undefined | void>; onClose: () => void; closeName?: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  const go = async () => { setBusy(true); setFail(''); const f = await onYes!(); setBusy(false); if (f) setFail(f.error); };
  return (
    <dialog ref={box} className={`dialog${danger ? '' : ' calm'}`} aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}>
      <h2 id="ask-title">{danger && <Icon name="alert" size={26} />}{title}</h2>
      {children}
      {fail && <p className="bad" role="alert"><Icon name="alert" size={18} />{fail}</p>}
      <div className="actions">
        <button className="btn outline" onClick={onClose} disabled={busy}>{closeName}</button>
        {yes && <button className={`btn ${danger ? 'danger' : 'action'}`} disabled={!ready || busy} onClick={go}>{busy ? 'Un momento…' : yes}</button>}
      </div>
    </dialog>
  );
}

/** Una pantalla sin nada que mostrar, con qué hacer. */
export const Blank = ({ title, children, art = true, actions }: { title: string; children: ReactNode; art?: boolean; actions?: ReactNode }) => (
  <div className="blank">
    {art && <svg viewBox="0 0 346 267" aria-hidden="true"><rect width="346" height="267" rx="16" fill="var(--tapete)" /><rect x="40" y="38" width="266" height="196" rx="8" fill="#C4C7BE" /><rect x="40" y="32" width="266" height="196" rx="8" fill="#F7F5F0" /><rect x="40" y="123" width="266" height="13" fill="#DDDACE" />{[50, 64, 78, 92, 106, 148, 162, 176, 190, 204].map((y) => <path key={y} d={`M58 ${y + 3}H294`} stroke="#5B625D" strokeWidth="6" strokeDasharray="6 8" />)}</svg>}
    <h2>{title}</h2><p>{children}</p>{actions && <div className="blank-actions">{actions}</div>}
  </div>
);
export const Trouble = ({ fail, title, retry, children }: { fail: Fail; title: string; retry: () => void; children?: ReactNode }) => (
  <Blank art={false} title={title} actions={<>{fail.status !== 404 && <button className="btn action" onClick={retry}>Reintentar</button>}{children}</>}>{fail.status === 0 ? 'Revisa tu conexión y vuelve a intentar.' : fail.error}</Blank>
);
export const Loading = ({ name }: { name: string }) => <p className="loading" role="status"><Icon name="reset" />{name}</p>;
export const Note = ({ icon, tone, title, children }: { icon: IconName; tone: 'hint' | 'ok' | 'error'; title: string; children?: ReactNode }) => <div className={`notice ${tone}`}><Icon name={icon} size={22} /><div><h3>{title}</h3>{children}</div></div>;
