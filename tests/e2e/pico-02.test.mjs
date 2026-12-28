// Recorre la lección 02 de la Pico y la pantalla de rutas en Chrome. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { breakRequests, card, on, open as visit, seed, still, stored, to3d, type, useBrowser } from './helpers.mjs';

useBrowser();
const open = (t, ...size) => visit(t, 'pico-02', ...size);
const ROW = { g: 205, h: 219, j: 247 };
const GP15 = [561.1, 345.7];
const GND18 = [561.1, 317.7];
const ORIGINAL = readFileSync('packages/lessons/src/pico-02/main.py', 'utf8');
const READY = { version: 1, done: [], code: {}, benches: { 'pico-02': {
  parts: [{ id: 'l', kind: 'led', anode: 'bb.g10', cathode: 'bb.g11' }, { id: 'r', kind: 'resistor', a: 'bb.h5', b: 'bb.h10', ohms: 220 }],
  wires: [{ id: 'w1', from: 'pico.GP15', to: 'bb.j5', tone: 0 }, { id: 'w2', from: 'pico.GND18', to: 'bb.j11', tone: 0 }],
} } };
const output = (page) => page.$$eval('.output p:not(.empty)', (ps) => ps.map((p) => p.innerText.replace(/(,\d)\s*/, '$1 ').trim()));

