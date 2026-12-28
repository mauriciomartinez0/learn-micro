import { useCallback, useEffect, useRef, useState } from 'react';
import { gpioNumber, parsePin, type BoardId, type CarPose, type Circuit, type Controls, type Track, type TrackPoint } from '@learn-micro/core-circuit';
import { bitOf, Simulator, type Fault, type Program, type SerialLine } from '@learn-micro/sim';
import type { Beeper } from './sound';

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
  /** Pines con PWM: qué parte del tiempo están en alto. */
  duties: Record<number, number>;
  /** Hacia dónde apunta cada servo. Al detener el programa se quedan ahí, como en la realidad. */
  angles: Record<string, number>;
  /** Zumbadores que están pitando. */
  sounding: string[];
  /** Milisegundos entre un pitido y el siguiente, por zumbador. */
  beats: Record<string, number | null>;
  /** Dónde está el carro. Nulo antes de ejecutar: está en la salida. Al detener el programa se queda donde iba. */
  car: CarPose | null;
  /** Por dónde ha pasado. */
  trail: TrackPoint[];
  /** Pines de botón a los que nada les dice qué leer. */
  floating: string[];
};
const idle: State = { running: false, loading: false, ended: false, tenths: 0, levels: 0, lines: [], tx: false, error: null, fault: null, duties: {}, angles: {}, sounding: [], beats: {}, car: null, trail: [], floating: [] };
/** Cada cuántos centímetros se anota por dónde va el carro. */
const TRAIL_CM = 1;
/** El carro que esquiva no para nunca: se borra lo más viejo. */
const MAX_TRAIL = 600;
/** Con pitidos más seguidos que esto, el dibujo se queda fijo en vez de parpadear. */
const STEADY_MS = 250;

/** ¿Está en alto? `pin` es el nombre impreso: «13» y «A0» en el Uno, «D23» en el ESP32, «GP15» en la Pico. */
export const pinIsHigh = (levels: number, pin: string) => { const n = gpioNumber(pin); return n !== null && bitOf(levels, n); };
/** Qué parte del tiempo está en alto un pin, de 0 a 1. */
export function powerOf({ levels, duties }: Pick<State, 'levels' | 'duties'>, point: string) {
  const n = gpioNumber(parsePin(point)?.pin ?? '');
  return n === null ? 0 : duties[n] ?? Number(bitOf(levels, n));
}
const alike = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);

/** La placa sin corriente. */
const OFF = { running: false, levels: 0, tx: false, duties: {}, sounding: [], beats: {}, floating: [] };

export function useSim(board: BoardId, beeper: Beeper) {
  const [state, setState] = useState<State>(idle);
  const sim = useRef<Simulator | null>(null);
  const key = useRef(0);

  useEffect(() => {
    const s = new Simulator(board);
    sim.current = s;
    s.onEvent = (e) => {
      if (e.type === 'loading') { setState((p) => ({ ...p, loading: true })); return; }
      if (e.type === 'error') { beeper.silence(); setState((p) => ({ ...p, ...OFF, loading: false, error: e.message })); return; }
      if (e.type === 'end') {
        const { fault } = e;
        if (fault) { s.stop(); beeper.silence(); setState((p) => ({ ...p, ...OFF, fault })); }
        else setState((p) => ({ ...p, ended: true, lines: [...p.lines, { key: key.current++, ms: p.tenths * 100, text: 'El programa terminó.', note: true }].slice(-MAX_LINES) }));
        return;
      }
      beeper.play(e.beeps);
      setState((p) => {
        const tenths = Math.floor(e.ms / 100);
        const tx = e.lines.length > 0 || (p.tx && tenths === p.tenths);
        const duties = Object.fromEntries(e.duties.map(([pin, d]) => [pin, Math.round(d * 64) / 64]));
        const angles = Object.fromEntries(e.angles);
        const beats = Object.fromEntries(e.buzzers.map(([id, , every]) => [id, every === null ? null : Math.round(every)]));
        const sounding = e.buzzers.filter(([, on, every]) => on || (every !== null && every < STEADY_MS)).map(([id]) => id);
        const car = e.car && p.car && alike(e.car, p.car) ? p.car : e.car;
        const before = p.trail.at(-1);
        const trail = car && (!before || Math.hypot(car.x - before.x, car.y - before.y) >= TRAIL_CM) ? [...p.trail, { x: car.x, y: car.y }].slice(-MAX_TRAIL) : p.trail;
        const same = car === p.car && alike(duties, p.duties) && alike(angles, p.angles) && alike(e.floating, p.floating) && alike(beats, p.beats) && alike(sounding, p.sounding);
        if (same && !p.loading && tenths === p.tenths && e.levels === p.levels && tx === p.tx && !e.lines.length) return p;
        const lines = e.lines.length ? [...p.lines, ...e.lines.map((l) => ({ ...l, key: key.current++ }))].slice(-MAX_LINES) : p.lines;
        return { ...p, loading: false, tenths, levels: e.levels, tx, lines, duties, angles, sounding, beats, car, trail, floating: e.floating };
      });
    };
    return () => { s.dispose(); sim.current = null; };
  }, [board, beeper]);

  const start = useCallback((program: Program, track?: Track) => { beeper.silence(); setState((p) => ({ ...idle, running: true, angles: p.angles })); sim.current?.start(program, track); }, [beeper]);
  const stop = useCallback(() => { sim.current?.stop(); beeper.silence(); setState((p) => ({ ...p, ...OFF, loading: false })); }, [beeper]);
  const clear = useCallback(() => { sim.current?.stop(); beeper.silence(); setState(idle); }, [beeper]);
  const send = useCallback((text: string) => {
    sim.current?.send(`${text}\n`);
    setState((p) => ({ ...p, lines: [...p.lines, { key: key.current++, ms: p.tenths * 100, text, mine: true }].slice(-MAX_LINES) }));
  }, []);
  const wire = useCallback((circuit: Circuit, controls: Controls) => sim.current?.wire(circuit, controls), []);
  const control = useCallback((part: string, value: number) => sim.current?.control(part, value), []);
  const place = useCallback((boxes: TrackPoint[]) => sim.current?.place(boxes), []);
  return { ...state, start, stop, clear, send, wire, control, place };
}

export const clock = (ms: number) => {
  const t = Math.floor(ms / 100);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(t / 600))}:${two(Math.floor(t / 10) % 60)},${t % 10}`;
};
