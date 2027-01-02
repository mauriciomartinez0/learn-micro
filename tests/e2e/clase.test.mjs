// Unirse a una clase y guardar el avance en la cuenta, con el servidor de cuentas de verdad.
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { expected, enter, fill, useAula } from './aula.mjs';
import { open, seed, seeded, stored, useBrowser } from './helpers.mjs';
import { uno02 } from '../../packages/lessons/src/index.ts';

useBrowser();
const aula = useAula();
const until = async (what, f) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 100)); } assert.fail(`no pasó: ${what}`); };
const ready = seeded(uno02);
const shown = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;

describe('clase', () => {
test('se une, su avance llega a la cuenta y lo encuentra en otro computador', async (t) => {
  const clase = aula.newClass('10-A');
  const v = await open(t, '', 1440, 900);
  const { page, button, waitText, text, shot } = v;
  await shot('inicio-clase');
  await page.click('.class-strip a');
  await page.waitForSelector('.join form');
  await shot('unirme-escritorio');
  // Sin llenar nada, dice qué falta y deja ahí el cursor.
  await button('Entrar a la clase');
  await waitText('Escribe el código que te dio tu profe.');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'f-code');
  await enter(v, 'Primera vez', { code: 'zzzzzz', nick: 'Estudiante 01', pin: '7305' });
  await waitText('No encontramos una clase con ese código');
  await fill(page, 'code', `${clase.code.slice(0, 4).toLowerCase()}-${clase.code.slice(4)}`);
  await fill(page, 'pin', '1234');
  await button('Entrar a la clase');
  await waitText('Ese PIN es muy fácil de adivinar');
  await fill(page, 'pin', '7305');
  await button('Entrar a la clase');
  await waitText('10-A · Estudiante 01');
  assert.match(await text('.saved'), /se guarda en tu cuenta de 10-A/);
  await shot('inicio-dentro');
  expected(v, /status of 40[04]/);

  // Lo que hace en una lección llega solo, con sus intentos y sus errores.
  await page.goto(`${page.url().split('#')[0]}#/uno-02`);
  const led = uno02.solution.parts.find((p) => p.kind === 'led');
  await page.waitForSelector('.part');
  const { at, drag, tile } = v;
  await drag(await tile(1), await at(...await spotOf(led.anode)));
  await button('Ejecutar');
  await until('el circuito llegó', () => aula.student(clase, 'Estudiante 01')?.work[0]?.bench?.parts.length === 1);
  await until('el intento llegó', () => aula.student(clase, 'Estudiante 01').work[0].tries?.n === 1);
  assert.deepEqual(await stored(page), { version: 1, done: [], benches: {}, code: {}, found: {} }, 'el avance de este navegador no se toca');

  const casa = await open(t, 'clase', 390, 844, true);
  await enter(casa, 'Ya tengo PIN', { code: clase.code, nick: 'estudiante 01', pin: '7305' });
  await casa.waitText('10-A · Estudiante 01');
  await casa.shot('inicio-dentro-movil');
  await casa.page.goto(`${page.url().split('#')[0]}#/uno-02`);
  await casa.page.waitForFunction(() => document.querySelectorAll('.flat [data-part], .flat .piece').length > 0 || document.querySelector('.flat svg'));
  await until('el circuito está', async () => (await casa.page.evaluate(() => JSON.parse(localStorage.getItem('learn-micro:clase'))?.kept))?.[aula.student(clase, 'Estudiante 01').id]?.progress.benches['uno-02'].parts.length === 1);
});

test('las pantallas de unirse en el celular', async (t) => {
  const clase = aula.newClass('10-M');
  const v = await open(t, `clase/${clase.code}`, 390, 844, true);
  const { page, button, waitText, shot } = v;
  assert.equal(await page.$eval('#f-code', (e) => e.value), shown(clase.code), 'el enlace trae el código');
  await shot('unirme-primera');
  await enter(v, 'Ya tengo PIN', { code: clase.code, nick: 'Luna', pin: '7305' });
  await waitText('No encontramos ese apodo');
  await button('Primera vez');
  await fill(page, 'nick', 'Luna'); await fill(page, 'pin', '7305');
  await shot('unirme-lleno');
  await button('Entrar a la clase');
  await waitText('10-M · Luna');
  // Salir deja el navegador como estaba.
  await button('Salir de mi cuenta');
  await waitText('¿Tu profe te dio un código?');
  await until('avisó al servidor', () => aula.calls.includes('POST salir'));

  await page.click('.class-strip a');
  await page.waitForSelector('.join form');
  for (let i = 0; i < 3; i++) { await enter(v, 'Ya tengo PIN', { code: clase.code, nick: 'Luna', pin: '1111' }); await waitText('Ese no es tu PIN.'); await page.waitForFunction(() => document.querySelector('#f-pin').value === ''); }
  await shot('unirme-pin-malo');
  await enter(v, 'Ya tengo PIN', { code: clase.code, nick: 'Luna', pin: '1111' });
  await page.waitForFunction(() => /^Espera \d+ s$/.test(document.querySelector('button.action').innerText));
  assert.ok(await page.$eval('button.action', (b) => b.disabled));
  await shot('unirme-espera');

  // El profesor lo restablece: entra con el código temporal y otro PIN.
  const { code } = aula.store.resetPin(aula.teacher, aula.student(clase, 'Luna').id);
  await page.reload({ waitUntil: 'networkidle0' });
  await enter(v, 'Ya tengo PIN', { code: clase.code, nick: 'Luna', pin: '7305' });
  await waitText('Tu profe restableció tu PIN.');
  await shot('unirme-renovar');
  await fill(page, 'temporary', 'abcdef'); await fill(page, 'pin', '8206');
  await button('Entrar a la clase');
  await waitText('Ese código temporal no sirve');
  await fill(page, 'temporary', code.toLowerCase());
  await button('Entrar a la clase');
  await waitText('10-M · Luna');
  expected(v, /status of 4(0[149]|29)/);
});

test('el avance que ya estaba se ofrece, y solo pasa si es suyo', async (t) => {
  const clase = aula.newClass('10-B');
  const v = await open(t, '', 390, 844, true);
  const { page, button, waitText, shot } = v;
  await seed(page, { ...ready, done: ['uno-01'] });
  const before = await stored(page);
  await page.click('.class-strip a');
  await page.waitForSelector('.join form');
  await enter(v, 'Primera vez', { code: clase.code, nick: 'Leo', pin: '7305' });
  await waitText('¿Este avance es tuyo?');
  await shot('es-tuyo');
  await button('No es mío');
  await waitText('10-B · Leo');
  await new Promise((r) => setTimeout(r, 1500));
  assert.deepEqual(aula.student(clase, 'Leo').work, [], 'lo ajeno no se sube');
  await button('Salir de mi cuenta');
  await waitText('¿Tu profe te dio un código?');
  // A la misma persona no se le vuelve a preguntar; a otra, sí.
  await page.click('.class-strip a');
  await page.waitForSelector('.join form');
  await enter(v, 'Ya tengo PIN', { code: clase.code, nick: 'Leo', pin: '7305' });
  await waitText('10-B · Leo');
  await button('Salir de mi cuenta');
  await waitText('¿Tu profe te dio un código?');
  await page.click('.class-strip a');
  await page.waitForSelector('.join form');
  await enter(v, 'Primera vez', { code: clase.code, nick: 'Mar', pin: '7305' });
  await waitText('¿Este avance es tuyo?');
  await button('Sí, pasarlo a mi cuenta');
  await waitText('10-B · Mar');
  await until('llegó todo', () => aula.student(clase, 'Mar').work.length === 2);
  const work = Object.fromEntries(aula.student(clase, 'Mar').work.map((w) => [w.lesson, w]));
  assert.deepEqual([work['uno-01'].done, work['uno-02'].done, work['uno-02'].bench], [true, false, ready.benches['uno-02']]);
  assert.deepEqual(await stored(page), before, 'el del navegador queda igual');
});

test('sin conexión y con la sesión cerrada no se pierde nada', async (t) => {
  const clase = aula.newClass('10-C');
  const v = await open(t, 'clase', 1440, 900);
  const { page, button, waitText, text, shot } = v;
  await enter(v, 'Primera vez', { code: clase.code, nick: 'Sol', pin: '7305' });
  await waitText('10-C · Sol');
  const base = page.url().split('#')[0];
  const place = async (n) => { const led = uno02.solution.parts.find((p) => p.kind === 'led'); await v.drag(await v.tile(n), await v.at(...await spotOf(led.anode))); };
  await page.goto(`${base}#/uno-02`);
  await page.waitForSelector('.part');
  aula.down = true;
  await place(1);
  await page.click('[aria-label="Ajustes"]');
  await waitText('Sin guardar', 8000);
  await shot('ajustes-sin-guardar');
  // Se recarga sin conexión: sigue dentro y con su circuito.
  await page.reload({ waitUntil: 'networkidle0' });
  aula.down = false;
  await until('se guardó al volver', () => aula.student(clase, 'Sol').work[0]?.bench.parts.length === 1);
  expected(v, /ERR_|Failed to load/);

  // La sesión vence a mitad de una lección: avisa, y al entrar otra vez se guarda lo que hizo.
  await page.click('[aria-label="Ajustes"]');
  await waitText('Guardado');
  await page.keyboard.press('Escape');
  aula.skip(13 * 3600);
  await button('Ejecutar');
  await waitText('Tu sesión se cerró.', 8000);
  await shot('sesion-cerrada');
  assert.equal(aula.student(clase, 'Sol').work[0].tries, undefined);
  await page.click('.session-notice a');
  await page.waitForSelector('.join form');
  assert.deepEqual(await page.$$eval('#f-code, #f-nick', (e) => e.map((x) => x.value)), [shown(clase.code), 'Sol'], 'solo falta el PIN');
  await fill(page, 'pin', '7305');
  await button('Entrar a la clase');
  await waitText('10-C · Sol');
  await until('el intento llegó', () => aula.student(clase, 'Sol').work[0].tries?.n === 1);

  // Si vence sin nada pendiente, su avance no se queda a la vista de quien use después el computador.
  aula.skip(13 * 3600);
  await page.goto(`${base}#/`); await page.reload({ waitUntil: 'networkidle0' });
  await waitText('Se cerró tu sesión en 10-C');
  await shot('inicio-cerrada');
  assert.match(await text('.saved'), /Arduino Uno: 0 de 8 completadas · se guarda en este navegador/);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('learn-micro:clase')).kept), {});
  await button('No soy yo');
  await waitText('¿Tu profe te dio un código?');
  expected(v, /status of 401/);
});

