import { useCallback, useEffect, useRef, useState } from 'react';
import { parsePin, type BoardId } from '@learn-micro/core-circuit';
import { bitOf, Simulator, type Fault, type Program, type SerialLine } from '@learn-micro/sim';

const MAX_LINES = 500;
/** `mine`: lo escribió el estudiante. */
export type Line = SerialLine & { key: number; mine?: boolean };
type State = {
  running: boolean;
  /** La placa todavía se está preparando. */
  loading: boolean;
  /** El programa llegó al final, pero la placa sigue con corriente. */
  ended: boolean;
  tenths: number; levels: number; lines: Line[]; tx: boolean; error: string | null; fault: Fault | null;
};
const idle: State = { running: false, loading: false, ended: false, tenths: 0, levels: 0, lines: [], tx: false, error: null, fault: null };

/** Pines del ESP32 cuyo nombre no dice su número. */
const SERIAL: Record<string, number> = { TX0: 1, RX0: 3, TX2: 17, RX2: 16 };
/** ¿Está en alto? `pin` es el nombre impreso: «13» y «A0» en el Uno, «D23» en el ESP32, «GP15» en la Pico. */
export const pinIsHigh = (levels: number, pin: string) => {
  const m = /^(A|D|GP)?(\d+)$/.exec(pin);
  const n = m ? Number(m[2]) + (m[1] === 'A' ? 14 : 0) : SERIAL[pin];
  return n !== undefined && bitOf(levels, n);
};
export const pointIsHigh = (levels: number, point: string) => pinIsHigh(levels, parsePin(point)?.pin ?? '');

export function useSim(board: BoardId) {
  const [state, setState] = useState<State>(idle);
  const sim = useRef<Simulator | null>(null);
  const key = useRef(0);

  useEffect(() => {
    const s = new Simulator(board);
    sim.current = s;
    s.onEvent = (e) => {
      if (e.type === 'loading') { setState((p) => ({ ...p, loading: true })); return; }
      if (e.type === 'error') { setState((p) => ({ ...p, running: false, loading: false, levels: 0, tx: false, error: e.message })); return; }
      if (e.type === 'end') {
        const { fault } = e;
        if (fault) { s.stop(); setState((p) => ({ ...p, running: false, levels: 0, tx: false, fault })); }
        else setState((p) => ({ ...p, ended: true, lines: [...p.lines, { key: key.current++, ms: p.tenths * 100, text: 'El programa terminó.', note: true }].slice(-MAX_LINES) }));
        return;
      }
      setState((p) => {
        const tenths = Math.floor(e.ms / 100);
        const tx = e.lines.length > 0 || (p.tx && tenths === p.tenths);
        if (!p.loading && tenths === p.tenths && e.levels === p.levels && tx === p.tx && !e.lines.length) return p;
        const lines = e.lines.length ? [...p.lines, ...e.lines.map((l) => ({ ...l, key: key.current++ }))].slice(-MAX_LINES) : p.lines;
        return { ...p, loading: false, tenths, levels: e.levels, tx, lines };
      });
    };
    return () => { s.dispose(); sim.current = null; };
  }, [board]);

  const start = useCallback((program: Program) => { setState({ ...idle, running: true }); sim.current?.start(program); }, []);
  const stop = useCallback(() => { sim.current?.stop(); setState((p) => ({ ...p, running: false, loading: false, levels: 0, tx: false })); }, []);
  const clear = useCallback(() => { sim.current?.stop(); setState(idle); }, []);
  const send = useCallback((text: string) => {
    sim.current?.send(`${text}\n`);
    setState((p) => ({ ...p, lines: [...p.lines, { key: key.current++, ms: p.tenths * 100, text, mine: true }].slice(-MAX_LINES) }));
  }, []);
  return { ...state, start, stop, clear, send };
}

export const clock = (ms: number) => {
  const t = Math.floor(ms / 100);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(t / 600))}:${two(Math.floor(t / 10) % 60)},${t % 10}`;
};
