// Lecciones 04 a 07 del Uno: se arman con el ratón siguiendo sus pasos, se usan y se terminan. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { firstLeg, knobAt, spot } from '../../apps/web/src/bench/points.ts';
import { uno04, uno05, uno06, uno07 } from '../../packages/lessons/src/index.ts';
import { on, open as visit, seed, stored, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const NAME = { led: 'LED', resistor: 'Resistencia', button: 'Botón', pot: 'Potenciómetro', sonar: 'HC-SR04', servo: 'Servo SG90' };
const seeded = (lesson, change = {}, code) => ({
  version: 1, done: [], code: code ? { [lesson.id]: code } : {},
  benches: { [lesson.id]: { parts: lesson.solution.parts, wires: lesson.solution.wires.map((w, i) => ({ ...w, tone: i, ...change[w.id] })) } },
});
const part = (lesson, kind) => lesson.solution.parts.find((p) => p.kind === kind);
/** Barra de la pieza elegida. */
const slide = (page, value) => page.$eval('.item-menu input[type=range]', (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, String(value));

/** Arma la lección paso a paso, arrastrando, y comprueba que cada paso se marca. */
async function build(v, lesson) {
  const { page, at, drag, done, settled } = v;
  const where = async (p) => { const s = spot(p); return at(s.x, s.y); };
  for (const [i, { adds }] of lesson.steps.slice(0, -1).entries()) {
    const p = lesson.solution.parts.find((x) => x.id === adds);
    const w = lesson.solution.wires.find((x) => x.id === adds);
    if (p) {
      const tile = await page.evaluateHandle((n) => [...document.querySelectorAll('.part')].find((b) => b.innerText.trim() === n), NAME[p.kind]);
      const b = await tile.boundingBox();
      await drag({ x: b.x + b.width / 2, y: b.y + b.height / 2 }, await where(firstLeg(p)));
    } else await drag(await where(w.from), await where(w.to));
    await settled();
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
