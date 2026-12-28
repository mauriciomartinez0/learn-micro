// Guarda la página en el navegador para usarla sin internet. Lo escribe en `dist` el complemento de `offline.ts`, que rellena estas tres constantes.
const VERSION = '__VERSION__';
/** Todo menos el ESP32. Se guarda en la primera visita. */
const BASE = __BASE__;
/** El simulador del ESP32 y sus programas. Pesa el triple: se guarda al abrir una de sus lecciones. */
const ESP32 = __ESP32__;

const CACHE = `learn-micro-${VERSION}`;
/** Con una red muy lenta, mejor abrir lo guardado que dejar esperando. */
const PATIENCE = 4000;
/** El servidor puede marcar sus respuestas con `Vary`: aquí da igual quién pregunta. */
const ANY = { ignoreVary: true };

/** Guarda lo que falte. Lo que ya estaba en una versión anterior no se vuelve a descargar: su nombre cambia si cambia su contenido. */
async function keep(paths) {
  const cache = await caches.open(CACHE);
  await Promise.all(paths.map(async (path) => {
    if (await cache.match(path, ANY)) return;
    const old = path.startsWith('/assets/') && await caches.match(path, ANY);
    const got = old || await fetch(path, { cache: path.startsWith('/assets/') ? 'default' : 'no-cache' });
    if (!got.ok) throw new Error(`${path}: ${got.status}`);
    await cache.put(path, got);
  }));
  return cache;
}

self.addEventListener('install', (event) => event.waitUntil((async () => {
  const cache = await keep(BASE);
  // Si justo se publicó otra versión, la página pediría archivos que no están aquí: se descarta y se intenta en la próxima visita.
  const html = await (await cache.match('/', ANY)).text();
  const asks = html.match(/\/assets\/[^"']+/g) ?? [];
  if (!asks.every((path) => BASE.includes(path))) { await caches.delete(CACHE); throw new Error('La página cambió mientras se guardaba'); }
})()));

self.addEventListener('activate', (event) => event.waitUntil((async () => {
  // Solo pasa cuando ya no queda abierta ninguna pestaña con la versión anterior.
  const old = (await caches.keys()).filter((name) => name.startsWith('learn-micro-') && name !== CACHE);
  const had = (await Promise.all(old.map(async (name) => (await caches.open(name)).keys()))).flat().map((r) => new URL(r.url).pathname);
  // Quien ya tenía el ESP32 lo conserva. Si no hay red para lo nuevo, se guardará al abrir una lección.
  if (had.some((path) => /esp32sim/.test(path))) await keep(ESP32).catch(() => {});
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener('message', (event) => {
  if (event.data === 'esp32') event.waitUntil(keep(ESP32).then(() => event.source?.postMessage('esp32-listo'), () => {}));
});

/** La página va primero por la red, para tener siempre la última versión. */
async function page(request) {
  const saved = async () => (await caches.open(CACHE)).match('/', ANY);
  const live = fetch(request).then(async (got) => (got.ok ? got : (await saved()) ?? got), async () => (await saved()) ?? Response.error());
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE)).then(saved).then((got) => got ?? live);
  return Promise.race([live, late]);
}
async function asset(request) {
  const saved = await caches.match(request, ANY);
  if (saved) return saved;
  const got = await fetch(request);
  if (got.ok) { const copy = got.clone(); caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {}); }
  return got;
}
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  // Compilar siempre necesita el servidor.
  if (request.method !== 'GET' || origin !== location.origin || pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate' && pathname === '/') event.respondWith(page(request));
  else if (pathname.startsWith('/assets/')) event.respondWith(asset(request));
  else if (BASE.includes(pathname)) event.respondWith(fetch(request).catch(async () => (await caches.match(request, ANY)) ?? Response.error()));
});
