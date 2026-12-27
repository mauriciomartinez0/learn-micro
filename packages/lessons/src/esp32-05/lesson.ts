import type { Lesson } from '../index.ts';

export const esp3205: Lesson = {
  id: 'esp32-05',
  number: '05',
  board: 'esp32',
  title: 'Mide una distancia',
  intro: 'Vas a conectar un sensor de 5 V a una placa de 3,3 V sin dañarla.',
  uses: { trig: 'D5', echo: 'D18' },
  goal: 'distance',
  file: 'distancia_esp32.ino',
  steps: [
    { text: 'HC-SR04 en las columnas 5 a 8: VCC en la 5.', adds: 'sensor' },
    { text: 'Resistencia de 1 kΩ, arriba: de la columna 7 a la 12.', adds: 'baja' },
    { text: 'Resistencia de 2 kΩ, arriba: de la columna 12 a la 17.', adds: 'alta' },
    { text: 'Cable negro: de GND a la columna 8.', adds: 'gnd' },
    { text: 'Cable negro, arriba: de la columna 8 a la 17.', adds: 'puente' },
    { text: 'Cable de señal: de D18 a la columna 12, donde se juntan las resistencias (ECHO).', adds: 'respuesta' },
    { text: 'Cable de señal: de D5 a la columna 6 (TRIG).', adds: 'orden' },
    { text: 'Cable rojo: de VIN a la columna 5 (VCC).', adds: 'corriente' },
    { text: 'Ejecuta, toca el sensor y cambia la distancia.' },
  ],
  solution: {
    parts: [
      { id: 'sensor', kind: 'sonar', at: 'bb.a5' },
      { id: 'baja', kind: 'resistor', a: 'bb.b7', b: 'bb.b12', ohms: 1000 },
      { id: 'alta', kind: 'resistor', a: 'bb.c12', b: 'bb.c17', ohms: 2000 },
    ],
    wires: [
      { id: 'gnd', from: 'esp32.GND2', to: 'bb.e8' },
      { id: 'puente', from: 'bb.d8', to: 'bb.d17' },
      { id: 'respuesta', from: 'esp32.D18', to: 'bb.e12' },
      { id: 'orden', from: 'esp32.D5', to: 'bb.e6' },
      { id: 'corriente', from: 'esp32.VIN', to: 'bb.e5' },
    ],
  },
  success: {
    running: 'La medida coincide con la distancia. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes medir distancias y unir una pieza de 5 V con una placa de 3,3 V.',
  },
  tip: { title: 'ECHO nunca va directo', body: 'Responde con 5 V, y los pines del ESP32 solo soportan 3,3 V. Las dos resistencias bajan el voltaje.' },
  theory: [
    { title: 'Medir con sonido', body: 'El sensor envía un sonido tan agudo que no lo oímos, y espera el eco. Cuanto más lejos está el objeto, más tarda.' },
    { title: 'De 5 V a 3,3 V', formula: ['V = 5 V × 2 kΩ / (1 kΩ + 2 kΩ)', 'V = 3,3 V'], body: 'Dos resistencias seguidas se reparten el voltaje. La de 2 kΩ se queda con dos de cada tres partes, y eso es lo que lee D18. Se llama divisor de voltaje.' },
    { title: 'TRIG sí va directo', body: 'Es una entrada del sensor, y la orden sale de la placa a 3,3 V. Al HC-SR04 le basta.' },
    { title: 'La orden y la respuesta', body: 'Un pulso de 10 µs en TRIG da la orden. ECHO queda en alto lo que tarda el sonido, y pulseIn mide ese tiempo.' },
    { title: '¿Por qué se divide entre 58?', formula: ['Sonido: 0,0343 cm por µs', '2 cm / 0,0343 ≈ 58 µs'], body: 'Por cada centímetro de distancia, el sonido recorre dos: uno de ida y otro de vuelta.' },
    { title: 'Las franjas dicen el valor', body: '1 kΩ: marrón, negro y rojo. 2 kΩ: rojo, negro y rojo. Las dos primeras son cifras, y la tercera, cuántos ceros se añaden. kΩ significa mil ohmios.' },
  ],
  pins: [
    { pin: 'D5', use: 'Salida digital: da la orden por TRIG.' },
    { pin: 'D18', use: 'Entrada digital: escucha la respuesta de ECHO, ya a 3,3 V.' },
    { pin: 'VIN', use: 'Los 5 V del USB, para el sensor. Nunca lo unas a un pin.' },
    { pin: 'GND', use: 'Tierra, 0 V. La comparten el sensor y la resistencia de 2 kΩ.' },
  ],
};
