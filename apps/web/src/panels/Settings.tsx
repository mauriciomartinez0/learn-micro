import { useContext, useEffect, useRef, useState } from 'react';
import { Account } from '../lib/account';
import { useOffline } from '../lib/offline';
import { exportProgress, readFile, type Progress } from '../lib/progress';
import { ImportDialog, type Picked } from './ImportDialog';
import { Menu } from './Menu';

export type Theme = 'claro' | 'oscuro';
export type SettingsProps = { progress: Progress; theme: Theme; setTheme: (t: Theme) => void; onErase: () => void; onImport: (p: Progress) => void };

const SAVING = { guardado: 'Guardado', guardando: 'Guardando…', 'sin-guardar': 'Sin guardar', cerrada: 'Sesión cerrada' };

/** Botón de Ajustes con su menú: tema, exportar, importar y borrar. `wide` muestra también el nombre. */
export function Settings({ progress, theme, setTheme, onErase, onImport, wide }: SettingsProps & { wide?: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const offline = useOffline();
  const account = useContext(Account);
  const me = account?.me;
  const [picked, setPicked] = useState<Picked | null>(null);
  const pick = () => file.current?.click();
  const closeDialog = () => { setPicked(null); menu.current?.querySelector('button')?.focus(); };
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) setSure(false); }, [open]);
  const extra = (
    <>
      <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Archivo de progreso" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = ''; // para poder elegir el mismo archivo otra vez
        if (f) { const p = await readFile(f); setOpen(false); setPicked({ name: f.name, progress: p }); }
      }} />
      {picked && <ImportDialog
        picked={picked} current={progress} onPick={pick} onClose={closeDialog} onExport={() => exportProgress(progress)}
        onReplace={(p) => { onImport(p); closeDialog(); }}
      />}
    </>
  );
  return (
    <Menu open={open} setOpen={setOpen} box={menu} theme={theme} setTheme={setTheme} wide={wide} extra={extra}>
      {offline && <div className="menu-row"><span>Sin internet</span><strong>{offline === 'listo' ? 'Lista para usar' : 'Guardando…'}</strong></div>}
      {me ? (
        <>
          <div className="menu-row"><span>{me.class}</span><strong>{me.nick}</strong></div>
          <div className="menu-row"><span>Tu cuenta</span><strong>{SAVING[account.saving]}</strong></div>
          <p>{account.saving === 'sin-guardar' ? 'No hay conexión con tu cuenta. Lo que haces queda aquí y se guarda solo cuando vuelva.' : 'Tu avance se guarda en tu cuenta. En otro computador, entra con tu código, tu apodo y tu PIN.'}</p>
          <button className="btn outline" onClick={() => exportProgress(progress)}>Exportar</button>
          <button className="btn outline" onClick={() => { account.leave(); setOpen(false); }}>Salir de mi cuenta</button>
          <a className="link" href="/licencias.txt">Licencias</a>
        </>
      ) : <p>Tu progreso se guarda solo en este navegador. {account ? <>Para verlo en otro computador, <a href="#/clase" onClick={() => setOpen(false)}>únete a una clase</a> o exporta un archivo.</> : 'Exporta un archivo para llevarlo a otro computador.'}</p>}
      {me ? null : sure ? (
        <div className="confirm">
          <p>Se borrarán tus circuitos, tus programas y las lecciones completadas de todas las placas. No se puede deshacer.</p>
          <button className="btn danger" onClick={() => { onErase(); setOpen(false); }}>Sí, borrar</button>
          <button className="btn outline" autoFocus onClick={() => setSure(false)}>Cancelar</button>
        </div>
      ) : (
        <>
          <div className="pair"><button className="btn outline" onClick={() => exportProgress(progress)}>Exportar</button><button className="btn outline" onClick={pick}>Importar</button></div>
          <button className="btn outline" onClick={() => setSure(true)}>Borrar progreso</button>
          {account && <a className="link" href="#/profe">Panel del profe</a>}
          <a className="link" href="/licencias.txt">Licencias</a>
        </>
      )}
    </Menu>
  );
}
