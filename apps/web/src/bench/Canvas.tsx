import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from 'react';
import type { Part } from '@learn-micro/core-circuit';
import type { BenchWire } from '../lib/progress';
import type { Theme } from '../panels/Settings';
import { Flat } from './Flat';
import { useBench, type BenchApi, type BenchProps } from './useBench';

export type ViewProps = {
  b: BenchApi;
  lit: (id: string) => boolean;
  /** Luces de la placa. */
  lamps: { on: boolean; tx: boolean };
  danger: string | null;
  guide: { part?: Part; wire?: BenchWire } | null;
};
export type SpaceProps = ViewProps & {
  theme: Theme;
  isHigh: (pin: string) => boolean;
  /** Botón RESET de la placa. */
  onReset: () => void;
  onFail: () => void;
};
type Props = BenchProps & Omit<ViewProps, 'b'> & Omit<SpaceProps, keyof ViewProps | 'onFail'> & { children?: ReactNode };

// three.js pesa: solo se descarga al pasar a 3D.
const Space = lazy(() => import('../space/Space').catch(() => ({ default: Unavailable })));
const Unavailable = ({ onFail }: SpaceProps) => <div className="space-wait"><p>No se pudo cargar la vista 3D.</p><button className="btn outline" onClick={onFail}>Volver a 2D</button></div>;

const KEY = 'learn-micro:vista';
type Mode = '2D' | '3D';
const readMode = (): Mode => { try { return localStorage.getItem(KEY) === '3D' ? '3D' : '2D'; } catch { return '2D'; } };

export function Canvas({ lit, lamps, danger, guide, theme, isHigh, onReset, children, ...bench }: Props) {
  const b = useBench(bench);
  const [mode, setMode] = useState<Mode>(readMode);
  const [failed, setFailed] = useState(false);
  const show = (m: Mode) => {
    b.setDrag(null); setMode(m); setFailed(false);
    try { localStorage.setItem(KEY, m); } catch { /* sin almacenamiento */ }
  };
  const view = { b, lit, lamps, danger, guide };
  return (
    <div className="canvas" data-view={mode}>
      {mode === '2D' ? <Flat {...view} /> : (
        <Suspense fallback={<div className="space-wait"><p>Preparando la vista 3D…</p></div>}>
          <Space {...view} theme={theme} isHigh={isHigh} onReset={onReset} onFail={() => { show('2D'); setFailed(true); }} />
        </Suspense>
      )}
      <p id="cursor-tapete" className="sr-only" aria-live="polite">{b.cursorText}</p>
      {b.selWire && !b.drag?.moved && (
        <div className="item-menu for-wire">
          {b.selWire.bends && <button onClick={() => b.straighten(b.selWire!.id)}>Enderezar</button>}
          <button onClick={() => b.remove(b.selWire!.id)}>Quitar</button>
        </div>
      )}
      <div className="view-switch" role="group" aria-label="Vista del circuito">
        {(['2D', '3D'] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => show(m)}>{m}</button>)}
      </div>
      <p className="toast" role="status" data-empty={!(b.hint || failed) || undefined}>{failed ? 'Este navegador no puede mostrar la vista 3D' : b.hint}</p>
      {children}
    </div>
  );
}

/** Girar y Quitar, junto a la pieza elegida. */
export const ItemMenu = ({ b, style }: { b: BenchApi; style?: CSSProperties }) => (
  <div className="item-menu" style={style}>
    {b.sel?.kind === 'led' && <button onClick={() => b.flip(b.sel!.id)}>Girar</button>}
    <button onClick={() => b.remove(b.selected!)}>Quitar</button>
  </div>
);
