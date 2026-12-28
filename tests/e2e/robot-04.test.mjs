// Robótica 04: el carro que esquiva, con cajas que se mueven por la pista.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spot } from '../../apps/web/src/bench/points.ts';
import { robot04 } from '../../packages/lessons/src/index.ts';
import { build, card, finish, menuFits, on, open, seed, seeded, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const steady = (page, test, ...args) => page.waitForFunction(test, { timeout: 12000 }, ...args);
/** Centro del carro en la pista en 2D, en centímetros, y hacia dónde mira. */
const car = (page) => page.$eval('.track-car', (g) => g.style.transform.match(/-?[\d.]+/g).map(Number));
const boxes = (page) => page.$$eval('.track-box', (g) => g.map((b) => b.getAttribute('transform').match(/-?[\d.]+/g).map((n) => Math.round(n))));
/** Espera a que esa caja esté ahí. */
const boxAt = async (page, i, x, y) => {
  await steady(page, (i, x, y) => { const [a, b] = document.querySelectorAll('.track-box')[i].getAttribute('transform').match(/-?[\d.]+/g); return Math.hypot(a - x, b - y) < 2.5; }, i, x, y);
};
/** Punto de la pantalla que corresponde a esos centímetros. */
const floor = (page, x, y) => page.evaluate((x, y) => { const p = new DOMPoint(x, y).matrixTransform(document.querySelector('.track svg').getScreenCTM()); return { x: p.x, y: p.y }; }, x, y);
const toast = (page) => page.$eval('.toast', (e) => e.innerText);
async function carry(page, from, to) {
  const [a, b] = [await floor(page, ...from), await floor(page, ...to)];
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 4 }); await page.mouse.up();
}

