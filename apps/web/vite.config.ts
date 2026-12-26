import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El compilador va detrás de la misma dirección que la página: sin CORS. Ver tools/compiler.sh.
const proxy = { '/api': process.env.COMPILER ?? 'http://127.0.0.1:8787' };
export default defineConfig({ plugins: [react()], worker: { format: 'es' }, server: { proxy }, preview: { proxy } });
