// Lecciones 01 y 03 a 06 de la Pico: se exploran o se arman siguiendo sus pasos, se usan y se terminan. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { placeOf } from '../../apps/web/src/bench/places.ts';
import { knobAt, spot } from '../../apps/web/src/bench/points.ts';
import { pico01, pico03, pico04, pico05, pico06 } from '../../packages/lessons/src/index.ts';
import { build, card as says, finish, menuFits, on, open as visit, part, seed, seeded, slide, stored, to3d, type, useBrowser } from './helpers.mjs';

useBrowser();
const FIND = pico01.steps.slice(0, -1);
const ALL = FIND.map((s) => s.finds[0]);
const middle = (id) => { const p = placeOf('pico', id); return [p.x + p.w / 2, p.y + p.h / 2]; };
const card = (page) => page.$eval('.info-card', (e) => e.innerText);
const steps = (page, n) => page.waitForFunction((n) => document.querySelectorAll('.mark[data-done]').length === n, {}, n);
const last = (page, text, timeout = 6000) => page.waitForFunction((t) => [...document.querySelectorAll('.output p')].at(-1)?.innerText.endsWith(t), { timeout }, text);

describe('Lecciones de la Pico', { concurrency: 3 }, () => {
test('01: se explora con el ratón y se ejecuta', async (t) => {
  const { page, at, done, button, waitText, shot } = await visit(t, 'pico-01', 1440, 900);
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
  for (const [id, title] of [['bootsel', 'Botón BOOTSEL'], ['flash', 'Memoria flash'], ['swd', 'Contactos de depuración'], ['pico.VBUS', 'VBUS (pin 40)'], ['pico.AGND', 'AGND (pin 33)'], ['pico.GP0', 'GP0 (pin 1)']]) {
    const p = await at(...middle(id));
    await page.mouse.click(p.x, p.y);
    assert.ok((await card(page)).startsWith(title), `${id}: ${await card(page)}`);
  }
  const bare = await at(610, 300);
  await page.mouse.click(bare.x, bare.y);
  assert.match(await card(page), /^Raspberry Pi Pico/);
  await button('Comprobar');
  await waitText('toca Ejecutar y mira el LED de la placa');
  await button('Ejecutar');
  await waitText('¡Tu programa funciona!', 9000);
  assert.match(await page.$eval('.output', (e) => e.innerText), /Hola, soy tu placa/);
  await button('Comprobar');
  await waitText('¡Lección 01 completada!');
  await waitText('1 de 6 completadas');
  await shot('p1-terminada');
  assert.equal(await page.$eval('.notice a', (a) => a.getAttribute('href')), '#/pico-02');
});
test('01: en 3D, con el ratón y con el teclado', async (t) => {
  const { page, done, button, shot } = await visit(t, 'pico-01', 1440, 900);
  await to3d(page, button);
  for (const [i, p] of [[610, 24, 84], [610, 16, 204], 'pico.3V3', 'pico.GND38', 'pico.GP15', 'pico.GP28', [580, 14.8, 90]].entries()) {
    const at = await on(page, p);
    await page.mouse.click(at.x, at.y);
    await says(page, `Paso ${i + 1} hecho`);
  }
  assert.equal(await done(), 7);
  await shot('p1-3d');
  await page.focus('[aria-pressed=true]');
  for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement.matches('[data-bench]'))); i++) { await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); }
  await page.keyboard.press('ArrowRight');
  assert.match(await card(page), /./);
  await shot('p1-3d-teclado');
});
test('01: en el celular, con el dedo', async (t) => {
  const { page, at, done, button, settled, waitText, shot } = await visit(t, 'pico-01', 360, 740, true);
  await button('Circuito');
  await settled();
  for (const [i, id] of ALL.entries()) {
    const p = await at(...middle(id));
    await page.touchscreen.tap(p.x, p.y);
    await steps(page, i + 1);
    const b = await (await page.$('.info-card')).boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 360, `${id}: la ficha cabe en la pantalla`);
    if (id === 'pico.GP15') await shot('p1-movil');
  }
  assert.equal(await done(), 7);
  await button('Ejecutar');
  await waitText('¡Tu programa funciona!', 9000);
});

