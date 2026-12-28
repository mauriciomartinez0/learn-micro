import type { BoardId, CarPose, Circuit, Controls, Track, TrackPoint } from '@learn-micro/core-circuit';
import type { Fault, SerialLine } from './machine.ts';
export { bitOf } from './machine.ts';
export type { Fault, SerialLine };
/** El HEX compilado en el Uno, el binario en el ESP32, o el código de MicroPython en la Pico. */
export type Program = string | Uint8Array;

export type Command =
  | { type: 'start'; id: number; program: Program; /** En las lecciones con carro, por dónde se mueve. */ track?: Track }
  | { type: 'stop' }
  | { type: 'send'; text: string }
  /** Lo que hay en el protoboard. Se puede cambiar con el programa corriendo. */
  | { type: 'wire'; circuit: Circuit; controls: Controls }
  /** El estudiante pulsa un botón, gira una perilla o acerca algo al sensor. */
  | { type: 'control'; part: string; value: number }
  /** El estudiante mueve las cajas de la pista. */
  | { type: 'boxes'; boxes: TrackPoint[] };
export type SimEvent =
  /** La placa tarda en estar lista: está descargando lo que necesita. */
  | { type: 'loading'; id: number }
  | {
    type: 'state'; id: number; ms: number; levels: number; lines: SerialLine[]; dropped: number;
    /** Pines con PWM y qué parte del tiempo están en alto, de 0 a 1. */
    duties: [number, number][];
    /** Hacia dónde apunta cada servo, en grados. */
    angles: [string, number][];
    /** Cada zumbador: si suena, y cada cuántos milisegundos empieza un pitido. */
    buzzers: [id: string, on: boolean, every: number | null][];
    /** Cuándo empezó y terminó el sonido, en milisegundos del programa. */
    beeps: [ms: number, on: boolean][];
    /** Dónde está el carro, si la lección lleva pista. */
    car: CarPose | null;
    /** Pines de botón a los que nada les dice qué leer. */
    floating: string[];
  }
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
  start(program: Program, track?: Track) { this.tell({ type: 'start', id: ++this.id, program, track }); }
  stop() { this.id++; this.tell({ type: 'stop' }); }
  send(text: string) { this.tell({ type: 'send', text }); }
  wire({ parts, wires }: Circuit, controls: Controls) { this.tell({ type: 'wire', circuit: { parts, wires }, controls }); }
  control(part: string, value: number) { this.tell({ type: 'control', part, value }); }
  place(boxes: TrackPoint[]) { this.tell({ type: 'boxes', boxes }); }
  dispose() { this.id++; this.worker.terminate(); }
}
