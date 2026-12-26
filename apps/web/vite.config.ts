import { fileURLToPath } from 'node:url';
import { defineConfig, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

// El compilador va detrás de la misma dirección que la página: sin CORS. Ver tools/compiler.sh.
const socketPath = fileURLToPath(new URL('../../.run/compilador.sock', import.meta.url));
const proxy: Record<string, ProxyOptions> = { '/api': { target: process.env.COMPILER ?? { host: '127.0.0.1', port: 8787, socketPath }, xfwd: true } };
export default defineConfig({ plugins: [react()], worker: { format: 'es' }, server: { proxy }, preview: { proxy } });
