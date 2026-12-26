// Corre el ESP32 en un Worker al ritmo del reloj, como lo haría la app.
import { Esp32 } from './esp32.mjs';
const get = async (n) => new Uint8Array(await (await fetch(n)).arrayBuffer());
let module, rom;
onmessage = async ({ data }) => {
  if (data.boot) {
    const t = performance.now();
    const [bytes, r] = await Promise.all([get('esp32sim.wasm'), get('rom.elf')]);
    rom = r; module = await WebAssembly.compile(bytes);
    return postMessage({ ms: performance.now() - t });
  }
  const [bootloader, ptable, app] = await Promise.all(['bootloader', 'partitions', 'app'].map((p) => get(`${data.name}.${p}.bin`)));
  const t0 = performance.now();
  const e = await Esp32.create(module, { rom, bootloader, ptable, app }, { cpi: data.cpi });
  e.setDistance(5, 19, 20); e.setVolts(34, 1.65);
  e.boot();
  let busy = 0, lost = 0, first = 0, warm = null, slowest = 0;
  const step = () => {
    const now = performance.now();
    let want = now - t0 - lost - e.seconds * 1000;
    if (data.max) want = 20;   // sin esperar al reloj: la velocidad máxima
    else if (want > 60) { lost += want - 60; want = 60; }
    const rc = want > 0.5 ? e.run(want) : 0;
    const took = performance.now() - now;
    busy += took; slowest = Math.max(slowest, took);
    if (!first && /entry 0x\w+\r?\n[^]*\n/.test(e.serial)) first = performance.now() - t0;
    if (!warm && now - t0 > 2000) warm = { real: performance.now(), sim: e.seconds, busy };
    const real = performance.now();
    if (!rc && real - t0 < data.ms) return setTimeout(step, data.max ? 0 : 4);
    postMessage({ rc, first, slowest, startLost: lost, ratio: (e.seconds - warm.sim) * 1000 / (real - warm.real), busy: (busy - warm.busy) / (real - warm.real),
      edges: e.edges.filter((x) => x[1] === data.pin).length, tail: e.serial.trimEnd().split('\n').slice(-1)[0], jit: e.host.stats, memory: e.w.memory.buffer.byteLength });
  };
  step();
};
