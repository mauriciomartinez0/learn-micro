import type { Dht } from './dht.ts';
export type { Dht };

/** `note`: no lo dijo el programa; es una aclaración de la página. */
export type SerialLine = { ms: number; text: string; note?: boolean };
/** Un bit por pin. Vale también para pines por encima del 31, donde `&` no llega. */
export const bitOf = (levels: number, pin: number) => Math.floor(levels / 2 ** pin) % 2 === 1;
/** Error del programa del estudiante, ya explicado en español. */
export type Fault = { line: number; message: string };

export type Sonar = { trig: number; echo: number; us: number };
/** El módulo tarda esto en enviar el sonido, después de un pulso en TRIG de al menos 10 µs. */
export const SONAR_US = { trigger: 9, delay: 460 };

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
  /** Un pin de salida: en alto o en bajo. Nulo si es entrada. */
  output(pin: number): boolean | null;
  /** Le llega ese voltaje de fuera. `high` es lo que lee `digitalRead`. */
  setPin(pin: number, volts: number, high: boolean): void;
  /** Queda al aire: manda la resistencia interna si el programa la activa; si no, lee ese ruido. */
  release(pin: number, noise: number): void;
  /** ¿Tiene activada una resistencia interna? */
  pulled(pin: number): boolean;
  /** HC-SR04 en esos pines. `us` es lo que dura el eco. */
  setSonar(sonar: Sonar | null): void;
  /** DHT11 en ese pin. En reposo mantiene la línea en alto, como si llevara su resistencia. */
  setDht(dht: Dht | null): void;
  /** Largo en microsegundos del último pulso que salió por ese pin, o nulo si no hay. */
  pulse(pin: number): number | null;
  /** Milisegundos que ese pin ha estado en alto, sumados: de ahí sale la fuerza de un motor, también con PWM. El ESP32 no lo da. */
  highFor?(pin: number): number;
  /** Pines con PWM y qué parte del tiempo están en alto, de 0 a 1, desde la última vez que se preguntó. */
  duties(): [number, number][];
  send(text: string): void;
  /** Se llama cuando el equipo no alcanza el tiempo real, para que la placa se aligere si puede. */
  ease?(): void;
}
