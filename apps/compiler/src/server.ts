import { chmodSync, rmSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { gzipSync } from 'node:zlib';
import { target } from './boards.ts';
import { MAX_SOURCE } from './check.ts';
import { Busy, compile, restore } from './compile.ts';

/** Con SOCKET no hace falta red: solo el proxy de al lado puede hablar con el compilador. */
const SOCKET = process.env.SOCKET;
const PORT = Number(process.env.PORT ?? 8787);
/** Por red, solo si nadie más que la página puede llegar hasta aquí: en Railway, sin dirección pública. */
const BEHIND_PROXY = !!SOCKET || process.env.BEHIND_PROXY === '1';
/** Un colegio entero puede salir por una sola IP, por eso el límite es holgado. */
const PER_MINUTE = Number(process.env.PER_MINUTE ?? 120);
const MAX_BODY = MAX_SOURCE * 4;

const hits = new Map<string, number>();
setInterval(() => hits.clear(), 60_000).unref();

/**
 * Quién pide. El proxy anota al final la dirección que él vio; lo anterior lo puede inventar el navegador.
 * Si cualquiera puede llegar sin pasar por el proxy, la cabecera no se cree.
 */
const client = (req: IncomingMessage) =>
  BEHIND_PROXY ? String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() : req.socket.remoteAddress ?? '';

const reply = (res: ServerResponse, status: number, body: unknown) => {
  let data: string | Buffer = JSON.stringify(body);
  res.setHeader('content-type', 'application/json; charset=utf-8').setHeader('cache-control', 'no-store').setHeader('x-content-type-options', 'nosniff');
  // Un programa del ESP32 ocupa 390 kB así, y 220 comprimido.
  if (data.length > 5000 && /\bgzip\b/.test(String(res.req.headers['accept-encoding']))) { data = gzipSync(data); res.setHeader('content-encoding', 'gzip'); }
  res.writeHead(status).end(data);
};
async function read(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > MAX_BODY) return null; chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}

let ready = false;
const server = createServer(async (req, res) => {
  try {
    if (req.url === '/api/salud') return reply(res, ready ? 200 : 503, { ready });
    if (req.url !== '/api/compilar') return reply(res, 404, { error: 'No existe' });
    if (req.method !== 'POST') return reply(res, 405, { error: 'Usa POST' });
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return reply(res, 415, { error: 'Se espera JSON' });
    const ip = client(req);
    const n = (hits.get(ip) ?? 0) + 1;
    hits.set(ip, n);
    if (n > PER_MINUTE) return reply(res, 429, { error: 'Demasiadas compilaciones seguidas. Espera un minuto.' });
    const body = await read(req);
    if (body === null) { res.setHeader('connection', 'close'); return reply(res, 413, { error: 'El programa es demasiado largo.' }); }
    let source: unknown;
    try { source = JSON.parse(body)?.source; } catch { /* se rechaza abajo */ }
    if (typeof source !== 'string') return reply(res, 400, { error: 'Falta el programa.' });
    if (source.length > MAX_SOURCE) return reply(res, 413, { error: 'El programa es demasiado largo.' });
    reply(res, 200, await compile(source));
  } catch (e) {
    if (e instanceof Busy) return reply(res, 503, { error: 'El compilador está ocupado. Prueba otra vez en unos segundos.' });
    console.error(e);
    if (!res.headersSent) reply(res, 500, { error: 'El compilador falló.' });
  }
});
server.requestTimeout = 10_000;
// Más que el proxy (30 s en apps/web/Caddyfile): si cierra primero este lado, puede cortar una petición que ya venía.
server.keepAliveTimeout = 40_000;
if (SOCKET) {
  rmSync(SOCKET, { force: true });
  server.listen(SOCKET, () => { chmodSync(SOCKET, 0o666); console.log(`compilador en ${SOCKET}`); });
} else server.listen(PORT, () => console.log(`compilador en :${PORT}`));

restore().then(() => {
  ready = true;
  console.log('listo');
  // Recién despierto, leer el compilador del disco tarda más que compilar (en Railway, unos 14 s en el ESP32). Se hace ya, mientras el estudiante escribe.
  compile(target.warmUp).then(() => console.log('caliente'), console.error);
}, (e) => { console.error(e); process.exit(1); });
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => process.exit(0));
