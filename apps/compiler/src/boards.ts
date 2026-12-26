/** Lo que cambia de una placa a otra. Cada una corre en su propio contenedor, elegida con BOARD. */
export type Target = {
  fqbn: string;
  /** Archivo que sale del compilador, y si es binario (se envía en base64). */
  output: string; binary: boolean;
  timeoutMs: number;
  /** Programas que se recuerdan. */
  cache: number;
  libraries: Set<string>;
  /** Consejo cuando piden otra librería. */
  hint: string;
  full: string;
  /** Programa con el que se prepara el núcleo al arrancar. */
  warmUp: string;
};
const COMMON = ['Arduino.h', 'math.h', 'string.h', 'stdint.h', 'stdlib.h'];
export const TARGETS: Record<string, Target> = {
  uno: {
    fqbn: 'arduino:avr:uno', output: 'programa.ino.hex', binary: false, timeoutMs: 20_000, cache: 500,
    libraries: new Set([...COMMON, 'Servo.h', 'avr/pgmspace.h']), hint: 'Puedes usar Servo.h.', full: 'El programa no cabe en la memoria del Uno.',
    warmUp: '#include <Servo.h>\nServo s;\nvoid setup() { s.attach(9); Serial.begin(9600); }\nvoid loop() {}\n',
  },
  esp32: {
    fqbn: 'esp32:esp32:esp32', output: 'programa.ino.bin', binary: true, timeoutMs: 60_000, cache: 60,
    libraries: new Set(COMMON), hint: 'Por ahora, el ESP32 se programa sin librerías.', full: 'El programa no cabe en la memoria del ESP32.',
    warmUp: 'void setup() { Serial.begin(115200); }\nvoid loop() {}\n',
  },
};
export const target = TARGETS[process.env.BOARD ?? 'uno'];
if (!target) throw new Error(`BOARD desconocida: ${process.env.BOARD}`);
