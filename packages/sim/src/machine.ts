export type SerialLine = { ms: number; text: string };
/** Error del programa del estudiante, ya explicado en español. */
export type Fault = { line: number; message: string };

/** Lo que toda placa simulada sabe hacer. Cada una corre en su propio Worker (ver `serve`). */
export interface Machine {
  /** Milisegundos simulados desde que se creó. Nunca retrocede. */
  readonly clock: number;
  /** Milisegundos desde que empezó el programa. */
  readonly ms: number;
  onSerial: (line: SerialLine) => void;
  /** El programa terminó: con un error, o porque no quedan instrucciones. Los pines se quedan como estaban. */
  onEnd?: (fault: Fault | null) => void;
  /** Avanza la simulación hasta ese `clock`. */
  runTo(clock: number): void;
  /** Un bit por pin: 1 si el programa lo tiene como salida en alto. */
  levels(): number;
  send(text: string): void;
  /** Se llama cuando el equipo no alcanza el tiempo real, para que la placa se aligere si puede. */
  ease?(): void;
}
