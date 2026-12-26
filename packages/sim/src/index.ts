import type { BoardId } from '@learn-micro/core-circuit';
import type { Fault, SerialLine } from './machine.ts';
export { bitOf } from './machine.ts';
export type { Fault, SerialLine };
/** El HEX compilado en el Uno, el binario en el ESP32, o el código de MicroPython en la Pico. */
export type Program = string | Uint8Array;

export type Command =
  | { type: 'start'; id: number; program: Program }
  | { type: 'stop' }
  | { type: 'send'; text: string };
export type SimEvent =
  /** La placa tarda en estar lista: está descargando lo que necesita. */
  | { type: 'loading'; id: number }
  | { type: 'state'; id: number; ms: number; levels: number; lines: SerialLine[]; dropped: number }
  | { type: 'end'; id: number; fault: Fault | null }
  | { type: 'error'; id: number; message: string };

// Vite necesita ver cada dirección escrita entera para empaquetar solo lo que usa esa placa.
const WORKERS: Record<BoardId, () => Worker> = {
  uno: () => new Worker(new URL('./uno-worker.ts', import.meta.url), { type: 'module' }),
  esp32: () => new Worker(new URL('./esp32-worker.ts', import.meta.url), { type: 'module' }),
  pico: () => new Worker(new URL('./pico-worker.ts', import.meta.url), { type: 'module' }),
};

/** Placa simulada en un Worker. `id` evita que lleguen eventos de una ejecución ya detenida. */
export class Simulator {
  onEvent: (e: SimEvent) => void = () => {};
  private id = 0;
  private worker: Worker;
  constructor(board: BoardId) {
    this.worker = WORKERS[board]();
    this.worker.onmessage = ({ data }: MessageEvent<SimEvent>) => { if (data.id === this.id) this.onEvent(data); };
    this.worker.onerror = (e) => this.onEvent({ type: 'error', id: this.id, message: e.message || 'No se pudo cargar el simulador' });
  }
  private tell(c: Command) { this.worker.postMessage(c); }
  start(program: Program) { this.tell({ type: 'start', id: ++this.id, program }); }
  stop() { this.id++; this.tell({ type: 'stop' }); }
  send(text: string) { this.tell({ type: 'send', text }); }
  dispose() { this.id++; this.worker.terminate(); }
}
