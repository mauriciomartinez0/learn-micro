// Lecciones 03 a 08 del Uno: se arman con el ratón siguiendo sus pasos, se usan y se terminan. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { firstLeg, knobAt, spot } from '../../apps/web/src/bench/points.ts';
import { LED_COLORS, terminals } from '../../packages/core-circuit/src/index.ts';
import { itemsOf, uno03, uno04, uno05, uno06, uno07, uno08 } from '../../packages/lessons/src/index.ts';
import { on, open as visit, seed, stored, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const NAME = { led: 'LED', resistor: 'Resistencia', button: 'Botón', pot: 'Potenciómetro', sonar: 'HC-SR04', servo: 'Servo SG90', dht: 'DHT11' };
const seeded = (lesson, change = {}, code) => ({
  version: 1, done: [], code: code ? { [lesson.id]: code } : {},
  benches: { [lesson.id]: { parts: lesson.solution.parts, wires: lesson.solution.wires.map((w, i) => ({ ...w, tone: i, ...change[w.id] })) } },
});
const part = (lesson, kind) => lesson.solution.parts.find((p) => p.kind === kind);
/** Barra de la pieza elegida. */
const slide = (page, value, nth = 0) => page.$$eval('.item-menu input[type=range]', (els, v, i) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(els[i], v);
  els[i].dispatchEvent(new Event('input', { bubbles: true }));
}, String(value), nth);
/** El menú de la pieza elegida se ve entero y no tapa el interruptor 2D/3D. */
const menuFits = (page) => page.evaluate(() => {
  const [m, c, s] = ['.item-menu', '.canvas', '.view-switch'].map((q) => document.querySelector(q).getBoundingClientRect());
  return m.left >= c.left && m.right <= c.right && m.top >= c.top && m.bottom <= c.bottom && !(m.left < s.right && m.right > s.left && m.top < s.bottom && m.bottom > s.top);
});

/** Arma la lección paso a paso, arrastrando, y comprueba que cada paso se marca. */
async function build(v, lesson) {
  const { page, at, drag, done, settled } = v;
  const where = async (p) => { const s = spot(p); return at(s.x, s.y); };
  for (const [i, step] of lesson.steps.slice(0, -1).entries()) {
    for (const id of itemsOf(step)) {
      assert.equal(await done(), i, `${lesson.id}: el paso ${i + 1} no se marca antes de tiempo`);
      const p = lesson.solution.parts.find((x) => x.id === id);
      const w = lesson.solution.wires.find((x) => x.id === id);
      if (p) {
        const name = p.color ? `LED ${LED_COLORS[p.color]}` : NAME[p.kind];
        const tile = await page.evaluateHandle((n) => { const b = [...document.querySelectorAll('.part')].find((b) => b.innerText.trim() === n); b.scrollIntoView({ inline: 'nearest' }); return b; }, name);
        const b = await tile.boundingBox();
        await drag({ x: b.x + b.width / 2, y: b.y + b.height / 2 }, await where(firstLeg(p)));
      } else await drag(await where(w.from), await where(w.to));
      await settled();
    }
    assert.equal(await done(), i + 1, `${lesson.id}, paso ${i + 1}: ${lesson.steps[i].text}`);
  }
}
async function finish(v, lesson) {
  await v.waitText('¡Circuito correcto!', 9000);
  await v.button('Comprobar');
  await v.waitText(`¡Lección ${lesson.number} completada!`);
  await v.waitText('1 de 8 completadas');
  assert.deepEqual((await stored(v.page)).done, [lesson.id]);
}

