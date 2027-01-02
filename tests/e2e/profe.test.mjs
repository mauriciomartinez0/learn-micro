// El panel del profesor, con el servidor de cuentas de verdad: ver la clase, ayudar, asignar y revisar.
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { expected, fill, useAula } from './aula.mjs';
import { open, useBrowser } from './helpers.mjs';
import { uno02, uno03 } from '../../packages/lessons/src/index.ts';

useBrowser();
const aula = useAula();
const bench = (lesson, without) => ({ parts: lesson.solution.parts.filter((p) => p.kind !== without), wires: lesson.solution.wires.map((w, i) => ({ ...w, tone: i })) });
const shown = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;
const join = async (clase, nick) => aula.store.whoIs(await aula.store.join(clase.code, nick, '7305')).id;
/** Abre el panel con la sesión del profesor puesta: entrar con Google se prueba en el servidor. */
async function panel(t, path = '', width = 1440, height = 900, touch = false) {
  const v = await open(t, '', width, height, touch);
  const { origin } = new URL(v.page.url());
  await v.page.setCookie({ name: 'aula_profe', value: aula.store.startSession({ kind: 'teacher', id: aula.teacher }), url: origin, httpOnly: true });
  const go = async (path) => { await v.page.goto(`${origin}/#/profe${path && `/${path}`}`, { waitUntil: 'networkidle0' }); };
  await go(path);
  const link = (name) => v.page.evaluate((n) => [...document.querySelectorAll('a')].find((a) => (a.getAttribute('aria-label') ?? a.innerText).trim() === n).click(), name);
  const pick = (label, value) => v.page.evaluate((l, v) => { const s = [...document.querySelectorAll('.select')].find((e) => e.firstChild.innerText.startsWith(l)).querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); }, label, value);
  return { ...v, go, link, pick };
}
/** Una clase con avances distintos. */
async function sample(name) {
  const clase = aula.newClass(name);
  const { saveWork } = aula.store;
  const ids = {};
  for (let i = 1; i <= 12; i++) {
    const id = ids[i] = await join(clase, `Estudiante ${i}`);
    saveWork(id, 'uno-01', { done: true, tries: { n: 1, errors: {} } });
    if (i % 3) saveWork(id, 'uno-02', { done: true, bench: bench(uno02), tries: { n: i % 4 + 1, errors: i % 2 ? { 'led-reversed': [1] } : {} } });
    if (i % 3 === 1) saveWork(id, 'uno-03', { bench: bench(uno03), tries: { n: 1, errors: {} } });
  }
  saveWork(ids[3], 'uno-02', { bench: bench(uno02, 'resistor'), code: 'void setup() {}\n// probando\nvoid loop() {}\n', tries: { n: 4, errors: { 'led-reversed': [1], 'led-no-resistor': [2, 3, 4] } } });
  saveWork(ids[9], 'uno-02', { bench: { parts: [], wires: [] }, tries: { n: 2, errors: { 'led-no-ground': [1] } } });
  return { clase, ids };
}

