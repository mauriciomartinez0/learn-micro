import { useEffect, useRef, useState } from 'react';
import type { Lesson } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { Logo } from '../art/Logo';

const ROUTE_LENGTH = 8;
export type Theme = 'claro' | 'oscuro';
type Props = { lesson: Lesson; done: string[]; step: number; theme: Theme; setTheme: (t: Theme) => void; onErase: () => void };

export function Header({ lesson, done, step, theme, setTheme, onErase }: Props) {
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
            <p>Tu progreso se guarda solo en este navegador.</p>
            {sure ? (
              <div className="confirm">
                <p>Se borrarán tu circuito y las lecciones completadas. No se puede deshacer.</p>
                <button className="btn danger" onClick={() => { onErase(); setOpen(false); }}>Sí, borrar</button>
                <button className="btn outline" autoFocus onClick={() => setSure(false)}>Cancelar</button>
              </div>
            ) : <button className="btn outline" onClick={() => setSure(true)}>Borrar progreso</button>}
          </div>
        )}
      </div>
    </header>
  );
}
