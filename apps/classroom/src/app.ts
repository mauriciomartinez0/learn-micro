import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { NoEntry, type Google } from './google.ts';
import { Refused, SESSION, type Store, type Who } from './store.ts';

const MAX_BODY = 200_000;
type Body = Record<string, unknown>;
type Call = { body: Body; id: string; lesson: string; who: Who };
/** `session`: la sesión que empieza. `data`: lo que se contesta. */
type Answer = { session?: string; data?: unknown } | void;
type Route = { method: string; path: RegExp; who?: Who['kind']; guess?: true; run: (c: Call) => Answer | Promise<Answer> };

/** En un computador compartido puede quedar abierta la pestaña de quien lo usó antes: lo suyo no se guarda en la cuenta de otro. */
const same = (who: Who, body: Body) => { if (body.me !== who.id) throw new Refused(401, 'En este navegador entró otra persona. Vuelve a entrar.', { reason: 'sesion' }); };
const routes = (s: Store): Route[] => [
  // Sin sesión: aquí se adivina, así que se cuenta por dirección.
  { method: 'POST', path: /^clase$/, guess: true, run: ({ body }) => ({ data: s.findClass(body.code) }) },
  { method: 'POST', path: /^unirme$/, guess: true, run: async ({ body }) => ({ session: await s.join(body.code, body.nick, body.pin) }) },
  { method: 'POST', path: /^entrar$/, guess: true, run: async ({ body }) => ({ session: await s.enter(body.code, body.nick, body.pin) }) },
  { method: 'POST', path: /^renovar$/, guess: true, run: async ({ body }) => ({ session: await s.renew(body.code, body.nick, body.temporary, body.pin) }) },
  // Estudiante: solo lo suyo. El id sale de la sesión, nunca de la dirección.
  { method: 'GET', path: /^yo$/, who: 'student', run: ({ who }) => ({ data: s.me(who) }) },
  { method: 'PUT', path: /^avance\/([a-z\d-]{1,20})$/, who: 'student', run: ({ who, id, body }) => { same(who, body); s.saveWork(who.id, id, body); } },
  { method: 'PUT', path: /^entregas\/([a-z\d-]{1,20})$/, who: 'student', run: ({ who, id, body }) => { same(who, body); s.deliver(who.id, id); } },
  // Profesor.
  { method: 'GET', path: /^profe\/yo$/, who: 'teacher', run: ({ who }) => ({ data: s.me(who) }) },
  { method: 'GET', path: /^clases$/, who: 'teacher', run: ({ who }) => ({ data: s.classes(who.id) }) },
  { method: 'POST', path: /^clases$/, who: 'teacher', run: ({ who, body }) => ({ data: s.createClass(who.id, body.name, body.seats) }) },
  { method: 'GET', path: /^clases\/(\d{1,12})$/, who: 'teacher', run: ({ who, id }) => ({ data: s.classDetail(who.id, Number(id)) }) },
  { method: 'PATCH', path: /^clases\/(\d{1,12})$/, who: 'teacher', run: ({ who, id, body }) => ({ data: s.editClass(who.id, Number(id), body) }) },
  { method: 'DELETE', path: /^clases\/(\d{1,12})$/, who: 'teacher', run: ({ who, id, body }) => s.removeClass(who.id, Number(id), body.name) },
  { method: 'PUT', path: /^clases\/(\d{1,12})\/asignadas$/, who: 'teacher', run: ({ who, id, body }) => ({ data: s.assign(who.id, Number(id), body) }) },
  { method: 'DELETE', path: /^clases\/(\d{1,12})\/asignadas\/([a-z\d-]{1,20})$/, who: 'teacher', run: ({ who, id, lesson }) => ({ data: s.unassign(who.id, Number(id), lesson) }) },
  { method: 'GET', path: /^clases\/(\d{1,12})\/entregas$/, who: 'teacher', run: ({ who, id }) => ({ data: s.deliveries(who.id, Number(id)) }) },
  { method: 'GET', path: /^estudiantes\/(\d{1,12})\/entregas\/([a-z\d-]{1,20})$/, who: 'teacher', run: ({ who, id, lesson }) => ({ data: s.delivery(who.id, Number(id), lesson) }) },
  { method: 'PATCH', path: /^estudiantes\/(\d{1,12})\/entregas\/([a-z\d-]{1,20})$/, who: 'teacher', run: ({ who, id, lesson, body }) => s.review(who.id, Number(id), lesson, body) },
  { method: 'PATCH', path: /^estudiantes\/(\d{1,12})$/, who: 'teacher', run: ({ who, id, body }) => s.editStudent(who.id, Number(id), body) },
  { method: 'GET', path: /^estudiantes\/(\d{1,12})$/, who: 'teacher', run: ({ who, id }) => ({ data: s.studentDetail(who.id, Number(id)) }) },
  { method: 'DELETE', path: /^estudiantes\/(\d{1,12})$/, who: 'teacher', run: ({ who, id }) => s.removeStudent(who.id, Number(id)) },
  { method: 'POST', path: /^estudiantes\/(\d{1,12})\/pin$/, who: 'teacher', run: ({ who, id }) => ({ data: s.resetPin(who.id, Number(id)) }) },
];

