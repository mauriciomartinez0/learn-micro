import { useEffect, type ReactNode, type RefObject } from 'react';
import { Icon } from '../art/icons';
import type { Theme } from './Settings';

/** Botón de Ajustes con su menú. Se cierra con Escape o al tocar fuera. `wide` muestra también el nombre. */
type Props = { open: boolean; setOpen: (open: boolean) => void; box: RefObject<HTMLDivElement | null>; theme: Theme; setTheme: (t: Theme) => void; wide?: boolean; /** Lo que sigue ahí con el menú cerrado. */ extra?: ReactNode; children: ReactNode };
export function Menu({ open, setOpen, box: menu, theme, setTheme, wide, extra, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) { if (e.key !== 'Escape') return; menu.current?.querySelector('button')?.focus(); }
      else if (menu.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  return (
    <div className="settings" ref={menu}>
      <button className={`btn outline ${wide ? 'with-name' : 'icon-only'}`} aria-label="Ajustes" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="gear" />{wide && <span>Ajustes</span>}</button>
      {open && (
        <div className="menu">
          <h2>Ajustes</h2>
          <div className="menu-row"><span>Tema</span><button className="link" onClick={() => setTheme(theme === 'claro' ? 'oscuro' : 'claro')} aria-label={`Tema: ${theme}. Cambiar`}>{theme === 'claro' ? 'Claro' : 'Oscuro'}</button></div>
          {children}
        </div>
      )}
      {extra}
    </div>
  );
}
