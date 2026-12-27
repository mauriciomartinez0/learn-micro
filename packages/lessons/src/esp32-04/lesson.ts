import type { Lesson } from '../index.ts';
import { ESP32_LED, OHM_3V3 } from '../led-help.ts';

export const esp3204: Lesson = {
  id: 'esp32-04',
  number: '04',
  board: 'esp32',
  title: 'Perilla y brillo',
  intro: 'Vas a cambiar el brillo de un LED girando una perilla.',
  uses: { led: 'D23', pot: 'D34' },
  goal: 'knob',
  file: 'brillo_esp32.ino',
  steps: [
    { text: 'LED: pata larga en la columna 6, corta en la 5.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 6 a la 11.', adds: 'resistencia' },
    { text: 'Cable de señal: de D23 a la columna 11.', adds: 'salida' },
    { text: 'Cable negro: de GND a la columna 5.', adds: 'gnd' },
    { text: 'Potenciómetro en las columnas 13, 14 y 15.', adds: 'perilla' },
    { text: 'Cable negro, abajo: de la columna 5 a la 13. Así comparten GND.', adds: 'puente' },
    { text: 'Cable de señal: de D34 a la columna 14.', adds: 'lectura' },
    { text: 'Cable rojo: de 3V3 a la columna 15.', adds: 'corriente' },
    { text: 'Ejecuta y gira la perilla.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 },
      { id: 'perilla', kind: 'pot', at: 'bb.h13', ohms: 10_000 },
    ],
    wires: [
      { id: 'salida', from: 'esp32.D23', to: 'bb.f11' },
      { id: 'gnd', from: 'esp32.GND2', to: 'bb.j5' },
      { id: 'puente', from: 'bb.i5', to: 'bb.i13' },
      { id: 'lectura', from: 'esp32.D34', to: 'bb.j14' },
      { id: 'corriente', from: 'esp32.3V3', to: 'bb.j15' },
    ],
  },
  help: ESP32_LED,
  success: {
    running: 'El brillo sigue a la perilla. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes leer un voltaje y dar una salida intermedia con PWM.',
  },
  tip: { title: 'La perilla va a 3V3', body: 'D34 solo soporta 3,3 V. Con los 5 V de VIN se dañaría la placa.' },
  theory: [
    { title: 'La perilla reparte el voltaje', body: 'Con GND en un lado y 3,3 V en el otro, la pata de en medio da un voltaje entre los dos, según el giro.' },
    { title: 'De voltaje a número', formula: ['0 V → 0', '3,3 V → 4095'], body: 'analogRead del ESP32 da de 0 a 4095: cuatro veces más detalle que el Uno, que llega a 1023.' },
    { title: 'Los extremos no son exactos', body: 'Este chip no distingue bien los voltajes muy bajos ni los muy altos. Por eso la lectura llega a 0 y a 4095 un poco antes del tope.' },
    { title: 'map cambia la escala', body: 'La lectura va de 0 a 4095, y analogWrite pide de 0 a 255. map hace la regla de tres.' },
    { title: 'Brillo con PWM', body: 'analogWrite enciende y apaga el pin 1000 veces por segundo. Cuanto más tiempo pasa encendido, más brilla el LED.' },
    { title: 'Escribir frases con printf', body: 'Serial.printf pone cada número donde hay un %d, en orden. \\n termina la línea. El Uno no tiene esta orden.' },
    { ...OHM_3V3, body: 'El ESP32 trabaja con 3,3 V, no con 5 V. Por eso el LED brilla algo menos que en un Arduino Uno.' },
  ],
  pins: [
    { pin: 'D34', use: 'Entrada analógica: mide el voltaje de la perilla. Solo sirve de entrada.' },
    { pin: 'D23', use: 'Salida con PWM: regula el brillo del LED.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V para un lado de la perilla.' },
    { pin: 'GND', use: 'Tierra, 0 V. El LED y la perilla comparten el mismo.' },
  ],
};
