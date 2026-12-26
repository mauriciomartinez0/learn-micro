import type { Lesson } from '../index.ts';
import { LED_HELP, OHM_5V } from '../led-help.ts';

export const uno03: Lesson = {
  id: 'uno-03',
  number: '03',
  board: 'uno',
  title: 'Semáforo con tres LED',
  intro: 'Vas a encender tres LED por turnos: rojo, verde y amarillo.',
  uses: { lights: { red: '13', yellow: '12', green: '11' } },
  goal: 'lights',
  file: 'semaforo.ino',
  steps: [
    { text: 'LED rojo, arriba del canal: pata larga en la columna 3, corta en la 2.', adds: 'rojo' },
    { text: 'LED amarillo, arriba: larga en la columna 8, corta en la 7.', adds: 'amarillo' },
    { text: 'LED verde, arriba: larga en la columna 13, corta en la 12.', adds: 'verde' },
    { text: 'Tres resistencias de 220 Ω que cruzan el canal, en las columnas 3, 8 y 13.', adds: ['resistencia-rojo', 'resistencia-amarillo', 'resistencia-verde'] },
    { text: 'Cable de señal: del pin 13 a la columna 3, abajo.', adds: 'senal-rojo' },
    { text: 'Cable de señal: del pin 12 a la columna 8, abajo.', adds: 'senal-amarillo' },
    { text: 'Cable de señal: del pin 11 a la columna 13, abajo.', adds: 'senal-verde' },
    { text: 'Cable negro: de GND a la columna 2, arriba.', adds: 'gnd' },
    { text: 'Dos cables más, arriba: de la columna 2 a la 7, y de la 7 a la 12.', adds: ['puente-1', 'puente-2'] },
    { text: 'Ejecuta y mira el orden de las luces.' },
  ],
  solution: {
    parts: [
      { id: 'rojo', kind: 'led', color: 'red', anode: 'bb.b3', cathode: 'bb.b2' },
      { id: 'amarillo', kind: 'led', color: 'yellow', anode: 'bb.b8', cathode: 'bb.b7' },
      { id: 'verde', kind: 'led', color: 'green', anode: 'bb.b13', cathode: 'bb.b12' },
      { id: 'resistencia-rojo', kind: 'resistor', a: 'bb.e3', b: 'bb.h3', ohms: 220 },
      { id: 'resistencia-amarillo', kind: 'resistor', a: 'bb.e8', b: 'bb.h8', ohms: 220 },
      { id: 'resistencia-verde', kind: 'resistor', a: 'bb.e13', b: 'bb.h13', ohms: 220 },
    ],
    wires: [
      { id: 'senal-rojo', from: 'uno.13', to: 'bb.j3' },
      { id: 'senal-amarillo', from: 'uno.12', to: 'bb.j8' },
      { id: 'senal-verde', from: 'uno.11', to: 'bb.j13' },
      { id: 'gnd', from: 'uno.GND1', to: 'bb.e2' },
      { id: 'puente-1', from: 'bb.c2', to: 'bb.c7' },
      { id: 'puente-2', from: 'bb.d7', to: 'bb.d12' },
    ],
  },
  help: {
    'wrong-pin': {
      ...LED_HELP['wrong-pin'],
      title: 'El {LED} está en otro pin',
      body: 'El {LED} va al pin {pin}, pero el programa lo enciende desde el pin {esperado}.',
    },
    'led-no-ground': {
      ...LED_HELP['led-no-ground'],
      fix: 'Une su pata corta con la columna 2, que va a GND.',
    },
  },
  success: {
    running: 'Rojo, verde y amarillo, uno a la vez. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes manejar varias salidas y darles un orden.',
  },
  tip: { title: 'Arriba y abajo no se tocan', body: 'El canal del centro separa las dos mitades. Cada resistencia lo cruza: une su LED, arriba, con el cable del pin, abajo.' },
  theory: [
    { title: 'Un pin para cada luz', body: 'Cada LED tiene su propio pin, y el programa los enciende por separado. Con nombres como ROJO y VERDE se lee mejor que con números.' },
    { title: 'El orden es el programa', body: 'loop hace sus órdenes de arriba abajo, una por una. Al llegar al final vuelve a empezar: por eso después del amarillo sale otra vez el rojo.' },
    { title: 'Apagar antes de seguir', body: 'Un pin se queda como lo dejas. Si no apagas el rojo con LOW, seguirá encendido junto con el verde.' },
    { title: 'Un solo GND para todos', body: 'La corriente de los tres LED vuelve por el mismo cable. Los dos puentes unen sus patas cortas.' },
    { title: '¿Por qué tres resistencias?', body: 'Con una sola para todos, dos LED encendidos a la vez se repartirían la corriente y brillarían menos.' },
    OHM_5V,
  ],
  pins: [
    { pin: '13', use: 'Salida digital: LED rojo. También enciende la luz L de la placa.' },
    { pin: '12', use: 'Salida digital: LED amarillo.' },
    { pin: '~11', use: 'Salida digital: LED verde.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente de los tres LED.' },
  ],
};
