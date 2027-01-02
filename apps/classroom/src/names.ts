/** Un texto corto en una línea, sin espacios de más. */
export const tidy = (raw: unknown) => (typeof raw === 'string' ? raw.normalize('NFKC').replace(/\s+/g, ' ').trim() : '');
/** Para comparar: «José», «jose» y «JOSE» son el mismo apodo. */
export const nickKey = (nick: string) => nick.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Por qué no sirve un apodo, o nulo si está bien. */
export function nickProblem(nick: string): string | null {
  // Un número de lista también vale.
  if (/^\d{1,2}$/.test(nick)) return null;
  if (nick.length < 2 || nick.length > 20) return 'El apodo debe tener entre 2 y 20 letras.';
  if (!/^[\p{L}\p{M}\d ._-]+$/u.test(nick) || !/\p{L}/u.test(nick)) return 'Usa letras en tu apodo. También puedes poner números, puntos y guiones.';
  // Un documento, un teléfono: datos que aquí no deben quedar.
  if (/\d{6}/.test(nick.replace(/[ ._-]/g, ''))) return 'No pongas tu documento ni tu teléfono en el apodo.';
  return null;
}