describe('profe', () => {
test('sin entrar se ve la puerta, y crear la primera clase da su código', async (t) => {
  const puerta = await open(t, 'profe/sin-permiso', 1440, 900);
  await puerta.waitText('no está en la lista de profes');
  assert.equal(await puerta.page.$eval('.door .btn', (e) => e.getAttribute('href')), '/api/aula/profe/google');
  await puerta.shot('profe-puerta');
  expected(puerta, /status of 401/);

  const v = await panel(t);
  const { page, button, waitText, text, shot, link } = v;
  await waitText('Crea tu primera clase');
  await shot('profe-vacio');
  await link('Crear clase');
  await waitText('Aparece aquí al guardar la clase.');
  await button('Guardar clase');
  await page.waitForSelector('.field[data-bad]');
  await page.type('#c-name', '10-Z'); await page.type('#c-seats', '99');
  await button('Guardar clase');
  await waitText('Los cupos van de 1 a 60');
  expected(v, /status of 400/);
  await fill2(page, '#c-seats', '30');
  await button('Guardar clase');
  await page.waitForSelector('.code-panel .big-code');
  const before = await text('.big-code');
  assert.match(before, /^[A-Z\d]{4}-[A-Z\d]{2}$/);
  await shot('profe-codigo');
  await button('Cambiar código');
  await page.waitForSelector('dialog[open]');
  await page.$$eval('dialog .btn', (b) => b.at(-1).click());
  await page.waitForFunction((b) => document.querySelector('.big-code').innerText !== b && !document.querySelector('dialog'), { polling: 200 }, before);
  await link('Abrir clase');
  await waitText('Aún no entra nadie');
  const [c] = aula.store.classes(aula.teacher).filter((c) => c.name === '10-Z');
  assert.equal(c.seats, 30);
  aula.store.removeClass(aula.teacher, c.id, '10-Z');
});

test('el resumen dice cómo va cada quien y quién necesita ayuda', async (t) => {
  const { clase, ids } = await sample('10-A');
  aula.store.assign(aula.teacher, clase.id, { lessons: ['uno-02'] });
  const v = await panel(t);
  const { page, waitText, text, shot, link, pick } = v;
  await waitText('1 necesita ayuda');
  await waitText('Asignada: 02 Haz que un LED parpadee');
  await shot('profe-clases');
  await link('Abrir 10-A');
  await page.waitForSelector('.grid');
  await shot('profe-resumen');
  const row = (n) => page.$$eval('.grid tbody tr', (r, n) => [...r[n].querySelectorAll('.mark-box')].map((m) => m.dataset.state).join(' '), n);
  assert.deepEqual(await page.$$eval('.grid tbody th', (h) => h.map((e) => e.innerText.trim()).slice(0, 3)), ['Estudiante 1', 'Estudiante 2', 'Estudiante 3'], 'el 2 va antes que el 10');
  assert.equal(await row(0), 'done done doing todo todo todo todo todo');
  assert.equal(await row(2), 'done stuck todo todo todo todo todo todo');
  assert.match(await text('.help-list'), /Estudiante 3\s+Lección 02 · LED sin resistencia · 4 intentos/);
  assert.match(await text('.bars'), /^LED al revés\s+5 estudiantes/);
  await pick('Ver', 'ayuda');
  assert.equal(await page.$$eval('.grid tbody tr', (r) => r.length), 1);
  await pick('Ruta', 'pico');
  await waitText('Nadie está en ese grupo.');
  await page.goto(`${page.url()}`);

  // Quien entra después aparece sin recargar: se pide de nuevo al volver a la clase.
  await link('Ver a Estudiante 3');
  await page.waitForSelector('.still');
  assert.equal(await page.$$eval('.still .danger-ring', (r) => r.length), 1, 'marca el LED sin resistencia');
  assert.match(await text('.look-code'), /probando/);
  assert.match(await text('.pupil-errors'), /LED sin resistencia\s+Intentos 2, 3 y 4[\s\S]*LED al revés\s+Intento 1, ya corregido/);
  await page.type('#f-note', 'Repasar por qué el LED necesita resistencia.');
  await shot('profe-estudiante');
  await v.button('Guardar nota');
  await waitText('Guardada');
  assert.match(aula.store.studentDetail(aula.teacher, ids[3]).note, /Repasar/);

  // Restablecer el PIN: el código temporal sirve para entrar.
  await v.button('Restablecer PIN');
  await page.waitForSelector('dialog[open]');
  await shot('profe-pin');
  await page.$$eval('dialog .btn', (b) => b.at(-1).click());
  await page.waitForSelector('dialog .big-code');
  const temporary = await text('dialog .big-code');
  await shot('profe-temporal');
  await v.button('Listo');
  await waitText('Falta que cree el nuevo.');
  const session = await aula.store.renew(clase.code, 'Estudiante 3', temporary, '8520');
  assert.equal(aula.store.whoIs(session).id, ids[3]);
});

test('asigna, el estudiante entrega y el profesor le responde', async (t) => {
  const clase = aula.newClass('10-E');
  const id = await join(clase, 'Luna');
  aula.store.saveWork(id, 'uno-02', { done: true, bench: bench(uno02), tries: { n: 2, errors: {} } });
  const v = await panel(t, `clase/${clase.id}/asignar`);
  const { page, button, waitText, text, shot, link } = v;
  await page.waitForSelector('.pick-list');
  await page.$$eval('.pick-list input', (i) => { i[2].click(); i[3].click(); });
  await page.$eval('#f-due', (e) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '2030-02-01'); e.dispatchEvent(new Event('input', { bubbles: true })); });
  await shot('profe-asignar');
  await button('Asignar 2 lecciones');
  await waitText('Listo: 2 lecciones para 10-E.');
  await waitText('Asignada · 1 feb');
  await link('Entregas');
  await waitText('No hay entregas por revisar');
  await shot('profe-entregas-vacio');

  // El estudiante ve lo asignado y entrega la que ya terminó.
  const luna = await open(t, '', 1440, 900);
  const { origin } = new URL(luna.page.url());
  await luna.page.evaluate((code) => { location.hash = `#/clase/${code}`; }, clase.code);
  await luna.page.waitForSelector('.join form');
  await luna.button('Ya tengo PIN');
  await fill(luna.page, 'nick', 'Luna'); await fill(luna.page, 'pin', '7305');
  await luna.button('Entrar a la clase');
  await luna.waitText('Arduino Uno 03: Semáforo con tres LED');
  assert.match(await luna.text('.tasks'), /Asignada · para el 1 feb/);
  await luna.shot('estudiante-asignadas');
  await luna.page.goto(`${origin}/#/uno-02`);
  await luna.waitText('Entrégala a tu profe');
  await luna.shot('estudiante-entregar');
  await luna.button('Entregar a mi profe');
  await luna.waitText('Tu profe todavía no la revisa');

  await v.go('');
  await waitText('1 entrega por revisar');
  await v.go(`clase/${clase.id}/entregas`);
  await page.waitForSelector('.rows');
  await shot('profe-entregas');
  await link('Revisar a Luna, 02 Haz que un LED parpadee');
  await waitText('El circuito es el de la lección');
  await shot('profe-revisar');
  await button('Pedir un cambio');
  await waitText('Escribe qué debe cambiar.');
  expected(v, /status of 400/);
  await page.type('.comment textarea', 'Prueba con 250 ms y cuéntame qué ves.');
  await button('Pedir un cambio');
  await waitText('No hay entregas por revisar');
  await button('Revisadas (1)');
  await waitText('Pediste un cambio');

  await luna.page.goto(`${origin}/#/`); await luna.page.reload({ waitUntil: 'networkidle0' });
  await luna.waitText('Tu profe pide un cambio');
  await luna.page.goto(`${origin}/#/uno-02`);
  await luna.waitText('Prueba con 250 ms y cuéntame qué ves.');
  await luna.shot('estudiante-cambio');
  await luna.button('Entregar otra vez');
  await luna.waitText('Tu profe todavía no la revisa');
});

