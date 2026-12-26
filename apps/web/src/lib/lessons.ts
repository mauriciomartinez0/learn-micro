import type { BoardId } from '@learn-micro/core-circuit';
import { pico02, uno02, type Lesson } from '@learn-micro/lessons';
import unoCode from '@learn-micro/lessons/uno-02/parpadeo.ino?raw';
import unoHex from '@learn-micro/lessons/uno-02/parpadeo.hex?raw';
import picoCode from '@learn-micro/lessons/pico-02/main.py?raw';

/** Lección con su programa inicial. `hex` es ese programa ya compilado; la Pico no lo necesita: ejecuta el código tal cual. */
export type Entry = { lesson: Lesson; original: string; hex?: string };
export const LESSONS: Record<string, Entry> = {
  'uno-02': { lesson: uno02, original: unoCode, hex: unoHex },
  'pico-02': { lesson: pico02, original: picoCode },
};

/** Lo que cambia en la pantalla según la placa. */
export const BOARD_UI: Record<BoardId, { short: string; console: string; pane: string; link: string; /** Pin del LED de la placa. */ lamp: string }> = {
  uno: { short: 'Arduino', console: 'Monitor serial', pane: 'Serial', link: '9600 baudios', lamp: '13' },
  pico: { short: 'Pico', console: 'Consola', pane: 'Consola', link: 'REPL por USB', lamp: 'GP25' },
};
