import type { LedIssueCode } from '@learn-micro/core-circuit';
import type { Help } from './index.ts';

/** Problemas de un LED, para cualquier circuito. `{LED}` es «LED», o «LED rojo» si la lección usa varios colores. Una lección puede cambiarlos para nombrar sus columnas. */
export const LED_HELP: Record<LedIssueCode, Help> = {
  'led-no-resistor': {
    title: 'Falta una resistencia',
    body: 'El {LED} está conectado directo entre el pin {pin} y GND. Pasaría más corriente de la que el LED y el pin soportan.',
    fix: 'Pon una resistencia de 220 Ω entre el pin y el LED.',
  },
  'resistor-bypassed': {
    title: 'La corriente esquiva la resistencia',
    body: 'Hay un cable que llega al {LED} sin pasar por la resistencia. La corriente toma ese camino y el LED queda sin protección.',
    fix: 'Toca el cable que sobra y usa Quitar.',
  },
  short: {
    title: 'Cortocircuito',
    body: 'El pin {pin} está unido directo a GND o a otra salida, sin nada en medio. En una placa real podría dañarla.',
    fix: 'Quita el cable que une esos dos puntos.',
  },
  'led-reversed': {
    title: 'El {LED} está al revés',
    body: 'La corriente solo pasa de la pata larga (+) a la corta. La larga va hacia el pin y la corta hacia GND.',
    fix: 'Toca el {LED} y usa Girar.',
  },
  'led-shorted': {
    title: 'Las dos patas del {LED} están unidas',
    body: 'Hay un camino directo entre ellas, así que la corriente no pasa por el LED.',
    fix: 'Cada pata debe quedar en una columna distinta, sin un cable que las una.',
  },
  'led-no-ground': {
    title: 'Al {LED} le falta el camino a GND',
    body: 'La corriente sale del pin, pero no tiene por dónde volver. El circuito debe cerrarse en GND.',
    fix: 'Une la pata corta del LED con GND.',
  },
  'led-no-source': {
    title: 'Al {LED} no le llega corriente',
    body: 'Algo no está unido entre el pin y el LED. Solo se conectan los cinco agujeros de una misma columna, y la ranura del centro separa las dos mitades.',
    fix: 'Revisa que la resistencia y el cable del pin compartan columna.',
  },
  'led-always-on': {
    title: 'El {LED} no depende del programa',
    body: 'Recibe corriente fija de la placa, así que estará siempre encendido.',
    fix: 'Mueve ese cable a un pin digital.',
  },
  'wrong-pin': {
    title: 'El {LED} está en otro pin',
    body: 'El {LED} va al pin {pin}, pero el programa enciende el pin {esperado}.',
    fix: 'Mueve ese cable al pin {esperado}.',
  },
};

/** Para las lecciones que montan el LED en las columnas 5 y 6, con la resistencia hasta la 11, en sus cuatro primeros pasos. */
export const ledSteps = (pin: string): Partial<Record<LedIssueCode, Help>> => {
  const at = (code: LedIssueCode, step: number, fix = LED_HELP[code].fix): [LedIssueCode, Help] => [code, { ...LED_HELP[code], fix, step }];
  return Object.fromEntries([
    at('led-no-resistor', 1, `Pon 220 Ω entre la columna 6 y la 11, y mueve el cable del pin ${pin} a la 11.`), at('led-reversed', 0), at('led-shorted', 0),
    at('led-no-ground', 3), at('led-no-source', 2), at('led-always-on', 2, `Mueve ese cable al pin ${pin}.`), at('wrong-pin', 2),
  ]);
};
/** Lo que explica por qué el LED lleva resistencia, con los 5 V del Uno. */
export const OHM_5V = { title: '¿Por qué 220 Ω?', formula: ['I = (5 V − 2 V) / 220 Ω', 'I = 13,6 mA'], body: 'Menos de 20 mA, lo recomendado para un pin del Uno.', ohm: true };
