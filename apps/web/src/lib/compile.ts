export type CodeError = { line: number; column: number; message: string };
export type Compiled = { hex: string } | { errors: CodeError[] } | { fail: string };
export const MAX_CODE = 20_000;

const OFFLINE = 'No pudimos conectar con el compilador. Tu código está guardado: prueba otra vez en un momento.';
const cache = new Map<string, string>();

/** Compila en el servidor. Nunca lanza: los fallos vuelven como un mensaje para el estudiante. */
export async function compile(source: string): Promise<Compiled> {
  const hit = cache.get(source);
  if (hit) return { hex: hit };
  if (source.length > MAX_CODE) return { fail: 'El programa es demasiado largo.' };
  try {
    const res = await fetch('/api/compilar', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source }), signal: AbortSignal.timeout(40_000),
    });
    const body = await res.json().catch(() => null);
    if (res.ok && body?.ok === true && typeof body.hex === 'string') { cache.set(source, body.hex); return { hex: body.hex }; }
    if (res.ok && Array.isArray(body?.errors)) return { errors: body.errors };
    return { fail: typeof body?.error === 'string' ? body.error : OFFLINE };
  } catch { return { fail: OFFLINE }; }
}
