import { createHash, randomBytes } from 'node:crypto';

/** Quien vuelve de Google. `sub` es su cuenta para siempre; el correo puede cambiar de dueño. */
export type Person = { sub: string; email: string; name: string };
/** `cancelado`: cerró la ventana de Google. `sin-permiso`: su correo no está en la lista. `fallo`: lo demás. */
export class NoEntry extends Error { reason: 'cancelado' | 'sin-permiso' | 'fallo'; constructor(reason: NoEntry['reason'], detail = '') { super(`${reason} ${detail}`.trim()); this.reason = reason; } }
export type GoogleOptions = {
  clientId: string; clientSecret: string;
  /** La dirección de la página, sin barra al final. */
  origin: string;
  /** Correos que pueden entrar como profesor. Con la lista vacía no entra nadie. */
  teachers: string[];
  /** Solo las pruebas los cambian. */
  authUrl?: string; tokenUrl?: string;
};
export const BACK = '/api/aula/profe/vuelta';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const secret = () => randomBytes(32).toString('base64url');
const sha = (s: string) => createHash('sha256').update(s).digest('base64url');
const claimsOf = (token: unknown) => { try { return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8')); } catch { return {}; } };

/** Entrar con Google: código de autorización con PKCE. La clave del cliente nunca sale del servidor. */
export function createGoogle({ clientId, clientSecret, origin, teachers, authUrl = 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl = 'https://oauth2.googleapis.com/token' }: GoogleOptions) {
  const allowed = new Set(teachers.map((t) => t.trim().toLowerCase()).filter(Boolean));
  return {
    /** `memory` se guarda en una cookie: al volver, prueba que este mismo navegador empezó. */
    start() {
      const [state, nonce, verifier] = [secret(), secret(), secret()];
      const url = new URL(authUrl);
      // `select_account`: en un equipo compartido, que no entre solo con la cuenta de otro.
      for (const [k, v] of Object.entries({ client_id: clientId, redirect_uri: origin + BACK, response_type: 'code', scope: 'openid email profile', state, nonce, code_challenge: sha(verifier), code_challenge_method: 'S256', prompt: 'select_account' })) url.searchParams.set(k, v);
      return { url: url.href, memory: [state, nonce, verifier].join('.') };
    },
    async finish(query: URLSearchParams, memory: string | undefined): Promise<Person> {
      const [state, nonce, verifier] = (memory ?? '').split('.');
      if (!state || !verifier || query.get('state') !== state) throw new NoEntry('fallo', 'otro navegador o ya venció');
      if (query.get('error')) throw new NoEntry(query.get('error') === 'access_denied' ? 'cancelado' : 'fallo');
      const res = await fetch(tokenUrl, {
        method: 'POST', signal: AbortSignal.timeout(10_000),
        body: new URLSearchParams({ grant_type: 'authorization_code', code: query.get('code') ?? '', client_id: clientId, client_secret: clientSecret, redirect_uri: origin + BACK, code_verifier: verifier }),
      }).catch(() => { throw new NoEntry('fallo', 'Google no responde'); });
      if (!res.ok) throw new NoEntry('fallo', `Google contestó ${res.status}`);
      // Llega directo de Google por https: no hace falta comprobar la firma (OpenID Connect Core, 3.1.3.7).
      const c = claimsOf(((await res.json().catch(() => null)) as { id_token?: unknown } | null)?.id_token);
      if (!ISSUERS.includes(c.iss) || c.aud !== clientId || c.nonce !== nonce || !(c.exp * 1000 > Date.now()) || typeof c.sub !== 'string' || !c.sub) throw new NoEntry('fallo', 'identidad que no coincide');
      const email = typeof c.email === 'string' ? c.email.trim().toLowerCase() : '';
      if (c.email_verified !== true || !allowed.has(email)) throw new NoEntry('sin-permiso');
      return { sub: c.sub, email, name: typeof c.name === 'string' ? c.name : email };
    },
  };
}
export type Google = ReturnType<typeof createGoogle>;
