// Descarga MicroPython oficial y el arranque de la RP2040 y los guarda en packages/sim/firmware.
// Solo hace falta para cambiar de versión: los archivos ya están en el repositorio. Uso: node tools/pico-firmware.mjs
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const UF2 = 'https://micropython.org/resources/firmware/RPI_PICO-20260824-v1.29.0.uf2';
const BOOTROM = 'https://raw.githubusercontent.com/wokwi/rp2040js/v1.4.4/demo/bootrom.ts';
const out = new URL('../packages/sim/firmware/', import.meta.url);
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return Buffer.from(await r.arrayBuffer()); };
const save = (name, data) => { writeFileSync(new URL(name, out), data); console.log(name, data.length, createHash('sha256').update(data).digest('hex')); };

const uf2 = await get(UF2);
const flash = Buffer.alloc(2 * 1024 * 1024, 0xff);
let end = 0;
for (let i = 0; i < uf2.length; i += 512) {
  if (uf2.readUInt32LE(i) !== 0x0a324655 || uf2.readUInt32LE(i + 508) !== 0x0ab16f30) throw new Error('UF2 dañado');
  const at = uf2.readUInt32LE(i + 12) - 0x10000000;
  const n = uf2.readUInt32LE(i + 16);
  uf2.copy(flash, at, i + 32, i + 32 + n);
  end = Math.max(end, at + n);
}
save('micropython.bin', flash.subarray(0, end));
const ts = (await get(BOOTROM)).toString();
const words = Uint32Array.from(ts.slice(ts.indexOf('[') + 1, ts.lastIndexOf(']')).match(/0x[0-9a-f]+/gi), Number);
if (words.length !== 4096) throw new Error(`arranque de ${words.length} palabras`);
save('bootrom.bin', Buffer.from(words.buffer));
