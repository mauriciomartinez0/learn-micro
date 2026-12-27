import type { Lesson } from '../index.ts';

export const robot01: Lesson = {
  id: 'robot-01',
  number: '01',
  board: 'uno',
  title: 'Sensor de reversa',
  intro: 'Como el de un carro: pita más rápido cuanto más cerca está el objeto.',
  uses: { trig: '8', echo: '7', buzzer: '9' },
  goal: 'rhythm',
  first: { sonar: 60 },
  file: 'reversa.ino',
  steps: [
    { text: 'HC-SR04 en las columnas 8 a 11: VCC en la 8.', adds: 'sensor' },
    { text: 'Zumbador, abajo: pata larga (+) en la columna 13 y corta en la 16.', adds: 'zumbador' },
    { text: 'Cable rojo: de 5V a la columna 8 (VCC).', adds: 'corriente' },
    { text: 'Cables negros: de GND a la columna 11, y de otro GND a la 16.', adds: ['gnd', 'gnd-zumbador'] },
    { text: 'Cables de señal: del pin 8 a la columna 9 (TRIG), y del 7 a la 10 (ECHO).', adds: ['orden', 'respuesta'] },
    { text: 'Cable de señal: del pin 9 a la columna 13 (+).', adds: 'pitido' },
    { text: 'Ejecuta, toca el sensor y acerca el objeto.' },
  ],
  solution: {
    parts: [{ id: 'sensor', kind: 'sonar', at: 'bb.a8' }, { id: 'zumbador', kind: 'buzzer', at: 'bb.h13' }],
    wires: [
      { id: 'corriente', from: 'uno.5V', to: 'bb.e8' },
      { id: 'gnd', from: 'uno.GND1', to: 'bb.e11' },
      { id: 'gnd-zumbador', from: 'uno.GND2', to: 'bb.j16' },
      { id: 'orden', from: 'uno.8', to: 'bb.e9' },
      { id: 'respuesta', from: 'uno.7', to: 'bb.e10' },
      { id: 'pitido', from: 'uno.9', to: 'bb.j13' },
    ],
  },
  success: {
    running: 'El ritmo cambia con la distancia. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes convertir una medida en un aviso que se oye.',
  },
  tip: { title: 'La pata larga es el +', body: 'Muchos zumbadores llevan también un + encima. Al revés no suenan.' },
  theory: [
    { title: 'Del número al ritmo', formula: ['espera = cm × 10', '40 cm → 400 ms', '10 cm → 100 ms'], body: 'Entre un pitido y el siguiente, el programa espera más cuanto más lejos está el objeto. Así la distancia se oye.' },
    { title: 'Zumbador activo', body: 'Lleva dentro su propio circuito de sonido: pita con solo encender el pin. Uno pasivo necesita la orden tone(), que le marca el tono.' },
    { title: '¿Por qué cm > 0?', body: 'Si el eco no vuelve, pulseIn da 0. Sin esa condición, pitaría por un objeto que no está.' },
    { title: 'Hasta dónde llega un pin', body: 'Este zumbador gasta como mucho unos 30 mA, y un pin del Uno aguanta hasta 40. Un motor pide mucho más: por eso necesita un controlador.' },
  ],
  pins: [
    { pin: '8', use: 'Salida digital: da la orden por TRIG.' },
    { pin: '7', use: 'Entrada digital: escucha la respuesta de ECHO.' },
    { pin: '~9', use: 'Salida digital: enciende el zumbador.' },
    { pin: '5V', use: 'Corriente fija para el sensor.' },
    { pin: 'GND', use: 'Tierra, 0 V. El Uno tiene tres y son el mismo punto.' },
  ],
};
