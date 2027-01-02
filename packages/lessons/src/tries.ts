import type { IssueCode } from '@learn-micro/core-circuit';

/** Veces que ejecutó una lección hasta terminarla, y en cuáles hubo cada error de conexión. */
export type Tries = { n: number; errors: Record<string, number[]> };
/** Con tantos intentos sin terminar, necesita ayuda. */
export const STUCK = 3;
export const isStuck = (done: boolean, tries?: Tries | null) => !done && (tries?.n ?? 0) >= STUCK;

/** Cada error en pocas palabras, para el profesor, y qué conviene repasar. */
export const ISSUES: Record<Exclude<IssueCode, 'no-power' | 'no-signal'>, { name: string; review: string }> = {
  'led-no-resistor': { name: 'LED sin resistencia', review: 'Repasa por qué el LED necesita una resistencia: la ley de Ohm.' },
  'resistor-bypassed': { name: 'Resistencia esquivada por un cable', review: 'Repasa que la corriente toma el camino más fácil.' },
  'led-reversed': { name: 'LED al revés', review: 'Repasa cuál es la pata larga del LED y hacia dónde va.' },
  'led-shorted': { name: 'Patas del LED unidas', review: 'Repasa qué agujeros del protoboard están unidos por dentro.' },
  'led-no-ground': { name: 'GND sin conectar', review: 'Repasa que la corriente debe poder volver a GND.' },
  'led-no-source': { name: 'LED sin corriente', review: 'Repasa el camino completo, del pin al LED.' },
  'led-always-on': { name: 'LED conectado a la corriente, no al pin', review: 'Repasa la diferencia entre un pin y la salida de 5 V.' },
  'wrong-pin': { name: 'Pin distinto al del código', review: 'Repasa cómo el código dice qué pin usar.' },
  short: { name: 'Cortocircuito', review: 'Repasa qué es un cortocircuito y por qué daña la placa.' },
  'button-short': { name: 'Botón en cortocircuito', review: 'Repasa qué patas del botón ya vienen unidas.' },
  'button-no-ground': { name: 'Botón sin GND', review: 'Repasa qué lee un pin cuando el botón está suelto.' },
  'pot-short': { name: 'Perilla en cortocircuito', review: 'Repasa las tres patas de la perilla.' },
  'over-voltage': { name: 'Demasiado voltaje en un pin', review: 'Repasa qué voltaje aguanta cada placa.' },
  'power-reversed': { name: 'Corriente y GND al revés', review: 'Repasa cuál pata va a la corriente y cuál a GND.' },
  'part-wrong-pin': { name: 'Pieza en otro pin', review: 'Repasa cómo el código dice qué pin usar.' },
  'sonar-swapped': { name: 'TRIG y ECHO al revés', review: 'Repasa qué hace cada pata del sensor de distancia.' },
  'lines-swapped': { name: 'Sensores de línea cambiados', review: 'Repasa cuál sensor va en cada lado del carro.' },
  'weak-echo': { name: 'Resistencias de ECHO cambiadas', review: 'Repasa el divisor de voltaje del ESP32.' },
  'buzzer-reversed': { name: 'Zumbador al revés', review: 'Repasa cuál es la pata larga del zumbador.' },
};
export const issueOf = (code: string) => (Object.hasOwn(ISSUES, code) ? ISSUES[code as keyof typeof ISSUES] : undefined);