test('dos pestañas: si entra otra persona, la de antes se pone al día', async (t) => {
  const clase = aula.newClass('10-D');
  const v = await open(t, 'clase', 1440, 900);
  const { page, waitText, button } = v;
  await enter(v, 'Primera vez', { code: clase.code, nick: 'Ana', pin: '7305' });
  await waitText('10-D · Ana');
  const other = await page.browserContext().newPage();
  await other.goto(page.url(), { waitUntil: 'networkidle0' });
  const see = (p, s) => p.waitForFunction((s) => document.body.innerText.includes(s), { timeout: 8000, polling: 200 }, s); // en segundo plano no hay cuadros que esperar
  await see(other, '10-D · Ana');
  await page.bringToFront();
  await button('Salir de mi cuenta');
  await waitText('¿Tu profe te dio un código?');
  await see(other, '¿Tu profe te dio un código?');
  await page.click('.class-strip a');
  await page.waitForSelector('.join form');
  await enter(v, 'Primera vez', { code: clase.code, nick: 'Beto', pin: '7305' });
  await see(other, '10-D · Beto');
});
});

/** Coordenadas del tapete de un punto del protoboard. */
async function spotOf(point) { const { spot } = await import('../../apps/web/src/bench/points.ts'); const s = spot(point); return [s.x, s.y]; }
