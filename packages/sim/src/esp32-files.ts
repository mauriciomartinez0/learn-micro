import { readFileSync } from 'node:fs';
import type { Esp32Files } from './esp32.ts';

const read = (name: string) => new Uint8Array(readFileSync(new URL(`../firmware/esp32/${name}`, import.meta.url)));
/** Solo para las pruebas, que corren en Node: la página descarga estos archivos en el Worker. */
export const esp32Files = (): Esp32Files => ({
  engine: new WebAssembly.Module(read('esp32sim.wasm')), rom: read('esp32_rev300_rom.elf'), bootloader: read('bootloader.bin'), partitions: read('partitions.bin'),
});
