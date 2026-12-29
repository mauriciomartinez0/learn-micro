import type { BoardId } from '@learn-micro/core-circuit';
import type { Program } from '@learn-micro/sim';

export type CodeError = { line: number; column: number; message: string };
export type Compiled = { program: Program } | { errors: CodeError[] } | { fail: string };
export const MAX_CODE = 20_000;

const OFFLINE = 'No pudimos conectar con el compilador. Tu código está guardado: prueba otra vez en un momento.';
/** Cada placa tiene su compilador. La Pico no: ejecuta el código tal cual. */
const WHERE: Partial<Record<BoardId, { url: string; read: (s: string) => Program }>> = {
  uno: { url: '/api/compilar', read: (hex) => hex },
  esp32: { url: '/api/esp32/compilar', read: (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)) },
};
const cache = new Map<string, Program>();

const woken = new Map<BoardId, number>();
/** En la página publicada, el compilador se duerme a los 5 minutos sin uso. Avisarle al abrir la lección, y otra vez cuando cambia el código, evita la espera al ejecutar. */
export function wake(board: BoardId) {
  const where = WHERE[board];
  if (!where || !navigator.onLine || Date.now() - (woken.get(board) ?? -Infinity) < 4 * 60_000) return;
  woken.set(board, Date.now());
  // La respuesta se lee entera: si no, el navegador deja la conexión abierta.
  fetch(where.url.replace(/compilar$/, 'salud')).then((r) => r.text()).catch(() => {});
}

/** Compila en el servidor. Nunca lanza: los fallos vuelven como un mensaje para el estudiante. */
export async function compile(source: string, board: BoardId): Promise<Compiled> {
  const { url, read } = WHERE[board]!;
  const key = `${board}\n${source}`;
  const hit = cache.get(key);
  if (hit) return { program: hit };
  if (source.length > MAX_CODE) return { fail: 'El programa es demasiado largo.' };
  try {
    const res = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source }), signal: AbortSignal.timeout(90_000),
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.ok === true && typeof body.program === 'string') { const program = read(body.program); cache.set(key, program); return { program }; }
    if (res.ok && Array.isArray(body?.errors)) return { errors: body.errors };
    return { fail: typeof body?.error === 'string' ? body.error : OFFLINE };
  } catch { return { fail: OFFLINE }; }
}
