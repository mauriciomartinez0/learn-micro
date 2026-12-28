import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin } from 'vite';

/** Fuentes para idiomas que la página no usa. Si alguna hace falta, se pide y se guarda entonces. */
const SKIP = /vietnamese|\.map$|^\/sw\.js$/;
const HEAVY = /esp32|^\/assets\/bootloader/;

/** Al terminar de compilar, escribe `sw.js` con la lista de archivos que hay que guardar para funcionar sin internet. */
export const offline = (): Plugin => {
  let out = '';
  let root = '';
  return {
    name: 'learn-micro-offline',
    apply: 'build',
    configResolved(config) { root = config.root; out = join(config.root, config.build.outDir); },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `/${relative(out, join(f.parentPath, f.name)).split(sep).join('/')}`).filter((f) => !SKIP.test(f)).sort();
      const template = readFileSync(join(root, 'sw.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      const list = (paths: string[]) => JSON.stringify(paths);
      writeFileSync(join(out, 'sw.js'), template
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__BASE__', () => list(files.filter((f) => !HEAVY.test(f)).map((f) => (f === '/index.html' ? '/' : f))))
        .replace('__ESP32__', () => list(files.filter((f) => HEAVY.test(f)))));
    },
  };
};
