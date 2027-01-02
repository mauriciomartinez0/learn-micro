// El servidor de cuentas, por fuera: se le habla como lo haría la página. Uso: npm test
import { after, describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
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
  /** Un navegador: recuerda su cookie. */
  const browser = (token?: string) => {
    let cookie = token ? `aula=${token}` : '';
    return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
      const res = await fetch(base + path, { method, headers: { ...(method === 'GET' ? {} : { 'content-type': 'application/json' }), cookie, ...headers }, body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body ?? {}) });
      const set = res.headers.get('set-cookie');
      if (set) cookie = set.split(';')[0];
      return { status: res.status, data: await res.json() as any, set, res };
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
  assert.deepEqual((await ana('GET', 'yo')).data, { kind: 'student', nick: 'Ana L.', class: '10-A', code: clase.code });
  assert.equal((await ana('PUT', 'avance/uno-02', { bench: LED, code: 'void setup() {}' })).status, 200);
  await ana('PUT', 'avance/uno-02', { done: true });
  await ana('PUT', 'avance/uno-01', { found: ['usb', 'chip'] });
  // Otro computador, con el apodo escrito de otra forma.
  const casa = browser();
  assert.equal((await casa('POST', 'entrar', { code: clase.code, nick: 'ANA L.', pin: '2580' })).status, 200);
  const { data } = await casa('GET', 'avance');
  const led = data.find((w: any) => w.lesson === 'uno-02');
  assert.deepEqual([led.done, led.bench, led.code], [true, LED, 'void setup() {}']);
  // Quitar el código no desarma el circuito ni destermina la lección.
  await casa('PUT', 'avance/uno-02', { code: null, done: false });
  const again = (await casa('GET', 'avance')).data.find((w: any) => w.lesson === 'uno-02');
  assert.deepEqual([again.done, again.bench, again.code], [true, LED, undefined]);
  const { students } = (await profe('GET', `clases/${clase.id}`)).data;
  assert.deepEqual([students[0].nick, students[0].done, students[0].started], ['Ana L.', ['uno-02'], ['uno-01']]);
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
  const reserved: [string, string][] = [['GET', `clases/${clase.id}`], ['PATCH', `clases/${clase.id}`], ['DELETE', `clases/${clase.id}`], ['GET', `estudiantes/${id}`], ['DELETE', `estudiantes/${id}`], ['POST', `estudiantes/${id}/pin`]];
  for (const [method, path] of reserved) {
    assert.equal((await browser()(method, path, { name: '10-A' })).status, 401, `${method} ${path} sin sesión`);
    assert.equal((await ana(method, path, { name: '10-A' })).status, 403, `${method} ${path} como estudiante`);
    assert.equal((await other(method, path, { name: '10-A' })).status, 404, `${method} ${path} como otro profesor`);
  }
  assert.deepEqual((await other('GET', 'clases')).data, []);
  assert.equal((await ana('GET', 'clases')).status, 403);
  assert.equal((await profe('GET', 'avance')).status, 403);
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
  for (const body of [{ bench: { parts: 1 } }, { bench: 'x' }, { code: 7 }, { code: 'x'.repeat(20_001) }, { found: [1] }, { done: 'si' }, { bench: { parts: ['x'.repeat(60_000)], wires: [] } }]) assert.equal(await save('uno-02', body), 400, JSON.stringify(body).slice(0, 40));
  assert.equal((await ana('GET', 'avance')).data.length, 0, 'lo rechazado no deja nada');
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
  assert.equal((await profe('GET', 'yo')).status, 200);
  wait(7 * 24 * 3600);
  assert.equal((await profe('GET', 'yo')).status, 401);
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
