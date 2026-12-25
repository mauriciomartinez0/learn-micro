import { useCallback, useEffect, useRef, useState } from 'react';
import { Simulator, type SerialLine } from '@learn-micro/sim';

const MAX_LINES = 500;
export type Line = SerialLine & { key: number; mine?: boolean };
type State = { running: boolean; tenths: number; levels: number; lines: Line[]; tx: boolean; error: string | null };
const idle: State = { running: false, tenths: 0, levels: 0, lines: [], tx: false, error: null };

export const pinIsHigh = (levels: number, pin: string) => {
  const n = pin.startsWith('A') ? 14 + Number(pin.slice(1)) : Number(pin);
  return Number.isInteger(n) && (levels & (1 << n)) !== 0;
};

export function useSim(hex: string) {
  const [state, setState] = useState<State>(idle);
  const sim = useRef<Simulator | null>(null);
  const key = useRef(0);

  useEffect(() => {
    const s = new Simulator();
    sim.current = s;
    s.onEvent = (e) => {
      if (e.type === 'error') { setState((p) => ({ ...p, running: false, levels: 0, tx: false, error: e.message })); return; }
      setState((p) => {
        const tenths = Math.floor(e.ms / 100);
        const tx = e.lines.length > 0 || (p.tx && tenths === p.tenths);
        if (tenths === p.tenths && e.levels === p.levels && tx === p.tx && !e.lines.length) return p;
        const lines = e.lines.length ? [...p.lines, ...e.lines.map((l) => ({ ...l, key: key.current++ }))].slice(-MAX_LINES) : p.lines;
        return { ...p, tenths, levels: e.levels, tx, lines };
      });
    };
    return () => { s.dispose(); sim.current = null; };
  }, []);

  const start = useCallback(() => { setState({ ...idle, running: true }); sim.current?.start(hex); }, [hex]);
  const stop = useCallback(() => { sim.current?.stop(); setState((p) => ({ ...p, running: false, levels: 0, tx: false })); }, []);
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
