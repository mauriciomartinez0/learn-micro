// El servidor de cuentas, por fuera: se le habla como lo haría la página. Uso: npm test
import { after, describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp, type Options } from './app.ts';
import { openDb } from './db.ts';
import { nickProblem } from './names.ts';
import { isEasy, newCode, readCode, waitFor } from './secrets.ts';
import { createStore } from './store.ts';

const PEPPER = 'solo-para-pruebas-'.repeat(3);
const closing: (() => void)[] = [];
after(() => closing.forEach((f) => f()));

/** Un servidor con su base en memoria y un reloj que se puede adelantar. */
async function start(options: Partial<Options> & { path?: string } = {}) {
  let ahead = 0;
  const db = openDb(options.path ?? ':memory:');
  const store = createStore(db, PEPPER, () => Date.now() + ahead);
  const server = createApp({ store, ...options });
  await new Promise<void>((go) => server.listen(0, '127.0.0.1', go));
  closing.push(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/aula/`;
  /** Un navegador: recuerda sus cookies y quién entró. */
  const browser = (token?: string) => {
    const jar = new Map(token ? [['aula_profe', token]] : []);
    let me: number | undefined;
    return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
      if (method === 'PUT') body = { me, ...(body as object) };
      const res = await fetch(base + path, { method, headers: { ...(method === 'GET' ? {} : { 'content-type': 'application/json' }), cookie: [...jar].map((c) => c.join('=')).join('; '), ...headers }, body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body ?? {}) });
      const set = res.headers.get('set-cookie');
      if (set) { const [name, value] = set.split(';')[0].split('='); if (value) jar.set(name, value); else jar.delete(name); }
      const data = await res.json() as any;
      if (data.kind === 'student') me = data.id;
      return { status: res.status, data, set, res };
    };
  };
  const teacher = (email = 'profe@ejemplo.edu') => browser(store.startSession({ kind: 'teacher', id: store.teacherFor({ sub: email, email, name: 'Ana' }) }));
  const profe = teacher();
  const { data: clase } = await profe('POST', 'clases', { name: '10-A' });
  return { db, store, base, browser, teacher, profe, clase, wait: (seconds: number) => { ahead += seconds * 1000; } };
}
const LED = { parts: [{ id: 'led', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' }], wires: [] };

describe('cuentas', () => {
test('un estudiante se une, guarda su avance y lo encuentra en otro computador', async () => {
  const { browser, clase, profe } = await start();
  const ana = browser();
  assert.deepEqual((await ana('POST', 'clase', { code: clase.code })).data, { name: '10-A', open: true });
  const typed = ` ${clase.code.slice(0, 3).toLowerCase()}-${clase.code.slice(3)}`;
  const joined = await ana('POST', 'unirme', { code: typed, nick: '  Ana   L. ', pin: '2580' });
  assert.equal(joined.status, 200);
  assert.match(joined.set!, /HttpOnly; SameSite=Lax/);
  assert.deepEqual(joined.data, { kind: 'student', id: 1, nick: 'Ana L.', class: '10-A', code: clase.code, work: [], assigned: [], deliveries: [] });
  assert.deepEqual((await ana('GET', 'yo')).data, joined.data);
  assert.equal((await ana('PUT', 'avance/uno-02', { bench: LED, code: 'void setup() {}' })).status, 200);
  await ana('PUT', 'avance/uno-02', { done: true });
  await ana('PUT', 'avance/uno-01', { found: ['usb', 'chip'], tries: { n: 2, errors: { 'led-reversed': [1] } } });
  // Otro computador, con el apodo escrito de otra forma.
  const casa = browser();
  const { work } = (await casa('POST', 'entrar', { code: clase.code, nick: 'ANA L.', pin: '2580' })).data;
  const led = work.find((w: any) => w.lesson === 'uno-02');
  assert.deepEqual([led.done, led.bench, led.code], [true, LED, 'void setup() {}']);
  assert.deepEqual(work.find((w: any) => w.lesson === 'uno-01').tries, { n: 2, errors: { 'led-reversed': [1] } });
  // Quitar el código no desarma el circuito ni destermina la lección.
  await casa('PUT', 'avance/uno-02', { code: null, done: false });
  const again = (await casa('GET', 'yo')).data.work.find((w: any) => w.lesson === 'uno-02');
  assert.deepEqual([again.done, again.bench, again.code], [true, LED, undefined]);
  const { students } = (await profe('GET', `clases/${clase.id}`)).data;
  assert.deepEqual([students[0].nick, students[0].work], ['Ana L.', [{ lesson: 'uno-01', done: false, tries: { n: 2, errors: { 'led-reversed': [1] } } }, { lesson: 'uno-02', done: true }]]);
  await casa('POST', 'salir');
  assert.equal((await casa('GET', 'yo')).status, 401);
  assert.equal((await ana('GET', 'yo')).status, 200, 'salir en un computador no cierra el otro');
});

test('apodos repetidos, PIN fáciles, clase cerrada y código equivocado', async () => {
  const { browser, clase, profe } = await start();
  const join = (nick: string, pin = '2580', code = clase.code) => browser()('POST', 'unirme', { code, nick, pin });
  assert.equal((await join('José')).status, 200);
  const taken = await join('jose');
  assert.deepEqual([taken.status, taken.data.reason], [409, 'apodo']);
  for (const pin of ['1234', '0000', '9876', '123', '12345', 'abcd']) assert.equal((await join('Luz', pin)).data.reason, 'pin', pin);
  assert.equal((await join('Luz', '2580', newCode())).data.reason, 'codigo');
  assert.equal((await join('07')).status, 200, 'el número de lista sirve de apodo');
  for (const nick of ['123', '1032456789', 'L', 'ana@correo.com']) assert.equal((await join(nick)).data.reason, 'apodo', nick);
  await profe('PATCH', `clases/${clase.id}`, { open: false });
  assert.equal((await join('Luz')).data.reason, 'cerrada');
  assert.equal((await browser()('POST', 'entrar', { code: clase.code, nick: 'José', pin: '2580' })).status, 200, 'quien ya estaba sí entra');
  // Dos a la vez con el mismo apodo: solo uno se queda con él.
  await profe('PATCH', `clases/${clase.id}`, { open: true });
  assert.deepEqual((await Promise.all([join('Leo'), join('Leo')])).map((r) => r.status).sort(), [200, 409]);
});

test('fallar el PIN hace esperar cada vez más, sin bloquear del todo', async () => {
  const { browser, clase, wait } = await start();
  await browser()('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' });
  const enter = (pin: string) => browser()('POST', 'entrar', { code: clase.code, nick: 'Ana', pin });
  for (let i = 0; i < 3; i++) assert.deepEqual([(await enter('1111')).status], [401]);
  const fourth = await enter('1111');
  assert.deepEqual([fourth.status, fourth.data.wait], [401, 30]);
  const held = await enter('2580');
  assert.equal(held.status, 429, 'ni el PIN correcto entra durante la espera');
  assert.ok(held.data.wait > 25 && held.data.wait <= 30);
  wait(31);
  assert.equal((await enter('1111')).data.wait, 60);
  wait(61);
  assert.equal((await enter('2580')).status, 200);
  assert.equal((await enter('1111')).data.wait, 0, 'al acertar, la cuenta vuelve a cero');
});

test('muchos intentos a la vez no esquivan la espera', async () => {
  const { browser, clase, db } = await start();
  await browser()('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' });
  const all = await Promise.all(Array.from({ length: 25 }, (_, i) => browser()('POST', 'entrar', { code: clase.code, nick: 'Ana', pin: String(3000 + i) })));
  assert.equal(all.filter((r) => r.status === 401).length, 4, 'solo cuatro llegaron a probar un PIN');
  assert.equal((db.prepare('SELECT fails FROM students').get() as any).fails, 4);
});

test('el profesor restablece un PIN con un código de un solo uso', async () => {
  const { browser, clase, profe, wait } = await start();
  const ana = browser();
  await ana('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' });
  const { id } = (await profe('GET', `clases/${clase.id}`)).data.students[0];
  const { data: temporary } = await profe('POST', `estudiantes/${id}/pin`);
  assert.equal((await ana('GET', 'yo')).status, 401, 'las sesiones abiertas se cierran');
  const who = { code: clase.code, nick: 'Ana' };
  assert.equal((await ana('POST', 'entrar', { ...who, pin: '2580' })).data.reason, 'restablecer', 'el PIN viejo ya no sirve');
  assert.equal((await ana('POST', 'renovar', { ...who, temporary: newCode(), pin: '8520' })).data.reason, 'temporal');
  // Dos personas con el mismo código: solo una lo gasta.
  const both = await Promise.all(['8520', '7410'].map((pin) => browser()('POST', 'renovar', { ...who, temporary: temporary.code.toLowerCase(), pin })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 401]);
  const { data: late } = await profe('POST', `estudiantes/${id}/pin`);
  wait(25 * 3600);
  assert.equal((await browser()('POST', 'renovar', { ...who, temporary: late.code, pin: '8520' })).data.reason, 'temporal', 'vence en un día');
});

test('cada quien ve solo lo suyo', async () => {
  const { browser, teacher, clase, profe } = await start();
  const ana = browser();
  await ana('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' });
  const { id } = (await profe('GET', `clases/${clase.id}`)).data.students[0];
  const other = teacher('otro@ejemplo.edu');
  const reserved: [string, string][] = [['GET', `clases/${clase.id}`], ['PATCH', `clases/${clase.id}`], ['DELETE', `clases/${clase.id}`], ['GET', `estudiantes/${id}`], ['DELETE', `estudiantes/${id}`], ['POST', `estudiantes/${id}/pin`],
    ['PATCH', `estudiantes/${id}`], ['PUT', `clases/${clase.id}/asignadas`], ['DELETE', `clases/${clase.id}/asignadas/uno-02`], ['GET', `clases/${clase.id}/entregas`], ['GET', `estudiantes/${id}/entregas/uno-02`], ['PATCH', `estudiantes/${id}/entregas/uno-02`]];
  for (const [method, path] of reserved) {
    assert.equal((await browser()(method, path, { name: '10-A' })).status, 401, `${method} ${path} sin sesión`);
    assert.equal((await ana(method, path, { name: '10-A' })).status, 401, `${method} ${path} como estudiante`);
    assert.equal((await other(method, path, { name: '10-A' })).status, 404, `${method} ${path} como otro profesor`);
  }
  assert.deepEqual((await other('GET', 'clases')).data, []);
  assert.equal((await ana('GET', 'clases')).status, 401);
  for (const path of ['avance/uno-02', 'entregas/uno-02']) assert.equal((await profe('PUT', path, { done: true })).status, 401);
  assert.equal((await ana('GET', 'yo')).status, 200, 'nada de eso la sacó');
});

test('borrar una clase pide su nombre y no deja rastro en el archivo', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'aula-'));
  closing.push(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'aula.sqlite');
  const { browser, clase, profe, db } = await start({ path });
  const ana = browser();
  await ana('POST', 'unirme', { code: clase.code, nick: 'Estrellita', pin: '2580' });
  await ana('PUT', 'avance/uno-02', { code: '// secretisimo' });
  assert.equal((await profe('DELETE', `clases/${clase.id}`, { name: '10-B' })).status, 400);
  assert.equal((await profe('DELETE', `clases/${clase.id}`, { name: '10-A' })).status, 200);
  assert.equal((await ana('GET', 'yo')).status, 401);
  for (const t of ['students', 'work', 'classes']) assert.equal((db.prepare(`SELECT count(*) n FROM ${t}`).get() as any).n, 0, t);
  for (const f of [path, `${path}-wal`]) { const raw = readFileSync(f, 'latin1'); assert.ok(!raw.includes('Estrellita') && !raw.includes('secretisimo'), f); }
});

test('una copia al día, las seis últimas, y lo borrado tampoco queda en ellas', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'aula-'));
  closing.push(() => rmSync(dir, { recursive: true, force: true }));
  const { browser, clase, teacher, store, wait } = await start({ path: join(dir, 'aula.sqlite') });
  const copies = () => readdirSync(join(dir, 'copias')).sort();
  await browser()('POST', 'unirme', { code: clase.code, nick: 'Estrellita', pin: '2580' });
  store.sweep(); store.sweep();
  assert.equal(copies().length, 1);
  for (let day = 0; day < 8; day++) { wait(24 * 3600); store.sweep(); }
  assert.equal(copies().length, 6);
  // La copia se puede abrir y usar tal cual.
  const old = openDb(join(dir, 'copias', copies()[5]));
  assert.equal((old.prepare('SELECT nick FROM students').get() as any).nick, 'Estrellita');
  old.close();
  const profe = teacher(); // su sesión dura siete días
  const { data } = await profe('GET', `clases/${clase.id}`);
  assert.equal((await profe('DELETE', `estudiantes/${data.students[0].id}`)).status, 200);
  assert.equal(copies().filter((f) => f.endsWith('.db')).length, 1, 'quedó una, hecha después de borrar');
  for (const f of copies()) assert.ok(!readFileSync(join(dir, 'copias', f), 'latin1').includes('Estrellita'), f);
});

test('la base no guarda PIN, sesiones ni códigos temporales que se puedan leer', async () => {
  const { browser, clase, profe, db } = await start();
  const ana = browser();
  const { set } = await ana('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' });
  const dump = () => JSON.stringify(['students', 'sessions'].map((t) => db.prepare(`SELECT * FROM ${t}`).all()));
  assert.ok(!dump().includes(/aula=([^;]+)/.exec(set!)![1]));
  assert.match((db.prepare('SELECT pin FROM students').get() as any).pin, /^s1\$/);
  const { id } = (await profe('GET', `clases/${clase.id}`)).data.students[0];
  assert.ok(!dump().includes((await profe('POST', `estudiantes/${id}/pin`)).data.code));
});

test('el profesor prueba como estudiante en el mismo navegador', async () => {
  const { clase, profe } = await start();
  await profe('POST', 'unirme', { code: clase.code, nick: 'Prueba', pin: '2580' });
  assert.equal((await profe('GET', 'clases')).data[0].students, 1);
  await profe('POST', 'salir');
  assert.deepEqual([(await profe('GET', 'yo')).status, (await profe('GET', 'profe/yo')).data.name], [401, 'Ana']);
  await profe('POST', 'profe/salir');
  assert.equal((await profe('GET', 'profe/yo')).status, 401);
});

test('cupos, nota privada y quién necesita ayuda', async () => {
  const { browser, profe } = await start();
  for (const seats of [0, 61, 1.5, 'x']) assert.equal((await profe('POST', 'clases', { name: 'x', seats })).data.reason, 'cupos', String(seats));
  const { data: c } = await profe('POST', 'clases', { name: '11-B', seats: 1 });
  const ana = browser();
  await ana('POST', 'unirme', { code: c.code, nick: 'Ana', pin: '2580' });
  assert.equal((await browser()('POST', 'unirme', { code: c.code, nick: 'Leo', pin: '2580' })).data.reason, 'llena');
  assert.equal((await profe('PATCH', `clases/${c.id}`, { seats: null })).data.seats, null);
  assert.equal((await browser()('POST', 'unirme', { code: c.code, nick: 'Leo', pin: '2580' })).status, 200);
  const stuck = async () => (await profe('GET', 'clases')).data.find((x: any) => x.id === c.id).stuck;
  await ana('PUT', 'avance/uno-02', { tries: { n: 2, errors: {} } });
  assert.equal(await stuck(), 0);
  await ana('PUT', 'avance/uno-02', { tries: { n: 3, errors: { 'led-no-resistor': [1, 2, 3] } } });
  await ana('PUT', 'avance/uno-03', { tries: { n: 9, errors: {} } });
  assert.equal(await stuck(), 1, 'cuenta personas, no lecciones');
  await ana('PUT', 'avance/uno-02', { done: true }); await ana('PUT', 'avance/uno-03', { done: true });
  assert.equal(await stuck(), 0);
  const { id } = (await profe('GET', `clases/${c.id}`)).data.students[0];
  await profe('PATCH', `estudiantes/${id}`, { note: 'Repasar la ley de Ohm' });
  assert.equal((await profe('GET', `estudiantes/${id}`)).data.note, 'Repasar la ley de Ohm');
  assert.doesNotMatch(JSON.stringify((await ana('GET', 'yo')).data), /Ohm/, 'el estudiante no la ve');
});

test('asignar, entregar, pedir un cambio y volver a entregar', async () => {
  const { browser, clase, profe } = await start();
  const ana = browser();
  const { id } = (await ana('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' })).data;
  const assign = (body: unknown) => profe('PUT', `clases/${clase.id}/asignadas`, body);
  for (const bad of [{}, { lessons: [] }, { lessons: ['uno-99'] }, { lessons: ['uno-02'], due: 'mañana' }, { lessons: ['uno-02'], due: '2027-13-01' }]) assert.equal((await assign(bad)).status, 400, JSON.stringify(bad));
  await assign({ lessons: ['uno-02', 'uno-03'] });
  await assign({ lessons: ['uno-03'], due: '2027-02-01' });
  assert.deepEqual((await ana('GET', 'yo')).data.assigned, [{ lesson: 'uno-03', due: '2027-02-01' }, { lesson: 'uno-02', due: null }]);
  assert.deepEqual((await profe('DELETE', `clases/${clase.id}/asignadas/uno-03`)).data, [{ lesson: 'uno-02', due: null }]);

  const hand = () => ana('PUT', 'entregas/uno-02');
  assert.equal((await hand()).data.reason, 'sin-terminar');
  await ana('PUT', 'avance/uno-02', { bench: LED, code: '// uno', tries: { n: 2, errors: {} } });
  assert.equal((await hand()).status, 409, 'empezada no basta');
  await ana('PUT', 'avance/uno-02', { done: true });
  assert.equal((await hand()).status, 200);
  // Lo que pruebe después no cambia lo que entregó.
  await ana('PUT', 'avance/uno-02', { code: '// dos' });
  const list = (await profe('GET', `clases/${clase.id}/entregas`)).data;
  assert.deepEqual([list.length, list[0].student, list[0].nick, list[0].lesson, list[0].tries, list[0].state], [1, id, 'Ana', 'uno-02', 2, 'por-revisar']);
  assert.equal((await profe('GET', 'clases')).data[0].toReview, 1);
  const at = `estudiantes/${id}/entregas/uno-02`;
  const { bench, code } = (await profe('GET', at)).data;
  assert.deepEqual([bench, code], [LED, '// uno']);
  assert.equal((await profe('PATCH', at, { state: 'cambio' })).data.reason, 'comentario');
  assert.equal((await profe('PATCH', at, { state: 'por-revisar' })).status, 400);
  await profe('PATCH', at, { state: 'cambio', comment: ' Prueba con 250 ms ' });
  const [d] = (await ana('GET', 'yo')).data.deliveries;
  assert.deepEqual([d.lesson, d.state, d.comment], ['uno-02', 'cambio', 'Prueba con 250 ms']);
  await hand();
  const again = (await profe('GET', at)).data;
  assert.deepEqual([again.state, again.code, again.comment], ['por-revisar', '// dos', '']);
  await profe('PATCH', at, { state: 'revisada' });
  assert.equal((await profe('GET', `clases/${clase.id}`)).data.toReview, 0);
  assert.equal((await profe('GET', `estudiantes/${id}/entregas/uno-03`)).status, 404);
});

test('en un computador compartido, la pestaña de antes no toca la cuenta de quien entró después', async () => {
  const { browser, clase } = await start();
  const pc = browser();
  const ana = (await pc('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' })).data.id;
  const leo = (await pc('POST', 'unirme', { code: clase.code, nick: 'Leo', pin: '2580' })).data.id;
  const late = await pc('PUT', 'avance/uno-02', { me: ana, done: true });
  assert.deepEqual([late.status, late.data.reason], [401, 'sesion']);
  await pc('POST', 'salir', { me: ana });
  const now = (await pc('GET', 'yo')).data;
  assert.deepEqual([now.id, now.work], [leo, []]);
  await pc('POST', 'salir', { me: leo });
  assert.equal((await pc('GET', 'yo')).status, 401);
});

test('otra página no puede usar la sesión, y lo mal escrito se rechaza', async () => {
  const { browser, clase, profe } = await start();
  for (const h of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { origin: 'https://mala.ejemplo' }, { origin: 'null' }] as Record<string, string>[])
    assert.equal((await profe('POST', 'clases', { name: 'x' }, h)).status, 403, JSON.stringify(h));
  assert.equal((await profe('POST', 'clases', 'name=x', { 'content-type': 'text/plain' })).status, 415);
  for (const raw of ['[]', 'null', '{']) assert.equal((await profe('POST', 'clases', raw)).status, 400, raw);
  assert.equal((await profe('POST', 'clases', { name: 'x'.repeat(41) })).status, 400);
  const ana = browser();
  await ana('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' });
  const save = (lesson: string, body: unknown) => ana('PUT', `avance/${lesson}`, body).then((r) => r.status);
  assert.equal(await save('uno-99', { done: true }), 404);
  for (const body of [{ bench: { parts: 1 } }, { bench: 'x' }, { code: 7 }, { code: 'x'.repeat(20_001) }, { found: [1] }, { tries: { n: 1.5, errors: {} } }, { tries: { n: 1 } }, { done: 'si' }, { bench: { parts: ['x'.repeat(60_000)], wires: [] } }]) assert.equal(await save('uno-02', body), 400, JSON.stringify(body).slice(0, 40));
  assert.equal((await ana('GET', 'yo')).data.work.length, 0, 'lo rechazado no deja nada');
  assert.equal(await save('uno-02', { code: 'x'.repeat(250_000) }), 413);
  assert.equal((await ana('GET', 'nada')).status, 404);
  assert.equal((await ana('DELETE', 'yo')).status, 405);
});

test('las sesiones vencen y hay un límite de intentos por dirección', async () => {
  const { browser, clase, wait, profe } = await start({ behindProxy: true, perMinute: 5 });
  const ana = browser();
  await ana('POST', 'unirme', { code: clase.code, nick: 'Ana', pin: '2580' }, { 'x-forwarded-for': '10.0.0.9' });
  const look = (ip: string) => browser()('POST', 'clase', { code: newCode() }, { 'x-forwarded-for': ip }).then((r) => r.status);
  // Inventar direcciones por delante no ayuda: cuenta la última, que la pone el proxy.
  const seen = [];
  for (let i = 0; i < 6; i++) seen.push(await look(`1.2.3.${i}, 10.0.0.1`));
  assert.deepEqual(seen, [404, 404, 404, 404, 404, 429]);
  assert.equal(await look('10.0.0.2'), 404);
  wait(13 * 3600);
  assert.equal((await ana('GET', 'yo')).status, 401, 'la del estudiante dura una jornada');
  assert.equal((await profe('GET', 'profe/yo')).status, 200);
  wait(7 * 24 * 3600);
  assert.equal((await profe('GET', 'profe/yo')).status, 401);
});
});

test('reglas sueltas', () => {
  assert.deepEqual([1, 3, 4, 5, 8, 9, 50].map(waitFor), [0, 0, 30, 60, 480, 900, 900]);
  assert.deepEqual(['0000', '1234', '7890', '4321', '2580', '1122'].map(isEasy), [true, true, true, true, false, false]);
  assert.equal(readCode('O0il1a'), null);
  assert.equal(readCode(42), null);
  for (const nick of ['Ñandú 7', 'Ana.L', 'José-M']) assert.equal(nickProblem(nick), null, nick);
  for (const nick of ['A', 'x'.repeat(21), '<b>hola', 'ana@correo.co', '1234', 'Ana 1023456789', 'ana 300 123 45', '🙂🙂']) assert.ok(nickProblem(nick), nick);
});
