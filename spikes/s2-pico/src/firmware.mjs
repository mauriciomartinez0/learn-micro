// Descarga MicroPython oficial y el arranque de la RP2040, y los deja como un solo binario en public/.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const out = new URL('../public/', import.meta.url);
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return Buffer.from(await r.arrayBuffer()); };
const sha = (b) => createHash('sha256').update(b).digest('hex');

const uf2 = await get('https://micropython.org/resources/firmware/RPI_PICO-20260824-v1.29.0.uf2');
let end = 0;
const flash = Buffer.alloc(2 * 1024 * 1024, 0xff);
for (let i = 0; i < uf2.length; i += 512) {
  if (uf2.readUInt32LE(i) !== 0x0a324655 || uf2.readUInt32LE(i + 508) !== 0x0ab16f30) throw new Error('UF2 dañado');
  const at = uf2.readUInt32LE(i + 12) - 0x10000000, n = uf2.readUInt32LE(i + 16);
  uf2.copy(flash, at, i + 32, i + 32 + n);
  end = Math.max(end, at + n);
}
const app = flash.subarray(0, end);
writeFileSync(new URL('micropython.bin', out), app);
const ts = (await get('https://raw.githubusercontent.com/wokwi/rp2040js/v1.4.4/demo/bootrom.ts')).toString();
const words = Uint32Array.from(ts.slice(ts.indexOf('[') + 1, ts.lastIndexOf(']')).match(/0x[0-9a-f]+/gi), Number);
if (words.length !== 4096) throw new Error(`arranque de ${words.length} palabras`);
writeFileSync(new URL('bootrom.bin', out), Buffer.from(words.buffer));
console.log({ uf2: uf2.length, sha: sha(uf2), app: app.length, gzip: gzipSync(app, { level: 9 }).length, rom: words.length * 4 });
