import { Pico } from './pico.ts';
import { serve } from './serve.ts';

const load = async (url: URL) => {
  const r = await fetch(url).catch(() => null);
  if (!r?.ok) throw new Error('no se pudo descargar MicroPython. Revisa tu conexión y vuelve a ejecutar.');
  return new Uint8Array(await r.arrayBuffer());
};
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

serve(async (code) => {
  const ready = spare;
  spare = Promise.resolve(null);
  const pico = (await ready) ?? await boot();
  pico.start(code);
  return pico;
});
