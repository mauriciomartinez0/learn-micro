// Lecciones 01 y 03 a 06 del ESP32: se exploran o se arman siguiendo sus pasos, se usan y se terminan. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { placeOf } from '../../apps/web/src/bench/places.ts';
import { knobAt, spot } from '../../apps/web/src/bench/points.ts';
import { esp3201, esp3203, esp3204, esp3205, esp3206 } from '../../packages/lessons/src/index.ts';
import { build, card as says, finish, menuFits, on, open as visit, part, seed, seeded, slide, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const ALL = esp3201.steps.slice(0, -1).map((s) => s.finds[0]);
const middle = (id) => { const p = placeOf('esp32', id); return [p.x + p.w / 2, p.y + p.h / 2]; };
const card = (page) => page.$eval('.info-card', (e) => e.innerText);
const steps = (page, n) => page.waitForFunction((n) => document.querySelectorAll('.mark[data-done]').length === n, {}, n);
const last = (page, text, timeout = 8000) => page.waitForFunction((t) => [...document.querySelectorAll('.output p')].at(-1)?.innerText.endsWith(t), { timeout }, text);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

describe('Lecciones del ESP32', { concurrency: 2 }, () => {
test('01: se explora con el ratón y se ejecuta', async (t) => {
  const { page, at, done, button, waitText, shot } = await visit(t, 'esp32-01', 1440, 900);
  assert.equal(await page.$('.part'), null, 'no hay piezas que poner');
  for (const [i, id] of ALL.entries()) {
    const p = await at(...middle(id));
    await page.mouse.move(p.x, p.y);
    await page.waitForSelector('.info-card');
    assert.equal(await done(), i, 'pasar por encima no cuenta');
    await page.mouse.click(p.x, p.y);
    await steps(page, i + 1);
    assert.match(await card(page), new RegExp(`Paso ${i + 1} hecho`));
  }
  await shot('p1-explorada');
  for (const [id, title] of [['usbserial', 'Chip USB'], ['boot', 'Botón BOOT'], ['led-power', 'LED rojo'], ['esp32.VIN', 'Pin VIN'], ['esp32.TX0', 'Pin TX0'], ['esp32.GND1', 'GND (tierra)'], ['esp32.D33', 'Pin D33 (GPIO 33)']]) {
    const p = await at(...middle(id));
    await page.mouse.click(p.x, p.y);
    assert.ok((await card(page)).startsWith(title), `${id}: ${await card(page)}`);
  }
  const bare = await at(9, 235);
  await page.mouse.click(bare.x, bare.y);
  assert.match(await card(page), /^ESP32 DevKit V1/);
  await button('Comprobar');
  await waitText('toca Ejecutar y mira el LED azul');
  await button('Ejecutar');
  await waitText('¡Tu programa funciona!', 15000);
  assert.match(await page.$eval('.output', (e) => e.innerText), /Hola, soy tu placa/);
  await button('Comprobar');
  await waitText('¡Lección 01 completada!');
  await waitText('1 de 6 completadas');
  await shot('p1-terminada');
  assert.equal(await page.$eval('.notice a', (a) => a.getAttribute('href')), '#/esp32-02');
});
test('01: en 3D, con el ratón y con el teclado', async (t) => {
  const { page, done, button, shot } = await visit(t, 'esp32-01', 1440, 900);
  await to3d(page, button);
  for (const [i, p] of [[9, 24, 290], [9, 26, 110], [9, 13, 45], 'esp32.3V3', 'esp32.GND1', 'esp32.D23', 'esp32.D34', [43.3, 14, 193.5]].entries()) {
    const at = await on(page, p);
    await page.mouse.click(at.x, at.y);
    await says(page, `Paso ${i + 1} hecho`);
  }
  assert.equal(await done(), 8);
  await shot('p1-3d');
  await page.focus('[aria-pressed=true]');
  for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement.matches('[data-bench]'))); i++) { await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); }
  await page.keyboard.press('ArrowRight');
  assert.match(await card(page), /./);
});
test('01: en el celular, con el dedo', async (t) => {
  const { page, at, done, button, settled, waitText, shot } = await visit(t, 'esp32-01', 360, 740, true);
  await button('Circuito');
  await settled();
  await shot('p1-movil');
  for (const [i, id] of ALL.entries()) {
    const p = await at(...middle(id));
    await page.touchscreen.tap(p.x, p.y);
    await steps(page, i + 1);
    const b = await (await page.$('.info-card')).boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 360, `${id}: la ficha cabe en la pantalla`);
  }
  assert.equal(await done(), 8);
  await button('Ejecutar');
  await waitText('¡Tu programa funciona!', 15000);
});

