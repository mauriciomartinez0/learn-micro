import puppeteer from 'puppeteer-core'; import http from 'node:http'; import { readFile } from 'node:fs/promises';
const mime = { html: 'text/html', js: 'text/javascript', hex: 'text/plain' };
const srv = http.createServer(async (q, r) => { const p = q.url === '/' ? '/index.html' : q.url; if (p.includes('..')) { r.writeHead(400).end(); return; }
  try { const b = await readFile('public' + p); r.writeHead(200, { 'content-type': mime[p.split('.').pop()] ?? 'text/plain' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true });
console.log(await b.version());
for (const rate of [1, 2, 4]) for (const sk of ['parpadeo', 'barrera', 'pwm_adc']) {
  const pg = await b.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
  // el estrangulado se aplica a la página y también al worker
  const workerReady = new Promise((r) => pg.once('workercreated', r));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/`); const wk = await workerReady;
  let thrW = 'n/a';
  if (rate > 1) { const c = await pg.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate });
    try { await wk.client.send('Emulation.setCPUThrottlingRate', { rate }); thrW = 'ok'; } catch (e) { thrW = 'no'; } }
  await pg.evaluate(async (s) => { api.sel.value = s; await api.start(); }, sk);
  await new Promise((r) => setTimeout(r, 6000));
  const a = await pg.evaluate(() => ({ ...result }));
  await pg.evaluate(async (s) => { api.w.postMessage({ type: 'stop' }); api.w.postMessage({ type: 'bench', hex: await api.hex(s) }); }, sk);
  await pg.waitForFunction(() => result.bench, { timeout: 60000 }); const x = await pg.evaluate(() => result.bench);
  console.log(`freno x${rate} (worker:${thrW}) ${sk}: sim/real ${(a.simMs / a.wallMs).toFixed(3)} cpu ${(100 * a.busyMs / a.wallMs).toFixed(0)}% max ${x.toFixed(2)}x fps ${a.fps.toFixed(0)} peorFrame ${a.worstFrame.toFixed(0)}ms líneas ${a.log.length} err ${errs.length}`);
  await pg.close();
}
await b.close(); srv.close();
