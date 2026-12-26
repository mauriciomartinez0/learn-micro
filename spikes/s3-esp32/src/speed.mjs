// Velocidad en Node: según la placa, el registro de cambios de pines y los ciclos por instrucción (cpi). node src/speed.mjs <sketch> [segundos reales]
import { Esp32 } from './esp32.mjs';
import { files, wasm } from './files.mjs';
const [name = 'sinpausa', secs = '4'] = process.argv.slice(2);
const cases = process.env.CASES ? JSON.parse(process.env.CASES) : [['learn', true, 1], ['learn', true, 4], ['learn', true, 8], ['learn', true, 12]];
const module = await WebAssembly.compile(wasm());
for (const [board, trace, cpi, quantum] of cases) {
  const e = await Esp32.create(module, files(name), { board, cpi, quantum });
  e.boot({ trace });
  const t0 = performance.now();
  let from = null;
  while (performance.now() - t0 < secs * 1000) {
    e.run(1);
    if (!from && e.seconds > 0.15) from = { t: performance.now(), s: e.seconds, i: e.w.esp32sim_insns(e.emu) };   // ya en loop()
  }
  const dt = (performance.now() - from.t) / 1000, i = e.w.esp32sim_insns(e.emu) - from.i;
  console.log(`${name} ${board} registro=${trace} cpi=${cpi}: ${((e.seconds - from.s) / dt).toFixed(3)}x, ${(i / dt / 1e6).toFixed(0)} M instr/s, ${(i / (e.seconds - from.s) / 1e6).toFixed(0)} M instr por s simulado, arranque ${(from.t - t0).toFixed(0)} ms, JIT ${e.host.stats.compiled}`);
}
