// Recorre el inicio y la biblioteca de componentes en Chrome. Uso: npm run test:e2e
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { PART_PAGES, ROUTES } from '../../packages/lessons/src/index.ts';
import { open, seed, stored, useBrowser } from './helpers.mjs';

useBrowser();
const progress = (more) => ({ version: 1, done: [], code: {}, found: {}, benches: {}, ...more });
const LED = { parts: [{ id: 'l', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' }], wires: [] };
const go = async (v, path) => { await v.page.evaluate((p) => { location.hash = `#/${p}`; }, path); await v.settled(); };
const focused = (page) => page.evaluate(() => `${document.activeElement.tagName} ${document.activeElement.innerText}`);
const cards = (page) => page.$$eval('.resume .lesson-card', (c) => c.map((x) => x.getAttribute('href')));
const visible = (page, sel) => page.$eval(sel, (e) => !!e.offsetParent);
/** Nada se sale de la pantalla a los lados. */
const fitsWidth = async (page, what) => { const [all, seen] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(all <= seen, `${what}: ${all} > ${seen}`); };

describe('inicio y componentes', { concurrency: 2 }, () => {
test('sin servidor de cuentas, la página no habla de clases ni pregunta por ellas', { skip: !!process.env.SITE }, async (t) => {
  const { page, waitText } = await open(t, '', 1440, 900);
  const asked = [];
  page.on('request', (r) => { if (r.url().includes('/api/')) asked.push(r.url()); });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.click('[aria-label="Ajustes"]');
  assert.doesNotMatch(await page.evaluate(() => document.body.innerText), /clase|cuenta/i);
  await page.evaluate(() => { location.hash = '#/clase'; });
  await waitText('Las clases llegan pronto');
  assert.deepEqual(asked, []);
  assert.equal(await page.evaluate(() => localStorage.getItem('learn-micro:clase')), null);
});

test('la primera vez: de la portada a la lección 01, y al volver sigue ahí', async (t) => {
  const v = await open(t, '', 1440, 900);
  const { page, shot, text, waitText } = v;
  assert.equal(await page.title(), 'Learn Micro · Arma circuitos sin quemar nada');
  assert.equal(await text('h1'), 'Arma circuitos sin quemar nada');
  assert.equal(await text('#seguir'), 'Empieza por aquí');
  assert.deepEqual(await cards(page), ['#/uno-02', '#/uno-03', '#/uno-04']);
  assert.match(await text('.resume-now'), /Lección 01[\s\S]*Conoce tu placa[\s\S]*Empezar/);
  await shot('i1-inicio');
  await page.click('.hero-actions .action');
  await page.waitForSelector('.app');
  assert.equal((await stored(page)).last, 'uno-01');
  await go(v, '');
  assert.equal(await text('#seguir'), 'Sigue donde quedaste');
  assert.match(await text('.resume-now'), /Conoce tu placa[\s\S]*Continuar/);
  assert.equal(await focused(page), 'H1 Arma circuitos sin quemar nada');
  // Cada placa lleva a su ruta.
  assert.deepEqual(await page.$$eval('.scene-board', (a) => a.map((x) => x.getAttribute('href'))), ROUTES.map((r) => `#/rutas/${r.id}`));
  await page.click('.scene-board:nth-of-type(3)');
  await waitText('Programa la placa con Python');
  assert.equal(await page.$eval('.site-nav [aria-current]', (a) => a.innerText), 'Rutas');
  assert.equal(await focused(page), 'H1 Rutas de lecciones');
});

test('retoma la última lección, en el paso que falta', async (t) => {
  const { page, shot, text } = await open(t, '', 1440, 900);
  await seed(page, progress({ done: ['uno-01'], last: 'uno-02', benches: { 'uno-02': LED } }));
  assert.match(await text('.resume-now'), /Arduino Uno · Lección 02[\s\S]*Paso 2 de 5\. Resistencia/);
  assert.match(await text('.route-head .saved'), /Arduino Uno: 1 de 8 completadas/);
  assert.deepEqual(await page.$$eval('.resume .state', (s) => s.map((x) => x.innerText)), ['Sugerida', 'Por hacer', 'Por hacer']);
  await shot('i2-sigue');
  // Con los progresos de antes, manda el último circuito.
  await seed(page, progress({ done: ['uno-01', 'esp32-05'], benches: { 'uno-02': LED, 'esp32-05': { parts: [], wires: [] } } }));
  assert.match(await text('.resume-now'), /ESP32 · Lección 06/);
  assert.deepEqual(await cards(page), ['#/esp32-01', '#/esp32-02', '#/esp32-03']);
  // Al final de una ruta sigue otra, y se dice cuál.
  await seed(page, progress({ done: ['robot-01', 'robot-02', 'robot-03', 'robot-04'], last: 'robot-05' }));
  assert.deepEqual(await cards(page), ['#/uno-01', '#/uno-02', '#/uno-03']);
  assert.deepEqual(await page.$$eval('.resume .lesson-card .chip', (c) => c.map((x) => x.innerText)), ['CH1', 'CH1', 'CH1']);
  await seed(page, progress({ done: ROUTES.flatMap((r) => r.lessons.map((_, i) => `${r.id}-0${i + 1}`)), last: 'robot-05' }));
  assert.equal(await text('#seguir'), '¡Lo terminaste todo!');
  assert.match(await text('.resume-now'), /25 lecciones completadas[\s\S]*Ver las rutas/);
  assert.deepEqual(await cards(page), []);
  // Un dato que no es una lección se descarta, y lo demás sigue.
  await seed(page, progress({ done: ['uno-01'], last: '<b>' }));
  assert.match(await text('.resume-now'), /Lección 02/);
});

test('componentes: buscar, ver la ficha y copiar el programa', async (t) => {
  const v = await open(t, 'componentes', 1440, 900);
  const { page, shot, text } = v;
  assert.equal(await page.title(), 'Componentes · Learn Micro');
  assert.equal((await page.$$('.part-card')).length, PART_PAGES.length);
  await page.click('a[href="#/componentes/hc-sr04"]');
  await v.settled();
  assert.equal(await page.title(), 'HC-SR04 · Componentes · Learn Micro');
  assert.equal(await text('#parte'), 'HC-SR04');
  assert.match(await focused(page), /^A HC-SR04/, 'el foco sigue en la lista');
  assert.deepEqual(await page.$$eval('.part-page tbody tr', (r) => r.map((x) => [...x.cells].slice(0, 2).map((c) => c.innerText).join(' '))), ['VCC 5V', 'TRIG D8', 'ECHO D7', 'GND GND']);
  assert.deepEqual(await page.$$eval('.plate .wire-tag', (g) => g.map((x) => x.textContent)), ['+ VCC', 'S1 · TRIG', 'S2 · ECHO', '− GND']);
  assert.match(await text('.sample pre'), /pulseIn\(ECHO, HIGH\)/);
  assert.deepEqual(await page.$$eval('.practice a', (a) => a.map((x) => x.getAttribute('href'))), ['#/uno-06', '#/esp32-05', '#/robot-01']);
  await shot('i3-hc-sr04');
  await page.browserContext().setPermission(new URL(page.url()).origin, { permission: { name: 'clipboard-write' }, state: 'granted' }, { permission: { name: 'clipboard-read' }, state: 'granted' });
  await v.button('Copiar');
  await v.waitText('Copiado');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^const int TRIG = 8;/);
  const found = () => page.$$eval('.part-card strong', (s) => s.map((x) => x.innerText));
  await page.type('.search input', 'BOTÓN');
  assert.deepEqual(await found(), ['Botón']);
  await page.$eval('.search input', (i) => i.select());
  await page.type('.search input', 'motor');
  assert.deepEqual(await found(), ['Servo SG90', 'L298N']);
  await page.type('.search input', 'xyz');
  await v.waitText('Ninguna parte se llama así');
  assert.equal(await text('#parte'), 'HC-SR04', 'la ficha no cambia al buscar');
  await page.click('.practice a');
  await page.waitForSelector('.app');
});

test('los nombres de las patas caben y no se montan, en cualquier ancho', async (t) => {
  const v = await open(t, 'componentes/led', 1440, 900);
  const { page } = v;
  for (const width of [1440, 700, 390, 320]) {
    await page.setViewport({ width, height: 900 });
    for (const p of PART_PAGES) {
      await go(v, `componentes/${p.slug}`);
      const { plate, tags } = await page.evaluate(() => {
        const box = (e) => { const { left, right } = e.getBoundingClientRect(); return { left, right }; };
        return { plate: box(document.querySelector('.plate')), tags: [...document.querySelectorAll('.plate .wire-tag')].map(box) };
      });
      assert.equal(tags.length, p.legs.filter((l) => l.role !== 'none').length, p.slug);
      tags.forEach((g, i) => {
        assert.ok(g.left >= plate.left && g.right <= plate.right, `${p.slug} a ${width}: el nombre ${i + 1} se sale`);
        if (i) assert.ok(g.left > tags[i - 1].right, `${p.slug} a ${width}: los nombres ${i} y ${i + 1} se montan`);
      });
      await fitsWidth(page, `${p.slug} a ${width}`);
    }
  }
});

test('nada se sale de la pantalla en ningún ancho', async (t) => {
  const v = await open(t, '', 320, 700);
  for (const width of [320, 640, 641, 800, 1000, 1001, 1240, 1366, 1920]) {
    await v.page.setViewport({ width, height: 768 });
    for (const path of ['', 'rutas', 'componentes', 'componentes/dht11']) { await go(v, path); await fitsWidth(v.page, `«${path}» a ${width}`); }
  }
});

test('en el celular: los enlaces van abajo, y la lista y la ficha se turnan', async (t) => {
  const v = await open(t, '', 390, 844, true);
  const { page, shot, text } = v;
  await seed(page, progress({ done: ['uno-01'], last: 'uno-02' }));
  await shot('i4-movil-inicio');
  assert.equal(await visible(page, '.scene'), false);
  assert.ok(await visible(page, '.home-routes'));
  const nav = await page.$eval('.site-nav', (n) => n.getBoundingClientRect().bottom);
  assert.equal(nav, 844);
  await page.tap('.site-nav a:nth-child(3)');
  await v.settled();
  assert.equal(await focused(page), 'H1 Componentes');
  assert.equal(await visible(page, '#parte'), false);
  await shot('i5-movil-lista');
  await page.tap('a[href="#/componentes/dht11"]');
  await v.settled();
  assert.deepEqual([await visible(page, '#parte'), await visible(page, '.part-list')], [true, false]);
  assert.equal(await focused(page), 'H2 DHT11');
  assert.equal(await page.evaluate(() => scrollY), 0);
  await shot('i6-movil-ficha');
  await page.tap('.to-list');
  await v.settled();
  assert.equal(await focused(page), 'H1 Componentes');
  // El último enlace no queda tapado por la barra de abajo.
  await go(v, 'componentes/hc-sr04');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await v.settled();
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.practice a')].at(-1).getBoundingClientRect().bottom < document.querySelector('.site-nav').getBoundingClientRect().top));
  assert.match(await text('.site-nav'), /Inicio[\s\S]*Rutas[\s\S]*Componentes/);
});
});
