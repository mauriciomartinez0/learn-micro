import type { Lesson } from '../index.ts';
import { ESP32_LED, OHM_3V3 } from '../led-help.ts';

export const esp3203: Lesson = {
  id: 'esp32-03',
  number: '03',
  board: 'esp32',
  title: 'Enciende y apaga con un botón',
  intro: 'Un toque enciende el LED y otro lo apaga, como un interruptor.',
  uses: { led: 'D23', button: 'D22' },
  goal: 'toggle',
  file: 'interruptor_esp32.ino',
  steps: [
    { text: 'LED: pata larga en la columna 6, corta en la 5.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 6 a la 11.', adds: 'resistencia' },
    { text: 'Cable de señal: de D23 a la columna 11.', adds: 'salida' },
    { text: 'Cable negro: de GND a la columna 5.', adds: 'gnd' },
    { text: 'Botón sobre el canal, en las columnas 14 y 16.', adds: 'boton' },
    { text: 'Cable de señal: de D22 a la columna 14.', adds: 'entrada' },
    { text: 'Cable negro, abajo: de la columna 5 a la 16. Así comparten GND.', adds: 'puente' },
    { text: 'Ejecuta y pulsa el botón dos veces.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 },
      { id: 'boton', kind: 'button', at: 'bb.e14' },
    ],
    wires: [
      { id: 'salida', from: 'esp32.D23', to: 'bb.f11' },
      { id: 'gnd', from: 'esp32.GND2', to: 'bb.j5' },
      { id: 'entrada', from: 'esp32.D22', to: 'bb.a14' },
      { id: 'puente', from: 'bb.i5', to: 'bb.i16' },
    ],
  },
  help: ESP32_LED,
  success: {
    running: 'Un toque enciende y otro apaga. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes hacer que un programa recuerde lo que pasó antes.',
  },
  tip: { title: 'Pulsado se lee LOW', body: 'Con INPUT_PULLUP el pin está en alto, y el botón lo une con GND al pulsarlo.' },
  theory: [
    { title: 'El programa recuerda', body: 'La variable «encendido» guarda cómo está el LED. Es de tipo bool: solo puede valer true (sí) o false (no).' },
    { title: 'El signo ! da la vuelta', body: '«encendido = !encendido» cambia true por false y false por true. Con esa sola orden, cada toque hace lo contrario del anterior.' },
    { title: 'Solo cuenta el momento de pulsar', body: '«antes == HIGH && ahora == LOW» se cumple una vez por toque, justo al pulsar. && pide que se cumplan las dos cosas.' },
    { title: '¿Para qué es delay(20)?', body: 'Al pulsar un botón real, el metal rebota unos milisegundos y parecería que se pulsó varias veces. Esa pausa evita leer los rebotes.' },
    { title: 'Un solo GND para todo', body: 'La columna 5 ya está unida a GND. El cable que va de la 5 a la 16 lleva ese mismo GND hasta el botón.' },
    { ...OHM_3V3, body: 'El ESP32 trabaja con 3,3 V, no con 5 V. Por eso el LED brilla algo menos que en un Arduino Uno.' },
  ],
  pins: [
    { pin: 'D22', use: 'Entrada digital: lee el botón. En el código es el 22.' },
    { pin: 'D23', use: 'Salida digital: enciende el LED. En el código es el 23.' },
    { pin: 'GND', use: 'Tierra, 0 V. El LED y el botón comparten el mismo.' },
  ],
};
