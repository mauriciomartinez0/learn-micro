// Robótica con el Uno: sensor de reversa y barrera que se abre sola.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spot } from '../../apps/web/src/bench/points.ts';
import { robot01, robot02 } from '../../packages/lessons/src/index.ts';
import { build, card, finish, menuFits, on, open, seed, seeded, slide, still, stored, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const steady = (page, test, arg) => page.waitForFunction(test, { timeout: 9000 }, arg);
/** Posición de la barra para esa distancia: avanza despacio al principio. */
const bar = (cm) => Math.sqrt((cm - 2) / 398) * 100;
const last = (page, near) => steady(page, (cm) => Math.abs(Number(document.querySelector('.output p:last-child')?.lastChild.textContent) - cm) < 1, near);
/** Anota lo que se le pide al sonido del navegador. */
const listen = (page) => page.evaluate(() => {
  window.heard = [];
  const real = AudioParam.prototype.setTargetAtTime;
  AudioParam.prototype.setTargetAtTime = function (v, at, k) { window.heard.push([v, at]); return real.call(this, v, at, k); };
});
/** Milisegundos entre los comienzos de los últimos pitidos, de menor a mayor: con el equipo cargado, alguno puede llegar tarde. */
const rhythm = (page) => page.evaluate(() => { const at = window.heard.filter(([v]) => v === 1).map(([, t]) => t * 1000).slice(-5); return at.slice(1).map((t, i) => t - at[i]).sort((a, b) => a - b); });
const touchSensor = async ({ page, at }) => { const s = spot('bb.a8'); const p = await at(s.x + 21, 30); await page.mouse.click(p.x, p.y); };

test('la ruta de Robótica se abre, con dos lecciones listas y tres por venir', async (t) => {
  const { page, shot, waitText } = await open(t, 'rutas/uno', 1440, 900);
  await page.click('a[href="#/rutas/robot"]');
  await waitText('Sensores y motores que trabajan juntos');
  assert.deepEqual(await page.$$eval('a.lesson-card', (a) => a.map((x) => x.getAttribute('href'))), ['#/robot-01', '#/robot-02']);
  assert.equal(await page.$$eval('.lesson-card[data-state=soon]', (e) => e.length), 3);
  await shot('r-ruta');
});
test('01: pita más rápido al acercar el objeto, y se puede silenciar', async (t) => {
  const v = await open(t, 'robot-01', 1440, 900);
  const { page, shot, button, waitText } = v;
  assert.deepEqual((await page.$$eval('.part', (b) => b.map((x) => x.innerText.trim()))).slice(0, 2), ['HC-SR04', 'Zumbador']);
  assert.equal(await page.$('.sound'), null, 'sin zumbador no hay nada que silenciar');
  await build(v, robot01);
  await shot('r1-armada');
  await button('Comprobar');
  await waitText('Ahora toca Ejecutar y acerca el objeto');
  await listen(page);
  await button('Ejecutar');
  await last(page, 60);
  await pause(300);
  assert.equal(await page.$('.buzz'), null, 'a 60 cm no pita');
  await touchSensor(v);
  await page.waitForSelector('.item-menu');
  assert.ok(await menuFits(page));
  await slide(page, bar(40));
  await page.waitForSelector('.buzz', { timeout: 9000 });
  await shot('r1-pitando');
  await pause(2200);
  const slow = await rhythm(page);
  assert.ok(slow.length >= 3 && Math.abs(slow[Math.floor(slow.length / 2)] - 455) < 30, `a 40 cm: ${slow}`);
  await slide(page, bar(10));
  await finish(v, robot01, 5);
  await pause(600);
  const fast = await rhythm(page);
  assert.ok(fast.length === 4 && Math.abs(fast[2] - 155) < 25, `a 10 cm: ${fast}`);
  await shot('r1-completada');
  // Silenciar baja el volumen, no detiene el programa. Y se recuerda.
  await page.click('.sound');
  assert.equal(await page.$eval('.sound', (b) => b.getAttribute('aria-pressed')), 'true');
  await steady(page, () => window.heard.some(([v], i) => v === 0 && window.heard[i - 1]?.[0] === 0) || window.heard.at(-1)[0] === 0);
  await page.waitForSelector('.buzz');
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await page.$eval('.sound', (b) => b.getAttribute('aria-pressed')), 'true');
  await page.click('.sound');
  assert.equal(await page.$eval('.sound', (b) => b.getAttribute('aria-pressed')), 'false');
  const { parts, wires } = (await stored(page)).benches['robot-01'];
  assert.deepEqual([parts.length, wires.length], [2, 6], 'el circuito sigue ahí al volver');
  await waitText('Listo para ejecutar');
});
test('01: el zumbador al revés no suena, y se explica', async (t) => {
  const { page, shot, button, waitText } = await open(t, 'robot-01', 1440, 900);
  await seed(page, seeded(robot01, { pitido: { to: 'bb.j16' }, 'gnd-zumbador': { to: 'bb.j13' } }));
  await listen(page);
  await button('Ejecutar');
  await waitText('El zumbador está al revés');
  await waitText('La pata larga va al pin 9, y la corta, a GND');
  await shot('r1-reves');
  await pause(500);
  assert.deepEqual(await rhythm(page), []);
});
test('02: la barrera se abre a menos de 20 cm y se cierra al alejarlo', async (t) => {
  const v = await open(t, 'robot-02', 1440, 900);
  const { page, shot, button, waitText } = v;
  await build(v, robot02);
  await shot('r2-armada');
  await button('Ejecutar');
  await waitText('Abre y cierra la barrera');
  await last(page, 60);
  await touchSensor(v);
  await page.waitForSelector('.item-menu');
  assert.ok(await menuFits(page));
  await slide(page, bar(10));
  await steady(page, () => [...document.querySelectorAll('.part-chip')].some((c) => c.textContent === '90°'));
  await shot('r2-abierta');
  await slide(page, bar(50));
  await finish(v, robot02, 5);
  await shot('r2-completada');
});
test('en 3D: el zumbador suena y se explica, y la barrera se mueve', async (t) => {
  const { page, shot, button } = await open(t, 'robot-01', 1440, 900);
  await seed(page, seeded(robot01));
  await to3d(page, button);
  const { x } = spot('bb.h13');
  const top = await on(page, [x + 21, 94, spot('bb.h13').y]);
  await page.mouse.move(top.x, top.y, { steps: 3 });
  await card(page, 'Zumbador');
  await card(page, 'Entra por la pata larga (+), en la columna 13');
  await shot('r1-3d');
  await button('Ejecutar');
  const eye = await on(page, [spot('bb.a8').x - 20, 109, 121]);
  await page.mouse.click(eye.x, eye.y);
  await page.waitForSelector('.item-menu input');
  await still(page);
  assert.ok(await menuFits(page));
  await slide(page, bar(5));
  // Con una pieza elegida no salen fichas: se toca el tapete para soltarla.
  await page.mouse.click(350, 740);
  await page.mouse.move(top.x, top.y, { steps: 3 });
  await card(page, 'Zumbador (sonando)');
  await shot('r1-3d-sonando');
  await page.evaluate(() => { location.hash = '#/robot-02'; });
  await seed(page, seeded(robot02));
  await still(page);
  await button('Ejecutar');
  await last(page, 60);
  await shot('r2-3d');
});
test('en el celular, con tema oscuro', async (t) => {
  const v = await open(t, 'robot-01', 390, 844, true);
  const { page, shot, at, button, settled, waitText } = v;
  await page.evaluate(() => localStorage.setItem('learn-micro:tema', 'oscuro'));
  await seed(page, seeded(robot01));
  await waitText('Robótica · Lección 01');
  await button('Circuito');
  await settled();
  await page.waitForSelector('.sound');
  await button('Ejecutar');
  await waitText('Acerca el objeto');
  const p = await at(spot('bb.a8').x + 21, 30);
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForSelector('.item-menu input');
  await slide(page, bar(8));
  await page.waitForSelector('.buzz', { timeout: 9000 });
  await shot('r1-movil');
  await pause(400);
  await slide(page, bar(30));
  await waitText('¡Circuito correcto!', 9000);
  const box = await (await page.$('.sound')).boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44);
  await shot('r1-movil-listo');
});
