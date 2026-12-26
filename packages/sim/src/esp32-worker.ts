import { Esp32, type Esp32Files } from './esp32.ts';
import { download, serve } from './serve.ts';

const get = (url: URL) => download(url, 'el simulador del ESP32');
let files: Promise<Esp32Files> | null = null;
const ready = () => {
  files ??= Promise.all([
    get(new URL('../firmware/esp32/esp32sim.wasm', import.meta.url)).then((b) => WebAssembly.compile(b)),
    get(new URL('../firmware/esp32/esp32_rev300_rom.elf', import.meta.url)),
    get(new URL('../firmware/esp32/bootloader.bin', import.meta.url)),
    get(new URL('../firmware/esp32/partitions.bin', import.meta.url)),
  ]).then(([engine, rom, bootloader, partitions]) => ({ engine, rom, bootloader, partitions }));
  return files.catch((e) => { files = null; throw e; });
};
// Se descarga al abrir la lección: así, la primera ejecución no espera.
ready().catch(() => {});

serve<Uint8Array>('esp32', async (app) => new Esp32(await ready(), app));
