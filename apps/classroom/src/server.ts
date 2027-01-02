import { chmodSync, rmSync } from 'node:fs';
import { createApp } from './app.ts';
import { openDb } from './db.ts';
import { createStore } from './store.ts';

const { DATA, PEPPER, SOCKET, PORT = '8788' } = process.env;
if (!DATA) throw new Error('Falta DATA: el archivo de la base de datos.');
// Si se pierde o cambia, ningún PIN vuelve a servir. Va aparte de la base: ver secrets.ts.
if (!PEPPER || PEPPER.length < 32) throw new Error('Falta PEPPER: un texto al azar de 32 caracteres o más.');

const db = openDb(DATA);
const server = createApp({ store: createStore(db, PEPPER), secure: process.env.SECURE === '1', behindProxy: !!SOCKET || process.env.BEHIND_PROXY === '1' });
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { db.close(); process.exit(0); });
if (SOCKET) { rmSync(SOCKET, { force: true }); server.listen(SOCKET, () => { chmodSync(SOCKET, 0o666); console.log(`cuentas en ${SOCKET}`); }); }
else server.listen(Number(PORT), () => console.log(`cuentas en :${PORT}`));
