// Quita del .wasm las secciones que solo sirven para depurar (nombres de funciones): medio mega menos.
import { readFileSync, writeFileSync } from 'node:fs';
const file = process.argv[2];
const b = readFileSync(file);
const keep = [b.subarray(0, 8)];
let p = 8;
const size = () => { let r = 0, s = 0, x; do { x = b[p++]; r += (x & 127) * 2 ** s; s += 7; } while (x & 128); return r; };
while (p < b.length) { const start = p; const id = b[p++]; const end = size() + p; if (id !== 0) keep.push(b.subarray(start, end)); p = end; }
const out = Buffer.concat(keep);
await WebAssembly.compile(out);
writeFileSync(file, out);
console.log(`${file}: ${b.length} -> ${out.length}`);
