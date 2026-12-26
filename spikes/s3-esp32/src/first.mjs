// Ver qué sale y a qué velocidad. node src/first.mjs [sketch] [segundos]
import { Esp32 } from './esp32.mjs';
import { files, wasm } from './files.mjs';
const [name = 'parpadeo', secs = '5'] = process.argv.slice(2);
const e = await Esp32.create(wasm(), files(name));
e.boot();
const t0 = performance.now();
let rc = 0;
while (!rc && e.seconds < +secs) rc = e.run(10);
const wall = (performance.now() - t0) / 1000;
console.log(`rc=${rc} hz=${e.hz} simulado=${e.seconds.toFixed(2)} s en ${wall.toFixed(2)} s: ${(e.seconds / wall).toFixed(2)}x`, e.host.stats);
console.log('registro:', e.logs.slice(0, 20));
console.log('flancos:', e.edges.length, JSON.stringify(e.edges.filter((x) => x[1] === 23 || name !== 'parpadeo').slice(0, 16)));
for (const [t, list] of Object.entries(e.other)) console.log(`mensaje ${t} x${list.length}:`, JSON.stringify(list).slice(0, 600));
console.log('Serial:\n' + e.serial.slice(0, 3000));