test('los ajustes: exportar, quitar, archivar y borrar', async (t) => {
  const { clase } = await sample('11-B');
  await join(clase, '-Ana');
  const v = await panel(t, `clase/${clase.id}/ajustes`);
  const { page, button, waitText, text, shot, pick, link } = v;
  await waitText('Qué guardamos');
  await shot('profe-ajustes');
  await page.evaluate(() => { const real = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((t) => { window.csv = t; }); return real.call(URL, b); }; HTMLAnchorElement.prototype.click = function () { if (!this.download) this.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); else window.file = this.download; }; });
  await button('Exportar CSV');
  await page.waitForFunction(() => window.csv, { polling: 100 });
  const { csv, file } = await page.evaluate(() => ({ csv: window.csv, file: window.file }));
  assert.equal(file, 'avance-11-B.csv');
  const rows = csv.split('\r\n');
  assert.match(rows[0], /^\uFEFF?"Estudiante";"Última vez";"Arduino Uno 01";"Arduino Uno 01: intentos"/);
  assert.match(csv, /"'-Ana"/, 'un apodo no puede ser una fórmula');
  assert.match(rows.find((r) => r.startsWith('"Estudiante 3"')), /"Completada";"1";"Necesita ayuda";"4"/);

  await button('Elegir estudiante');
  await page.waitForSelector('dialog[open]');
  const id = aula.student(clase, 'Estudiante 12').id;
  await pick('Estudiante', String(id));
  await waitText('las entregas de Estudiante 12');
  await shot('profe-quitar');
  await button('Quitar y borrar');
  await waitText('12 estudiantes');
  assert.equal(aula.student(clase, 'Estudiante 12'), undefined);

  await button('Archivar');
  await page.waitForSelector('dialog[open]');
  await page.$$eval('dialog .btn', (b) => b.at(-1).click());
  await waitText('Reabrir la clase');
  await assert.rejects(join(clase, 'Nuevo'), /cerr|archiv|recibe/i);

  await button('Borrar datos');
  await page.waitForSelector('dialog[open]');
  assert.equal(await page.$$eval('dialog .btn', (b) => b.at(-1).disabled), true);
  await page.type('#f-typed', '11-B');
  await shot('profe-borrar');
  await page.$$eval('dialog .btn', (b) => b.at(-1).click());
  await page.waitForFunction(() => location.hash === '#/profe', { polling: 100 });
  assert.ok(!aula.store.classes(aula.teacher).some((c) => c.name === '11-B'));
  assert.ok(text && link);
});

