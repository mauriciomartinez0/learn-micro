import type { Lesson } from '../index.ts';

export const uno06: Lesson = {
  id: 'uno-06',
  number: '06',
  board: 'uno',
  title: 'Mide una distancia',
  intro: 'Vas a medir con sonido a cuántos centímetros está un objeto.',
  uses: { trig: '8', echo: '7' },
  goal: 'distance',
  file: 'distancia.ino',
  steps: [
    { text: 'HC-SR04 en las columnas 8 a 11: VCC en la 8.', adds: 'sensor' },
    { text: 'Cable rojo: de 5V a la columna 8 (VCC).', adds: 'corriente' },
    { text: 'Cable de señal: del pin 8 a la columna 9 (TRIG).', adds: 'orden' },
    { text: 'Cable de señal: del pin 7 a la columna 10 (ECHO).', adds: 'respuesta' },
    { text: 'Cable negro: de GND a la columna 11.', adds: 'gnd' },
    { text: 'Ejecuta, toca el sensor y cambia la distancia.' },
  ],
  solution: {
    parts: [{ id: 'sensor', kind: 'sonar', at: 'bb.a8' }],
    wires: [
      { id: 'corriente', from: 'uno.5V', to: 'bb.b8' },
      { id: 'orden', from: 'uno.8', to: 'bb.b9' },
      { id: 'respuesta', from: 'uno.7', to: 'bb.b10' },
      { id: 'gnd', from: 'uno.GND1', to: 'bb.b11' },
    ],
  },
  success: {
    running: 'La medida coincide con la distancia. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes medir distancias con el HC-SR04.',
  },
  tip: { title: 'TRIG y ECHO no son iguales', body: 'TRIG recibe la orden de medir y ECHO responde. Si se cruzan, la medida siempre da 0.' },
  theory: [
    { title: 'Medir con sonido', body: 'El sensor envía un sonido tan agudo que no lo oímos, y espera el eco. Cuanto más lejos está el objeto, más tarda.' },
    { title: 'La orden y la respuesta', body: 'Un pulso de 10 µs en TRIG da la orden. ECHO queda en alto lo que tarda el sonido, y pulseIn mide ese tiempo.' },
    { title: '¿Por qué se divide entre 58?', formula: ['Sonido: 0,0343 cm por µs', '2 cm / 0,0343 ≈ 58 µs'], body: 'Por cada centímetro de distancia, el sonido recorre dos: uno de ida y otro de vuelta.' },
    { title: 'Con ESP32 o Pico', body: 'ECHO sale a 5 V y sus pines son de 3,3 V. Allí hay que bajar el voltaje con dos resistencias.' },
  ],
  pins: [
    { pin: '8', use: 'Salida digital: da la orden por TRIG.' },
    { pin: '7', use: 'Entrada digital: escucha la respuesta de ECHO.' },
    { pin: '5V', use: 'Corriente fija para el sensor.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente.' },
  ],
};