describe('Pico', { concurrency: 2 }, () => {
test('escritorio: de las rutas a la lección, armarla y terminarla sin servidor', async (t) => {
  const { page, shot, at, col, drag, tile, text, button, waitText, done } = await visit(t, 'rutas', 1440, 900);
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await shot('p1-rutas');
  assert.equal(await page.title(), 'Rutas de lecciones · Learn Micro');
  await page.click('a[href="#/rutas/pico"]');
  await waitText('Programa la placa con Python');
  await shot('p2-rutas-pico');
  assert.equal(requests.some((u) => u.endsWith('.bin')), false, 'MicroPython solo se descarga al abrir la lección');
  await page.click('a[href="#/pico-02"]');
  await waitText('GP15 no es el pin 15');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1');
  await page.waitForNetworkIdle();
  await shot('p3-inicio');
  await button('Comprobar');
  await waitText('Te falta el paso 1');
  await button('Muéstrame cómo');
  await drag(await tile(1), await col(10, ROW.g));
  assert.equal(await done(), 1, 'el LED entra ya con la pata corta a la derecha');
  // Directo, sin resistencia.
  await drag(await at(...GP15), await col(10, ROW.j));
  await drag(await at(...GND18), await col(11, ROW.j));
  await button('Ejecutar');
  await waitText('Detenido por seguridad');
  await waitText('directo entre GP15 y GND');
  await shot('p4-sin-resistencia');
  const wire = await at(480, 345.7);
  await page.mouse.click(wire.x, wire.y);
  await button('Quitar');
  await drag(await tile(2), await col(5, ROW.h));
  await drag(await at(...GP15), await col(5, ROW.j));
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await page.waitForFunction(() => document.querySelectorAll('.output p').length >= 4, { timeout: 6000 });
  assert.deepEqual((await output(page)).slice(0, 4), ['00:00,0 LED encendido', '00:01,0 LED apagado', '00:02,0 LED encendido', '00:03,0 LED apagado']);
  await page.waitForSelector('circle[r="52"]');
  await shot('p5-corriendo');
  await button('Comprobar');
  await waitText('¡Lección 02 completada!');
  await waitText('1 de 6 completadas');
  assert.equal(requests.some((u) => u.includes('/api/')), false, 'no usa el compilador');
  // De vuelta en las rutas, consta como hecha; la del Uno no se mezcla.
  await page.click('[aria-label="Volver a las rutas"]');
  await page.waitForSelector('a[href="#/pico-02"][data-state="done"]');
  await waitText('1 de 6 completadas');
  await waitText('0 de 8 lecciones');
  await shot('p6-rutas-hecha');
  await page.goBack();
  assert.equal(await done(), 4, 'el circuito se conserva');
  assert.match(await text('.crumbs'), /CH3/);
});

test('editor de Python: errores con su línea, programa que termina y texto de ida y vuelta', async (t) => {
  const { page, shot, text, button, waitText } = await open(t, 1440, 900);
  await seed(page, READY);
  await page.waitForSelector('.cm-content');
  await type(page, ORIGINAL.replace('while True:', 'while True'));
  await button('Ejecutar');
  await waitText('Faltan los dos puntos');
  await waitText('Error en el código');
  assert.match(await text('.code-errors'), /Línea 6/);
  await shot('p7-error');
  await button('Línea 6');
  await page.keyboard.press('End');
  await page.keyboard.type(':');
  // Un error que solo aparece al ejecutar: lo anterior sí se ve en la consola.
  await type(page, ORIGINAL.replace('    led.value(0)', '    ledd.value(0)'));
  await button('Ejecutar');
  await waitText('«ledd» no existe');
  assert.match(await text('.code-errors'), /Línea 10/);
  assert.deepEqual(await output(page), ['00:00,0 LED encendido']);
  // Sin bucle, el programa termina y el LED se queda como estaba.
  await type(page, 'from machine import Pin\nled = Pin(15, Pin.OUT)\nPin(25, Pin.OUT).on()\nnombre = input("Nombre: ")\nprint("Hola", nombre)\nled.on()\n');
  await button('Ejecutar');
  // Sin esperar a que la placa arranque: el texto no se pierde.
  await page.type('.serial input', 'Ana');
  await page.keyboard.press('Enter');
  await waitText('Hola Ana');
  await waitText('El programa terminó.');
  assert.equal((await text('.status')).trim(), 'El programa terminó');
  await page.waitForSelector('circle[r="52"]');
  assert.equal(await page.$eval('.serial input', (e) => e.disabled), true);
  await button('Comprobar');
  await waitText('El programa ya terminó');
  await shot('p8-termina');
  assert.match((await stored(page)).code['pico-02'], /nombre = input/);
  await button('Restaurar');
  assert.deepEqual((await stored(page)).code, {});
  // Un bucle sin pausas no congela la página ni se atrasa.
  await type(page, 'while True:\n    pass\n');
  await button('Ejecutar');
  await page.waitForFunction(() => /Corriendo · 00:0[1-9]/.test(document.querySelector('.status').innerText), { timeout: 5000 });
  await button('Detener');
  await waitText('Listo para ejecutar');
});

test('cables: otros pines, el lado derecho y doblarlos', async (t) => {
  const { page, shot, at, col, drag, button, waitText } = await open(t, 1366, 640);
  await seed(page, READY);
  const wires = async () => (await stored(page)).benches['pico-02'].wires;
  const signal = await at(420, 345.7);
  await page.mouse.click(signal.x, signal.y);
  await drag(await at(...GP15), await at(659.1, 345.7));
  assert.equal((await wires())[0].from, 'pico.GP16', 'el extremo pasa al otro lado de la placa');
  await button('Ejecutar');
  await waitText('El LED va a GP16, pero el programa enciende GP15');
  await shot('p9-lado-derecho');
  await drag(await at(...GND18), await at(659.1, 107.7));
  await drag(await col(3, 107), await at(561.1, 93.7));
  await drag(await col(2, 247), await at(561.1, 163.7));
  await drag(await col(16, 247), await at(659.1, 135.7));
  assert.equal((await wires()).length, 5);
  await page.keyboard.press('Escape');
  await shot('p10-varios-cables');
});

test('teclado: se completa sin ratón', async (t) => {
  const { page, waitText, done } = await open(t, 1440, 900);
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
  const go = (name) => page.waitForFunction((n) => document.querySelector('#cursor-tapete').innerText.startsWith(n), { timeout: 1000 }, name);
  await page.focus('.part:nth-child(1)'); await press('Enter'); await press('Enter');
  assert.equal(await done(), 1);
  await page.focus('.part:nth-child(2)'); await press('Enter'); await press('ArrowDown'); await press('ArrowLeft', 5); await go('Columna 5, fila h'); await press('Enter');
  assert.equal(await done(), 2);
  await press('ArrowDown', 2); await go('Columna 5, fila j'); await press('Enter');
  await press('ArrowRight', 13); await go('GND (pin 13)'); await press('ArrowDown', 7); await go('GP15 (pin 20)'); await press('Enter');
  assert.equal(await done(), 3);
  await press('ArrowUp', 2); await go('GND (pin 18)'); await press('Enter');
  await press('ArrowUp', 5); await press('ArrowLeft', 7); await go('Columna 11, fila j'); await press('Enter');
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
});

test('móvil: rutas y lección con toques', async (t) => {
  const { page, shot, at, col, tile, button, waitText, settled, done } = await visit(t, 'rutas/pico', 390, 844, true);
  await shot('p11-movil-rutas');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.click('a[href="#/pico-02"]');
  await waitText('LED en GP15 con MicroPython');
  await shot('p12-movil-pasos');
  await button('Circuito');
  await settled();
  const tap = async (p) => page.touchscreen.tap(p.x, p.y);
  await tap(await tile(1)); await tap(await col(10, ROW.g));
  await tap(await tile(2)); await tap(await col(5, ROW.h));
  await tap(await at(...GP15)); await tap(await col(5, ROW.j));
  await tap(await at(...GND18)); await tap(await col(11, ROW.j));
  assert.equal(await done(), 4);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await shot('p13-movil-circuito');
  await button('Consola');
  await waitText('LED apagado');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});

test('3D: se arma, se explica cada parte y funciona igual', async (t) => {
  const { page, shot, drag, tile, button, waitText, done } = await open(t, 1440, 900);
  await to3d(page, button);
  await shot('p20-3d-vacio');
  await drag(await tile(1), await on(page, 'bb.g10'));
  await drag(await tile(2), await on(page, 'bb.h5'));
  assert.equal(await done(), 2);
  await drag(await on(page, 'pico.GP15'), await on(page, 'bb.j5'));
  await drag(await on(page, 'pico.GND18'), await on(page, 'bb.j11'));
  assert.equal(await done(), 4);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await page.mouse.move(5, 5);
  await shot('p21-3d-corriendo');
  await button('Detener');
  const parts = {
    'Conector USB': [610, 24, 84], 'Botón BOOTSEL': [606, 22, 138], RP2040: [610, 16, 204], 'Memoria flash': [609, 17, 255], 'LED de la placa': [580, 14.8, 90],
    'Contactos de depuración': [610, 11, 343.6], 'Raspberry Pi Pico': [610, 10, 300], 'VBUS (pin 40)': 'pico.VBUS', 'GP26 (pin 31)': 'pico.GP26', 'RUN (pin 30)': 'pico.RUN', 'GP15 (pin 20)': 'pico.GP15',
  };
  const wrong = [];
  for (const [name, p] of Object.entries(parts)) {
    const s = await on(page, p);
    await page.mouse.move(s.x, s.y, { steps: 3 });
    await card(page, name).catch(async () => wrong.push(`${name}: ${await page.evaluate(() => document.querySelector('.info-card')?.innerText)}`));
  }
  assert.deepEqual(wrong, []);
  await page.click('[aria-label="Mostrar nombres"]');
  await shot('p22-3d-nombres');
  await page.click('[aria-label="Mostrar nombres"]');
  await page.click('[aria-label="Girar a la derecha"]'); await still(page); await page.click('[aria-label="Girar a la derecha"]'); await still(page);
  await shot('p23-3d-girada');
});
});

// Aparte: mientras corre, el servidor falla para todos.
test('sin MicroPython se avisa, y al volver a ejecutar funciona', async (t) => {
  t.after(() => breakRequests(null));
  breakRequests(/\.bin/);
  const { page, errors, button, waitText } = await open(t, 1440, 900);
  await seed(page, READY);
  await button('Ejecutar');
  await waitText('no se pudo descargar MicroPython');
  breakRequests(null);
  await button('Ejecutar');
  await waitText('LED encendido');
  assert.ok(errors.every((e) => e.includes('503')), errors.join('\n'));
  errors.splice(0); // Chrome anota cada descarga fallida
});
