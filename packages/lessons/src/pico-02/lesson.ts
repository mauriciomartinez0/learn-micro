import type { Lesson } from '../index.ts';
import { OHM_3V3, PICO_LED } from '../led-help.ts';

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
  help: PICO_LED,
  success: {
    running: 'El LED cambia cada segundo. Toca Comprobar para terminar la lección.',
    done: 'Ya controlas una salida digital desde Python.',
  },
  tip: { title: 'GP15 no es el pin 15', body: 'GP15 es el nombre; en la placa está en el pin físico 20.' },
  theory: [
    OHM_3V3,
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
