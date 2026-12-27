import type { Lesson } from '../index.ts';

export const robot02: Lesson = {
  id: 'robot-02',
  number: '02',
  board: 'uno',
  title: 'Barrera que se abre sola',
  intro: 'Si algo está a menos de 20 cm, el servo gira a 90°.',
  uses: { trig: '8', echo: '7', servo: '6' },
  goal: 'gate',
  first: { sonar: 60 },
  file: 'barrera.ino',
  steps: [
    { text: 'HC-SR04 en las columnas 8 a 11: VCC en la 8.', adds: 'sensor' },
    { text: 'Servo: su enchufe arriba, en las columnas 13, 14 y 15.', adds: 'servo' },
    { text: 'Cable rojo: de 5V a la columna 8 (VCC).', adds: 'corriente' },
    { text: 'Cable rojo, arriba: de la columna 8 a la 14 (rojo). Así comparten los 5 V.', adds: 'puente' },
    { text: 'Cables negros: de GND a la columna 11, y de otro GND a la 13 (café).', adds: ['gnd', 'gnd-servo'] },
    { text: 'Cables de señal: del pin 8 a la columna 9 (TRIG), y del 7 a la 10 (ECHO).', adds: ['orden', 'respuesta'] },
    { text: 'Cable de señal: del pin 6 a la columna 15 (naranja).', adds: 'senal' },
    { text: 'Ejecuta, toca el sensor y acerca el objeto. Luego aléjalo.' },
  ],
  solution: {
    parts: [{ id: 'sensor', kind: 'sonar', at: 'bb.a8' }, { id: 'servo', kind: 'servo', at: 'bb.c13', x: 552, y: 212 }],
    wires: [
      { id: 'corriente', from: 'uno.5V', to: 'bb.e8' },
      { id: 'puente', from: 'bb.d8', to: 'bb.d14' },
      { id: 'gnd', from: 'uno.GND1', to: 'bb.e11' },
      { id: 'gnd-servo', from: 'uno.GND2', to: 'bb.e13' },
      { id: 'orden', from: 'uno.8', to: 'bb.e9' },
      { id: 'respuesta', from: 'uno.7', to: 'bb.e10' },
      { id: 'senal', from: 'uno.6', to: 'bb.e15' },
    ],
  },
  success: {
    running: 'La barrera se abre y se cierra sola. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes hacer que un sensor mueva un motor: eso es un robot.',
  },
  tip: { title: 'Energía del servo', body: 'Sin carga basta el 5V del Uno. Con carga, usa una fuente aparte de 5 V y une los GND.' },
  theory: [
    { title: 'Medir, decidir y mover', body: 'Un robot repite siempre lo mismo: mide con un sensor, decide con el programa y actúa con un motor. Este lo hace unas nueve veces por segundo.' },
    { title: 'Decidir en una línea', body: '«cerca» es de tipo bool: solo vale sí o no. «cerca ? 90 : 0» elige entre dos valores: 90 si es sí, 0 si es no.' },
    { title: 'Compartir los 5 V', body: 'El Uno tiene un solo pin 5V. El cable que va de la columna 8 a la 14 lleva esos mismos 5 V hasta el servo.' },
    { title: 'Justo en el límite', body: 'Con un sensor real, la medida sube y baja un poco. Cerca de los 20 cm, la barrera puede temblar. Se arregla abriendo a los 20 y cerrando a los 25.' },
  ],
  pins: [
    { pin: '8', use: 'Salida digital: da la orden por TRIG.' },
    { pin: '7', use: 'Entrada digital: escucha la respuesta de ECHO.' },
    { pin: '~6', use: 'Salida digital: envía los pulsos que mueven el servo.' },
    { pin: '5V', use: 'Corriente fija para el sensor y el servo.' },
    { pin: 'GND', use: 'Tierra, 0 V. El Uno tiene tres y son el mismo punto.' },
  ],
};
