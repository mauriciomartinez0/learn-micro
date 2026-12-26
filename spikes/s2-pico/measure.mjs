// Mide MicroPython en la Pico dentro de Chrome. Uso: node measure.mjs
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from '../s1-uno/node_modules/esbuild/lib/main.js';
import puppeteer from '../s1-uno/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const pub = new URL('./public/', import.meta.url);
await build({ entryPoints: ['src/worker.ts'], bundle: true, minify: true, format: 'esm', outfile: 'public/worker.js', logLevel: 'error' });
const kb = (n) => { const b = readFileSync(new URL(n, pub)); return `${n} ${(b.length / 1000).toFixed(0)} kB, gzip ${(gzipSync(b).length / 1000).toFixed(0)} kB`; };
console.log(['worker.js', 'micropython.bin', 'bootrom.bin'].map(kb).join('\n'));
const type = { html: 'text/html', js: 'text/javascript', bin: 'application/octet-stream' };
const srv = createServer((q, r) => { const f = q.url === '/' ? 'index.html' : q.url.slice(1); if (!/^[\w.]+$/.test(f)) return r.writeHead(404).end(); try { const b = readFileSync(new URL(f, pub)); r.writeHead(200, { 'content-type': type[f.split('.').pop()] }).end(b); } catch { r.writeHead(404).end(); } }).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
const page = await b.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log(m.text()));
await page.goto(`http://127.0.0.1:${srv.address().port}/`);
await page.evaluate(() => { window.w = new Worker('worker.js', { type: 'module' }); w.onerror = (e) => console.error(e.message); window.ask = (m) => new Promise((r) => { w.onmessage = (e) => r(e.data); w.postMessage(m); }); });
console.log('arranque', await page.evaluate(() => ask({ boot: true })));
const P = {
  parpadeo: 'from machine import Pin\nfrom time import sleep\nled = Pin(15, Pin.OUT)\nwhile True:\n    led.on()\n    print("LED encendido")\n    sleep(1)\n    led.off()\n    print("LED apagado")\n    sleep(1)\n',
  sinPausa: 'from machine import Pin\nfrom time import ticks_ms\nb = Pin(14, Pin.IN, Pin.PULL_UP)\nl = Pin(15, Pin.OUT)\nt = ticks_ms()\nwhile True:\n    b.value()\n    if ticks_ms() - t >= 500:\n        t += 500\n        l.toggle()\n        print(t)\n',
  servo: 'from machine import Pin, PWM\nfrom time import sleep_ms\ns = PWM(Pin(15), freq=50)\nwhile True:\n    for a in range(500, 2500, 20):\n        s.duty_ns(a * 1000)\n        sleep_ms(10)\n',
};
for (const [n, code] of Object.entries(P)) for (const slow of n === 'sinPausa' ? [1, 8, 12] : [8]) {
  const r = await page.evaluate((m) => ask(m), { code, slow, ms: 4000 });
  console.log(n, `CPU/${slow}`, `simulado/real ${r.ratio.toFixed(3)}`, `Worker ocupado ${(r.busy * 100).toFixed(0)} %`, `carga ${r.load.toFixed(0)} ms`, `cambios GP15 ${r.toggles}`, r.lines.slice(0, 3).join(' | '));
}
await b.close(); srv.close();
