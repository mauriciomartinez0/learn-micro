import { Uno, FREQ, type SerialLine } from './uno.ts';
import type { Command, SimEvent } from './index.ts';

const SLICE_MS = 8;
/** Si el equipo no alcanza, la simulación se retrasa en vez de acumular trabajo y congelarse. */
const MAX_LAG_MS = 100;
const MAX_LINES = 100;

let uno: Uno | null = null;
let run = 0;
let id = 0;
let lines: SerialLine[] = [];
let dropped = 0;
const post = (e: SimEvent) => postMessage(e);

function start(g: number) {
  let cycles0 = 0;
  const t0 = performance.now();
  const step = () => {
    if (g !== run || !uno) return;
    let target = cycles0 + ((performance.now() - t0) / 1000) * FREQ;
    const lag = ((target - uno.cpu.cycles) / FREQ) * 1000;
    if (lag > MAX_LAG_MS) { cycles0 -= ((lag - MAX_LAG_MS) / 1000) * FREQ; target = uno.cpu.cycles + (MAX_LAG_MS / 1000) * FREQ; }
    try { uno.runTo(target); } catch (e) { stop(); post({ type: 'error', id, message: String(e) }); return; }
    setTimeout(step, SLICE_MS);
  };
  step();
}
function stop() { run++; uno = null; }

setInterval(() => {
  if (!uno) return;
  post({ type: 'state', id, ms: uno.ms, levels: uno.levels(), lines, dropped });
  lines = []; dropped = 0;
}, 33);

onmessage = ({ data }: MessageEvent<Command>) => {
  if (data.type === 'stop') return stop();
  if (data.type === 'send') return uno?.send(data.text);
  stop();
  id = data.id; lines = []; dropped = 0;
  try {
    uno = new Uno(data.hex);
    uno.onSerial = (l) => { if (lines.length < MAX_LINES) lines.push(l); else dropped++; };
    start(run);
  } catch (e) { post({ type: 'error', id, message: String(e) }); }
};
