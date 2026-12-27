import type { Lesson } from '../index.ts';
import { ESP32_LED } from '../led-help.ts';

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
  help: ESP32_LED,
  success: {
    running: 'El LED cambia cada segundo. Toca Comprobar para terminar la lección.',
    done: 'El mismo programa sirve en dos placas distintas: solo cambia el pin.',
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
