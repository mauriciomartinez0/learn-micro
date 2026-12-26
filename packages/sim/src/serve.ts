import type { Command, Program, SimEvent } from './index.ts';
import type { Machine, SerialLine } from './machine.ts';

const SLICE_MS = 8;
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
export function serve<P extends Program = string>(make: (program: P) => Machine | Promise<Machine>) {
  let machine: Machine | null = null;
  let run = 0;
  let id = 0;
  let lines: SerialLine[] = [];
  let dropped = 0;
  /** Lo que escribe el estudiante mientras la placa se prepara. */
  let early = '';
  const post = (e: SimEvent) => postMessage(e);
  const stop = () => { run++; machine = null; };
  const report = () => {
    if (!machine) return;
    post({ type: 'state', id, ms: machine.ms, levels: machine.levels(), lines, dropped });
    lines = []; dropped = 0;
  };

  function pace(m: Machine, mine: number) {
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
      try { m.runTo(target); } catch (e) { stop(); post({ type: 'error', id, message: String(e) }); return; }
      busy = performance.now() - began > m.clock - from;
      setTimeout(step, SLICE_MS);
    };
    step();
  }

  async function start(program: P) {
    stop();
    const mine = run;
    const wait = setTimeout(() => { if (mine === run) post({ type: 'loading', id }); }, PATIENCE_MS);
    try {
      const m = await make(program);
      if (mine !== run) return;
      m.onSerial = (l) => { if (lines.length < MAX_LINES) lines.push(l); else dropped++; };
      m.onEnd = (fault) => { report(); post({ type: 'end', id, fault }); };
      machine = m;
      if (early) m.send(early);
      pace(m, mine);
    } catch (e) {
      if (mine === run) post({ type: 'error', id, message: e instanceof Error ? e.message : String(e) });
    } finally { clearTimeout(wait); }
  }

  setInterval(report, 33);
  onmessage = ({ data }: MessageEvent<Command>) => {
    if (data.type === 'stop') { stop(); return; }
    if (data.type === 'send') { if (machine) machine.send(data.text); else early += data.text; return; }
    id = data.id; lines = []; dropped = 0; early = '';
    void start(data.program as P);
  };
}