export type Options = { store: Store; /** Sin esto, ningún profesor puede entrar. */ google?: Google; /** Cookie solo por https. */ secure?: boolean; /** Detrás de la página, que anota quién pide. */ behindProxy?: boolean; /** Intentos de entrar por minuto y dirección. Un colegio entero sale por una sola. */ perMinute?: number };
export function createApp({ store, google, secure = false, behindProxy = false, perMinute = 120 }: Options) {
  const table = routes(store);
  const hits = new Map<string, number>();
  setInterval(() => hits.clear(), 60_000).unref();
  setInterval(() => store.sweep(), 3600_000).unref();

  const reply = (res: ServerResponse, status: number, data: unknown) =>
    void res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(JSON.stringify(data ?? { ok: true }));
  // El proxy anota al final la dirección que él vio; lo anterior lo puede inventar el navegador.
  const client = (req: IncomingMessage) => (behindProxy ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() : req.socket.remoteAddress ?? '');
  const crumb = (req: IncomingMessage, name: string) => (req.headers.cookie ?? '').split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
  /** Cada uno con la suya: el profesor puede probar como estudiante en el mismo navegador. */
  const COOKIE = { student: 'aula', teacher: 'aula_profe' } as const;
  const sessionOf = (req: IncomingMessage, kind: Who['kind']) => { const token = crumb(req, COOKIE[kind]); const who = token ? store.whoIs(token) : null; return { token, who: who?.kind === kind ? who : null }; };
  const cookie = (token: string, seconds?: number, name: string = COOKIE.student) => `${name}=${token}; Path=/api/aula; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}${seconds === undefined ? '' : `; Max-Age=${seconds}`}`;
  /** Que otra página no pueda hacer cambios con la sesión de quien la visita. */
  function foreign(req: IncomingMessage) {
    const site = req.headers['sec-fetch-site'];
    if (site) return site !== 'same-origin';
    const { origin, host } = req.headers;
    return !!origin && !(URL.canParse(origin) && new URL(origin).host === host);
  }
  async function read(req: IncomingMessage): Promise<Body> {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of req) { size += c.length; if (size > MAX_BODY) throw new Refused(413, 'Es demasiado grande para guardarlo.'); chunks.push(c); }
    try { const b = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); if (b && typeof b === 'object' && !Array.isArray(b)) return b; } catch { /* se rechaza abajo */ }
    throw new Refused(400, 'No se entendió lo que llegó.');
  }

  /** Cuenta los intentos de cada dirección. */
  function count(req: IncomingMessage) {
    const ip = client(req);
    const n = (hits.get(ip) ?? 0) + 1;
    hits.set(ip, n);
    if (n > perMinute) throw new Refused(429, 'Hay muchas personas entrando a la vez. Espera un minuto.', { wait: 60, reason: 'espera' });
  }
  /** La ida y la vuelta de Google no son pedidos de la página sino visitas: se contesta con otra dirección, también si algo falla. */
  async function teacherDoor(req: IncomingMessage, res: ServerResponse, path: string) {
    const go = (where: string, cookies: string[]) => void res.writeHead(303, { location: where, 'set-cookie': cookies, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }).end();
    const forget = cookie('', 0, 'aula_ida');
    try {
      count(req);
      if (!google) throw new NoEntry('fallo', 'Google sin configurar');
      if (path === 'profe/google') { const { url, memory } = google.start(); return go(url, [cookie(memory, 600, 'aula_ida')]); }
      const person = await google.finish(new URL(req.url!, 'http://x').searchParams, crumb(req, 'aula_ida'));
      const { token: old } = sessionOf(req, 'teacher');
      if (old) store.endSession(old);
      go('/#/profe', [forget, cookie(store.startSession({ kind: 'teacher', id: store.teacherFor(person) }), SESSION.teacher / 1000, COOKIE.teacher)]);
    } catch (e) {
      if (!(e instanceof Refused) && !(e instanceof NoEntry && e.reason !== 'fallo')) console.error(e instanceof NoEntry ? `entrada con Google: ${e.message}` : e);
      go(`/#/profe/${e instanceof NoEntry ? e.reason : 'fallo'}`, [forget]);
    }
  }

  const server = createServer(async (req, res) => {
    try {
      const path = (req.url ?? '').split('?')[0].replace(/^\/api\/aula\//, '');
      if (path === 'salud') return reply(res, 200, { ready: true });
      if (req.method === 'GET' && (path === 'profe/google' || path === 'profe/vuelta')) return await teacherDoor(req, res, path);
      const here = table.filter((r) => r.path.test(path));
      const route = here.find((r) => r.method === req.method);
      const leaving = path === 'salir' ? 'student' : path === 'profe/salir' ? 'teacher' : null;
      if (!leaving && !route) throw here.length ? new Refused(405, 'Así no se puede.') : new Refused(404, 'No existe.');
      if (req.method !== 'GET') {
        if (foreign(req)) throw new Refused(403, 'Esto solo se puede hacer desde Learn Micro.');
        if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new Refused(415, 'Se espera JSON.');
      }
      if (leaving) {
        if (req.method !== 'POST') throw new Refused(405, 'Así no se puede.');
        // Si ya entró otra persona, su sesión se queda.
        const { me } = await read(req);
        const { token, who } = sessionOf(req, leaving);
        if (token && (me === undefined || !who || who.id === me)) { store.endSession(token); res.setHeader('set-cookie', cookie('', 0, COOKIE[leaving])); }
        return reply(res, 200, null);
      }
      if (!route) return;
      if (route.guess) count(req);
      const { token, who } = sessionOf(req, route.who ?? 'student');
      if (route.who && !who) throw new Refused(401, 'Tu sesión se cerró. Vuelve a entrar.', { reason: 'sesion' });
      const body = req.method === 'GET' ? {} : await read(req);
      const [, id, lesson] = route.path.exec(path)!;
      const done = await route.run({ body, id, lesson, who: who! });
      // La del estudiante se va al cerrar el navegador; en el servidor vence igual a las 12 horas.
      if (done?.session) { if (token) store.endSession(token); res.setHeader('set-cookie', cookie(done.session)); }
      reply(res, 200, done?.session ? store.me(store.whoIs(done.session)!) : done?.data);
    } catch (e) {
      if (!(e instanceof Refused)) console.error(e);
      if (res.headersSent) return;
      if (!(e instanceof Refused)) return reply(res, 500, { error: 'Algo falló de nuestro lado. Prueba otra vez en un momento.' });
      if (e.status === 413) res.setHeader('connection', 'close');
      if (e.more.wait) res.setHeader('retry-after', e.more.wait);
      reply(res, e.status, { error: e.message, ...e.more });
    }
  });
  server.requestTimeout = 10_000;
  server.keepAliveTimeout = 40_000;
  return server;
}