test('se arma, y el carro esquiva tres veces', async (t) => {
  const v = await open(t, 'robot-04', 1440, 900);
  const { page, shot, button, waitText } = v;
  await build(v, robot04);
  await button('Comprobar');
  await waitText('mira el carro en la pista');
  await button('Ejecutar');
  await steady(page, () => /Esquivó 1 de 3 · El sensor mide \d+ cm/.test(document.querySelector('.toast').innerText));
  // Lo que sale en el monitor es lo que el carro tiene delante.
  const [said, real] = await page.evaluate(() => [Number(document.querySelector('.output p:last-child').lastChild.textContent), Number(document.querySelector('.toast').innerText.match(/(\d+) cm/)[1])]);
  assert.ok(Math.abs(said - real) < 5, `${said} y ${real}`);
  await shot('r4-esquiva');
  await finish(v, robot04, 5, 20_000);
  assert.match(await toast(page), /Esquivó 3 de 3/);
});
test('las cajas se arrastran, también con el carro andando, y Reiniciar las devuelve', async (t) => {
  const { page, shot, button } = await open(t, 'robot-04', 1440, 900);
  await seed(page, seeded(robot04));
  await button('Pista');
  const first = await boxes(page);
  assert.match(await toast(page), /Arrastra las cajas/);
  await carry(page, [80, 100], [60, 60]);
  await boxAt(page, 2, 60, 60);
  // No caben encima del carro ni fuera de la pista.
  await carry(page, [60, 60], [25, 95]);
  const [x, y] = (await boxes(page))[2];
  assert.ok(Math.hypot(x - 25, y - 95) > 15, `${x}, ${y}`);
  await carry(page, [x, y], [400, 60]);
  await boxAt(page, 2, 152.5, 60);
  await button('Ejecutar');
  await steady(page, () => Number(document.querySelector('.track-car').style.transform.match(/, ([\d.]+)px/)[1]) < 90);
  await carry(page, [115, 30], [25, 30]);
  await boxAt(page, 0, 25, 30);
  await steady(page, () => Number(document.querySelector('.track-car').style.transform.match(/rotate\((-?[\d.]+)/)[1]) > 85);
  // La caja termina en 37,5: para a unos 24 cm de ella.
  const at = await car(page);
  assert.ok(at[1] > 66 && at[1] < 76, `giró en ${at[1]}`);
  await shot('r4-caja');
  await button('Detener');
  assert.deepEqual((await boxes(page))[0], [25, 30], 'al detener se quedan donde están');
  await button('Reiniciar');
  assert.deepEqual(await boxes(page), first);
  assert.deepEqual(await car(page), [25, 95, 0]);
});
test('una caja al costado no la ve: choca, se explica y la cuenta vuelve a empezar', async (t) => {
  const { page, shot, button, waitText } = await open(t, 'robot-04', 1440, 900);
  await seed(page, seeded(robot04));
  await button('Pista');
  await carry(page, [80, 100], [43, 33]);
  await button('Ejecutar');
  await waitText('El carro chocó', 9000);
  await waitText('solo ve lo que tiene delante');
  assert.match(await toast(page), /Esquivó 0 de 3/);
  await shot('r4-choque');
});
test('con el teclado se mueven las cajas en 2D y en 3D', async (t) => {
  const { page, button } = await open(t, 'robot-04', 1440, 900);
  await seed(page, seeded(robot04));
  await button('Pista');
  await page.evaluate(() => document.querySelector('.track-box').focus());
  for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowDown']) await page.keyboard.press(k);
  assert.deepEqual((await boxes(page))[0], [105, 35]);
  await button('3D');
  await page.waitForSelector('.space canvas');
  await page.focus('.space button[aria-label^="Caja 1"]');
  await page.keyboard.press('ArrowUp');
  await button('2D');
  assert.deepEqual((await boxes(page))[0], [105, 30]);
});
test('en 3D: el sensor se explica, y una caja se arrastra sin girar la vista', async (t) => {
  const { page, shot, button } = await open(t, 'robot-04', 1440, 900);
  await seed(page, seeded(robot04));
  await to3d(page, button);
  await shot('r4-3d-circuito');
  const s = spot('bb.a8');
  const eye = await on(page, [s.x + 21, 90, s.y]);
  await page.mouse.move(eye.x, eye.y, { steps: 3 });
  await card(page, 'HC-SR04 (85 cm)');
  await button('Pista');
  // La vista empieza desde arriba y se inclina.
  await steady(page, () => document.querySelector('.space')?.moving?.());
  await steady(page, () => !document.querySelector('.space').moving());
  const at = (x, y) => page.evaluate((x, y) => document.querySelector('.space').track(x, y), x, y);
  const [from, to, corner] = [await at(80, 100), await at(80, 60), await at(0, 0)];
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
  assert.deepEqual(await at(0, 0), corner, 'la cámara no se mueve');
  await button('Ejecutar');
  await steady(page, () => /Esquivó 1 de 3/.test(document.querySelector('.toast').innerText));
  await shot('r4-3d-pista');
  // Aunque la vista 3D cargue el equipo, el monitor sigue la última línea. Al subir a leer, se queda quieto.
  const left = () => page.$eval('.output', (e) => e.scrollHeight - e.scrollTop - e.clientHeight);
  await steady(page, () => { const e = document.querySelector('.output'); return e.scrollHeight - e.scrollTop - e.clientHeight < 30; });
  await page.$eval('.output', (e) => { e.scrollTop = 0; });
  await steady(page, (n) => document.querySelectorAll('.output p').length > n + 5, await page.$$eval('.output p', (p) => p.length));
  assert.ok(await left() > 100);
  await button('2D');
  await boxAt(page, 2, 80, 60);
});
test('en una pantalla baja, el menú del sensor no tapa los interruptores', async (t) => {
  const { page, shot, at } = await open(t, 'robot-04', 1366, 640);
  await seed(page, seeded(robot04));
  const s = spot('bb.a8');
  const p = await at(s.x + 21, 30);
  await page.mouse.click(p.x, p.y);
  await page.waitForSelector('.item-menu');
  assert.ok(await menuFits(page));
  assert.equal(await page.$('.item-menu input'), null, 'la distancia la pone la pista');
  assert.match(await toast(page), /lo que el carro tiene delante/);
  await shot('r4-menu');
});
test('en el celular, con el dedo y tema oscuro', async (t) => {
  const { page, shot, button, waitText } = await open(t, 'robot-04', 390, 844, true);
  await page.evaluate(() => localStorage.setItem('learn-micro:tema', 'oscuro'));
  await seed(page, seeded(robot04));
  await button('Circuito');
  await button('Pista');
  const [a, b] = [await floor(page, 80, 100), await floor(page, 100, 65)];
  await page.touchscreen.touchStart(a.x, a.y); await page.touchscreen.touchMove((a.x + b.x) / 2, (a.y + b.y) / 2); await page.touchscreen.touchMove(b.x, b.y); await page.touchscreen.touchEnd();
  await boxAt(page, 2, 100, 65);
  await button('Pasos');
  await button('Ejecutar');
  await page.waitForSelector('.track-car');
  await steady(page, () => /Esquivó 1 de 3/.test(document.querySelector('.toast').innerText));
  await shot('r4-movil');
  await waitText('¡Circuito correcto!', 15000);
});
