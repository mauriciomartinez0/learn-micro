import { useEffect, useRef } from 'react';
import { Icon } from '../art/icons';
import type { Progress } from '../lib/progress';

export type Picked = { name: string; progress: Progress | null };
const count = (p: Progress) => (p.done.length === 1 ? '1 lección completada' : `${p.done.length} lecciones completadas`);
type Props = { picked: Picked; current: Progress; onExport: () => void; onPick: () => void; onReplace: (p: Progress) => void; onClose: () => void };

export function ImportDialog({ picked, current, onExport, onPick, onReplace, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const { name, progress } = picked;
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); d.querySelector<HTMLElement>('.actions .btn')?.focus(); return () => d.close(); }, []);
  return (
    <dialog ref={box} className="dialog" aria-labelledby="import-title" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      {progress ? (
        <>
          <h2 id="import-title">¿Reemplazar tu progreso?</h2>
          <dl>
            <div><dt>En este navegador</dt><dd>{count(current)}</dd></div>
            <div><dt>En {name}</dt><dd>{count(progress)}</dd></div>
          </dl>
          <div className="notice error"><Icon name="alert" size={22} /><div><h3>Se pierde lo que tienes aquí</h3><p>El archivo reemplaza todo el progreso de este navegador. No se puede deshacer.</p></div></div>
          <button className="btn outline" onClick={onExport}>Exportar antes lo que tengo</button>
          <div className="actions">
            <button className="btn outline" onClick={onClose}>Cancelar</button>
            <button className="btn danger" onClick={() => onReplace(progress)}>Reemplazar</button>
          </div>
        </>
      ) : (
        <>
          <h2 id="import-title"><Icon name="alert" size={24} />No pudimos leer ese archivo</h2>
          <p>«{name}» no es un archivo de progreso de Learn Micro, o está dañado.</p>
          <p className="soft">Elige el archivo .json que descargaste con «Exportar». Lo que tienes aquí no cambió.</p>
          <div className="actions">
            <button className="btn outline" onClick={onClose}>Cancelar</button>
            <button className="btn action" onClick={onPick}>Elegir otro archivo</button>
          </div>
        </>
      )}
    </dialog>
  );
}
