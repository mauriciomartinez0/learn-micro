import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { promisify } from 'node:util';

/** Sin 0, O, 1, I ni L: se dictan en voz alta y se copian del tablero. */
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 6;
export const newCode = () => Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('');
/** Como lo escriba el estudiante: en minúsculas, con espacios o con guion. */
export const readCode = (raw: unknown) => {
  const code = typeof raw === 'string' ? raw.toUpperCase().replace(/[\s-]/g, '') : '';
  return code.length === CODE_LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
};

export const newToken = () => randomBytes(32).toString('base64url');
/** De la sesión solo se guarda la huella: con una copia de la base no se puede entrar. */
export const tokenKey = (token: string) => createHash('sha256').update(token).digest('base64url');

const slow = promisify<string | Buffer, Buffer, number, ScryptOptions, Buffer>(scrypt);
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 2 ** 20 };
/** Cuatro dígitos son 10 000 posibilidades: con la base en la mano se probarían todas. La pimienta vive fuera de ella y lo impide. */
const pepper = (secret: string, text: string) => createHmac('sha256', secret).update(text).digest();
export async function hashPin(pin: string, secret: string) {
  const salt = randomBytes(16);
  return `s1$${salt.toString('base64url')}$${(await slow(pepper(secret, pin), salt, 32, COST)).toString('base64url')}`;
}
export async function checkPin(pin: string, stored: string, secret: string) {
  const [kind, salt, hash] = stored.split('$');
  if (kind !== 's1') return false;
  return timingSafeEqual(await slow(pepper(secret, pin), Buffer.from(salt, 'base64url'), 32, COST), Buffer.from(hash, 'base64url'));
}
/** El código temporal es al azar y dura poco: no necesita ser lento. */
export const resetKey = (student: number, code: string, secret: string) => pepper(secret, `${student}:${code}`).toString('base64url');

export const isPin = (pin: unknown): pin is string => typeof pin === 'string' && /^\d{4}$/.test(pin);
/** Los que cualquiera probaría primero: 0000, 1234, 4321… */
export const isEasy = (pin: string) => [0, 1, 9].some((step) => [...pin].every((d, i) => i === 0 || (Number(pin[i - 1]) + step) % 10 === Number(d)));

/**
 * Segundos de espera tras `fails` fallos seguidos. Los tres primeros no cuestan; luego se dobla desde 30 s hasta 15 minutos.
 * Nunca se bloquea del todo: si no, cualquiera dejaría a un compañero por fuera.
 */
export const waitFor = (fails: number) => (fails <= 3 ? 0 : Math.min(30 * 2 ** (fails - 4), 15 * 60));
