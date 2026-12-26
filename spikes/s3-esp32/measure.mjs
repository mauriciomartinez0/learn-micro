// Mide el ESP32 dentro de Chrome. Uso: node measure.mjs
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { build } from '../s1-uno/node_modules/esbuild/lib/main.js';
import puppeteer from '../s1-uno/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const at = (p) => new URL(p, import.meta.url);
await build({ entryPoints: ['src/worker.mjs'], bundle: true, minify: true, format: 'esm', outfile: 'build/web/worker.js', logLevel: 'error' });
const routes = { '/': ['public/index.html', 'text/html'], '/worker.js': ['build/web/worker.js', 'text/javascript'], '/esp32sim.wasm': ['build/engine/esp32sim.wasm', 'application/wasm'], '/rom.elf': ['build/engine/esp32_rev300_rom.elf', 'application/octet-stream'] };
for (const n of ['parpadeo', 'pulso', 'sinpausa']) for (const [k, f] of [['bootloader', 'ino.bootloader.bin'], ['partitions', 'ino.partitions.bin'], ['app', 'ino.bin']]) routes[`/${n}.${k}.bin`] = [`build/${n}/${n}.${f}`, 'application/octet-stream'];
for (const [u, [f]] of Object.entries(routes)) if (u !== '/') { const b = readFileSync(at(f)); const q = b.length > 3e6 ? 9 : 11; console.log(`${u} ${(b.length / 1000).toFixed(0)} kB, gzip ${(gzipSync(b).length / 1000).toFixed(0)}, brotli ${(brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: q } }).length / 1000).toFixed(0)}`); }
const srv = createServer((q, r) => { const f = routes[q.url]; if (!f) return r.writeHead(404).end(); r.writeHead(200, { 'content-type': f[1] }).end(readFileSync(at(f[0]))); }).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
const page = await b.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await page.goto(`http://127.0.0.1:${srv.address().port}/`);
await page.evaluate(() => { window.w = new Worker('worker.js', { type: 'module' }); w.onerror = (e) => console.error(e.message); window.ask = (m) => new Promise((r) => { w.onmessage = (e) => r(e.data); w.postMessage(m); }); });
console.log('motor listo en', (await page.evaluate(() => ask({ boot: true }))).ms.toFixed(0), 'ms');
for (const [name, pin, cpi, max] of [['parpadeo', 23, 12], ['pulso', 5, 12], ['sinpausa', 23, 1], ['sinpausa', 23, 8], ['sinpausa', 23, 12], ['parpadeo', 23, 12, true], ['pulso', 5, 12, true], ['sinpausa', 23, 12, true]]) {
  const r = await page.evaluate((m) => ask(m), { name, pin, cpi, max, ms: 5000 });
  console.log(`${name} cpi ${cpi}${max ? ' A FONDO' : ''}: rc ${r.rc}, simulado/real ${r.ratio.toFixed(3)}, Worker ocupado ${(r.busy * 100).toFixed(0)} %, primer texto del programa a los ${r.first.toFixed(0)} ms, turno más largo ${r.slowest.toFixed(0)} ms, atraso al arrancar ${r.startLost.toFixed(0)} ms, cambios GPIO${pin} ${r.edges}, memoria ${(r.memory / 1e6).toFixed(0)} MB, bloques JIT ${r.jit.compiled} (${r.jit.compileMs.toFixed(0)} ms) | ${r.tail}`);
}
await b.close(); srv.close();
