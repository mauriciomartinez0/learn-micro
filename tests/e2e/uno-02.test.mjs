// Recorre la lección 02 en Chrome con ratón, dedo y teclado. Uso: npm run test:e2e
import { after, before, describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let server, browser, url;
before(async () => {
  server = await preview({ root: 'apps/web', logLevel: 'error', preview: { port: 0, host: '127.0.0.1' } });
  url = server.resolvedUrls.local[0];
  browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true });
});
after(async () => { await browser?.close(); await server?.close(); });

async function open(t, width, height, touch = false) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewport({ width, height, hasTouch: touch, isMobile: touch });
  await page.goto(url, { waitUntil: 'networkidle0' });
  t.after(async () => { await ctx.close(); assert.deepEqual(errors, []); });
  const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
  /** Coordenadas de pantalla de un punto del tapete. */
  const at = (x, y) => page.evaluate((x, y) => {
    const m = document.querySelector('.canvas > svg > g').getScreenCTM();
    return { x: m.a * x + m.e, y: m.d * y + m.f };
  }, x, y);
  const col = (c, rowY) => at(233 + 14 * (c - 1), rowY);
  const drag = async (a, b) => { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); };
  const tile = async (n) => { const b = await (await page.$(`.part:nth-child(${n})`)).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const text = (sel) => page.$eval(sel, (e) => e.innerText);
  const button = (name) => page.evaluate((n) => [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.innerText.trim() === n).click(), name);
  const waitText = (s, timeout = 5000) => page.waitForFunction((s) => document.body.innerText.includes(s), { timeout }, s);
  const done = () => page.$$eval('.mark[data-done]', (m) => m.length);
  /** Espera a que el tapete se reajuste tras cambiar de tamaño. */
  const settled = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  return { page, settled, shot, at, col, drag, tile, text, button, waitText, done };
}
// Cada prueba usa su propio perfil, así que pueden ir a la vez.
describe('lección 02', { concurrency: 3 }, () => {
const ROW = { e: 149, g: 205, h: 219, j: 247 };
const PIN13 = [340.6, 358];
const GND = [326.6, 358];

test('escritorio: error sin resistencia, corregirlo y terminar', async (t) => {
  const { page, shot, at, col, drag, tile, text, button, waitText, done } = await open(t, 1440, 900);
  await shot('1-inicio');
  await button('Comprobar');
  await waitText('Te falta el paso 1');
  await button('Muéstrame cómo');
  await shot('2-guia');
  await drag(await tile(1), await col(6, ROW.g));
  assert.equal(await done(), 1);
  // Directo, sin resistencia.
  await drag(await at(...PIN13), await col(6, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await button('Ejecutar');
  await waitText('Detenido por seguridad');
  await waitText('Falta una resistencia');
  assert.match(await text('.output'), /no arrancó/);
  await shot('3-sin-resistencia');
  // Corregir: quitar el cable amarillo, poner la resistencia y volver a cablear.
  const wire = await at(340.6, 340);
  await page.mouse.click(wire.x, wire.y);
  await button('Quitar');
  await drag(await tile(2), await col(6, ROW.h));
  await drag(await at(...PIN13), await col(11, ROW.j));
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await page.waitForFunction(() => document.querySelectorAll('.output p').length >= 4, { timeout: 6000 });
  const lines = (await text('.output')).split('\n').filter(Boolean).slice(0, 4);
  assert.deepEqual(lines.map((l) => l.replace(/\s+/g, ' ').trim()), ['00:00,0LED encendido', '00:01,0LED apagado', '00:02,0LED encendido', '00:03,0LED apagado'].map((l) => l));
  await page.waitForSelector('circle[r="52"]');
  await shot('4-corriendo');
  await button('Comprobar');
  await waitText('completada!');
  await waitText('1 de 8 completadas');
  assert.equal(await done(), 5);
  await shot('5-completada');
  // Quitar la resistencia con el programa corriendo corta la corriente; deshacer la devuelve.
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await done(), 4, 'el circuito se conserva al recargar');
  await waitText('1 de 8 completadas');
});

test('puentear la resistencia en marcha detiene la simulación; Ctrl+Z la recupera', async (t) => {
  const { page, shot, settled, at, col, drag, tile, button, waitText } = await open(t, 1366, 640);
  await button('Abrir cajón de partes');
  await settled();
  await drag(await tile(1), await col(6, ROW.g));
  await drag(await tile(2), await col(6, ROW.h));
  await button('Cerrar cajón de partes');
  await settled();
  await drag(await at(...PIN13), await col(11, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await button('Ejecutar');
  await waitText('Corriendo');
  await drag(await col(6, ROW.j), await col(11, 233));
  await waitText('Detenido por seguridad');
  await waitText('La corriente esquiva la resistencia');
  await shot('12-puente');
  await page.$eval('.canvas > svg', (e) => e.focus());
  await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control');
  await waitText('Listo para ejecutar');
});

test('LED al revés: se avisa y Girar lo arregla', async (t) => {
  const { page, shot, at, col, drag, tile, button, waitText } = await open(t, 1366, 768);
  await drag(await tile(1), await col(6, ROW.g));
  const led = await at(296, 150);
  await page.mouse.click(led.x, led.y);
  await button('Girar');
  await drag(await tile(2), await col(6, ROW.h));
  await drag(await at(...PIN13), await col(11, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await button('Ejecutar');
  await waitText('El LED está al revés');
  await page.mouse.click(led.x, led.y);
  await shot('6-al-reves');
  await button('Girar');
  await waitText('¡Circuito correcto!');
});

test('móvil: se completa solo con toques', async (t) => {
  const { page, settled, shot, at, col, tile, button, waitText, done } = await open(t, 390, 844, true);
  await shot('7-movil-pasos');
  await button('Circuito');
  await settled();
  const tap = async (p) => page.touchscreen.tap(p.x, p.y);
  await tap(await tile(1)); await tap(await col(6, ROW.g));
  await tap(await tile(2)); await tap(await col(6, ROW.h));
  await tap(await at(...PIN13)); await tap(await col(11, ROW.j));
  await tap(await at(...GND)); await tap(await col(5, ROW.j));
  assert.equal(await done(), 4);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await shot('8-movil-circuito');
  await button('Pasos');
  await button('Comprobar');
  await waitText('completada!');
  await button('Serial');
  await shot('9-movil-serial');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});

test('teclado: se completa sin ratón', async (t) => {
  const { page, shot, waitText, done } = await open(t, 1440, 900);
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
  await page.focus('.part:nth-child(1)'); await press('Enter'); await press('Enter'); // g6
  assert.equal(await done(), 1);
  await page.focus('.part:nth-child(2)'); await press('Enter'); await press('ArrowDown'); await press('Enter'); // h6
  assert.equal(await done(), 2);
  const go = async (name) => page.waitForFunction((n) => document.querySelector('#cursor-tapete').innerText.startsWith(n), { timeout: 1000 }, name);
  await press('ArrowDown', 2); await press('ArrowRight', 5); await go('Columna 11, fila j'); await press('Enter');
  await press('ArrowDown'); await go('Pin'); await press('ArrowLeft', 8);
  const name = () => page.$eval('#cursor-tapete', (e) => e.innerText);
  for (let i = 0; i < 20 && !(await name()).startsWith('Pin 13'); i++) await press('ArrowRight');
  await go('Pin 13'); await press('Enter');
  assert.equal(await done(), 3);
  await press('ArrowLeft'); await go('Pin GND'); await press('Enter'); await press('ArrowUp');
  for (let i = 0; i < 6 && !(await name()).startsWith('Columna 5'); i++) await press('ArrowLeft');
  await go('Columna 5, fila j'); await shot('10-teclado'); await press('Enter');
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
});

test('tema oscuro y borrar progreso', async (t) => {
  const { page, shot, col, drag, tile, button, waitText, done } = await open(t, 1440, 900);
  await drag(await tile(1), await col(6, ROW.g));
  await page.click('[aria-label="Ajustes"]');
  await button('Claro');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'oscuro');
  await shot('11-oscuro');
  await button('Borrar progreso');
  await waitText('No se puede deshacer');
  await button('Sí, borrar');
  assert.equal(await done(), 0);
});

test('mover y girar piezas, doblar y reconectar cables', async (t) => {
  const { page, shot, at, col, drag, tile, button, waitText, done } = await open(t, 1440, 900);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('learn-micro')).benches['uno-02']);
  await drag(await tile(1), await col(6, ROW.g));
  // Una fila más abajo y dos columnas a la derecha de su sitio.
  await drag(await tile(2), await col(8, 191));
  assert.deepEqual([(await saved()).parts[1].a, (await saved()).parts[1].b], ['bb.f8', 'bb.f13']);
  await drag(await col(10.5, 191), await col(8.5, ROW.h));
  assert.deepEqual([(await saved()).parts[1].a, (await saved()).parts[1].b], ['bb.h6', 'bb.h11'], 'la resistencia se mueve arrastrándola');
  assert.equal(await done(), 2);
  await shot('13-resistencia-elegida');
  // Girar: la pata derecha cruza la ranura y queda en vertical; luego vuelve.
  await drag(await col(11, ROW.h), await col(6, 121));
  assert.equal((await saved()).parts[1].b, 'bb.c6');
  await shot('14-resistencia-girada');
  await drag(await col(6, 121), await col(11, ROW.h));
  assert.equal((await saved()).parts[1].b, 'bb.h11', 'la pata cae donde se suelta');
  assert.equal(await done(), 2);
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowDown'); await page.keyboard.up('Shift');
  assert.equal((await saved()).parts[1].a, 'bb.i6', 'Mayúsculas y flecha mueven la pieza');
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowUp'); await page.keyboard.up('Shift');
  // Cables: doblar, soltar en otro pin y enderezar.
  await drag(await at(...PIN13), await col(11, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await drag(await at(373, 280), await at(440, 290));
  let signal = (await saved()).wires[0];
  assert.ok(signal.bends.length >= 2 && signal.bends.some((b) => Math.abs(b.x - 440) < 8), 'el cable se dobla donde se arrastra');
  assert.equal(await done(), 4, 'doblar no cambia la conexión');
  await shot('15-cable-doblado');
  const bend = signal.bends.find((b) => Math.abs(b.x - 440) < 8);
  await drag(await at(bend.x, bend.y), await at(470, 310));
  assert.ok((await saved()).wires[0].bends.some((b) => Math.abs(b.x - 470) < 8), 'un doblez se puede volver a mover');
  await drag(await at(...PIN13), await at(354.6, 358));
  assert.ok([(await saved()).wires[0].from, (await saved()).wires[0].to].includes('uno.12'), 'el extremo cambia de pin');
  assert.equal(await done(), 3);
  await drag(await at(354.6, 358), await at(...PIN13));
  await button('Enderezar');
  assert.equal((await saved()).wires[0].bends, undefined);
  await page.reload({ waitUntil: 'networkidle0' });
  await waitText('Listo para ejecutar');
});
});
