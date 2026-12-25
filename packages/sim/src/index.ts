import type { SerialLine } from './uno.ts';
export type { SerialLine };

export type Command =
  | { type: 'start'; id: number; hex: string }
  | { type: 'stop' }
  | { type: 'send'; text: string };
export type SimEvent =
  | { type: 'state'; id: number; ms: number; levels: number; lines: SerialLine[]; dropped: number }
  | { type: 'error'; id: number; message: string };

/** Placa simulada en un Worker. `id` evita que lleguen eventos de una ejecución ya detenida. */
export class Simulator {
  onEvent: (e: SimEvent) => void = () => {};
  private id = 0;
  private worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<SimEvent>) => { if (data.id === this.id) this.onEvent(data); };
    this.worker.onerror = (e) => this.onEvent({ type: 'error', id: this.id, message: e.message || 'No se pudo cargar el simulador' });
  }
  private tell(c: Command) { this.worker.postMessage(c); }
  start(hex: string) { this.tell({ type: 'start', id: ++this.id, hex }); }
  stop() { this.id++; this.tell({ type: 'stop' }); }
  send(text: string) { this.tell({ type: 'send', text }); }
  dispose() { this.id++; this.worker.terminate(); }
}
