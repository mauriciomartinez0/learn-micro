// Junta las licencias de lo que la página distribuye en apps/web/public/licencias.txt. Uso: node tools/licencias.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(root + p, 'utf8').trim();
const json = (p) => JSON.parse(read(p));
const seen = new Map();
/** Todo lo que acaba en la página: las dependencias (no las de desarrollo) y las de ellas. */
function visit(name, from) {
  const at = [`${from}/node_modules/${name}`, `node_modules/${name}`].find((p) => existsSync(`${root}${p}/package.json`));
  if (!at || seen.has(name)) return;
  const pkg = json(`${at}/package.json`);
  if (!name.startsWith('@learn-micro/')) {
    const file = readdirSync(root + at).find((f) => /^licen[sc]e/i.test(f));
    seen.set(name, { version: pkg.version, license: pkg.license, text: file ? read(`${at}/${file}`) : '' });
  } else seen.set(name, null);
  for (const d of Object.keys(pkg.dependencies ?? {})) visit(d, at);
}
for (const d of Object.keys(json('apps/web/package.json').dependencies)) visit(d, 'apps/web');

const line = '='.repeat(80);
const parts = [...seen].filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b)).map(([n, v]) => `${line}\n${n} ${v.version} (${v.license})\n${line}\n${v.text || 'Sin archivo de licencia en el paquete.'}`);
writeFileSync(`${root}apps/web/public/licencias.txt`, `Learn Micro: licencias de terceros

${read('packages/sim/firmware/README.md').replace(/^#+ /gm, '')}

${line}\nesp32sim (MIT)\n${line}\n${read('packages/sim/firmware/esp32/LICENSE')}

${parts.join('\n\n')}
`);
console.log(`${parts.length} paquetes`, [...seen].filter(([, v]) => v && !v.text).map(([n]) => n));
