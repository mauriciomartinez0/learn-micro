import type { Lesson } from '../index.ts';
import { ledSteps, OHM_5V } from '../led-help.ts';

export const uno05: Lesson = {
  id: 'uno-05',
  number: '05',
  board: 'uno',
  title: 'Perilla y brillo',
  intro: 'Vas a cambiar el brillo de un LED girando una perilla.',
  uses: { led: '9', pot: 'A0' },
  goal: 'knob',
  file: 'brillo.ino',
  steps: [
    { text: 'LED: pata larga en la columna 6, corta en la 5.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 6 a la 11.', adds: 'resistencia' },
    { text: 'Cable de señal: del pin 9 a la columna 11.', adds: 'salida' },
    { text: 'Cable negro: de GND a la columna 5.', adds: 'gnd-led' },
    { text: 'Potenciómetro en las columnas 13, 14 y 15.', adds: 'perilla' },
    { text: 'Cable negro: de otro GND a la columna 13.', adds: 'gnd-perilla' },
    { text: 'Cable de señal: de A0 a la columna 14.', adds: 'lectura' },
    { text: 'Cable rojo: de 5V a la columna 15.', adds: 'corriente' },
    { text: 'Ejecuta y gira la perilla.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 },
      { id: 'perilla', kind: 'pot', at: 'bb.h13', ohms: 10_000 },
    ],
    wires: [
      { id: 'salida', from: 'uno.9', to: 'bb.j11' },
      { id: 'gnd-led', from: 'uno.GND1', to: 'bb.j5' },
      { id: 'gnd-perilla', from: 'uno.GND2', to: 'bb.j13' },
      { id: 'lectura', from: 'uno.A0', to: 'bb.j14' },
      { id: 'corriente', from: 'uno.5V', to: 'bb.j15' },
    ],
  },
  help: ledSteps('9'),
  success: {
    running: 'El brillo sigue a la perilla. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes leer un voltaje y dar una salida intermedia con PWM.',
  },
  tip: { title: 'Busca la marca ~', body: 'Los brillos intermedios solo salen en los pines con ~. El 9 es uno de ellos.' },
  theory: [
    { title: 'La perilla reparte el voltaje', body: 'Con GND en un lado y 5 V en el otro, la pata de en medio da un voltaje entre 0 y 5 V, según el giro.' },
    { title: 'De voltaje a número', formula: ['2,5 V / 5 V × 1023 ≈ 512'], body: 'analogRead convierte de 0 a 5 V en un número de 0 a 1023. En el Uno solo pueden hacerlo los pines A0 a A5.' },
    { title: 'map cambia la escala', body: 'La lectura va de 0 a 1023, y analogWrite pide de 0 a 255. map hace la regla de tres.' },
    { title: 'Brillo con PWM', body: 'analogWrite enciende y apaga el pin unas 490 veces por segundo. Cuanto más tiempo pasa encendido, más brilla el LED.' },
    OHM_5V,
  ],
  pins: [
    { pin: 'A0', use: 'Entrada analógica: mide el voltaje de la perilla.' },
    { pin: '~9', use: 'Salida con PWM: regula el brillo del LED.' },
    { pin: '5V', use: 'Corriente fija para un lado de la perilla.' },
    { pin: 'GND', use: 'Tierra, 0 V. La placa tiene tres y son iguales: aquí se usan dos.' },
  ],
};
