import type { Lesson } from '../index.ts';

export const uno07: Lesson = {
  id: 'uno-07',
  number: '07',
  board: 'uno',
  title: 'Mueve un servo',
  intro: 'Vas a llevar un motor a 0, 90 y 180 grados.',
  uses: { servo: '6' },
  goal: 'servo',
  file: 'servo.ino',
  steps: [
    { text: 'Servo: su enchufe en las columnas 13, 14 y 15.', adds: 'servo' },
    { text: 'Cable negro: de GND a la columna 13 (café).', adds: 'gnd' },
    { text: 'Cable rojo: de 5V a la columna 14 (rojo).', adds: 'corriente' },
    { text: 'Cable de señal: del pin 6 a la columna 15 (naranja).', adds: 'senal' },
    { text: 'Ejecuta y mira cómo gira.' },
  ],
  solution: {
    parts: [{ id: 'servo', kind: 'servo', at: 'bb.h13', x: 552, y: 212 }],
    wires: [
      { id: 'gnd', from: 'uno.GND2', to: 'bb.j13' },
      { id: 'corriente', from: 'uno.5V', to: 'bb.j14' },
      { id: 'senal', from: 'uno.6', to: 'bb.j15' },
    ],
  },
  success: {
    running: 'El servo va y vuelve. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes mover un servo a un ángulo exacto.',
  },
  tip: { title: 'Energía del servo', body: 'Sin carga basta el 5V del Uno. Con carga, usa una fuente aparte de 5 V y une los GND.' },
  theory: [
    { title: '¿Qué hace un servo?', body: 'Es un motor que gira hasta el ángulo que se le pide y se queda ahí. El SG90 va de 0 a 180 grados.' },
    { title: 'El ángulo viaja en un pulso', body: 'La placa envía un pulso 50 veces por segundo. Uno de unos 0,5 ms lleva el servo a 0 grados, y uno de 2,4 ms, a 180.' },
    { title: 'Usar una librería', body: '#include <Servo.h> trae órdenes ya hechas: attach dice en qué pin está el servo, y write, a qué ángulo va.' },
    { title: 'Darle tiempo', body: 'write no espera a que el servo llegue. Por eso va seguido de delay: girar 180 grados le toma unos 0,4 segundos.' },
  ],
  pins: [
    { pin: '6', use: 'Salida digital: envía los pulsos del ángulo.' },
    { pin: '5V', use: 'Corriente fija para el servo.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente.' },
    { pin: '~9 y ~10', use: 'Con la librería Servo pierden el PWM: no sirven para regular un brillo.' },
  ],
};
