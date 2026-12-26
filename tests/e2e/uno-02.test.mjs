// Recorre la lección 02 en Chrome con ratón, dedo y teclado. Uso: npm run test:e2e
import { after, before, describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let server, browser, url;
before(async () => {
  server = await preview({ root: 'apps/web', logLevel: 'error', preview: { port: 0, host: '127.0.0.1' } });
  url = server.resolvedUrls.local[0];
  browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
});
after(async () => { await browser?.close(); await server?.close(); });

async function open(t, width, height, touch = false) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewport({ width, height, hasTouch: touch, isMobile: touch });
  await page.goto(url, { waitUntil: 'networkidle0' });
  t.after(async () => { await ctx.close(); assert.deepEqual(errors, []); });
  const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
  /** Coordenadas de pantalla de un punto del tapete. */
  const at = (x, y) => page.evaluate((x, y) => {
    const m = document.querySelector('.flat > svg > g').getScreenCTM();
    return { x: m.a * x + m.e, y: m.d * y + m.f };
  }, x, y);
  const col = (c, rowY) => at(233 + 14 * (c - 1), rowY);
  const drag = async (a, b) => { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); };
  const tile = async (n) => { const b = await (await page.$(`.part:nth-child(${n})`)).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const text = (sel) => page.$eval(sel, (e) => e.innerText);
  const button = (name) => page.evaluate((n) => [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.innerText.trim() === n).click(), name);
  const waitText = (s, timeout = 5000) => page.waitForFunction((s) => document.body.innerText.includes(s), { timeout }, s);
  const done = () => page.$$eval('.mark[data-done]', (m) => m.length);
  /** Espera a que el tapete se reajuste tras cambiar de tamaño. */
  const settled = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  return { page, errors, settled, shot, at, col, drag, tile, text, button, waitText, done };
}
// Cada prueba usa su propio perfil, así que pueden ir a la vez.
describe('lección 02', { concurrency: 3 }, () => {
const ROW = { e: 149, g: 205, h: 219, j: 247 };
const PIN13 = [340.6, 358];
const GND = [326.6, 358];

test('escritorio: error sin resistencia, corregirlo y terminar', async (t) => {
  const { page, shot, at, col, drag, tile, text, button, waitText, done } = await open(t, 1440, 900);
  await shot('1-inicio');
  await button('Comprobar');
  await waitText('Te falta el paso 1');
  await button('Muéstrame cómo');
  await shot('2-guia');
  await drag(await tile(1), await col(6, ROW.g));
  assert.equal(await done(), 1);
  // Directo, sin resistencia.
  await drag(await at(...PIN13), await col(6, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await button('Ejecutar');
  await waitText('Detenido por seguridad');
  await waitText('Falta una resistencia');
  assert.match(await text('.output'), /no arrancó/);
  await shot('3-sin-resistencia');
  // Corregir: quitar el cable amarillo, poner la resistencia y volver a cablear.
  const wire = await at(340.6, 340);
  await page.mouse.click(wire.x, wire.y);
  await button('Quitar');
  await drag(await tile(2), await col(6, ROW.h));
  await drag(await at(...PIN13), await col(11, ROW.j));
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await page.waitForFunction(() => document.querySelectorAll('.output p').length >= 4, { timeout: 6000 });
  const lines = (await text('.output')).split('\n').filter(Boolean).slice(0, 4);
  assert.deepEqual(lines.map((l) => l.replace(/\s+/g, ' ').trim()), ['00:00,0LED encendido', '00:01,0LED apagado', '00:02,0LED encendido', '00:03,0LED apagado'].map((l) => l));
  await page.waitForSelector('circle[r="52"]');
  await shot('4-corriendo');
  await button('Comprobar');
  await waitText('completada!');
  await waitText('1 de 8 completadas');
  assert.equal(await done(), 5);
  await shot('5-completada');
  // Quitar la resistencia con el programa corriendo corta la corriente; deshacer la devuelve.
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal(await done(), 4, 'el circuito se conserva al recargar');
  await waitText('1 de 8 completadas');
});

test('puentear la resistencia en marcha detiene la simulación; Ctrl+Z la recupera', async (t) => {
  const { page, shot, settled, at, col, drag, tile, button, waitText } = await open(t, 1366, 640);
  await button('Abrir cajón de partes');
  await settled();
  await drag(await tile(1), await col(6, ROW.g));
  await drag(await tile(2), await col(6, ROW.h));
  await button('Cerrar cajón de partes');
  await settled();
  await drag(await at(...PIN13), await col(11, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await button('Ejecutar');
  await waitText('Corriendo');
  await drag(await col(6, ROW.j), await col(11, 233));
  await waitText('Detenido por seguridad');
  await waitText('La corriente esquiva la resistencia');
  await shot('12-puente');
  await page.$eval('.flat > svg', (e) => e.focus());
  await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control');
  await waitText('Listo para ejecutar');
});

test('LED al revés: se avisa y Girar lo arregla', async (t) => {
  const { page, shot, at, col, drag, tile, button, waitText } = await open(t, 1366, 768);
  await drag(await tile(1), await col(6, ROW.g));
  const led = await at(296, 150);
  await page.mouse.click(led.x, led.y);
  await button('Girar');
  await drag(await tile(2), await col(6, ROW.h));
  await drag(await at(...PIN13), await col(11, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await button('Ejecutar');
  await waitText('El LED está al revés');
  await page.mouse.click(led.x, led.y);
  await shot('6-al-reves');
  await button('Girar');
  await waitText('¡Circuito correcto!');
});

test('móvil: se completa solo con toques', async (t) => {
  const { page, settled, shot, at, col, tile, button, waitText, done } = await open(t, 390, 844, true);
  await shot('7-movil-pasos');
  await button('Circuito');
  await settled();
  const tap = async (p) => page.touchscreen.tap(p.x, p.y);
  await tap(await tile(1)); await tap(await col(6, ROW.g));
  await tap(await tile(2)); await tap(await col(6, ROW.h));
  await tap(await at(...PIN13)); await tap(await col(11, ROW.j));
  await tap(await at(...GND)); await tap(await col(5, ROW.j));
  assert.equal(await done(), 4);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await shot('8-movil-circuito');
  await button('Pasos');
  await button('Comprobar');
  await waitText('completada!');
  await button('Serial');
  await shot('9-movil-serial');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});

test('teclado: se completa sin ratón', async (t) => {
  const { page, shot, waitText, done } = await open(t, 1440, 900);
  const press = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); };
  await page.focus('.part:nth-child(1)'); await press('Enter'); await press('Enter'); // g6
  assert.equal(await done(), 1);
  await page.focus('.part:nth-child(2)'); await press('Enter'); await press('ArrowDown'); await press('Enter'); // h6
  assert.equal(await done(), 2);
  const go = async (name) => page.waitForFunction((n) => document.querySelector('#cursor-tapete').innerText.startsWith(n), { timeout: 1000 }, name);
  await press('ArrowDown', 2); await press('ArrowRight', 5); await go('Columna 11, fila j'); await press('Enter');
  await press('ArrowDown'); await go('Pin'); await press('ArrowLeft', 8);
  const name = () => page.$eval('#cursor-tapete', (e) => e.innerText);
  for (let i = 0; i < 20 && !(await name()).startsWith('Pin 13'); i++) await press('ArrowRight');
  await go('Pin 13'); await press('Enter');
  assert.equal(await done(), 3);
  await press('ArrowLeft'); await go('Pin GND'); await press('Enter'); await press('ArrowUp');
  for (let i = 0; i < 6 && !(await name()).startsWith('Columna 5'); i++) await press('ArrowLeft');
  await go('Columna 5, fila j'); await shot('10-teclado'); await press('Enter');
  assert.equal(await done(), 4);
  await waitText('Listo para ejecutar');
});

test('tema oscuro y borrar progreso', async (t) => {
  const { page, shot, col, drag, tile, button, waitText, done } = await open(t, 1440, 900);
  await drag(await tile(1), await col(6, ROW.g));
  await page.click('[aria-label="Ajustes"]');
  await button('Claro');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'oscuro');
  await shot('11-oscuro');
  await button('Borrar progreso');
  await waitText('No se puede deshacer');
  await button('Sí, borrar');
  assert.equal(await done(), 0);
});

test('mover y girar piezas, doblar y reconectar cables', async (t) => {
  const { page, shot, at, col, drag, tile, button, waitText, done } = await open(t, 1440, 900);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('learn-micro')).benches['uno-02']);
  await drag(await tile(1), await col(6, ROW.g));
  // Una fila más abajo y dos columnas a la derecha de su sitio.
  await drag(await tile(2), await col(8, 191));
  assert.deepEqual([(await saved()).parts[1].a, (await saved()).parts[1].b], ['bb.f8', 'bb.f13']);
  await drag(await col(10.5, 191), await col(8.5, ROW.h));
  assert.deepEqual([(await saved()).parts[1].a, (await saved()).parts[1].b], ['bb.h6', 'bb.h11'], 'la resistencia se mueve arrastrándola');
  assert.equal(await done(), 2);
  await shot('13-resistencia-elegida');
  // Girar: la pata derecha cruza la ranura y queda en vertical; luego vuelve.
  await drag(await col(11, ROW.h), await col(6, 121));
  assert.equal((await saved()).parts[1].b, 'bb.c6');
  await shot('14-resistencia-girada');
  await drag(await col(6, 121), await col(11, ROW.h));
  assert.equal((await saved()).parts[1].b, 'bb.h11', 'la pata cae donde se suelta');
  assert.equal(await done(), 2);
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowDown'); await page.keyboard.up('Shift');
  assert.equal((await saved()).parts[1].a, 'bb.i6', 'Mayúsculas y flecha mueven la pieza');
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowUp'); await page.keyboard.up('Shift');
  // Cables: doblar, soltar en otro pin y enderezar.
  await drag(await at(...PIN13), await col(11, ROW.j));
  await drag(await at(...GND), await col(5, ROW.j));
  await drag(await at(373, 280), await at(440, 290));
  let signal = (await saved()).wires[0];
  assert.ok(signal.bends.length >= 2 && signal.bends.some((b) => Math.abs(b.x - 440) < 8), 'el cable se dobla donde se arrastra');
  assert.equal(await done(), 4, 'doblar no cambia la conexión');
  await shot('15-cable-doblado');
  const bend = signal.bends.find((b) => Math.abs(b.x - 440) < 8);
  await drag(await at(bend.x, bend.y), await at(470, 310));
  assert.ok((await saved()).wires[0].bends.some((b) => Math.abs(b.x - 470) < 8), 'un doblez se puede volver a mover');
  await drag(await at(...PIN13), await at(354.6, 358));
  assert.ok([(await saved()).wires[0].from, (await saved()).wires[0].to].includes('uno.12'), 'el extremo cambia de pin');
  assert.equal(await done(), 3);
  await drag(await at(354.6, 358), await at(...PIN13));
  await button('Enderezar');
  assert.equal((await saved()).wires[0].bends, undefined);
  await page.reload({ waitUntil: 'networkidle0' });
  await waitText('Listo para ejecutar');
});

/** Circuito correcto ya guardado, para no volver a armarlo en cada prueba. */
const READY = { version: 1, done: [], benches: { 'uno-02': {
  parts: [{ id: 'l', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' }, { id: 'r', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 }],
  wires: [{ id: 'w1', from: 'uno.13', to: 'bb.j11', tone: 0 }, { id: 'w2', from: 'uno.GND1', to: 'bb.j5', tone: 0 }],
} } };
const seed = async (page, progress) => { await page.evaluate((p) => localStorage.setItem('learn-micro', JSON.stringify(p)), progress); await page.reload({ waitUntil: 'networkidle0' }); };
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('learn-micro')));
/** Cambia el programa escribiendo en el editor, como lo haría un estudiante. */
const type = async (page, source) => {
  await page.waitForSelector('.cm-content');
  await page.click('.cm-content');
  await page.keyboard.down('Control'); await page.keyboard.press('a'); await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  await page.evaluate((s) => document.execCommand('insertText', false, s), source);
};
const BLINK = (body) => `void setup() {\n  pinMode(13, OUTPUT);\n  Serial.begin(9600);\n}\n\nvoid loop() {\n${body}\n}\n`;

test('editor: cambiar el código, compilarlo, ver errores y restaurar', async (t) => {
  const { page, shot, text, button, waitText } = await open(t, 1440, 900);
  await seed(page, READY);
  await type(page, BLINK('  digitalWrite(13, HIGH);\n  Serial.println("rapido")\n  delay(150);\n  digitalwrite(13, LOW);\n  delay(150);'));
  await button('Ejecutar');
  await waitText('Hay 2 errores en el código', 15000);
  await waitText('Falta un punto y coma');
  await shot('16-errores');
  assert.equal(await page.$$eval('.cm-lintRange-error', (e) => e.length > 0), true, 'el error se subraya');
  await button('Línea 8');
  await page.keyboard.press('End');
  await page.keyboard.type(';');
  await button('Línea 10');
  await page.keyboard.press('End');
  for (let i = 0; i < 'rite(13, LOW);'.length; i++) await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('W');
  assert.match((await stored(page)).code['uno-02'], /rapido"\);\n {2}delay\(150\);\n {2}digitalWrite\(13, LOW\)/);
  await button('Ejecutar');
  await waitText('rapido', 15000);
  await waitText('¡Circuito correcto!');
  await shot('17-codigo-propio');
  // Lo cambiado se conserva al recargar, y Restaurar se puede deshacer.
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.cm-content');
  assert.match(await text('.cm-content'), /rapido/);
  await button('Restaurar');
  assert.match(await text('.cm-content'), /LED encendido/);
  assert.deepEqual((await stored(page)).code, {});
  await page.focus('.cm-content');
  await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control');
  assert.match(await text('.cm-content'), /rapido/);
});

test('sin compilador: se avisa, no se pierde el código y la lección sigue', async (t) => {
  const { page, button, waitText, errors } = await open(t, 1440, 900);
  await seed(page, READY);
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().includes('/api/') ? r.abort() : r.continue()));
  await type(page, BLINK('  delay(5);'));
  await button('Ejecutar');
  await waitText('No pudimos conectar con el compilador');
  assert.match((await stored(page)).code['uno-02'], /delay\(5\)/);
  await button('Restaurar');
  await button('Ejecutar');
  await waitText('LED encendido');
  assert.ok(errors.splice(0).every((e) => /ERR_FAILED/.test(e)));
});

test('exportar, importar con confirmación y rechazar archivos malos', async (t) => {
  const { page, shot, button, waitText, done } = await open(t, 1440, 900);
  const dir = mkdtempSync(join(tmpdir(), 'lm-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, browserContextId: page.browserContext().id });
  const mine = { ...READY, done: ['uno-02'], code: { 'uno-02': BLINK('  delay(9);') } };
  await seed(page, mine);
  await page.click('[aria-label="Ajustes"]');
  await shot('18-ajustes');
  await button('Exportar');
  const file = join(dir, 'progreso-learn-micro.json');
  for (let i = 0; i < 50 && !existsSync(file); i++) await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), mine);

  const upload = async (path) => (await page.$('input[type=file]')).uploadFile(path);
  const bad = join(dir, 'tarea.json');
  const before = await stored(page);
  const evil = structuredClone(mine); evil.benches['uno-02'].wires[0].to = 'bb.zz99';
  for (const content of ['no es json', '[]', '{"version":2,"done":[],"benches":{}}', JSON.stringify(evil), JSON.stringify({ ...mine, code: { 'uno-02': 'x'.repeat(30000) } })]) {
    writeFileSync(bad, content);
    await upload(bad);
    await waitText('No pudimos leer ese archivo');
    await button('Cancelar');
    await page.waitForFunction(() => !document.querySelector('dialog'));
  }
  await shot('19-despues-de-cancelar');
  assert.deepEqual(await stored(page), before, 'lo que había no cambia');

  await seed(page, { version: 1, done: [], benches: {}, code: {} });
  assert.equal(await done(), 0);
  await upload(file);
  await waitText('¿Reemplazar tu progreso?');
  await waitText('1 lección completada');
  await shot('20-importar');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog'));
  assert.equal(await done(), 0, 'Escape no reemplaza nada');
  await upload(file);
  await waitText('¿Reemplazar tu progreso?');
  await button('Reemplazar');
  assert.deepEqual(await stored(page), mine);
  await page.waitForFunction(() => /delay\(9\)/.test(document.querySelector('.cm-content')?.innerText ?? ''));
  await waitText('Listo para ejecutar'); // importado, pero sin ejecutar
});

test('móvil: un error de código lleva a la pestaña Código', async (t) => {
  const { page, shot, button, waitText } = await open(t, 390, 844, true);
  await seed(page, { ...READY, code: { 'uno-02': BLINK('  dilay(5);') } });
  await button('Ejecutar');
  await waitText('«dilay» no existe', 15000);
  await shot('21-movil-error');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
});

/** Pasa a 3D y espera a que la cámara se quede quieta. */
const to3d = async (page, button) => { await button('3D'); await still(page); };
const still = (page) => page.waitForFunction(() => document.querySelector('.space')?.toScreen?.('uno.13'), { timeout: 20000 });
const on = (page, p) => page.evaluate((p) => document.querySelector('.space').toScreen(p), p);
const card = (page, text) => page.waitForFunction((t) => document.querySelector('.info-card')?.innerText.includes(t), { timeout: 5000 }, text);

test('3D: armar y completar la lección con el ratón', async (t) => {
  const { page, shot, drag, tile, button, waitText, done } = await open(t, 1440, 900);
  await to3d(page, button);
  await shot('30-3d-vacio');
  await drag(await tile(1), await on(page, 'bb.g6'));
  assert.equal(await done(), 1, 'el LED cae donde se suelta');
  await drag(await tile(2), await on(page, 'bb.h6'));
  assert.equal(await done(), 2);
  await drag(await on(page, 'uno.13'), await on(page, 'bb.j11'));
  await drag(await on(page, 'uno.GND1'), await on(page, 'bb.j5'));
  assert.equal(await done(), 4);
  await button('Ejecutar');
  await waitText('¡Circuito correcto!');
  await shot('31-3d-corriendo');
  await button('Comprobar');
  await waitText('¡Lección 02 completada!');
});

test('3D: al pasar el cursor se explica cada componente', async (t) => {
  const { page, shot, button, waitText } = await open(t, 1440, 900);
  await seed(page, READY);
  await to3d(page, button);
  const hover = async (p, dx = 0, dy = 0) => { const s = await on(page, p); await page.mouse.move(s.x + dx, s.y + dy, { steps: 3 }); };
  await hover('bb.c12'); await card(page, 'Los agujeros a-e de la columna 12 están unidos');
  await hover('uno.5V'); await card(page, 'Da 5 V todo el tiempo');
  await hover('uno.A0'); await card(page, 'Entrada analógica');
  const parts = {
    'Conector USB': [190, 81, 426], 'Conector de corriente': [215, 73, 596], ATmega328P: [440, 52, 540], Capacitores: [272, 51, 560], 'Conector ICSP': [539, 37, 505],
    'Regulador de voltaje': [214, 33, 526], 'Chip USB': [286, 30, 435], Cristal: [280, 41, 475], 'LED «L»': [340, 27, 401], 'LED «ON»': [510, 27, 431], 'Arduino Uno': [440, 23, 480],
    'Canal central': [236, 43, 164], 'LED rojo': [296, 95, 205], 'Resistencia de 220 Ω': [325, 61, 219],
  };
  for (const [name, p] of Object.entries(parts)) { await hover(p); await card(page, name).catch(async () => assert.fail(`${name}: ${await page.evaluate(() => document.querySelector('.info-card')?.innerText)}`)); }
  await page.click('[aria-label="Mostrar nombres"]');
  assert.ok((await page.$$('.names span')).length >= 10);
  await page.click('[aria-label="Mostrar nombres"]');
  // La vista elegida se recuerda.
  await page.reload({ waitUntil: 'networkidle0' });
  await still(page);
  await button('2D');
  await page.waitForSelector('.flat > svg');
  await waitText('Listo para ejecutar');
  await shot('32-vuelta-a-2d');
});

test('3D: girar, acercar, doblar un cable y deshacer', async (t) => {
  const { page, shot, drag, button } = await open(t, 1440, 900);
  await seed(page, READY);
  await to3d(page, button);
  const before = await on(page, 'uno.13');
  await drag({ x: 340, y: 740 }, { x: 440, y: 700 });
  assert.notDeepEqual(await on(page, 'uno.13'), before, 'arrastrar el fondo gira la vista');
  await page.click('[aria-label="Acercar"]'); await still(page);
  const far = await on(page, 'uno.A0');
  await page.mouse.move(far.x, far.y);
  await page.mouse.wheel({ deltaY: -300 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const near = await on(page, 'uno.A0');
  assert.ok(Math.hypot(near.x - far.x, near.y - far.y) < 25, 'la rueda acerca hacia el cursor');
  await page.click('[aria-label="Restablecer la vista"]'); await still(page);
  const home = await on(page, 'uno.13');
  assert.ok(Math.hypot(home.x - before.x, home.y - before.y) < 1, 'vuelve a la vista inicial');
  // El arco del cable amarillo está encima del punto medio entre sus extremos.
  const [a, z] = [home, await on(page, 'bb.j11')];
  const find = async () => {
    for (let dy = 0; dy < 130; dy += 5) for (const dx of [0, -8, 8]) {
      const p = { x: (a.x + z.x) / 2 + dx, y: (a.y + z.y) / 2 - dy };
      await page.mouse.move(p.x, p.y);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      if (await page.evaluate(() => document.querySelector('.info-card strong')?.innerText === 'Cable de señal')) return p;
    }
    assert.fail('no se encuentra el cable');
  };
  const p = await find();
  await drag(p, { x: p.x + 90, y: p.y + 10 });
  const wire = async () => (await stored(page)).benches['uno-02'].wires[0];
  assert.equal((await wire()).bends.length, 1);
  await shot('33-3d-cable-doblado');
  await button('Enderezar');
  assert.equal((await wire()).bends, undefined);
  await page.keyboard.down('Control'); await page.focus('.space'); await page.keyboard.press('z'); await page.keyboard.up('Control');
  assert.equal((await wire()).bends.length, 1, 'Ctrl+Z recupera el doblez');
});

test('3D: teclado y aviso de peligro', async (t) => {
  const { page, shot, button, waitText } = await open(t, 1440, 900);
  const direct = structuredClone(READY);
  direct.benches['uno-02'].parts.pop();
  direct.benches['uno-02'].wires[0].to = 'bb.j6';
  await seed(page, direct);
  await to3d(page, button);
  await button('Ejecutar');
  await waitText('Falta una resistencia');
  await shot('34-3d-peligro');
  await page.focus('.space');
  await page.keyboard.press('ArrowRight');
  await card(page, 'Columna 7, fila g');
  await page.keyboard.press('q'); await still(page); await page.keyboard.press('q'); await still(page);
  await shot('35-3d-teclado');
  // Con el programa en marcha, el botón RESET de la placa lo reinicia.
  await seed(page, READY);
  await still(page);
  await page.click('[aria-label="Girar a la derecha"]'); await page.click('[aria-label="Girar a la derecha"]'); await still(page);
  await button('Ejecutar');
  await waitText('LED apagado');
  const reset = await on(page, [213, 46, 366]);
  await page.mouse.click(reset.x, reset.y);
  await page.waitForFunction(() => !document.querySelector('.output').innerText.includes('LED apagado'), { timeout: 900 });
  await waitText('Corriendo');
});

test('3D en móvil: un toque explica la pieza', async (t) => {
  const { page, shot, tile, button, done } = await open(t, 390, 844, true);
  await button('Circuito');
  await to3d(page, button);
  const led = await tile(1);
  await page.touchscreen.tap(led.x, led.y);
  const hole = await on(page, 'bb.g6');
  await page.touchscreen.tap(hole.x, hole.y);
  assert.equal(await done(), 1);
  // El chip queda entre las dos regletas.
  const [a, z] = [await on(page, 'uno.12'), await on(page, 'uno.A1')];
  await page.touchscreen.tap(a.x + (z.x - a.x) * 0.72, a.y + (z.y - a.y) * 0.72);
  await card(page, 'cerebro de la placa');
  await new Promise((r) => setTimeout(r, 300));
  await card(page, 'cerebro de la placa'); // sigue ahí al levantar el dedo
  await shot('36-3d-movil');
});
});
