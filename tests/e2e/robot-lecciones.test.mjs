// Robótica con el Uno: sensor de reversa, barrera que se abre sola y un carro que avanza y gira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRIVER, spot } from '../../apps/web/src/bench/points.ts';
import { robot01, robot02, robot03 } from '../../packages/lessons/src/index.ts';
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

test('la ruta de Robótica se abre, con sus cinco lecciones listas', async (t) => {
  const { page, shot, waitText } = await open(t, 'rutas/uno', 1440, 900);
  await page.click('a[href="#/rutas/robot"]');
  await waitText('Sensores y motores que trabajan juntos');
  assert.deepEqual(await page.$$eval('a.lesson-card', (a) => a.map((x) => x.getAttribute('href'))), ['#/robot-01', '#/robot-02', '#/robot-03', '#/robot-04', '#/robot-05']);
  assert.equal(await page.$$eval('.lesson-card[data-state=soon]', (e) => e.length), 0);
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
/** Centro del carro en la pista en 2D, en centímetros, y hacia dónde mira. */
const car = (page) => page.$eval('.track-car', (g) => g.style.transform.match(/-?[\d.]+/g).map(Number));
const pressed = (page) => page.$$eval('.view-switch [aria-pressed=true]', (b) => b.map((x) => x.innerText).join());
test('03: el carro hace el recorrido y para en la meta', async (t) => {
  const v = await open(t, 'robot-03', 1440, 900);
  const { page, shot, button, waitText } = v;
  await waitText('arrastra de un pin del Uno a uno del controlador');
  // El controlador viene puesto: no se elige, no se mueve y no sale en el cajón.
  const p = await v.at(DRIVER.x + 120, DRIVER.y + 40);
  await page.mouse.click(p.x, p.y);
  assert.equal(await page.$('.item-menu'), null);
  await build(v, robot03);
  await shot('r3-armada');
  await button('Comprobar');
  await waitText('mira el carro en la pista');
  assert.equal(await pressed(page), 'Circuito,2D');
  await button('Pista');
  assert.deepEqual(await car(page), [30, 90, 0]);
  await button('Circuito');
  await button('Ejecutar');
  assert.equal(await pressed(page), 'Pista,2D', 'al ejecutar se pasa a la pista');
  await page.waitForSelector('.track-mark[data-passed]', { timeout: 9000 });
  await button('Circuito');
  await page.waitForSelector('.spin');
  await shot('r3-motores');
  await button('Pista');
  // De la primera marca a la meta hay casi 9 segundos; con el equipo cargado, algo más.
  await finish(v, robot03, 5, 20_000);
  const [x, y, angle] = await car(page);
  assert.ok(Math.hypot(x - 110, y - 70) < 3 && Math.abs(angle - 180) < 3, `${x}, ${y}, ${angle}`);
  assert.equal(await page.$$eval('.track-mark[data-passed]', (m) => m.length), 2);
  await shot('r3-meta');
  await button('Detener');
  assert.deepEqual((await car(page)).map(Math.round), [x, y, angle].map(Math.round), 'al detener se queda donde iba');
  await button('Reiniciar');
  await steady(page, () => document.querySelector('.track-car').style.transform.includes('translate(30px, 90px)'));
  assert.equal(await page.$('.track-trail'), null);
  assert.equal(await page.$('.track-mark[data-passed]'), null);
});
test('03: un cable en otro pin y los GND sin unir se explican', async (t) => {
  const { page, shot, button, waitText } = await open(t, 'robot-03', 1440, 900);
  await seed(page, seeded(robot03, { in1: { from: 'uno.6' }, in2: { from: 'uno.7' } }));
  await button('Ejecutar');
  await waitText('IN1 está en otro pin');
  await waitText('Lleva ese cable al pin 7');
  await shot('r3-cruzados');
  assert.equal(await pressed(page), 'Circuito,2D', 'con el circuito mal se sigue viendo el circuito');
  // El carro sí se mueve, pero gira hacia el otro lado.
  await button('Pista');
  await steady(page, () => Number(document.querySelector('.track-car').style.transform.match(/rotate\((-?[\d.]+)/)[1]) < -45);
  await seed(page, seeded(robot03, { gnd: { from: 'uno.12' } }));
  await button('Ejecutar');
  await waitText('Falta unir los GND');
  await button('Pista');
  await pause(2000);
  assert.deepEqual(await car(page), [30, 90, 0]);
});
test('03: el circuito también se arma con el teclado', async (t) => {
  const { page, done } = await open(t, 'robot-03', 1440, 900);
  await page.evaluate(() => document.querySelector('[data-bench]').focus());
  const keys = async (...ks) => { for (const k of ks) await page.keyboard.press(k); };
  // El cursor empieza en el GND del controlador. Desde ahí, el cable va al GND de arriba del Uno.
  await keys('Enter', 'ArrowDown');
  const says = () => page.$eval('#cursor-tapete', (e) => e.textContent);
  for (let i = 0; i < 30 && !(await says()).startsWith('Pin GND'); i++) await keys('ArrowLeft');
  assert.match(await says(), /^Pin GND, libre/);
  await keys('Enter');
  assert.equal(await done(), 1);
});
test('03: en 3D, el controlador se explica y el carro se mueve', async (t) => {
  const { page, shot, button, waitText } = await open(t, 'robot-03', 1440, 900);
  await seed(page, seeded(robot03));
  await to3d(page, button);
  const chip = await on(page, [DRIVER.x + 118, 100, DRIVER.y + 78]);
  await page.mouse.move(chip.x, chip.y, { steps: 3 });
  await card(page, 'Controlador L298N');
  await shot('r3-3d-circuito');
  await button('Ejecutar');
  assert.equal(await pressed(page), 'Pista,3D');
  await steady(page, () => document.querySelector('.space')?.car?.().y < 60);
  await steady(page, () => document.querySelector('.space').car().x > 60);
  await shot('r3-3d-pista');
  await waitText('¡Circuito correcto!', 12000);
  const { x, y } = await page.evaluate(() => document.querySelector('.space').car());
  assert.ok(Math.hypot(x - 110, y - 70) < 3, `${x}, ${y}`);
  await shot('r3-3d-meta');
});
test('03: en el celular, ejecutar desde los pasos lleva a la pista', async (t) => {
  const { page, shot, button, waitText } = await open(t, 'robot-03', 390, 844, true);
  await page.evaluate(() => localStorage.setItem('learn-micro:tema', 'oscuro'));
  await seed(page, seeded(robot03));
  await button('Circuito');
  await shot('r3-movil-circuito');
  await button('Pasos');
  await button('Ejecutar');
  await page.waitForSelector('.track-car');
  assert.ok(await page.evaluate(() => { const [a, b] = ['.track svg', '.canvas'].map((q) => document.querySelector(q).getBoundingClientRect()); return a.width > 200 && a.left >= b.left && a.right <= b.right && a.top >= b.top; }));
  await steady(page, () => document.querySelector('.track-trail')?.getAttribute('points').split(' ').length > 30);
  await shot('r3-movil-pista');
  await waitText('¡Circuito correcto!', 14000);
});
