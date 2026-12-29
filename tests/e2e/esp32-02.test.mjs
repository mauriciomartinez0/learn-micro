// Recorre la lección 02 del ESP32 en Chrome. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { breakRequests, card, on, open as visit, seed, still, stored, to3d, type, useBrowser } from './helpers.mjs';

useBrowser();
const open = (t, ...size) => visit(t, 'esp32-02', ...size);
const ROW = { f: 191, g: 205, h: 219, j: 247 };
const pinY = (row) => 69.6 + 14 * (row - 1);
const D23 = [79, pinY(1)];
const GND2 = [79, pinY(14)];
const ORIGINAL = readFileSync('packages/lessons/src/esp32-02/parpadeo_esp32.ino', 'utf8');
const READY = { version: 1, done: [], code: {}, benches: { 'esp32-02': {
  parts: [{ id: 'l', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' }, { id: 'r', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 }],
  wires: [{ id: 'w1', from: 'esp32.D23', to: 'bb.f11', tone: 0 }, { id: 'w2', from: 'esp32.GND2', to: 'bb.j5', tone: 0 }],
} } };
const output = (page) => page.$$eval('.output p:not(.empty)', (ps) => ps.map((p) => p.innerText.replace(/(,\d)\s*/, '$1 ').trim()));

describe('ESP32', { concurrency: 2 }, () => {
test('escritorio: de las rutas a la lección, armarla y terminarla sin servidor', async (t) => {
  const { page, shot, at, col, drag, tile, text, button, waitText, done } = await visit(t, 'rutas/esp32', 1440, 900);
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await waitText('Una placa de 3,3 V');
  await shot('e1-rutas-esp32');
  assert.equal(requests.some((u) => /\.(wasm|elf|bin)$/.test(u)), false, 'el simulador solo se descarga al abrir la lección');
  await page.click('a[href="#/esp32-02"]');
  await waitText('No conectes 5 V a un GPIO');
  assert.match(await text('.crumbs'), /CH2/);
  await page.waitForNetworkIdle();
  await shot('e2-inicio');
  await drag(await tile(1), await col(6, ROW.g));
  assert.equal(await done(), 1, 'el LED entra con la pata corta a la izquierda');
  // Directo, sin resistencia.
  await drag(await at(...D23), await col(6, ROW.f));
  await drag(await at(...GND2), await col(5, ROW.j));
  await button('Ejecutar');
  await waitText('Detenido por seguridad');
  await waitText('directo entre D23 y GND');
  await shot('e3-sin-resistencia');
  const wire = await at(180, D23[1]);
  await page.mouse.click(wire.x, wire.y);
  await button('Quitar');
  await drag(await tile(2), await col(6, ROW.h));
  await drag(await at(...D23), await col(11, ROW.f));
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await page.waitForFunction(() => document.querySelectorAll('.output p').length >= 4, { timeout: 8000 });
  assert.deepEqual((await output(page)).slice(0, 4), ['00:00,0 LED encendido', '00:01,0 LED apagado', '00:02,0 LED encendido', '00:03,0 LED apagado']);
  await page.waitForSelector('circle[r="52"]');
  await shot('e4-corriendo');
  await button('Comprobar');
  await waitText('¡Lección 02 completada!');
  await waitText('1 de 6 completadas');
  assert.deepEqual([...new Set(requests.filter((u) => u.includes('/api/')).map((u) => new URL(u).pathname))], ['/api/esp32/salud'], 'solo se despierta el compilador: no se usa');
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await done(), 4, 'el circuito se conserva al recargar');
  await waitText('1 de 6 completadas');
});

// Necesita `npm run compiler -- esp32`.
test('editor: errores con su línea, LED azul, texto de ida y vuelta y un programa que falla', async (t) => {
  const { page, shot, text, button, waitText } = await open(t, 1440, 900);
  await seed(page, READY);
  await type(page, ORIGINAL.replace('OUTPUT);', 'OUTPUT)'));
  await button('Ejecutar');
  await waitText('Falta un punto y coma', 20000);
  assert.match(await text('.code-errors'), /Línea 4/);
  await shot('e9-error');
  await type(page, `volatile int cero = 0;
void setup() { Serial.begin(115200); pinMode(2, OUTPUT); digitalWrite(2, HIGH); Serial.println("¿Listo?"); }
void loop() { if (Serial.available()) { Serial.println("eco: " + Serial.readStringUntil('\\n')); delay(300); Serial.println(10 / cero); } }
`);
  await button('Ejecutar');
  await waitText('¿Listo?', 20000);
  assert.equal(await page.$eval('.right', (e) => e.getBoundingClientRect().right), 1440, 'una línea larga no ensancha el panel');
  await page.waitForSelector('rect[fill="#8fd0ff"]');
  await page.type('.serial input', 'ñandú');
  await page.keyboard.press('Enter');
  await waitText('eco: ñandú');
  await waitText('El programa dividió entre cero. La placa se reinicia.');
  await page.waitForFunction(() => document.querySelector('.output').innerText.split('¿Listo?').length === 3, { timeout: 5000 });
  await shot('e10-falla');
  assert.match((await stored(page)).code['esp32-02'], /cero = 0/);
  await button('Detener');
  // Un bucle sin pausas no congela la página ni se atrasa.
  await type(page, 'void setup() {}\nvoid loop() {}\n');
  await button('Ejecutar');
  await page.waitForFunction(() => /Corriendo · 00:0[2-9]/.test(document.querySelector('.status').innerText), { timeout: 20000 });
  await button('Detener');
  await button('Restaurar');
  assert.deepEqual((await stored(page)).code, {});
});

test('cables: otros pines, el lado izquierdo y pines que no sirven', async (t) => {
  const { page, shot, at, col, drag, button, waitText } = await open(t, 1366, 640);
  await seed(page, READY);
  const wires = async () => (await stored(page)).benches['esp32-02'].wires;
  await shot('e5-1366');
  const signal = await at(180, D23[1]);
  await page.mouse.click(signal.x, signal.y);
  await drag(await at(...D23), await at(-61, pinY(10)));
  assert.equal((await wires())[0].from, 'esp32.D27', 'el extremo pasa al otro lado de la placa');
  await button('Ejecutar');
  await waitText('El LED va a D27, pero el programa enciende D23');
  await shot('e6-lado-izquierdo');
  await drag(await at(79, pinY(15)), await col(3, 107));
  await drag(await at(-61, pinY(2)), await col(2, 107));
  await drag(await at(79, pinY(7)), await col(16, 247));
  await drag(await at(-61, pinY(15)), await col(14, 247));
  assert.equal((await wires()).length, 6);
  await page.keyboard.press('Escape');
  await shot('e7-varios-cables');
});

test('teclado: se completa sin ratón', async (t) => {
  const { page, waitText, done } = await open(t, 1440, 900);
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
  const at = () => page.$eval('#cursor-tapete', (e) => e.innerText);
  /** Pulsa la flecha hasta llegar al punto. */
  const reach = async (key, name) => { for (let i = 0; i < 40; i++) { if ((await at()).startsWith(name)) return; await press(key); } assert.fail(`no llegó a ${name}: ${await at()}`); };
  await page.focus('.part:nth-child(1)'); await press('Enter'); await reach('ArrowLeft', 'Columna 6, fila g'); await press('Enter');
  assert.equal(await done(), 1);
  await page.focus('.part:nth-child(2)'); await press('Enter'); await reach('ArrowDown', 'Columna 6, fila h'); await press('Enter');
  assert.equal(await done(), 2);
  await reach('ArrowRight', 'Columna 11, fila'); await reach('ArrowUp', 'Columna 11, fila f'); await press('Enter');
  await reach('ArrowLeft', 'Pin'); await reach('ArrowUp', 'Pin D23'); await press('Enter');
  assert.equal(await done(), 3);
  await reach('ArrowDown', 'GND de la derecha'); await press('Enter');
  await reach('ArrowRight', 'Columna'); await reach('ArrowRight', 'Columna 5'); await reach('ArrowDown', 'Columna 5, fila j'); await press('Enter');
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
});

test('móvil: rutas y lección con toques', async (t) => {
  const { page, shot, at, col, tile, button, waitText, settled, done } = await visit(t, 'rutas/esp32', 390, 844, true);
  await page.click('a[href="#/esp32-02"]');
  await waitText('LED en el GPIO 23');
  await button('Circuito');
  await settled();
  const tap = async (p) => page.touchscreen.tap(p.x, p.y);
  await tap(await tile(1)); await tap(await col(6, ROW.g));
  await tap(await tile(2)); await tap(await col(6, ROW.h));
  await tap(await at(...D23)); await tap(await col(11, ROW.f));
  await tap(await at(...GND2)); await tap(await col(5, ROW.j));
  assert.equal(await done(), 4);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!', 8000);
  await shot('e8-movil-circuito');
  await button('Serial');
  await waitText('LED apagado');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});

test('3D: se arma, se explica cada parte y funciona igual', async (t) => {
  const { page, shot, drag, tile, button, waitText, done } = await open(t, 1440, 900);
  await to3d(page, button);
  await drag(await tile(1), await on(page, 'bb.g6'));
  await drag(await tile(2), await on(page, 'bb.h6'));
  assert.equal(await done(), 2);
  await drag(await on(page, 'esp32.D23'), await on(page, 'bb.f11'));
  await drag(await on(page, 'esp32.GND2'), await on(page, 'bb.j5'));
  assert.equal(await done(), 4);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await page.mouse.move(5, 5);
  await shot('e20-3d-corriendo');
  await button('Detener');
  const parts = {
    'ESP32-WROOM-32': [9, 26, 130], 'Antena WiFi y Bluetooth': [9, 13, 45], 'Chip USB': [9, 16, 196], 'Botón EN': [-27, 23, 273], 'Botón BOOT': [45, 23, 273], 'Conector USB': [9, 24, 290],
    'LED rojo': [-27, 14, 193.5], 'LED azul': [43, 14, 193.5], 'ESP32 DevKit V1': [9, 10, 225],
    'Pin D22 (GPIO 22)': 'esp32.D22', 'Pin D34 (GPIO 34)': 'esp32.D34', 'Pin TX2': 'esp32.TX2', 'Pin VIN': 'esp32.VIN', 'GND (tierra)': 'esp32.GND1',
  };
  const wrong = [];
  for (const [name, p] of Object.entries(parts)) {
    const s = await on(page, p);
    await page.mouse.move(s.x, s.y, { steps: 3 });
    await card(page, name).catch(async () => wrong.push(`${name}: ${await page.evaluate(() => document.querySelector('.info-card')?.innerText)}`));
  }
  assert.deepEqual(wrong, []);
  await page.click('[aria-label="Mostrar nombres"]');
  await shot('e21-3d-nombres');
  await page.click('[aria-label="Mostrar nombres"]');
  await page.click('[aria-label="Girar a la izquierda"]'); await still(page); await page.click('[aria-label="Girar a la izquierda"]'); await still(page);
  await shot('e22-3d-girada');
});
});

// Aparte: mientras corre, el servidor falla para todos.
test('sin el simulador se avisa, y al volver a ejecutar funciona', async (t) => {
  t.after(() => breakRequests(null));
  breakRequests(/\.wasm/);
  const { page, errors, button, waitText } = await open(t, 1440, 900);
  await seed(page, READY);
  await button('Ejecutar');
  await waitText('no se pudo descargar el simulador del ESP32');
  breakRequests(null);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!', 8000);
  // Los 503 los provoca la prueba.
  errors.splice(0, errors.length, ...errors.filter((e) => !e.includes('503')));
});
