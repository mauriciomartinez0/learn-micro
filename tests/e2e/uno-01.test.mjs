// Lección 01 del Uno: se explora la placa con el ratón, el dedo y el teclado, en 2D y en 3D. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { placeOf } from '../../apps/web/src/bench/places.ts';
import { uno01 } from '../../packages/lessons/src/index.ts';
import { card as says, on, open as visit, seed, stored, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const FIND = uno01.steps.slice(0, -1);
const ALL = FIND.map((s) => s.finds[0]);
const explored = (found = ALL) => ({ version: 1, done: [], benches: {}, code: {}, found: { 'uno-01': found } });
const middle = (id) => { const p = placeOf('uno', id); return [p.x + p.w / 2, p.y + p.h / 2]; };
const card = (page) => page.$eval('.info-card', (e) => e.innerText);
async function finish({ button, waitText, page }) {
  await waitText('¡Tu programa funciona!', 9000);
  assert.match(await page.$eval('.output', (e) => e.innerText), /Hola, soy tu placa/);
  await button('Comprobar');
  await waitText('¡Lección 01 completada!');
  await waitText('1 de 8 completadas');
  assert.deepEqual((await stored(page)).done, ['uno-01']);
}

describe('Lección 01 del Uno', { concurrency: 3 }, () => {
test('se explora con el ratón, paso a paso, y se ejecuta', async (t) => {
  const v = await visit(t, 'uno-01', 1440, 900);
  const { page, at, done, button, waitText, shot } = v;
  assert.equal(await page.$('.part'), null, 'no hay piezas que poner');
  await shot('l1-inicio');
  for (const [i, step] of FIND.entries()) {
    const p = await at(...middle(step.finds[0]));
    await page.mouse.move(p.x, p.y);
    await page.waitForSelector('.info-card');
    assert.equal(await done(), i, 'pasar por encima no cuenta');
    assert.equal(await page.$('.solved'), null);
    await page.mouse.click(p.x, p.y);
    await page.waitForFunction((n) => document.querySelectorAll('.mark[data-done]').length === n, {}, i + 1);
    assert.match(await card(page), new RegExp(`Paso ${i + 1} hecho`));
  }
  await shot('l1-explorada');
  await waitText('Listo para ejecutar');
  await button('Ejecutar');
  await finish(v);
  await shot('l1-terminada');
  assert.equal(await page.$eval('.notice a', (a) => a.getAttribute('href')), '#/uno-02');
});

test('cada parte de la placa tiene su explicación, y los tres GND valen', async (t) => {
  const { page, at, done } = await visit(t, 'uno-01', 1440, 900);
  for (const [id, title] of [['jack', 'Conector de corriente'], ['regulator', 'Regulador de voltaje'], ['icsp', 'Conector ICSP'], ['led-tx', 'LED «TX»'], ['uno.VIN', 'VIN'], ['uno.9', 'Pin ~9'], ['pcb', 'Arduino Uno']]) {
    const p = await at(...(id === 'pcb' ? [420, 480] : middle(id)));
    await page.mouse.click(p.x, p.y);
    assert.ok((await card(page)).startsWith(title), `${id}: ${await card(page)}`);
    assert.equal(await done(), 0, `${id} no es de ningún paso`);
  }
  const gnd = await at(...middle('uno.GND3'));
  await page.mouse.click(gnd.x, gnd.y);
  assert.match(await card(page), /Paso 4 hecho/);
  assert.equal(await done(), 1);
});

test('Comprobar dice qué falta y «Muéstrame cómo» lo señala', async (t) => {
  const { page, button, waitText, shot } = await visit(t, 'uno-01', 1366, 640);
  await seed(page, explored(['usb', 'chip']));
  await button('Comprobar');
  await waitText('Te falta el paso 3');
  await button('Muéstrame cómo');
  await page.waitForSelector('.guide .place');
  await shot('l1-guia');
  await button('Ejecutar');
  await waitText('Corriendo');
  await new Promise((r) => setTimeout(r, 1500));
  assert.ok(!(await page.evaluate(() => document.body.innerText)).includes('¡Tu programa funciona!'), 'sin explorar no se termina');
});

test('lo explorado se guarda, y lo que no es una parte se descarta', async (t) => {
  const { page, done } = await visit(t, 'uno-01', 1440, 900);
  await seed(page, explored(['usb', 'chip', 'uno.5V', 'nada', 'pico.GP0', 7]));
  assert.equal(await done(), 3);
  await page.evaluate(() => { location.hash = '#/rutas/uno'; });
  await page.waitForSelector('.lesson-card[data-state=doing]');
});

test('con el teclado, en 2D', async (t) => {
  const v = await visit(t, 'uno-01', 1440, 900);
  const { page, done, button } = v;
  await page.keyboard.press('Tab');
  for (let i = 0; i < 60 && !(await page.evaluate(() => document.activeElement.matches('[data-bench]'))); i++) await page.keyboard.press('Tab');
  assert.match(await card(page), /^Conector USB/);
  const seen = new Set();
  for (let i = 0; i < 50 && (await done()) < ALL.length; i++) {
    const text = await page.$eval('#cursor-tapete', (e) => e.innerText);
    assert.ok(text, 'el lector de pantalla dice en qué parte se está');
    seen.add(text);
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
  }
  assert.equal(await done(), ALL.length);
  assert.ok(seen.size > 20);
  await button('Ejecutar');
  await finish(v);
});

test('en 3D, con el ratón y con el teclado', async (t) => {
  const v = await visit(t, 'uno-01', 1440, 900);
  const { page, done, button, shot } = v;
  await seed(page, explored(ALL.filter((id) => id !== 'uno.13' && id !== 'led-l')));
  await to3d(page, button);
  const pin = await on(page, 'uno.13');
  await page.mouse.move(pin.x, pin.y);
  await says(page, 'Pin 13');
  assert.equal(await done(), 5, 'pasar por encima no cuenta');
  await page.mouse.click(pin.x, pin.y);
  await says(page, 'Paso 5 hecho');
  // El LED «L» es muy pequeño: también se acierta tocando su letra, al lado.
  for (const x of [340.5, 353]) {
    const led = await on(page, [x, 24, 401]);
    await page.mouse.move(led.x, led.y);
    await says(page, 'LED «L»');
    if (x > 350) await page.mouse.click(led.x, led.y);
  }
  await says(page, 'Paso 7 hecho');
  assert.equal(await done(), 7);
  await shot('l1-3d');
  await page.focus('[aria-pressed=true]');
  for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement.matches('[data-bench]'))); i++) { await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); }
  await page.keyboard.press('ArrowLeft');
  assert.match(await card(page), /./);
  await shot('l1-3d-teclado');
  await button('Ejecutar');
  await finish(v);
});

test('en el celular, con el dedo', async (t) => {
  const v = await visit(t, 'uno-01', 390, 844, true);
  const { page, at, done, button, shot, settled } = v;
  await button('Circuito');
  await settled();
  for (const [i, id] of ALL.entries()) {
    const p = await at(...middle(id));
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForFunction((n) => document.querySelectorAll('.mark[data-done]').length === n, {}, i + 1);
    const b = await (await page.$('.info-card')).boundingBox();
    assert.ok(b.x >= 0 && b.x + b.width <= 390, `${id}: la ficha cabe en la pantalla`);
    const [toast, pins] = [await (await page.$('.toast')).boundingBox(), await at(...middle('uno.A5'))];
    assert.ok(pins.y < toast.y, 'lo que pide el paso no tapa los pines');
    if (id === 'uno.5V') await shot('l1-movil');
  }
  assert.equal(await done(), ALL.length);
  await button('Ejecutar');
  await page.waitForFunction(() => document.body.innerText.includes('¡Tu programa funciona!'), { timeout: 9000 });
  await shot('l1-movil-corriendo');
});
});
