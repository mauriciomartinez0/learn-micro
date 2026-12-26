import { Pico } from './pico.ts';
import { download, serve } from './serve.ts';

const load = (url: URL) => download(url, 'MicroPython');
let files: Promise<Uint8Array[]> | null = null;
async function boot() {
  files ??= Promise.all([load(new URL('../firmware/bootrom.bin', import.meta.url)), load(new URL('../firmware/micropython.bin', import.meta.url))]);
  try {
    const [rom, firmware] = await files;
    return new Pico(rom, firmware);
  } catch (e) { files = null; throw e; }
}
// Se arranca una placa al abrir la lección: así, la primera ejecución no espera.
let spare: Promise<Pico | null> = boot().catch(() => null);

serve('pico', async (code) => {
  const ready = spare;
  spare = Promise.resolve(null);
  const pico = (await ready) ?? await boot();
  pico.start(code);
  return pico;
});
