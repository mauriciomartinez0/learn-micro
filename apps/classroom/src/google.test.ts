// La entrada del profesor, con un Google de mentira que revisa lo mismo que el de verdad.
import { after, describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from './app.ts';
import { openDb } from './db.ts';
import { BACK, createGoogle } from './google.ts';
import { createStore } from './store.ts';

const closing: (() => void)[] = [];
after(() => closing.forEach((f) => f()));
const listen = async (server: ReturnType<typeof createServer>) => {
  await new Promise<void>((go) => server.listen(0, '127.0.0.1', go));
  closing.push(() => { server.closeAllConnections(); server.close(); });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};
const ANA = { sub: '1001', email: 'Ana@Colegio.edu', email_verified: true, name: 'Ana Ruiz' };

async function start(teachers = ['ana@colegio.edu', ' leo@colegio.edu ']) {
  /** Lo que Google recuerda entre la ida y el canje. */
  let asked: URLSearchParams, claims: Record<string, unknown> = ANA, calls = 0;
  const fake = await listen(createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    calls++;
    const q = new URLSearchParams(raw);
    const fine = q.get('code') === 'bueno' && q.get('client_secret') === 'clave' && q.get('redirect_uri') === asked.get('redirect_uri')
      && createHash('sha256').update(q.get('code_verifier')!).digest('base64url') === asked.get('code_challenge');
    if (!fine) return void res.writeHead(400).end('{"error":"invalid_grant"}');
    const body = { iss: 'https://accounts.google.com', aud: 'cliente', nonce: asked.get('nonce'), exp: Date.now() / 1000 + 3600, ...claims };
    res.end(JSON.stringify({ id_token: `x.${Buffer.from(JSON.stringify(body)).toString('base64url')}.x` }));
  }));
  const store = createStore(openDb(':memory:'), 'p'.repeat(40));
  const google = createGoogle({ clientId: 'cliente', clientSecret: 'clave', origin: 'https://learn.ejemplo', teachers, tokenUrl: fake });
  const base = await listen(createApp({ store, google, secure: true }));
  const browser = () => {
    const jar = new Map<string, string>();
    return async (path: string) => {
      const res = await fetch(base + path, { redirect: 'manual', headers: { cookie: [...jar].map((c) => c.join('=')).join('; ') } });
      for (const c of res.headers.getSetCookie()) { const [name, value] = c.split(';')[0].split('='); if (/Max-Age=0/.test(c)) jar.delete(name); else jar.set(name, value); }
      return { status: res.status, to: res.headers.get('location'), cookies: res.headers.getSetCookie(), json: () => res.json() as Promise<any> };
    };
  };
  const go = async (visit: ReturnType<typeof browser>) => { const r = await visit('/api/aula/profe/google'); asked = new URL(r.to!).searchParams; return asked; };
  return { browser, go, back: (q: Record<string, string>) => `${BACK}?${new URLSearchParams(q)}`, as: (c: Record<string, unknown>) => { claims = { ...ANA, ...c }; }, calls: () => calls };
}

describe('entrar con Google', () => {
test('va, vuelve y queda dentro; la segunda vez es el mismo profesor', async () => {
  const { browser, go, back, as } = await start();
  const ana = browser();
  const asked = await go(ana);
  assert.equal(asked.get('redirect_uri'), 'https://learn.ejemplo/api/aula/profe/vuelta');
  assert.equal(asked.get('scope'), 'openid email profile');
  const r = await ana(back({ code: 'bueno', state: asked.get('state')! }));
  assert.deepEqual([r.status, r.to], [303, '/#/profe']);
  const session = r.cookies.find((c) => c.startsWith('aula_profe='))!;
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=604800']) assert.ok(session.includes(part), part);
  assert.deepEqual(await (await ana('/api/aula/profe/yo')).json(), { kind: 'teacher', name: 'Ana Ruiz', email: 'ana@colegio.edu' });
  // Cambió de correo, sigue siendo ella. Otra cuenta que reciba su correo viejo, no.
  as({ email: 'leo@colegio.edu' });
  const casa = browser();
  await casa(back({ code: 'bueno', state: (await go(casa)).get('state')! }));
  assert.equal((await (await casa('/api/aula/profe/yo')).json()).email, 'leo@colegio.edu');
  assert.equal((await (await ana('/api/aula/profe/yo')).json()).email, 'leo@colegio.edu', 'las dos sesiones son de la misma persona');
  as({ sub: '2002' });
  const otra = browser();
  await otra(back({ code: 'bueno', state: (await go(otra)).get('state')! }));
  as({ sub: '2002', name: 'Otra' });
  await otra(back({ code: 'bueno', state: (await go(otra)).get('state')! }));
  assert.equal((await (await ana('/api/aula/profe/yo')).json()).name, 'Ana Ruiz');
});

test('quien no está en la lista no entra, ni con un correo sin verificar', async () => {
  const { browser, go, back, as } = await start();
  for (const claims of [{ email: 'extra@colegio.edu' }, { email_verified: false }, { email: undefined }]) {
    as(claims);
    const b = browser();
    const r = await b(back({ code: 'bueno', state: (await go(b)).get('state')! }));
    assert.equal(r.to, '/#/profe/sin-permiso', JSON.stringify(claims));
    assert.equal((await b('/api/aula/profe/yo')).status, 401);
  }
  const closed = await start(['']);
  const b = closed.browser();
  assert.equal((await b(closed.back({ code: 'bueno', state: (await closed.go(b)).get('state')! }))).to, '/#/profe/sin-permiso', 'sin lista no entra nadie');
});

test('una vuelta que este navegador no empezó, repetida o alterada no sirve', async () => {
  const { browser, go, back, as, calls } = await start();
  const ana = browser(), mala = browser();
  const state = (await go(ana)).get('state')!;
  assert.equal((await mala(back({ code: 'bueno', state }))).to, '/#/profe/fallo', 'otro navegador');
  assert.equal((await ana(back({ code: 'bueno', state: 'otro' }))).to, '/#/profe/fallo');
  assert.equal(calls(), 0, 'ni siquiera se le pregunta a Google');
  assert.equal((await ana(back({ code: 'bueno', state }))).to, '/#/profe/fallo', 'tras un fallo hay que empezar de nuevo');
  const b = browser();
  assert.equal((await b(back({ code: 'malo', state: (await go(b)).get('state')! }))).to, '/#/profe/fallo');
  for (const claims of [{ aud: 'otra-pagina' }, { iss: 'https://mala.ejemplo' }, { nonce: 'viejo' }, { exp: 1 }, { sub: undefined }]) {
    as(claims);
    assert.equal((await b(back({ code: 'bueno', state: (await go(b)).get('state')! }))).to, '/#/profe/fallo', JSON.stringify(claims));
  }
  assert.equal((await b(back({ error: 'access_denied', state: (await go(b)).get('state')! }))).to, '/#/profe/cancelado');
  assert.equal((await b('/api/aula/profe/yo')).status, 401);
});

test('sin configurar, la puerta está cerrada', async () => {
  const base = await listen(createApp({ store: createStore(openDb(':memory:'), 'p'.repeat(40)) }));
  const r = await fetch(`${base}/api/aula/profe/google`, { redirect: 'manual' });
  assert.equal(r.headers.get('location'), '/#/profe/fallo');
});
});
