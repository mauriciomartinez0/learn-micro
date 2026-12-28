// Robótica 05: el carro que sigue una línea con dos sensores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spot } from '../../apps/web/src/bench/points.ts';
import { robot05 } from '../../packages/lessons/src/index.ts';
import { build, card, finish, menuFits, on, open, seed, seeded, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const steady = (page, test, ...args) => page.waitForFunction(test, { timeout: 14000 }, ...args);
/** Un progreso con solo esa lección armada. */
const only = (id, bench) => ({ version: 1, done: [], benches: { [id]: bench }, code: {}, found: {} });
const toast = (page) => page.$eval('.toast', (e) => e.innerText);
const went = (page, n) => steady(page, (n) => Number(document.querySelector('.track-read')?.innerText.match(/Recorrió (\d+)/)?.[1]) >= n, n);

test('se arma, y el carro sigue la línea hasta la meta', async (t) => {
  const v = await open(t, 'robot-05', 1440, 900);
  const { page, shot, button, waitText } = v;
  await build(v, robot05);
  await shot('r5-circuito');
  assert.deepEqual(await page.$$eval('.line-side', (e) => e.map((x) => x.textContent)), ['Izquierdo', 'Derecho']);
  await button('Comprobar');
  await waitText('mira el carro en la pista');
  await button('Pista');
  await shot('r5-salida');
  await button('Ejecutar');
  await went(page, 40);
  await shot('r5-pista');
  await finish(v, robot05, 5, 25_000);
  assert.match(await toast(page), /Recorrió 100 %/);
  await shot('r5-meta');
});
test('con los sensores cruzados pierde la línea, y se explica', async (t) => {
  const { page, shot, button, waitText } = await open(t, 'robot-05', 1440, 900);
  const { parts, wires } = robot05.solution;
  const to = { 've-izquierdo': 'uno.11', 've-derecho': 'uno.12' };
  await seed(page, only('robot-05', { parts, wires: wires.map((w, i) => ({ ...w, tone: i % 5, from: to[w.id] ?? w.from })) }));
  await button('Ejecutar');
  await waitText('Los sensores están cruzados');
  await button('Pista');
  await steady(page, () => document.querySelector('.toast').innerText.includes('perdió la línea'));
  await shot('r5-perdido');
});
test('con el código al revés, el circuito está bien pero pierde la línea', async (t) => {
  const { page, button, waitText } = await open(t, 'robot-05', 1440, 900);
  const code = readFileSync(new URL('../../packages/lessons/src/robot-05/linea.ino', import.meta.url), 'utf8');
  const wrong = code.replace('else if (izquierdo)', 'else if (uno)').replace('else if (derecho)', 'else if (izquierdo)').replace('else if (uno)', 'else if (derecho)');
  assert.notEqual(wrong, code);
  await seed(page, seeded(robot05, {}, wrong));
  await button('Ejecutar');
  await waitText('Cuando un sensor ve negro, el carro debe girar hacia ese lado', 20_000);
});
test('en 3D: la línea, los sensores y su explicación', async (t) => {
  const { page, shot, button } = await open(t, 'robot-05', 1440, 900);
  await seed(page, seeded(robot05));
  await to3d(page, button);
  await shot('r5-3d-circuito');
  const s = spot('bb.a10');
  const eye = await on(page, [s.x + 21, 125, s.y]);
  await page.mouse.move(eye.x, eye.y, { steps: 3 });
  await card(page, 'Sensor derecho (ve blanco)');
  await button('Ejecutar');
  await went(page, 45);
  await shot('r5-3d-pista');
});
test('el sensor suelto: se cambia el piso con la mano, y solo caben dos', async (t) => {
  const { page, shot, button, at, waitText } = await open(t, 'uno-04', 1366, 640);
  const { parts, wires } = robot05.solution;
  await seed(page, only('uno-04', { parts: parts.slice(1), wires: wires.filter((w) => !w.to.startsWith('l298n')).map((w, i) => ({ ...w, tone: i })) }));
  const s = spot('bb.a10');
  const p = await at(s.x + 21, 40);
  await page.mouse.click(p.x, p.y);
  await page.waitForSelector('.item-menu');
  await button('Ponerlo en negro');
  assert.deepEqual(await page.$$eval('[data-kind="line"] .part-chip text', (e) => e.map((x) => x.textContent)), ['blanco', 'negro']);
  assert.ok(await menuFits(page));
  await shot('r5-suelto');
  await button('Abrir cajón de partes');
  await button('Sensor de línea');
  const free = await at(spot('bb.g6').x, spot('bb.g6').y);
  await page.mouse.click(free.x, free.y);
  await waitText('Solo caben dos sensores de línea');
});
test('en el celular, con tema oscuro', async (t) => {
  const { page, shot, button } = await open(t, 'robot-05', 390, 844, true);
  await page.evaluate(() => localStorage.setItem('learn-micro:tema', 'oscuro'));
  await seed(page, seeded(robot05));
  await shot('r5-movil-pasos');
  await button('Ejecutar');
  await went(page, 20);
  await shot('r5-movil');
});
