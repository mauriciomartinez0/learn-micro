import type { Lesson } from '../index.ts';
import { OHM_3V3, PICO_LED } from '../led-help.ts';

export const pico03: Lesson = {
  id: 'pico-03',
  number: '03',
  board: 'pico',
  title: 'Botón que enciende',
  intro: 'El LED enciende mientras mantienes pulsado un botón.',
  uses: { led: 'GP15', button: 'GP14' },
  goal: 'button',
  file: 'main.py',
  steps: [
    { text: 'LED: pata larga en la columna 10, corta en la 11.', adds: 'led' },
    { text: 'Resistencia de 220 Ω: de la columna 5 a la 10.', adds: 'resistencia' },
    { text: 'Cable de señal: de GP15 a la columna 5.', adds: 'salida' },
    { text: 'Cable negro: de GND (pin 18) a la columna 11.', adds: 'gnd-led' },
    { text: 'Botón sobre el canal, en las columnas 14 y 16.', adds: 'boton' },
    { text: 'Cable de señal: de GP14 a la columna 14.', adds: 'entrada' },
    { text: 'Cable negro: de GND (pin 13) a la columna 16.', adds: 'gnd-boton' },
    { text: 'Ejecuta y mantén pulsado el botón.' },
  ],
  solution: {
    parts: [
      { id: 'led', kind: 'led', anode: 'bb.g10', cathode: 'bb.g11' },
      { id: 'resistencia', kind: 'resistor', a: 'bb.h5', b: 'bb.h10', ohms: 220 },
      { id: 'boton', kind: 'button', at: 'bb.e14' },
    ],
    wires: [
      { id: 'salida', from: 'pico.GP15', to: 'bb.j5' },
      { id: 'gnd-led', from: 'pico.GND18', to: 'bb.j11' },
      { id: 'entrada', from: 'pico.GP14', to: 'bb.j14' },
      { id: 'gnd-boton', from: 'pico.GND13', to: 'bb.j16' },
    ],
  },
  help: PICO_LED,
  success: {
    running: 'El LED obedece al botón. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes leer una entrada digital y decidir con if.',
  },
  tip: { title: 'Pulsado se lee 0', body: 'Con PULL_UP el pin está en alto, y el botón lo une con GND al pulsarlo.' },
  theory: [
    { title: 'Un pin también escucha', body: 'boton.value() dice si al pin le llegan 3,3 V (1) o 0 V (0). GP14 es una entrada, Pin.IN; GP15, una salida, Pin.OUT.' },
    { title: '¿Qué hace PULL_UP?', body: 'Activa una resistencia dentro de la placa que mantiene el pin en alto. Sin ella, con el botón suelto el pin quedaría al aire y leería cualquier cosa.' },
    { title: 'El botón por dentro', body: 'Tiene cuatro patas, unidas de dos en dos: las de la columna 14 entre sí y las de la 16 entre sí. Al pulsarlo se unen las cuatro.' },
    { title: 'Un if dentro de otro', body: 'El de fuera pregunta si el botón cambió, y el de dentro, cómo está ahora. Los espacios al principio de la línea dicen a cuál pertenece cada orden.' },
    { title: 'Un = guarda, dos == comparan', body: '«antes = ahora» guarda un valor. «ahora == 0» pregunta si son iguales, y «!=» si son distintos.' },
    OHM_3V3,
  ],
  pins: [
    { pin: 'GP14', use: 'Entrada digital: lee el botón. En la placa es el pin 19.' },
    { pin: 'GP15', use: 'Salida digital: enciende el LED. Es el pin 20.' },
    { pin: 'GND', use: 'Tierra, 0 V. La placa tiene ocho y son iguales: aquí se usan dos.' },
  ],
};