test('03: un toque enciende y otro apaga, y de ahí a la siguiente', async (t) => {
  const v = await visit(t, 'esp32-03', 1440, 900);
  const { page, shot, at, button, waitText } = v;
  await waitText('Pulsado se lee LOW');
  await build(v, esp3203);
  await shot('p3-armada');
  await button('Comprobar');
  await waitText('Ahora toca Ejecutar y pulsa el botón');
  await button('Ejecutar');
  await waitText('Pulsa el botón dos veces', 15000);
  const cap = await at(spot('bb.e15').x, 170);
  await page.mouse.click(cap.x, cap.y, { delay: 80 });
  await last(page, 'Encendido');
  await page.waitForSelector('circle[r="52"]');
  await shot('p3-encendido');
  await pause(150);
  await page.mouse.click(cap.x, cap.y, { delay: 80 });
  await last(page, 'Apagado');
  await finish(v, esp3203, 6);
  await page.evaluate(() => [...document.querySelectorAll('.lesson a')].find((a) => a.innerText === 'Siguiente lección').click());
  await waitText('Vas a cambiar el brillo de un LED');
  assert.equal(await page.evaluate(() => location.hash), '#/esp32-04');
});
test('04: perilla y brillo, y 5 V que no se dejan pasar', async (t) => {
  const v = await visit(t, 'esp32-04', 1440, 900);
  const { page, shot, at, button, waitText, drag } = v;
  await build(v, esp3204);
  await button('Ejecutar');
  await waitText('Llévala de un tope al otro', 15000);
  const c = knobAt(part(esp3204, 'pot'));
  await drag(await at(c.x, c.y - 14), await at(c.x + 12, c.y + 14));
  await last(page, 'Lectura 4095, brillo 255');
  await shot('p4-brillo');
  await pause(200);
  await drag(await at(c.x + 14, c.y), await at(c.x - 14, c.y - 6));
  await drag(await at(c.x - 14, c.y - 6), await at(c.x - 12, c.y + 14));
  await finish(v, esp3204, 6);
  await seed(page, seeded(esp3204, { corriente: { from: 'esp32.VIN' } }));
  await button('Ejecutar');
  await waitText('Detenido por seguridad');
  await waitText('Demasiado voltaje para el pin D34');
});
test('05: mide una distancia con un divisor de voltaje', async (t) => {
  const v = await visit(t, 'esp32-05', 1440, 900);
  const { page, shot, at, button, waitText } = v;
  assert.deepEqual((await page.$$eval('.part', (b) => b.map((x) => x.innerText.trim()))).slice(0, 4), ['HC-SR04', 'Resist. 1 kΩ', 'Resist. 2 kΩ', 'LED']);
  await build(v, esp3205);
  await shot('p5-armada');
  await button('Ejecutar');
  await last(page, '20.0 cm', 15000);
  assert.doesNotMatch(await page.$eval('.output', (e) => e.innerText), / 0\.0 cm/, 'la primera medida ya es buena');
  const eye = await at(spot('bb.a5').x, 30);
  await page.mouse.click(eye.x, eye.y);
  await slide(page, 40);
  await finish(v, esp3205, 6);
  await shot('p5-completada');
  // ECHO directo al pin: no se ejecuta, y se dice qué resistencias poner.
  await seed(page, seeded(esp3205, { respuesta: { to: 'bb.e7' } }));
  await button('Ejecutar');
  await waitText('Demasiado voltaje para el pin D18');
  await waitText('Pon una resistencia de 1 kΩ entre ECHO y el pin, y otra de 2 kΩ');
  await shot('p5-directo');
});
test('05: en 3D, cada resistencia se explica con sus franjas', async (t) => {
  const { page, button, shot } = await visit(t, 'esp32-05', 1440, 900);
  await seed(page, seeded(esp3205));
  await to3d(page, button);
  await shot('p5-3d');
  // Sin cables delante, el cursor llega a las dos.
  await seed(page, { ...seeded(esp3205), benches: { 'esp32-05': { parts: esp3205.solution.parts, wires: [] } } });
  await to3d(page, button);
  for (const [a, b, title, tones] of [['b7', 'b12', '1 kΩ', 'marrón, negro y rojo'], ['c12', 'c17', '2 kΩ', 'rojo, negro y rojo']]) {
    const [p, q] = [spot(`bb.${a}`), spot(`bb.${b}`)];
    const s = await on(page, [(p.x + q.x) / 2 + 5, 61, p.y]);
    await page.mouse.move(s.x, s.y, { steps: 3 });
    await says(page, `Resistencia de ${title}`);
    assert.match(await card(page), new RegExp(tones));
  }
  await shot('p5-3d-resistencias');
});
test('06: alarma de calor', async (t) => {
  const v = await visit(t, 'esp32-06', 1440, 900);
  const { page, shot, at, button, waitText } = v;
  await build(v, esp3206);
  await button('Ejecutar');
  await waitText('Prueba la alarma', 15000);
  const body = await at(spot('bb.a8').x + 21, 50);
  await page.mouse.click(body.x, body.y);
  await page.waitForSelector('.item-menu .sliders');
  assert.ok(await menuFits(page));
  await slide(page, 35);
  await last(page, '35 °C: hace calor');
  await page.waitForSelector('circle[r="12"]');
  await shot('p6-alarma');
  await slide(page, 25);
  await last(page, '25 °C: todo bien');
  await finish(v, esp3206, 6);
  await to3d(page, button);
  await shot('p6-3d');
});
test('04 y 05 en el móvil, y en oscuro', async (t) => {
  const { page, at, button, settled, waitText, done, shot } = await visit(t, 'esp32-05', 360, 740, true);
  await seed(page, { ...seeded(esp3205), benches: { 'esp32-05': { parts: esp3205.solution.parts, wires: [] } } });
  await button('Circuito');
  await settled();
  for (const w of esp3205.solution.wires) {
    for (const s of [spot(w.from), spot(w.to)]) { const p = await at(s.x, s.y); await page.touchscreen.tap(p.x, p.y); }
    await settled();
  }
  assert.equal(await done(), 8);
  await shot('p5-movil');
  await seed(page, seeded(esp3204));
  await page.evaluate(() => { location.hash = '#/esp32-04'; document.documentElement.dataset.theme = 'dark'; });
  await waitText('Perilla y b');
  await button('Circuito');
  await settled();
  await shot('p4-movil');
});
});
