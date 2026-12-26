import { useEffect, useRef, useState } from 'react';
import type { Lesson } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { Logo } from '../art/Logo';
import { exportProgress, readFile, type Progress } from '../lib/progress';
import { ImportDialog, type Picked } from './ImportDialog';

const ROUTE_LENGTH = 8;
export type Theme = 'claro' | 'oscuro';
type Props = { lesson: Lesson; progress: Progress; step: number; theme: Theme; setTheme: (t: Theme) => void; onErase: () => void; onImport: (p: Progress) => void };

export function Header({ lesson, progress, step, theme, setTheme, onErase, onImport }: Props) {
  const { done } = progress;
  const file = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const pick = () => file.current?.click();
  const closeDialog = () => { setPicked(null); menu.current?.querySelector('button')?.focus(); };
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return setSure(false);
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) { if (e.key !== 'Escape') return; menu.current?.querySelector('button')?.focus(); }
      else if (menu.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  const count = done.length;
  return (
    <header className="top">
      <Logo />
      <div className="crumbs"><span className="chip">CH1</span><span>{lesson.board}</span><i>/</i><strong>Lección {lesson.number}</strong></div>
      <div className="mobile-title"><span className="mono">Arduino · Lección {lesson.number}</span><strong>{lesson.title}</strong></div>
      <span className="mono step-count">{step} de {lesson.steps.length}</span>
      <div className="route">
        <span>{count} de {ROUTE_LENGTH} completadas</span>
        <span className="slots" aria-hidden="true">
          {Array.from({ length: ROUTE_LENGTH }, (_, i) => {
            const n = String(i + 1).padStart(2, '0');
            return <i key={n} data-done={done.includes(`uno-${n}`) || undefined} data-here={n === lesson.number || undefined} />;
          })}
        </span>
      </div>
      <div className="settings" ref={menu}>
        <button className="btn outline icon-only" aria-label="Ajustes" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="gear" /></button>
        {open && (
          <div className="menu">
            <h2>Ajustes</h2>
            <div className="menu-row"><span>Tema</span><button className="link" onClick={() => setTheme(theme === 'claro' ? 'oscuro' : 'claro')} aria-label={`Tema: ${theme}. Cambiar`}>{theme === 'claro' ? 'Claro' : 'Oscuro'}</button></div>
            <p>Tu progreso se guarda solo en este navegador. Exporta un archivo para llevarlo a otro computador.</p>
            {sure ? (
              <div className="confirm">
                <p>Se borrarán tu circuito y las lecciones completadas. No se puede deshacer.</p>
                <button className="btn danger" onClick={() => { onErase(); setOpen(false); }}>Sí, borrar</button>
                <button className="btn outline" autoFocus onClick={() => setSure(false)}>Cancelar</button>
              </div>
            ) : (
              <>
                <div className="pair"><button className="btn outline" onClick={() => exportProgress(progress)}>Exportar</button><button className="btn outline" onClick={pick}>Importar</button></div>
                <button className="btn outline" onClick={() => setSure(true)}>Borrar progreso</button>
              </>
            )}
          </div>
        )}
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Archivo de progreso" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = ''; // para poder elegir el mismo archivo otra vez
          if (f) { const p = await readFile(f); setOpen(false); setPicked({ name: f.name, progress: p }); }
        }} />
        {picked && <ImportDialog
          picked={picked} current={progress} onPick={pick} onClose={closeDialog} onExport={() => exportProgress(progress)}
          onReplace={(p) => { onImport(p); closeDialog(); }}
        />}
      </div>
    </header>
  );
}
