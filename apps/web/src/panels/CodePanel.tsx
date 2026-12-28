import { lazy, memo, Suspense, useEffect, useRef, useState, type ComponentType, type FormEvent } from 'react';
import { Icon } from '../art/icons';
import { clock, type Line } from '../lib/useSim';
import type { EditorProps } from './CodeEditor';

const TOKEN = /(\/\/.*)|("(?:[^"\\]|\\.)*")|\b(const|int|void|bool|float|long|if|else|for|while|return)\b|\b(\d+|HIGH|LOW|OUTPUT|INPUT|INPUT_PULLUP)\b|\b([A-Za-z_]\w*)(?=\()/g;
const PY_TOKEN = /(#.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\b(from|import|as|def|return|if|elif|else|for|while|in|not|and|or|break|continue|pass|try|except|global)\b|\b(\d+|True|False|None|OUT|IN|PULL_UP|PULL_DOWN)\b|\b([A-Za-z_]\w*)(?=\()/g;
const KINDS = ['comment', 'string', 'keyword', 'number', 'function'];

function paint(line: string, token: RegExp) {
  const out = [];
  let last = 0;
  for (const m of line.matchAll(token)) {
    if (m.index > last) out.push(line.slice(last, m.index));
    out.push(<span key={m.index} className={`t-${KINDS[m.slice(1).findIndex((g) => g !== undefined)]}`}>{m[0]}</span>);
    last = m.index + m[0].length;
  }
  return [...out, line.slice(last)];
}

export const ReadOnly = ({ code, file }: Pick<EditorProps, 'code' | 'file'>) => (
  <pre tabIndex={0}><code>{code.trimEnd().split('\n').map((l, i) => <span className="line" key={i}>{paint(l, file.endsWith('.py') ? PY_TOKEN : TOKEN)}{'\n'}</span>)}</code></pre>
);
// El editor pesa; mientras llega (o si no llega) se ve el código igual.
const CodeEditor = lazy<ComponentType<EditorProps>>(() => import('./CodeEditor').catch(() => ({ default: ReadOnly })));

type EditorPanel = Omit<EditorProps, 'goTo'> & { changed: boolean; stale: boolean; fail: string | null; onRestore: () => void };
export const Editor = memo(({ file, code, onChange, errors, fail, changed, stale, onRestore }: EditorPanel) => {
  const [goTo, setGoTo] = useState<EditorProps['goTo']>(null);
  return (
    <section className="editor" data-pane="codigo" aria-label={`Código de ${file}`}>
      <header className="bar">
        <Icon name="code" /><h2 className="mono">{file}</h2>
        {stale && <span>Cambios sin ejecutar</span>}
        {changed && <button onClick={onRestore} title="Volver al código de la lección. Ctrl+Z en el editor lo deshace.">Restaurar</button>}
      </header>
      <Suspense fallback={<ReadOnly code={code} file={file} />}><CodeEditor file={file} code={code} onChange={onChange} errors={errors} goTo={goTo} /></Suspense>
      <div role="alert">
        {(fail || errors.length > 0) && (
          <div className="code-errors">
            <h3><Icon name="alert" />{fail ? 'No se pudo compilar' : errors.length === 1 ? 'Hay un error en el código' : `Hay ${errors.length} errores en el código`}</h3>
            {fail ? <p>{fail}</p> : <ul>{errors.map((e, i) => <li key={i}><button onClick={() => setGoTo({ line: e.line, column: e.column })}>Línea {e.line}</button><span>{e.message}</span></li>)}</ul>}
          </div>
        )}
      </div>
    </section>
  );
});

type Props = { title: string; link: string; ended: boolean; lines: Line[]; running: boolean; blocked: boolean; compiling: boolean; broken: boolean; error: string | null; onSend: (t: string) => void };

export function SerialMonitor({ title, link, ended, lines, running, blocked, compiling, broken, error, onSend }: Props) {
  const out = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const listening = running && !ended;
  /** Sigue la última línea, hasta que se sube a leer. Que lleguen varias de golpe no cuenta como subir. */
  const stick = useRef(true);
  const top = useRef(0);
  useEffect(() => { if (stick.current && out.current) out.current.scrollTop = out.current.scrollHeight; }, [lines]);
  const submit = (e: FormEvent) => { e.preventDefault(); if (listening && text.trim()) { onSend(text); setText(''); } };
  return (
    <section className="serial" data-pane="serial" aria-label={title}>
      <header className="bar"><Icon name="term" /><h2>{title}</h2><span className="mono">{link}</span></header>
      <div className="output" ref={out} tabIndex={0} onScroll={(e) => {
        const t = e.currentTarget;
        if (t.scrollHeight - t.scrollTop - t.clientHeight < 30) stick.current = true; else if (t.scrollTop < top.current - 1) stick.current = false;
        top.current = t.scrollTop;
      }}>
        {error ? <p className="empty">La simulación se detuvo: {error}</p>
          : !lines.length && <p className="empty">{compiling ? 'Compilando tu código…' : blocked ? 'La simulación no arrancó. Corrige el circuito y vuelve a ejecutar.' : broken ? 'El programa no se pudo compilar. Mira el aviso del editor.' : running ? 'Esperando datos de la placa…' : 'Ejecuta el código para ver aquí lo que envía la placa.'}</p>}
        {lines.map((l) => <p key={l.key} data-mine={l.mine} data-note={l.note}><time>{clock(l.ms)}</time>{l.mine && <span className="sr-only">Enviado: </span>}{l.mine ? `› ${l.text}` : l.text}</p>)}
      </div>
      <form onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} disabled={!listening} maxLength={60} aria-label="Mensaje para la placa" placeholder="Escribe un mensaje para la placa" />
        <button disabled={!listening || !text.trim()}>Enviar</button>
      </form>
    </section>
  );
}