describe('Lecciones del Uno', { concurrency: 3 }, () => {
test('03: semáforo con tres LED, en orden', async (t) => {
  const v = await visit(t, 'uno-03', 1440, 900);
  const { page, shot, button, waitText } = v;
  assert.deepEqual((await page.$$eval('.part', (b) => b.map((x) => x.innerText.trim()))).slice(0, 4), ['LED rojo', 'LED amarillo', 'LED verde', 'Resistencia']);
  await build(v, uno03);
  // Las resistencias salen de pie, como en la lección.
  const bench = (await stored(page)).benches['uno-03'];
  assert.deepEqual(bench.parts.filter((p) => p.kind === 'resistor').map((p) => [p.a, p.b]), [['bb.e3', 'bb.h3'], ['bb.e8', 'bb.h8'], ['bb.e13', 'bb.h13']]);
  await shot('l3-armada');
  await button('Ejecutar');
  const says = (s) => page.waitForFunction((s) => document.querySelector('.output').innerText.includes(s), { timeout: 5000 }, s);
  await says('Rojo');
  await shot('l3-rojo');
  await says('Verde');
  await button('Comprobar');
  await waitText('Mira el semáforo un momento');
  await shot('l3-verde');
  await finish(v, uno03);
  await shot('l3-completada');
});
test('03: colores cambiados, guía con lo que falta y girar una resistencia', async (t) => {
  const v = await visit(t, 'uno-03', 1366, 640);
  const { page, shot, at, button, waitText } = v;
  await seed(page, seeded(uno03, { 'senal-rojo': { from: 'uno.12' }, 'senal-amarillo': { from: 'uno.13' } }));
  await button('Ejecutar');
  await waitText('El LED rojo está en otro pin');
  await button('Muéstrame cómo');
  await page.waitForSelector('.guide');
  await shot('l3-cruzados');
  // Un paso con tres piezas: la guía solo muestra las que faltan.
  const { parts, wires } = uno03.solution;
  await seed(page, { version: 1, done: [], code: {}, benches: { 'uno-03': { parts: parts.filter((p) => !/-(amarillo|verde)$/.test(p.id)), wires: [] } } });
  await button('Comprobar');
  await waitText('Te falta el paso 4');
  await button('Muéstrame cómo');
  await page.waitForSelector('.guide');
  assert.equal(await page.$$eval('.guide circle', (c) => c.length) > 0, true);
  await shot('l3-guia');
  const mid = async () => at(spot('bb.e3').x, 184);
  await page.mouse.click((await mid()).x, (await mid()).y);
  await button('Girar');
  const legs = async () => terminals((await stored(page)).benches['uno-03'].parts.find((p) => p.id === 'resistencia-rojo'));
  assert.deepEqual(await legs(), ['bb.e3', 'bb.e8']);
  await button('Girar');
  assert.deepEqual(await legs(), ['bb.e3', 'bb.h3']);
  assert.equal(wires.length, 6);
});
test('04: botón que enciende, y de ahí a la siguiente', async (t) => {
  const v = await visit(t, 'uno-04', 1440, 900);
  const { page, shot, at, button, waitText } = v;
  await waitText('Pulsado se lee LOW');
  await button('Comprobar');
  await waitText('Te falta el paso 1');
  await build(v, uno04);
  await button('Comprobar');
  await waitText('Ahora toca Ejecutar y pulsa el botón');
  await button('Ejecutar');
  await waitText('Mantenlo pulsado y el LED enciende');
  await shot('l4-corriendo');
  const cap = await at(spot('bb.e15').x, 170);
  await page.mouse.move(cap.x, cap.y); await page.mouse.down();
  await page.waitForSelector('circle[r="52"]');
  await shot('l4-pulsado');
  await page.mouse.up();
  await waitText('Suelto');
  await finish(v, uno04);
  await shot('l4-completada');
  await page.evaluate(() => [...document.querySelectorAll('.lesson a')].find((a) => a.innerText === 'Siguiente lección').click());
  await waitText('Vas a cambiar el brillo de un LED');
  assert.equal(await page.evaluate(() => location.hash), '#/uno-05');
});
test('05: perilla y brillo', async (t) => {
  const v = await visit(t, 'uno-05', 1440, 900);
  const { page, shot, at, button, waitText, drag } = v;
  await build(v, uno05);
  await button('Ejecutar');
  await waitText('Llévala de un tope al otro');
  const c = knobAt(part(uno05, 'pot'));
  await drag(await at(c.x, c.y - 14), await at(c.x + 12, c.y + 14));
  await page.waitForFunction(() => [...document.querySelectorAll('.output p')].at(-1)?.innerText.endsWith('255'), { timeout: 5000 });
  await shot('l5-brillo');
  await drag(await at(c.x + 14, c.y), await at(c.x - 14, c.y - 6));
  await drag(await at(c.x - 14, c.y - 6), await at(c.x - 12, c.y + 14));
  await finish(v, uno05);
});
test('06: mide una distancia', async (t) => {
  const v = await visit(t, 'uno-06', 1440, 900);
  const { page, shot, at, button, waitText } = v;
  await build(v, uno06);
  await button('Ejecutar');
  await waitText('Toca el sensor y mueve la barra');
  const eye = await at(spot('bb.a8').x, 30);
  await page.mouse.click(eye.x, eye.y);
  await slide(page, 40);
  await finish(v, uno06);
  await shot('l6-completada');
  // Los cables cruzados tienen su propia explicación, con el paso que los arregla.
  await seed(page, seeded(uno06, { orden: { from: 'uno.7' }, respuesta: { from: 'uno.8' } }));
  await button('Ejecutar');
  await waitText('TRIG y ECHO están al revés');
  await button('Muéstrame cómo');
  await page.waitForSelector('.guide');
  const tags = await page.$$eval('.wire-tag', (g) => g.map((x) => { const { left, right } = x.getBoundingClientRect(); return { left, right }; }).sort((p, q) => p.left - q.left));
  assert.equal(tags.length, 4);
  for (let i = 1; i < tags.length; i++) assert.ok(tags[i].left > tags[i - 1].right, 'ningún nombre de cable tapa a otro');
  await shot('l6-cruzados');
});
test('07: mueve un servo, y en 3D', async (t) => {
  const v = await visit(t, 'uno-07', 1440, 900);
  const { page, shot, button, waitText } = v;
  await waitText('Energía del servo');
  await build(v, uno07);
  await to3d(page, button);
  await button('Ejecutar');
  await waitText('90 grados', 6000);
  await shot('l7-3d');
  await finish(v, uno07);
  assert.ok(await on(page, 'bb.a1'));
});
test('08: temperatura y humedad', async (t) => {
  const v = await visit(t, 'uno-08', 1440, 900);
  const { page, shot, at, button, waitText } = v;
  await waitText('La tercera pata no se usa');
  await build(v, uno08);
  await shot('l8-armada');
  await button('Ejecutar');
  await waitText('Toca el sensor y mueve las dos barras');
  const grid = await at(spot('bb.a8').x + 21, 30);
  await page.mouse.click(grid.x, grid.y);
  await page.waitForSelector('.item-menu .sliders');
  assert.ok(await menuFits(page));
  await slide(page, 33);
  await slide(page, 75, 1);
  assert.deepEqual(await page.$$eval('.item-menu output', (o) => o.map((x) => x.innerText)), ['33 °C', '75 %']);
  assert.deepEqual(await page.$$eval('[data-kind="dht"] .part-chip text', (o) => o.map((x) => x.textContent)), ['33 °C', '75 %']);
  await shot('l8-corriendo');
  await waitText('33.00 °C, 75.00 % de humedad', 6000);
  await finish(v, uno08);
  await shot('l8-completada');
  // DATA en la tercera pata: se explica y se ofrece el paso.
  await seed(page, seeded(uno08, { datos: { to: 'bb.b10' } }));
  await button('Comprobar');
  await waitText('Te falta el paso 3');
  await button('Muéstrame cómo');
  await page.waitForSelector('.guide');
  await shot('l8-guia');
  // Sin GND, el programa corre y el monitor lo dice.
  await seed(page, seeded(uno08, { gnd: { to: 'bb.b12' } }));
  await button('Ejecutar');
  await waitText('Al sensor le falta corriente');
  await page.waitForFunction(() => document.querySelector('.output').innerText.includes('El sensor no responde'), { timeout: 6000 });
  await shot('l8-sin-gnd');
});
test('08: en 3D y en una pantalla baja', async (t) => {
  const { page, shot, button, waitText } = await visit(t, 'uno-08', 1366, 640);
  await seed(page, seeded(uno08));
  await shot('l8-1366');
  await to3d(page, button);
  await shot('l8-3d');
  await button('Ejecutar');
  await waitText('24.00 °C, 60.00 % de humedad', 9000);
  const body = await on(page, [spot('bb.a8').x + 21, 118, 105]);
  await page.mouse.move(body.x, body.y);
  await page.waitForFunction(() => document.body.innerText.includes('DHT11 (24 °C, 60 %)'), { timeout: 5000 });
  await page.mouse.click(body.x, body.y);
  await page.waitForSelector('.item-menu .sliders');
  assert.ok(await menuFits(page));
  await slide(page, 5); await slide(page, 30, 1);
  await waitText('5.00 °C, 30.00 % de humedad', 9000);
  await waitText('¡Circuito correcto!');
  await shot('l8-3d-corriendo');
});
test('08 en el móvil y en oscuro', async (t) => {
  const { page, shot, at, button, settled, waitText } = await visit(t, 'uno-08', 360, 740, true);
  await seed(page, seeded(uno08));
  await button('Circuito'); await settled();
  const grid = await at(spot('bb.a8').x + 21, 30);
  await page.touchscreen.tap(grid.x, grid.y);
  await page.waitForSelector('.item-menu .sliders');
  assert.ok(await menuFits(page), 'el menú cabe en 360 px');
  await button('Ejecutar');
  await slide(page, 40); await slide(page, 25, 1);
  await waitText('40.00 °C, 25.00 % de humedad', 9000);
  await shot('l8-movil');
  // El otro sensor con barra.
  await seed(page, seeded(uno06));
  await page.evaluate(() => { location.hash = '#/uno-06'; });
  await waitText('Mide una dist');
  await button('Circuito'); await settled();
  const eye = await at(spot('bb.a8').x, 30);
  await page.touchscreen.tap(eye.x, eye.y);
  await page.waitForSelector('.item-menu input');
  assert.ok(await menuFits(page));
  await shot('l6-movil');
  await seed(page, seeded(uno08));
  await page.evaluate(() => { location.hash = '#/uno-08'; });
  await waitText('Temperatura y h');
  await button('Circuito'); await settled();
  await to3d(page, button);
  const body = await on(page, [spot('bb.a8').x + 21, 118, 105]);
  await page.touchscreen.tap(body.x, body.y);
  await page.waitForSelector('.item-menu .sliders');
  assert.ok(await menuFits(page), 'también en 3D');
  await shot('l8-movil-3d');
  await page.evaluate(() => { localStorage.setItem('learn-micro:tema', 'oscuro'); document.documentElement.dataset.theme = 'oscuro'; });
  await shot('l8-movil-oscuro');
});
test('móvil: 03, sin que el interruptor 2D/3D tape un LED', async (t) => {
  const { page, shot, button, settled, waitText } = await visit(t, 'uno-03', 390, 844, true);
  await seed(page, seeded(uno03));
  await button('Circuito'); await settled();
  const over = await page.evaluate(() => {
    const s = document.querySelector('.view-switch').getBoundingClientRect();
    return [...document.querySelectorAll('[data-item="rojo"] .item-box')].some((e) => { const r = e.getBoundingClientRect(); return r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top; });
  });
  assert.equal(over, false);
  assert.ok(await page.$eval('.mobile-title .mono', (e) => e.scrollWidth <= e.clientWidth), 'cabe el número de la lección, aunque vaya por el paso 10');
  await button('Ejecutar');
  await waitText('Corriendo');
  await shot('l3-movil');
});
test('un pin al aire no cuenta como lección hecha', async (t) => {
  const { page, button, waitText, shot, text } = await visit(t, 'uno-04', 1366, 640);
  const code = 'void setup() {\n  pinMode(2, INPUT);\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, digitalRead(2) == LOW);\n}\n';
  await seed(page, seeded(uno04, {}, code));
  await button('Ejecutar');
  await waitText('El pin 2 está al aire', 20000);
  await new Promise((r) => setTimeout(r, 1000));
  assert.doesNotMatch(await text('.lesson'), /Circuito correcto/);
  // El aviso queda a la vista aunque haya ocho pasos.
  assert.ok(await page.evaluate(() => { const b = document.querySelector('.lesson .notice').getBoundingClientRect(); const s = document.querySelector('.lesson-scroll').getBoundingClientRect(); return b.bottom <= s.bottom + 1; }));
  await shot('l4-al-aire');
});
test('móvil: 04 y 05 con el dedo', async (t) => {
  const phone = await visit(t, 'uno-04', 390, 844, true);
  assert.equal(await phone.page.$eval('.lesson-scroll', (e) => e.scrollTop), 0, 'se abre por el principio');
  await phone.shot('l4-movil-pasos');
  await seed(phone.page, seeded(uno04));
  await phone.button('Circuito'); await phone.settled();
  await phone.button('Ejecutar');
  await phone.page.waitForFunction(() => document.body.innerText.includes('Pulsa el botón'), { timeout: 8000 });
  const cap = await phone.at(spot('bb.e15').x, 170);
  await phone.page.touchscreen.touchStart(cap.x, cap.y);
  await phone.page.waitForSelector('circle[r="52"]');
  await phone.shot('l4-movil');
  await phone.page.touchscreen.touchEnd();
  await phone.waitText('¡Circuito correcto!');
  await seed(phone.page, seeded(uno05));
  await phone.page.evaluate(() => { location.hash = '#/uno-05'; });
  await phone.waitText('Perilla y brillo');
  await phone.button('Circuito'); await phone.settled();
  await phone.shot('l5-movil');
});
});
