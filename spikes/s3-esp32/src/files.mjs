import { readFileSync } from 'node:fs';
const root = new URL('../build/', import.meta.url);
export const read = (p) => new Uint8Array(readFileSync(new URL(p, root)));
export const wasm = () => read('engine/esp32sim.wasm');
export const files = (name) => ({
  rom: read('engine/esp32_rev300_rom.elf'), bootloader: read(`${name}/${name}.ino.bootloader.bin`),
  ptable: read(`${name}/${name}.ino.partitions.bin`), app: read(`${name}/${name}.ino.bin`),
});