test('03: botón que enciende, y de ahí a la siguiente', async (t) => {
  const v = await visit(t, 'pico-03', 1440, 900);
  const { page, shot, at, button, waitText } = v;
  await waitText('Pulsado se lee 0');
  await build(v, pico03);
  await button('Ejecutar');
  await waitText('Mantenlo pulsado y el LED enciende');
  const cap = await at(spot('bb.e15').x, 170);
  await page.mouse.move(cap.x, cap.y); await page.mouse.down();
  await page.waitForSelector('circle[r="52"]');
  await last(page, 'Pulsado');
  await shot('p3-pulsado');
  await page.mouse.up();
  await last(page, 'Suelto');
  await finish(v, pico03, 6);
  await page.evaluate(() => [...document.querySelectorAll('.lesson a')].find((a) => a.innerText === 'Siguiente lección').click());
  await waitText('Vas a cambiar el brillo de un LED');
  assert.equal(await page.evaluate(() => location.hash), '#/pico-04');
});
test('03: sin PULL_UP el pin queda al aire, y sin bucle el programa termina', async (t) => {
  const { page, button, waitText } = await visit(t, 'pico-03', 1366, 640);
  await seed(page, seeded(pico03, {}, 'from machine import Pin\nboton = Pin(14, Pin.IN)\nwhile True:\n    boton.value()\n'));
  await button('Ejecutar');
  await waitText('El pin GP14 está al aire');
  await waitText('Pin(14, Pin.IN, Pin.PULL_UP)');
  await type(page, 'from machine import Pin\nled = Pin(15, Pin.OUT)\nboton = Pin(14, Pin.IN, Pin.PULL_UP)\nled.value(1 - boton.value())\n');
  await button('Reiniciar');
  await waitText('El programa ya terminó');
  await waitText('dentro de «while True:»');
});
test('04: perilla y brillo', async (t) => {
  const v = await visit(t, 'pico-04', 1440, 900);
  const { page, shot, at, button, waitText, drag } = v;
  await build(v, pico04);
  await shot('p4-armada');
  await button('Ejecutar');
  await waitText('Llévala de un tope al otro');
  const c = knobAt(part(pico04, 'pot'));
  await drag(await at(c.x, c.y - 14), await at(c.x + 12, c.y + 14));
  await last(page, '100 %');
  // Un instante en el tope, como haría una persona.
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(!(await page.evaluate(() => document.body.innerText)).includes('¡Circuito correcto!'), 'falta el otro tope');
  await shot('p4-brillo');
  await drag(await at(c.x + 14, c.y), await at(c.x - 14, c.y - 6));
  await drag(await at(c.x - 14, c.y - 6), await at(c.x - 12, c.y + 14));
  await finish(v, pico04, 6);
});
test('04: con 5 V en la perilla no se ejecuta, y se dice por qué', async (t) => {
  const { page, button, waitText, shot } = await visit(t, 'pico-04', 1366, 640);
  await seed(page, seeded(pico04, { corriente: { from: 'pico.VBUS' } }));
  await button('Ejecutar');
  await waitText('Detenido por seguridad');
  await waitText('Demasiado voltaje para el pin GP26');
  await button('Muéstrame cómo');
  await page.waitForSelector('.guide');
  await shot('p4-5v');
});
test('05: mueve un servo, y en 3D', async (t) => {
  const v = await visit(t, 'pico-05', 1440, 900);
  const { page, shot, button, waitText } = v;
  await build(v, pico05);
  await button('Ejecutar');
  await waitText('90 grados');
  await shot('p5-90');
  await finish(v, pico05, 6);
  await to3d(page, button);
  await shot('p5-3d');
});
test('06: temperatura y humedad, y un cable del sensor que se dobla', async (t) => {
  const v = await visit(t, 'pico-06', 1440, 900);
  const { page, shot, at, button, waitText, drag } = v;
  await build(v, pico06);
  await button('Ejecutar');
  await waitText('24 °C, 60 % de humedad');
  const body = await at(spot('bb.a8').x + 21, 50);
  await page.mouse.click(body.x, body.y);
  await page.waitForSelector('.item-menu .sliders');
  assert.ok(await menuFits(page));
  await slide(page, 33); await slide(page, 75, 1);
  await last(page, '33 °C, 75 % de humedad');
  await shot('p6-corriendo');
  await finish(v, pico06, 6);
  // El cable de DATA baja por el protoboard: se agarra por donde se ve.
  await page.keyboard.press('Escape');
  await drag(await at(spot('bb.b9').x, 290), await at(spot('bb.b9').x + 28, 290));
  const { bends } = (await stored(page)).benches['pico-06'].wires.find((w) => w.from === 'pico.GP15');
  assert.ok(bends.some((b) => Math.abs(b.x - spot('bb.b9').x - 28) < 7), JSON.stringify(bends));
  assert.ok(bends.every((b) => b.y > 93), 'no se va por detrás del sensor');
  await shot('p6-doblado');
});
test('05 y 06 en el móvil y en oscuro', async (t) => {
  const { page, at, button, settled, waitText, done, shot } = await visit(t, 'pico-05', 360, 740, true);
  await seed(page, { ...seeded(pico05), benches: { 'pico-05': { parts: pico05.solution.parts, wires: [] } } });
  await button('Circuito');
  await settled();
  for (const w of pico05.solution.wires) {
    for (const s of [spot(w.from), spot(w.to)]) { const p = await at(s.x, s.y); await page.touchscreen.tap(p.x, p.y); }
    await settled();
  }
  assert.equal(await done(), 4, 'el zoom no tapa VBUS');
  await shot('p5-movil');
  await seed(page, seeded(pico06));
  await page.evaluate(() => { location.hash = '#/pico-06'; document.documentElement.dataset.theme = 'dark'; });
  await waitText('Temperatura y h');
  await button('Circuito');
  await settled();
  const body = await at(spot('bb.a8').x + 21, 50);
  await page.touchscreen.tap(body.x, body.y);
  await page.waitForSelector('.item-menu .sliders');
  assert.ok(await menuFits(page));
  await shot('p6-movil');
});
});
