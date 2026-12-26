import { useEffect, useState, type KeyboardEvent } from 'react';
import { type BoardId } from '@learn-micro/core-circuit';
import { boardPart, spotInfo, type Info } from '../space/info';
import { placeOf, placesOf, isPin } from './places';
import { isPoint } from './points';

/** Explorar la placa en vez de armar un circuito. */
export type TourProps = {
  /** Lo que pide el paso actual, si queda algo por hacer. */
  ask: string | null;
  /** Se eligió un sitio. */
  onPick: (id: string) => void;
  /** Paso que quedó hecho al elegirlo, si alguno. */
  solved: (id: string) => number | null;
};

/** Qué parte de la placa se está señalando. Lo comparten las vistas 2D y 3D. */
export function useTour(props: TourProps | undefined, board: BoardId, isHigh: (pin: string) => boolean, onReset: () => void, running: boolean) {
  const [at, setAt] = useState<string | null>(null);
  const [keys, setKeys] = useState(false);
  // Al ejecutar se quita la ficha: hay que ver la placa.
  useEffect(() => { if (running) setAt(null); }, [running]);
  if (!props) return null;
  const info = (id: string): Info | undefined => (isPoint(id) ? spotInfo(id, isPin(id) && isHigh(id.split('.')[1])) : boardPart(board, id));
  const pick = (id: string) => { setAt(id); props.onPick(id); if (id === 'reset') onReset(); };
  return {
    ...props, at, keys, info, pick,
    place: at === null ? undefined : placeOf(board, at),
    point: (id: string | null) => { setKeys(false); setAt(id); },
    /** Al llegar con el teclado empieza por la primera parte. */
    focus: (visible: boolean) => { setKeys(visible); if (visible) setAt((a) => a ?? placesOf(board)[0].id); },
    /** Devuelve falso si esa tecla no es suya. */
    key: (e: KeyboardEvent): boolean => {
      const all = placesOf(board);
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) { setKeys(true); setAt(all[(all.findIndex((p) => p.id === at) + step + all.length) % all.length].id); }
      else if ((e.key === 'Enter' || e.key === ' ') && at) { setKeys(true); pick(at); }
      else if (e.key === 'Escape') setAt(null);
      else return false;
      e.preventDefault();
      return true;
    },
  };
}
export type Tour = NonNullable<ReturnType<typeof useTour>>;
