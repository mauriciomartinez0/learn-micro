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
/** Para las lecciones de la Pico, que montan el LED de GP15 en las columnas 10 y 11 en sus cuatro primeros pasos. */
export const PICO_LED: Record<LedIssueCode, Help> = {
  'led-no-resistor': {
    title: 'Falta una resistencia',
    body: 'El LED está conectado directo entre {pin} y GND. Pasaría más corriente de la que el LED y el pin soportan.',
    fix: 'Pon 220 Ω entre la columna 5 y la 10, y lleva el cable de GP15 a la 5.',
    step: 1,
  },
  'resistor-bypassed': {
    title: 'La corriente esquiva la resistencia',
    body: 'Hay un cable que llega al LED sin pasar por la resistencia. La corriente toma ese camino y el LED queda sin protección.',
    fix: 'Toca el cable que sobra y usa Quitar.',
  },
  short: {
    title: 'Cortocircuito',
    body: 'El pin {pin} está unido directo a GND o a otra salida, sin nada en medio. En una placa real podría dañarla.',
    fix: 'Quita el cable que une esos dos puntos.',
  },
  'led-reversed': {
    title: 'El LED está al revés',
    body: 'La corriente solo pasa de la pata larga (+) a la corta. La larga va hacia GP15 y la corta hacia GND.',
    fix: 'Toca el LED y usa Girar.',
    step: 0,
  },
  'led-shorted': {
    title: 'Las dos patas están unidas',
    body: 'Hay un camino directo entre las dos patas del LED, así que la corriente no pasa por él.',
    fix: 'Cada pata debe quedar en una columna distinta, sin un cable que las una.',
    step: 0,
  },
  'led-no-ground': {
    title: 'Falta el camino a GND',
    body: 'La corriente sale del pin, pero no tiene por dónde volver. El circuito debe cerrarse en GND.',
    fix: 'Une la pata corta del LED con cualquier GND de la placa.',
    step: 3,
  },
  'led-no-source': {
    title: 'Al LED no le llega corriente',
    body: 'Algo no está unido entre GP15 y el LED. Solo se conectan los cinco agujeros de una misma columna, y la ranura del centro separa las dos mitades.',
    fix: 'Revisa que la resistencia y el cable de GP15 compartan columna.',
    step: 2,
  },
  'led-always-on': {
    title: 'El LED no depende del programa',
    body: 'Recibe corriente fija de la placa, así que estará siempre encendido.',
    fix: 'Mueve ese cable a GP15.',
    step: 2,
  },
  'wrong-pin': {
    title: 'El cable está en otro pin',
    body: 'El LED va a {pin}, pero el programa enciende {esperado}.',
    fix: 'Mueve ese cable a {esperado}: es el último de la izquierda.',
    step: 2,
  },
};
/** Para las lecciones del ESP32, que montan el LED de D23 en las columnas 5 y 6, con la resistencia hasta la 11, en sus cuatro primeros pasos. */
export const ESP32_LED: Record<LedIssueCode, Help> = {
  'led-no-resistor': {
    title: 'Falta una resistencia',
    body: 'El LED está conectado directo entre {pin} y GND. Pasaría más corriente de la que el LED y el pin soportan.',
    fix: 'Pon 220 Ω entre la columna 6 y la 11, y lleva el cable de D23 a la 11.',
    step: 1,
  },
  'resistor-bypassed': {
    title: 'La corriente esquiva la resistencia',
    body: 'Hay un cable que llega al LED sin pasar por la resistencia. La corriente toma ese camino y el LED queda sin protección.',
    fix: 'Toca el cable que sobra y usa Quitar.',
  },
  short: {
    title: 'Cortocircuito',
    body: 'El pin {pin} está unido directo a GND o a otra salida, sin nada en medio. En una placa real podría dañarla.',
    fix: 'Quita el cable que une esos dos puntos.',
  },
  'led-reversed': {
    title: 'El LED está al revés',
    body: 'La corriente solo pasa de la pata larga (+) a la corta. La larga va hacia D23 y la corta hacia GND.',
    fix: 'Toca el LED y usa Girar.',
    step: 0,
  },
  'led-shorted': {
    title: 'Las dos patas están unidas',
    body: 'Hay un camino directo entre las dos patas del LED, así que la corriente no pasa por él.',
    fix: 'Cada pata debe quedar en una columna distinta, sin un cable que las una.',
    step: 0,
  },
  'led-no-ground': {
    title: 'Falta el camino a GND',
    body: 'La corriente sale del pin, pero no tiene por dónde volver. El circuito debe cerrarse en GND.',
    fix: 'Une la pata corta del LED con cualquiera de los dos GND.',
    step: 3,
  },
  'led-no-source': {
    title: 'Al LED no le llega corriente',
    body: 'Algo no está unido entre D23 y el LED. Solo se conectan los cinco agujeros de una misma columna, y la ranura del centro separa las dos mitades.',
    fix: 'Revisa que la resistencia y el cable de D23 compartan columna.',
    step: 2,
  },
  'led-always-on': {
    title: 'El LED no depende del programa',
    body: 'Recibe corriente fija de la placa, así que estará siempre encendido.',
    fix: 'Mueve ese cable a D23.',
    step: 2,
  },
  'wrong-pin': {
    title: 'El cable está en otro pin',
    body: 'El LED va a {pin}, pero el programa enciende {esperado}.',
    fix: 'Mueve el cable de D23 a {esperado}: es el primero de la derecha.',
    step: 2,
  },
};
/** Lo mismo que OHM_5V, con los 3,3 V de la Pico. */
export const OHM_3V3 = { title: 'Corriente del LED', formula: ['I = (3,3 V − 2 V) / 220 Ω', 'I = 5,9 mA'], body: 'La Pico trabaja con 3,3 V, no con 5 V. Por eso el LED brilla algo menos que en un Arduino Uno.', ohm: true };
