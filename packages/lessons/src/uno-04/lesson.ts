import type { Lesson } from '../index.ts';
import { ledSteps, OHM_5V } from '../led-help.ts';

export const uno04: Lesson = {
  id: 'uno-04',
  number: '04',
  board: 'uno',
  title: 'Botón que enciende',
  intro: 'El LED enciende mientras mantienes pulsado un botón.',
  uses: { led: '13', button: '2' },
  goal: 'button',
  file: 'boton.ino',
  steps: [
    { text: 'LED: pata larga en la columna 6, corta en la 5.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 6 a la 11.', adds: 'resistencia' },
    { text: 'Cable de señal: del pin 13 a la columna 11.', adds: 'salida' },
    { text: 'Cable negro: de GND a la columna 5.', adds: 'gnd-led' },
    { text: 'Botón sobre el canal, en las columnas 14 y 16.', adds: 'boton' },
    { text: 'Cable de señal: del pin 2 a la columna 16.', adds: 'entrada' },
    { text: 'Cable negro: de otro GND a la columna 14.', adds: 'gnd-boton' },
    { text: 'Ejecuta y mantén pulsado el botón.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 },
      { id: 'boton', kind: 'button', at: 'bb.e14' },
    ],
    wires: [
      { id: 'salida', from: 'uno.13', to: 'bb.j11' },
      { id: 'gnd-led', from: 'uno.GND1', to: 'bb.j5' },
      { id: 'entrada', from: 'uno.2', to: 'bb.j16' },
      { id: 'gnd-boton', from: 'uno.GND2', to: 'bb.j14' },
    ],
  },
  help: ledSteps('13'),
  success: {
    running: 'El LED obedece al botón. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes leer una entrada digital y decidir con if.',
  },
  tip: { title: 'Pulsado se lee LOW', body: 'Con INPUT_PULLUP el pin está en alto, y el botón lo une con GND al pulsarlo.' },
  theory: [
    { title: 'Un pin también escucha', body: 'digitalRead dice si al pin le llegan 5 V (HIGH) o 0 V (LOW). El pin 2 es una entrada; el 13, una salida.' },
    { title: '¿Qué hace INPUT_PULLUP?', body: 'Activa una resistencia dentro de la placa que mantiene el pin en alto. Sin ella, con el botón suelto el pin quedaría al aire y leería cualquier cosa.' },
    { title: 'El botón por dentro', body: 'Tiene cuatro patas, unidas de dos en dos: las de la columna 14 entre sí y las de la 16 entre sí. Al pulsarlo se unen las cuatro.' },
    { title: 'Decidir con if', body: 'Si la condición se cumple, el programa hace lo que está entre las primeras llaves. Si no, lo que va después de else.' },
    OHM_5V,
  ],
  pins: [
    { pin: '2', use: 'Entrada digital: lee el botón.' },
    { pin: '13', use: 'Salida digital: enciende el LED.' },
    { pin: 'GND', use: 'Tierra, 0 V. La placa tiene tres y son iguales: aquí se usan dos.' },
    { pin: '0 y 1', use: 'RX y TX: los usa el monitor serial. Mejor dejarlos libres.' },
  ],
};
