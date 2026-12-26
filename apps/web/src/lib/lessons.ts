import type { BoardId } from '@learn-micro/core-circuit';
import { esp3202, pico02, uno02, type Lesson } from '@learn-micro/lessons';
import type { Program } from '@learn-micro/sim';
import unoCode from '@learn-micro/lessons/uno-02/parpadeo.ino?raw';
import unoHex from '@learn-micro/lessons/uno-02/parpadeo.hex?raw';
import espCode from '@learn-micro/lessons/esp32-02/parpadeo_esp32.ino?raw';
import espBin from '@learn-micro/lessons/esp32-02/parpadeo_esp32.bin?url';
import picoCode from '@learn-micro/lessons/pico-02/main.py?raw';

/** Lección con su programa inicial. `ready` lo da ya compilado; la Pico no lo necesita: ejecuta el código tal cual. */
export type Entry = { lesson: Lesson; original: string; ready?: () => Promise<Program> };
/** Se descarga una vez. Si falla, el próximo intento vuelve a pedirlo. */
function once(url: string) {
  let bytes: Promise<Uint8Array> | null = null;
  return () => (bytes ??= fetch(url).then(async (r) => { if (!r.ok) throw new Error(String(r.status)); return new Uint8Array(await r.arrayBuffer()); })
    .catch((e) => { bytes = null; throw e; }));
}
export const LESSONS: Record<string, Entry> = {
  'uno-02': { lesson: uno02, original: unoCode, ready: async () => unoHex },
  'esp32-02': { lesson: esp3202, original: espCode, ready: once(espBin) },
  'pico-02': { lesson: pico02, original: picoCode },
};

/** Lo que cambia en la pantalla según la placa. */
export const BOARD_UI: Record<BoardId, { short: string; console: string; pane: string; link: string; /** Pin del LED de la placa. */ lamp: string }> = {
  uno: { short: 'Arduino', console: 'Monitor serial', pane: 'Serial', link: '9600 baudios', lamp: '13' },
  esp32: { short: 'ESP32', console: 'Monitor serial', pane: 'Serial', link: '115200 baudios', lamp: 'D2' },
  pico: { short: 'Pico', console: 'Consola', pane: 'Consola', link: 'REPL por USB', lamp: 'GP25' },
};
