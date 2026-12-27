import type { Lesson } from '../index.ts';
import { OHM_3V3, PICO_LED } from '../led-help.ts';

export const pico04: Lesson = {
  id: 'pico-04',
  number: '04',
  board: 'pico',
  title: 'Perilla y brillo',
  intro: 'Vas a cambiar el brillo de un LED girando una perilla.',
  uses: { led: 'GP15', pot: 'GP26' },
  goal: 'knob',
  file: 'main.py',
  steps: [
    { text: 'LED: pata larga en la columna 10, corta en la 11.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 5 a la 10.', adds: 'resistencia' },
    { text: 'Cable de señal: de GP15 a la columna 5.', adds: 'salida' },
    { text: 'Cable negro: de GND (pin 18) a la columna 11.', adds: 'gnd-led' },
    { text: 'Potenciómetro en las columnas 13, 14 y 15.', adds: 'perilla' },
    { text: 'Cable negro: de GND (pin 13) a la columna 13.', adds: 'gnd-perilla' },
    { text: 'Cable de señal: de GP26 (pin 31) a la columna 14.', adds: 'lectura' },
    { text: 'Cable rojo: de 3V3 (pin 36) a la columna 15.', adds: 'corriente' },
    { text: 'Ejecuta y gira la perilla.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g10', cathode: 'bb.g11' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h5', b: 'bb.h10', ohms: 220 },
      { id: 'perilla', kind: 'pot', at: 'bb.h13', ohms: 10_000 },
    ],
    wires: [
      { id: 'salida', from: 'pico.GP15', to: 'bb.j5' },
      { id: 'gnd-led', from: 'pico.GND18', to: 'bb.j11' },
      { id: 'gnd-perilla', from: 'pico.GND13', to: 'bb.j13' },
      { id: 'lectura', from: 'pico.GP26', to: 'bb.j14' },
      { id: 'corriente', from: 'pico.3V3', to: 'bb.j15' },
    ],
  },
  help: PICO_LED,
  success: {
    running: 'El brillo sigue a la perilla. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes leer un voltaje y dar una salida intermedia con PWM.',
  },
  tip: { title: 'La perilla va a 3V3', body: 'GP26 solo soporta 3,3 V. Con los 5 V de VBUS se dañaría la placa.' },
  theory: [
    { title: 'La perilla reparte el voltaje', body: 'Con GND en un lado y 3,3 V en el otro, la pata de en medio da un voltaje entre los dos, según el giro.' },
    { title: 'De voltaje a número', formula: ['0 V → 0', '3,3 V → 65535'], body: 'read_u16 convierte el voltaje en un número de 16 bits. En la Pico solo pueden medirlo GP26, GP27 y GP28.' },
    { title: 'Brillo con PWM', body: 'El pin enciende y apaga el LED 1000 veces por segundo. duty_u16 dice qué parte de ese tiempo está encendido: 0 es nada y 65535, todo.' },
    { title: 'La misma escala', body: 'La lectura y el brillo van de 0 a 65535, así que se pasa una a la otra sin cuentas. Solo se calcula el porcentaje que sale en la consola.' },
    { title: 'Dos barras: //', body: '// divide y deja solo la parte entera: 7 // 2 da 3. Así el porcentaje sale sin decimales.' },
    OHM_3V3,
  ],
  pins: [
    { pin: 'GP26', use: 'Entrada analógica: mide el voltaje de la perilla. Es el pin 31.' },
    { pin: 'GP15', use: 'Salida con PWM: regula el brillo del LED. En la Pico, todos los pines GP pueden hacerlo.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V para un lado de la perilla. Es el pin 36.' },
    { pin: 'GND', use: 'Tierra, 0 V. La placa tiene ocho y son iguales: aquí se usan dos.' },
  ],
};
