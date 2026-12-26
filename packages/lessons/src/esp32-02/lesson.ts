import type { Lesson } from '../index.ts';

export const esp3202: Lesson = {
  id: 'esp32-02',
  number: '02',
  board: 'esp32',
  title: 'LED en el GPIO 23',
  intro: 'El mismo parpadeo, ahora con una placa de 3,3 V.',
  uses: { led: 'D23' },
  goal: 'blink',
  file: 'parpadeo_esp32.ino',
  steps: [
    { text: 'LED: pata larga en la columna 6, corta en la 5.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 6 a la 11.', adds: 'resistencia' },
    { text: 'Cable amarillo: de D23 a la columna 11.', adds: 'senal' },
    { text: 'Cable negro: de GND a la columna 5.', adds: 'gnd' },
    { text: 'Ejecuta y mira el monitor serial.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 },
    ],
    wires: [
      { id: 'senal', from: 'esp32.D23', to: 'bb.f11' },
      { id: 'gnd', from: 'esp32.GND2', to: 'bb.j5' },
    ],
  },
  help: {
    'led-no-resistor': {
      title: 'Falta una resistencia',
      body: 'El LED está conectado directo entre {pin} y GND. Pasaría más corriente de la que el LED y el pin soportan.',
      fix: 'Pon 220 Ω entre la columna 6 y la 11, y lleva el cable amarillo a la 11.',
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
      body: 'La corriente solo pasa de la pata larga (+) a la corta. La larga va hacia D23 y la corta hacia GND.',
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
      fix: 'Une la pata corta del LED con cualquiera de los dos GND.',
      step: 3,
    },
    'led-no-source': {
      title: 'Al LED no le llega corriente',
      body: 'Algo no está unido entre D23 y el LED. Solo se conectan los cinco agujeros de una misma columna, y la ranura del centro separa las dos mitades.',
      fix: 'Revisa que la resistencia y el cable amarillo compartan columna.',
      step: 2,
    },
    'led-always-on': {
      title: 'El LED no depende del programa',
      body: 'Recibe corriente fija de la placa, así que estará siempre encendido.',
      fix: 'Mueve ese cable a D23.',
      step: 2,
    },
    'wrong-pin': {
      title: 'El cable está en otro pin',
      body: 'El LED va a {pin}, pero el programa enciende {esperado}.',
      fix: 'Mueve el cable amarillo a {esperado}: es el primero de la derecha.',
      step: 2,
    },
  },
  success: {
    running: 'El LED cambia cada segundo. Toca Comprobar para terminar la lección.',
    done: 'El mismo programa sirve en dos placas distintas. La lección 03 todavía no está lista.',
  },
  tip: { title: 'Pines de 3,3 V', body: 'No conectes 5 V a un GPIO del ESP32. Los pines 34 a 39 solo sirven de entrada.' },
  theory: [
    { title: 'Con 3,3 V hay menos corriente', formula: ['I = (3,3 V − 2 V) / 220 Ω', 'I = 5,9 mA'], body: 'El Arduino Uno da 5 V. Aquí el LED brilla algo menos con la misma resistencia.', ohm: true },
    { title: 'D23, GPIO 23 o solo 23', body: 'Son el mismo pin. La placa lo llama D23, el fabricante GPIO 23, y en el código escribes 23.' },
    { title: 'La pata larga es el +', body: 'Un LED solo deja pasar la corriente en un sentido: entra por la pata larga (ánodo) y sale por la corta (cátodo).' },
    { title: 'El mismo lenguaje de Arduino', body: 'pinMode, digitalWrite y delay funcionan igual que en el Uno. Cambian el número del pin y la velocidad del monitor serial: 115200.' },
  ],
  pins: [
    { pin: 'D23', use: 'Salida digital del programa. En el código es el 23.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente. La placa tiene dos y son iguales.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V. En esta lección no se usa.' },
    { pin: 'VIN', use: 'Los 5 V del USB. Nunca lo unas a un GPIO: solo soportan 3,3 V.' },
    { pin: 'D2', use: 'También enciende el LED azul de la placa.' },
  ],
};
