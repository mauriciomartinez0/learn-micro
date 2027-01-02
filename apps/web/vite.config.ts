import { Agent } from 'node:http';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import { offline } from './offline.ts';

// El compilador va detrás de la misma dirección que la página: sin CORS. Ver tools/compiler.sh.
const compiler = (name: string) => ({ host: '127.0.0.1', port: 8787, socketPath: fileURLToPath(new URL(`../../.run/${name}.sock`, import.meta.url)) });
// Con conexiones de un solo uso, un programa ya compilado se contesta y se cierra tan rápido que el proxy lo toma por un fallo (EPIPE).
const agent = new Agent({ keepAlive: true });
const proxy: Record<string, ProxyOptions> = {
  '/api/aula': { target: process.env.CLASSROOM ?? compiler('cuentas'), agent, xfwd: true },
  '/api/esp32': { target: process.env.COMPILER_ESP32 ?? compiler('compilador-esp32'), agent, xfwd: true, rewrite: (path) => path.replace('/esp32', '') },
  '/api': { target: process.env.COMPILER ?? compiler('compilador'), agent, xfwd: true },
};
/** Las clases solo se muestran si la página se compila con AULA=1: necesitan el servidor de cuentas (apps/classroom). */
const aula = (): Plugin => ({ name: 'learn-micro-aula', transformIndexHtml: (html, { server }) => html.replace('%AULA%', process.env.AULA ?? (server ? '1' : '')) });
export default defineConfig({ plugins: [react(), aula(), offline()], worker: { format: 'es' }, server: { proxy }, preview: { proxy } });
