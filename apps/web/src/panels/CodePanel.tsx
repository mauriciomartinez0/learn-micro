import { memo, useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '../art/icons';
import { clock, type Line } from '../lib/useSim';

const TOKEN = /(\/\/.*)|("(?:[^"\\]|\\.)*")|\b(const|int|void|bool|float|long|if|else|for|while|return)\b|\b(\d+|HIGH|LOW|OUTPUT|INPUT|INPUT_PULLUP)\b|\b([A-Za-z_]\w*)(?=\()/g;
const KINDS = ['comment', 'string', 'keyword', 'number', 'function'];

function paint(line: string) {
  const out = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    if (m.index > last) out.push(line.slice(last, m.index));
    out.push(<span key={m.index} className={`t-${KINDS[m.slice(1).findIndex((g) => g !== undefined)]}`}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  return [...out, line.slice(last)];
}

export const Editor = memo(({ file, code }: { file: string; code: string }) => (
  <section className="editor" data-pane="codigo" aria-label={`Código de ${file}`}>
    <header className="bar"><Icon name="code" /><h2 className="mono">{file}</h2><span>Solo lectura</span></header>
    <pre tabIndex={0}><code>{code.trimEnd().split('\n').map((l, i) => <span className="line" key={i}>{paint(l)}{'\n'}</span>)}</code></pre>
  </section>
));

type Props = { baud: number; lines: Line[]; running: boolean; blocked: boolean; error: string | null; onSend: (t: string) => void };

export function SerialMonitor({ baud, lines, running, blocked, error, onSend }: Props) {
  const out = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const stick = useRef(true);
  useEffect(() => { if (stick.current && out.current) out.current.scrollTop = out.current.scrollHeight; }, [lines]);
  const submit = (e: FormEvent) => { e.preventDefault(); if (running && text.trim()) { onSend(text); setText(''); } };
  return (
    <section className="serial" data-pane="serial" aria-label="Monitor serial">
      <header className="bar"><Icon name="term" /><h2>Monitor serial</h2><span className="mono">{baud} baudios</span></header>
      <div className="output" ref={out} tabIndex={0} onScroll={(e) => { const t = e.currentTarget; stick.current = t.scrollHeight - t.scrollTop - t.clientHeight < 30; }}>
        {error ? <p className="empty">La simulación se detuvo: {error}</p>
          : !lines.length && <p className="empty">{blocked ? 'La simulación no arrancó. Corrige el circuito y vuelve a ejecutar.' : running ? 'Esperando datos de la placa…' : 'Ejecuta el código para ver aquí lo que envía la placa.'}</p>}
        {lines.map((l) => <p key={l.key} data-mine={l.mine}><time>{clock(l.ms)}</time>{l.mine && <span className="sr-only">Enviado: </span>}{l.mine ? `› ${l.text}` : l.text}</p>)}
      </div>
      <form onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} disabled={!running} maxLength={60} aria-label="Mensaje para la placa" placeholder="Escribe un mensaje para la placa" />
        <button disabled={!running || !text.trim()}>Enviar</button>
      </form>
    </section>
  );
}
