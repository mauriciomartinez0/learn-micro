import type { Lesson } from '../index.ts';

export const uno02: Lesson = {
  id: 'uno-02',
  number: '02',
  board: 'uno',
  title: 'Haz que un LED parpadee',
  intro: 'Vas a encender y apagar un LED cada segundo desde el pin 13.',
  uses: { led: '13' },
  goal: 'blink',
  file: 'parpadeo.ino',
  steps: [
    { text: 'Pon el LED en el protoboard: pata larga en la columna 6.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 6 a la 11.', adds: 'resistencia' },
    { text: 'Cable amarillo: del pin 13 a la columna 11.', adds: 'senal' },
    { text: 'Cable negro: de GND a la columna 5.', adds: 'gnd' },
    { text: 'Ejecuta y mira el monitor serial.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 },
    ],
    wires: [
      { id: 'senal', from: 'uno.13', to: 'bb.j11' },
      { id: 'gnd', from: 'uno.GND1', to: 'bb.j5' },
    ],
  },
  help: {
    'led-no-resistor': {
      title: 'Falta una resistencia',
      body: 'El LED está conectado directo entre el pin {pin} y GND. Pasaría más corriente de la que el LED y el pin soportan.',
      fix: 'Pon 220 Ω entre la columna 6 y la 11, y mueve el cable amarillo a la 11.',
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
      body: 'La corriente solo pasa de la pata larga (+) a la corta. La larga va hacia el pin 13 y la corta hacia GND.',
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
      fix: 'Une la pata corta del LED con GND.',
      step: 3,
    },
    'led-no-source': {
      title: 'Al LED no le llega corriente',
      body: 'Algo no está unido entre el pin 13 y el LED. Solo se conectan los cinco agujeros de una misma columna, y la ranura del centro separa las dos mitades.',
      fix: 'Revisa que la resistencia y el cable amarillo compartan columna.',
      step: 2,
    },
    'led-always-on': {
      title: 'El LED no depende del programa',
      body: 'Recibe corriente fija de la placa, así que estará siempre encendido.',
      fix: 'Mueve ese cable al pin 13.',
      step: 2,
    },
    'wrong-pin': {
      title: 'El cable está en otro pin',
      body: 'El LED va al pin {pin}, pero el programa enciende el pin {esperado}.',
      fix: 'Mueve el cable amarillo al pin {esperado}.',
      step: 2,
    },
  },
  success: {
    running: 'El LED cambia cada segundo. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes controlar una salida digital. La lección 03 todavía no está lista: puedes seguir con la 04.',
  },
  theory: [
    { title: '¿Por qué 220 Ω?', formula: ['I = (5 V − 2 V) / 220 Ω', 'I = 13,6 mA'], body: 'Menos de 20 mA, lo recomendado para un pin del Uno.', ohm: true },
    { title: 'La pata larga es el +', body: 'Un LED solo deja pasar la corriente en un sentido: entra por la pata larga (ánodo) y sale por la corta (cátodo).' },
    { title: 'Cómo une el protoboard', body: 'Los cinco agujeros de una columna (a-e o f-j) están unidos por dentro. La ranura del centro separa las dos mitades.' },
    { title: 'Encender y esperar', body: 'digitalWrite pone el pin en alto (5 V) o en bajo (0 V). delay(1000) espera 1000 milisegundos, es decir, un segundo.' },
  ],
  pins: [
    { pin: '13', use: 'Salida digital del programa. También enciende el LED «L» de la placa.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente. La placa tiene tres y son iguales.' },
    { pin: '5V', use: 'Corriente fija de 5 V. En esta lección no se usa.' },
    { pin: '0 y 1', use: 'RX y TX: los usa el monitor serial. Mejor dejarlos libres.' },
  ],
};
