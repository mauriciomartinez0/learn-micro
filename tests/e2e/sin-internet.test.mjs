// La página, sin internet después de la primera visita. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { answerWith, open as visit, seed, to3d, type, useBrowser } from './helpers.mjs';
import { esp3202, pico02, robot05, uno02 } from '../../packages/lessons/src/index.ts';

useBrowser();
const open = (t, path) => visit(t, path, 1440, 900, false, true);
const file = (name) => readFileSync(new URL(`../../apps/web/dist/${name}`, import.meta.url), 'utf8');
const solved = (l) => ({ parts: l.solution.parts, wires: l.solution.wires.map((w) => ({ ...w, tone: 0 })) });
const LESSONS = { version: 1, done: [], code: {}, found: {}, benches: Object.fromEntries([uno02, pico02, esp3202, robot05].map((l) => [l.id, solved(l)])) };
/** Como si se fuera el internet: nada contesta. */
const cut = () => { let asked = 0; answerWith((req) => { asked++; req.socket.destroy(); return true; }); return () => asked; };
const caches = (page) => page.evaluate(async () => Object.fromEntries(await Promise.all((await window.caches.keys()).map(async (k) => [k, (await (await window.caches.open(k)).keys()).length]))));
const ready = async (page) => {
  await page.click('[aria-label="Ajustes"]');
  await page.waitForFunction(() => /Sin internet\s*Lista para usar/.test(document.querySelector('.menu').innerText), { timeout: 15_000 });
  await page.keyboard.press('Escape');
};
const go = async (page, id) => { await page.evaluate((id) => { location.hash = `#/${id}`; }, id); await page.waitForSelector(id.includes('/') || !id ? 'h1' : '.app'); };
/** El ESP32 ya está guardado. */
const hasEsp32 = (page) => page.waitForFunction(async () => !!(await window.caches.match(performance.getEntriesByType('resource').map((r) => r.name).find((n) => /esp32sim/.test(n)) ?? '/nada')), { timeout: 15_000, polling: 200 });

describe('sin internet', () => {
test('tras la primera visita, todo menos el ESP32 funciona sin red', async (t) => {
  t.after(() => answerWith(null));
  const { page, button, waitText, errors } = await open(t, '');
  await ready(page);
  await seed(page, LESSONS);
  const asked = cut();
  await page.reload({ waitUntil: 'load' });
  await waitText('Arma circuitos sin quemar nada');
  assert.ok(asked() > 0, 'la página se pide primero a la red');
  await go(page, 'componentes/l298n');
  await go(page, 'uno-02');
  await button('Ejecutar');
  await waitText('LED encendido');
  await to3d(page, button);
  await go(page, 'pico-02');
  await button('Ejecutar');
  await waitText('LED encendido', 20_000);
  await go(page, 'robot-05');
  await button('Ejecutar');
  // Con el equipo cargado, el contador se salta números: vale cualquiera desde 10.
  await page.waitForFunction(() => Number(document.querySelector('.track-read')?.innerText.match(/Recorrió (\d+)/)?.[1]) >= 10, { timeout: 20_000 });
  // Cambiar el código del Uno necesita el compilador: se avisa y no se pierde.
  await go(page, 'uno-02');
  await type(page, `${readFileSync(new URL('../../packages/lessons/src/uno-02/parpadeo.ino', import.meta.url), 'utf8')}\n// mío`);
  await button('Ejecutar');
  await waitText('No pudimos conectar con el compilador');
  // El ESP32 no se había abierto nunca con internet.
  await go(page, 'esp32-02');
  await button('Ejecutar');
  await waitText('conexión');
  assert.ok(errors.splice(0).every((e) => /ERR_|Failed to fetch|Failed to load/.test(e)), errors.join('\n'));
});

test('el ESP32 queda guardado al abrir una de sus lecciones', async (t) => {
  t.after(() => answerWith(null));
  const { page, button, waitText, errors } = await open(t, '');
  await ready(page);
  await seed(page, LESSONS);
  const [before] = Object.values(await caches(page));
  await go(page, 'esp32-01');
  await page.waitForFunction(async (n) => (await (await window.caches.open((await window.caches.keys())[0])).keys()).length >= n + 10, { timeout: 20_000, polling: 200 }, before);
  cut();
  await page.reload({ waitUntil: 'load' });
  await go(page, 'esp32-02');
  await button('Ejecutar');
  await waitText('LED encendido', 20_000);
  // Lo único que no llega es el aviso que despierta al compilador.
  assert.ok(errors.splice(0).every((e) => /ERR_EMPTY_RESPONSE/.test(e)));
});

test('una versión nueva se ve al recargar, y al cerrar reemplaza a la guardada', async (t) => {
  t.after(() => answerWith(null));
  const { page } = await open(t, '');
  await ready(page);
  const [first] = Object.keys(await caches(page));
  const send = (res, type, body) => { res.setHeader('Content-Type', type); res.setHeader('Cache-Control', 'no-cache'); res.end(body); return true; };
  const html = file('index.html').replace('lang="es"', 'lang="es" data-version="nueva"');
  const sw = file('sw.js').replace(/const VERSION = '\w+'/, "const VERSION = 'nueva'");
  let assets = 0;
  answerWith((req, res) => (req.url === '/' ? send(res, 'text/html', html) : req.url === '/sw.js' ? send(res, 'text/javascript', sw) : (assets += req.url.startsWith('/assets/'), false)));
  await page.reload({ waitUntil: 'load' });
  const version = () => page.evaluate(() => document.documentElement.dataset.version);
  assert.equal(await version(), 'nueva', 'con red, siempre la última');
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, { timeout: 15_000 });
  assert.deepEqual(Object.keys(await caches(page)).sort(), [first, 'learn-micro-nueva'].sort(), 'la anterior sigue mientras haya una pestaña abierta');
  assert.equal(assets, 0, 'lo que no cambió no se vuelve a descargar');
  await page.goto('about:blank');
  await new Promise((r) => setTimeout(r, 500));
  cut();
  await page.goBack({ waitUntil: 'load' });
  await page.waitForFunction(() => document.querySelector('h1'));
  assert.equal(await version(), 'nueva');
  await page.waitForFunction(async () => (await window.caches.keys()).join() === 'learn-micro-nueva', { timeout: 10_000 });
});

test('si la página cambia mientras se guarda, no se queda a medias', async (t) => {
  t.after(() => answerWith(null));
  const sw = file('sw.js').replace(/"\/assets\/index-[^"]+\.js",?/, '');
  answerWith((req, res) => req.url === '/sw.js' && (res.setHeader('Content-Type', 'text/javascript'), res.end(sw), true));
  const { page, waitText } = await open(t, '');
  await waitText('Arma circuitos sin quemar nada');
  await page.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !r || !(r.installing || r.waiting || r.active); }, { timeout: 15_000 });
  assert.deepEqual(await caches(page), {});
  answerWith(null);
  await page.reload({ waitUntil: 'load' });
  await ready(page);
});
});
