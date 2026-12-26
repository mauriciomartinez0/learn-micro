import type { Lesson } from '../index.ts';

export const pico02: Lesson = {
  id: 'pico-02',
  number: '02',
  board: 'pico',
  title: 'LED en GP15 con MicroPython',
  intro: 'Enciende y apaga un LED desde Python.',
  uses: { led: 'GP15' },
  goal: 'blink',
  file: 'main.py',
  steps: [
    { text: 'LED: pata larga en la columna 10, corta en la 11.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 5 a la 10.', adds: 'resistencia' },
    { text: 'Cable amarillo: de GP15 a la columna 5.', adds: 'senal' },
    { text: 'Cable negro: de GND (pin 18) a la columna 11.', adds: 'gnd' },
    { text: 'Ejecuta y mira la consola.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g10', cathode: 'bb.g11' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h5', b: 'bb.h10', ohms: 220 },
    ],
    wires: [
      { id: 'senal', from: 'pico.GP15', to: 'bb.j5' },
      { id: 'gnd', from: 'pico.GND18', to: 'bb.j11' },
    ],
  },
  help: {
    'led-no-resistor': {
      title: 'Falta una resistencia',
      body: 'El LED está conectado directo entre {pin} y GND. Pasaría más corriente de la que el LED y el pin soportan.',
      fix: 'Pon 220 Ω entre la columna 5 y la 10, y lleva el cable amarillo a la 5.',
      step: 1,
    },
    'resistor-bypassed': {
      title: 'La corriente esquiva la resistencia',
      body: 'Hay un cable que llega al LED sin pasar por la resistencia. La corriente toma ese camino y el LED queda sin protección.',
      fix: 'Toca el cable que sobra y usa Quitar.',
    },
    short: {
      title: 'Cortocircuito',
      body: 'El pin {pin} está unido directo a GND o a otra salida, sin nada en medio. En una placa real podría dañarla.',
      fix: 'Quita el cable que une esos dos puntos.',
    },
    'led-reversed': {
      title: 'El LED está al revés',
      body: 'La corriente solo pasa de la pata larga (+) a la corta. La larga va hacia GP15 y la corta hacia GND.',
      fix: 'Toca el LED y usa Girar.',
      step: 0,
    },
    'led-shorted': {
      title: 'Las dos patas están unidas',
      body: 'Hay un camino directo entre las dos patas del LED, así que la corriente no pasa por él.',
      fix: 'Cada pata debe quedar en una columna distinta, sin un cable que las una.',
      step: 0,
    },
    'led-no-ground': {
      title: 'Falta el camino a GND',
      body: 'La corriente sale del pin, pero no tiene por dónde volver. El circuito debe cerrarse en GND.',
      fix: 'Une la pata corta del LED con cualquier GND de la placa.',
      step: 3,
    },
    'led-no-source': {
      title: 'Al LED no le llega corriente',
      body: 'Algo no está unido entre GP15 y el LED. Solo se conectan los cinco agujeros de una misma columna, y la ranura del centro separa las dos mitades.',
      fix: 'Revisa que la resistencia y el cable amarillo compartan columna.',
      step: 2,
    },
    'led-always-on': {
      title: 'El LED no depende del programa',
      body: 'Recibe corriente fija de la placa, así que estará siempre encendido.',
      fix: 'Mueve ese cable a GP15.',
      step: 2,
    },
    'wrong-pin': {
      title: 'El cable está en otro pin',
      body: 'El LED va a {pin}, pero el programa enciende {esperado}.',
      fix: 'Mueve el cable amarillo a {esperado}: es el último de la izquierda.',
      step: 2,
    },
  },
  success: {
    running: 'El LED cambia cada segundo. Toca Comprobar para terminar la lección.',
    done: 'Ya controlas una salida digital desde Python. La lección 03 todavía no está lista.',
  },
  tip: { title: 'GP15 no es el pin 15', body: 'GP15 es el nombre; en la placa está en el pin físico 20.' },
  theory: [
    { title: 'Corriente del LED', formula: ['I = (3,3 V − 2 V) / 220 Ω', 'I = 5,9 mA'], body: 'La Pico trabaja con 3,3 V, no con 5 V. Por eso el LED brilla algo menos que en un Arduino Uno.', ohm: true },
    { title: 'La pata larga es el +', body: 'Un LED solo deja pasar la corriente en un sentido: entra por la pata larga (ánodo) y sale por la corta (cátodo).' },
    { title: 'Python dentro de la placa', body: 'La Pico tiene MicroPython instalado: lee tu programa y lo ejecuta de arriba abajo. No hay que compilarlo antes.' },
    { title: 'La sangría cuenta', body: 'Lo que está cuatro espacios adentro de «while True:» se repite para siempre. Lo que no, se ejecuta una sola vez.' },
    { title: 'Encender y esperar', body: 'led.value(1) pone el pin en alto (3,3 V) y led.value(0), en bajo (0 V). sleep(1) espera un segundo.' },
  ],
  pins: [
    { pin: 'GP15', use: 'Salida digital del programa. En la placa es el pin físico 20.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente. La placa tiene ocho y son iguales.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V. En esta lección no se usa.' },
    { pin: 'VBUS', use: 'Los 5 V del USB. Nunca lo unas a un pin GP: solo soportan 3,3 V.' },
  ],
};
