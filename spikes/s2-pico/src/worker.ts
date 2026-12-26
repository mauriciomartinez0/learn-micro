import { Pico } from './pico.ts';
let pico: Pico | null = null;
onmessage = async ({ data }) => {
  const get = async (n: string) => new Uint8Array(await (await fetch(n)).arrayBuffer());
  if (data.boot) {
    const [rom, fw] = await Promise.all([get('bootrom.bin'), get('micropython.bin')]);
    const t = performance.now();
    pico = new Pico(rom, fw);
    while (!pico.ready) pico.runNanos(1e6);
    postMessage({ boot: performance.now() - t });
    return;
  }
  const p = pico!, lines: string[] = [];
  let toggles = 0;
  p.slow = data.slow;
  p.onSerial = (l) => lines.push(`${l.ms.toFixed(0)} ${l.text}`);
  p.onPin = (n) => { if (n === 15) toggles++; };
  const t = performance.now();
  p.start(data.code);
  while (!p.running) p.runNanos(1e5);
  const load = performance.now() - t, t0 = performance.now(), n0 = p.clock.nanos;
  let busy = 0, lost = 0;
  const step = () => {
    const now = performance.now();
    let want = (now - t0 - lost) * 1e6 - (p.clock.nanos - n0);
    if (want > 100e6) { lost += (want - 100e6) / 1e6; want = 100e6; }
    p.runNanos(want);
    busy += performance.now() - now;
    const real = performance.now() - t0;
    if (real < data.ms) return setTimeout(step, 8);
    const sim = (p.clock.nanos - n0) / 1e6;
    let end = false;
    p.onEnd = () => { end = true; };
    p.type('\x03');
    while (!end) p.runNanos(1e5);
    postMessage({ load, ratio: sim / real, busy: busy / real, lines: lines.slice(0, 5), toggles });
  };
  step();
};