test('en el celular y con tema oscuro, todo cabe', async (t) => {
  const { clase, ids } = await sample('10-C');
  aula.store.deliver(ids[1], 'uno-02');
  const v = await panel(t, `clase/${clase.id}`, 390, 844, true);
  const { page, shot } = v;
  await page.evaluate(() => localStorage.setItem('learn-micro:tema', 'oscuro')); await page.reload({ waitUntil: 'networkidle0' });
  const pages = { '': 'clases', [`clase/${clase.id}`]: 'resumen', [`clase/${clase.id}/codigo`]: 'codigo', [`clase/${clase.id}/estudiante/${ids[3]}`]: 'estudiante', [`clase/${clase.id}/asignar`]: 'asignar', [`clase/${clase.id}/entregas`]: 'entregas', [`clase/${clase.id}/entregas/${ids[1]}/uno-02`]: 'revisar', [`clase/${clase.id}/ajustes`]: 'ajustes' };
  for (const [path, name] of Object.entries(pages)) {
    await v.go(path);
    await page.waitForFunction(() => !document.querySelector('.loading') && document.querySelector('.profe main')?.childElementCount, { polling: 100 });
    await shot(`profe-movil-${name}`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nada se sale de la pantalla`);
  }
  // Sin conexión se dice, y lo que ya se ve no se borra.
  await v.go(`clase/${clase.id}`); await page.waitForSelector('.grid');
  aula.down = true;
  await v.go(`clase/${clase.id}/estudiante/${ids[2]}`);
  await v.waitText('Revisa tu conexión y vuelve a intentar.');
  aula.down = false;
  await v.button('Reintentar');
  await page.waitForSelector('.still');
  expected(v, /ERR_|Failed to load/);
});

test('si la sesión se cierra, vuelve a la puerta; y una clase ajena no se abre', async (t) => {
  const otro = aula.store.teacherFor({ sub: 'otro', email: 'otro@ejemplo.edu', name: 'Otro' });
  const ajena = aula.store.createClass(otro, 'Ajena');
  const v = await panel(t, `clase/${ajena.id}`);
  await v.waitText('Esa clase no existe');
  await v.page.click('[aria-label="Ajustes"]');
  await v.waitText('profe@ejemplo.edu');
  await v.button('Cerrar sesión');
  await v.waitText('Entrar como profe');
  await v.go(''); await v.page.reload({ waitUntil: 'networkidle0' });
  await v.waitText('Continuar con Google');
  expected(v, /status of 40[14]/);
});
});
async function fill2(page, sel, text) { await page.click(sel, { count: 3 }); await page.keyboard.press('Backspace'); await page.type(sel, text); }
