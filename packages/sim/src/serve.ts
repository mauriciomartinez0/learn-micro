import type { BoardId, Circuit, Controls, Track, TrackPoint } from '@learn-micro/core-circuit';
import { Harness } from './harness.ts';
import type { Command, Program, SimEvent } from './index.ts';
import type { Machine, SerialLine } from './machine.ts';

const SLICE_MS = 8;
/** Lo más que se avanza sin mirar los pines: en un tramo más largo se perdería un pitido corto. */
const LOOK_MS = 16;
/** Una placa puede quedarse hasta 0,01 ms antes de lo pedido: con menos margen, el avance no terminaría nunca. */
const SHORT_MS = 0.02;
/** Si el equipo no alcanza, la simulación se retrasa en vez de acumular trabajo y congelarse. */
const MAX_LAG_MS = 100;
const MAX_LINES = 100;
/** Una carga más corta que esto no se anuncia: solo sería un parpadeo. */
const PATIENCE_MS = 150;

/** Descarga un archivo de la placa. Si falla, el mensaje ya sirve para el estudiante. */
export async function download(url: URL, what: string) {
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) throw new Error(`no se pudo descargar ${what}. Revisa tu conexión y vuelve a ejecutar.`);
  return new Uint8Array(await r.arrayBuffer());
}

/** Atiende a la página desde el Worker: arranca la placa, la lleva a la par del reloj real y cuenta lo que pasa. */
export function serve<P extends Program = string>(board: BoardId, make: (program: P) => Machine | Promise<Machine>) {
  let machine: Machine | null = null;
  let harness: Harness | null = null;
  let circuit: Circuit = { parts: [], wires: [] };
  let controls: Controls = {};
  /** Dónde están las cajas, si el estudiante las movió mientras la placa se prepara. */
  let boxes: TrackPoint[] | null = null;
  let run = 0;
  let id = 0;
  let lines: SerialLine[] = [];
  let dropped = 0;
  /** Lo que escribe el estudiante mientras la placa se prepara. */
  let early = '';
  const post = (e: SimEvent) => postMessage(e);
  const stop = () => { run++; machine = null; harness = null; };
  const report = () => {
    if (!machine || !harness) return;
    post({ type: 'state', id, ms: machine.ms, levels: machine.levels(), lines, dropped, duties: machine.duties(), angles: harness.angles(), buzzers: harness.buzzers(), beeps: harness.beeps(), car: harness.car(), floating: harness.floating() });
    lines = []; dropped = 0;
  };

  function pace(m: Machine, h: Harness, mine: number) {
    let base = m.clock;
    let busy = false;
    const t0 = performance.now();
    const step = () => {
      if (mine !== run) return;
      const began = performance.now();
      const from = m.clock;
      let target = base + began - t0;
      const lag = target - from;
      if (lag > MAX_LAG_MS) {
        if (busy) m.ease?.();
        base -= lag - MAX_LAG_MS;
        target = from + MAX_LAG_MS;
      }
      try { while (m.clock < target - SHORT_MS) { h.before(); m.runTo(Math.min(target, m.clock + LOOK_MS)); h.after(); } } catch (e) { stop(); post({ type: 'error', id, message: String(e) }); return; }
      busy = performance.now() - began > m.clock - from;
      setTimeout(step, SLICE_MS);
    };
    step();
  }

  async function start(program: P, track?: Track) {
    stop();
    const mine = run;
    const wait = setTimeout(() => { if (mine === run) post({ type: 'loading', id }); }, PATIENCE_MS);
    try {
      const m = await make(program);
      if (mine !== run) return;
      m.onSerial = (l) => { if (lines.length < MAX_LINES) lines.push(l); else dropped++; };
      m.onEnd = (fault) => { report(); post({ type: 'end', id, fault }); };
      machine = m;
      harness = new Harness(m, board, track);
      harness.adopt(circuit, controls);
      if (boxes) harness.place(boxes);
      if (early) m.send(early);
      pace(m, harness, mine);
    } catch (e) {
      if (mine === run) post({ type: 'error', id, message: e instanceof Error ? e.message : String(e) });
    } finally { clearTimeout(wait); }
  }

  setInterval(report, 33);
  onmessage = ({ data }: MessageEvent<Command>) => {
    if (data.type === 'stop') { stop(); return; }
    if (data.type === 'send') { if (machine) machine.send(data.text); else early += data.text; return; }
    if (data.type === 'wire') { ({ circuit, controls } = data); harness?.adopt(circuit, controls); return; }
    if (data.type === 'control') { controls = { ...controls, [data.part]: data.value }; harness?.control(data.part, data.value); return; }
    if (data.type === 'boxes') { boxes = data.boxes; harness?.place(boxes); return; }
    id = data.id; lines = []; dropped = 0; early = ''; boxes = null;
    void start(data.program as P, data.track);
  };
}
