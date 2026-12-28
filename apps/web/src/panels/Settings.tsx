import { useEffect, useRef, useState } from 'react';
import { Icon } from '../art/icons';
import { useOffline } from '../lib/offline';
import { exportProgress, readFile, type Progress } from '../lib/progress';
import { ImportDialog, type Picked } from './ImportDialog';

export type Theme = 'claro' | 'oscuro';
export type SettingsProps = { progress: Progress; theme: Theme; setTheme: (t: Theme) => void; onErase: () => void; onImport: (p: Progress) => void };

/** Botón de Ajustes con su menú: tema, exportar, importar y borrar. `wide` muestra también el nombre. */
export function Settings({ progress, theme, setTheme, onErase, onImport, wide }: SettingsProps & { wide?: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const offline = useOffline();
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
  return (
    <div className="settings" ref={menu}>
      <button className={`btn outline ${wide ? 'with-name' : 'icon-only'}`} aria-label="Ajustes" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="gear" />{wide && <span>Ajustes</span>}</button>
      {open && (
        <div className="menu">
          <h2>Ajustes</h2>
          <div className="menu-row"><span>Tema</span><button className="link" onClick={() => setTheme(theme === 'claro' ? 'oscuro' : 'claro')} aria-label={`Tema: ${theme}. Cambiar`}>{theme === 'claro' ? 'Claro' : 'Oscuro'}</button></div>
          {offline && <div className="menu-row"><span>Sin internet</span><strong>{offline === 'listo' ? 'Lista para usar' : 'Guardando…'}</strong></div>}
          <p>Tu progreso se guarda solo en este navegador. Exporta un archivo para llevarlo a otro computador.</p>
          {sure ? (
            <div className="confirm">
              <p>Se borrarán tus circuitos, tus programas y las lecciones completadas de todas las placas. No se puede deshacer.</p>
              <button className="btn danger" onClick={() => { onErase(); setOpen(false); }}>Sí, borrar</button>
              <button className="btn outline" autoFocus onClick={() => setSure(false)}>Cancelar</button>
            </div>
          ) : (
            <>
              <div className="pair"><button className="btn outline" onClick={() => exportProgress(progress)}>Exportar</button><button className="btn outline" onClick={pick}>Importar</button></div>
              <button className="btn outline" onClick={() => setSure(true)}>Borrar progreso</button>
              <a className="link" href="/licencias.txt">Licencias</a>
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
  );
}
