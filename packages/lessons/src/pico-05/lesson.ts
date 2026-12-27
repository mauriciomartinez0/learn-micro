import type { Lesson } from '../index.ts';

export const pico05: Lesson = {
  id: 'pico-05',
  number: '05',
  board: 'pico',
  title: 'Mueve un servo',
  intro: 'Vas a llevar un motor a 0, 90 y 180 grados con una función tuya.',
  uses: { servo: 'GP15' },
  goal: 'servo',
  file: 'main.py',
  steps: [
    { text: 'Servo: su enchufe en las columnas 3, 4 y 5.', adds: 'servo' },
    { text: 'Cable negro: de GND (pin 18) a la columna 3 (café).', adds: 'gnd' },
    { text: 'Cable rojo: de VBUS (pin 40) a la columna 4 (rojo).', adds: 'corriente' },
    { text: 'Cable de señal: de GP15 a la columna 5 (naranja).', adds: 'senal' },
    { text: 'Ejecuta y mira cómo gira.' },
  ],
  solution: {
    parts: [{ id: 'servo', kind: 'servo', at: 'bb.h3', x: 134, y: 212 }],
    wires: [
      { id: 'gnd', from: 'pico.GND18', to: 'bb.j3' },
      { id: 'corriente', from: 'pico.VBUS', to: 'bb.j4' },
      { id: 'senal', from: 'pico.GP15', to: 'bb.j5' },
    ],
  },
  success: {
    running: 'El servo va y vuelve. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes escribir una función y mover un servo a un ángulo exacto.',
  },
  tip: { title: 'El servo necesita 5 V', body: 'Por eso su cable rojo va a VBUS y no a 3V3. Con carga, usa una fuente aparte de 5 V y une los GND.' },
  theory: [
    { title: '¿Qué hace un servo?', body: 'Es un motor que gira hasta el ángulo que se le pide y se queda ahí. El SG90 va de 0 a 180 grados.' },
    { title: 'El ángulo viaja en un pulso', formula: ['0,5 ms → 0 grados', '2,4 ms → 180 grados'], body: 'La placa envía un pulso 50 veces por segundo, y su duración dice el ángulo.' },
    { title: 'Una orden hecha por ti', body: 'def crea una función: mover(90) hace la cuenta y envía el pulso. duty_ns pide la duración en nanosegundos, por eso se multiplica por 1000.' },
    { title: 'Repetir con for', body: 'for toma los ángulos de la lista, uno por uno. Para añadir otro, basta con escribirlo entre los paréntesis.' },
    { title: 'Una señal de 3,3 V basta', body: 'Por el cable naranja solo viaja la orden. El SG90 la entiende aunque llegue a 3,3 V; la fuerza la saca de los 5 V.' },
  ],
  pins: [
    { pin: 'GP15', use: 'Salida con PWM: envía los pulsos del ángulo. Es el pin 20.' },
    { pin: 'VBUS', use: 'Los 5 V del USB, para el servo. Es el pin 40. Nunca lo unas a un pin GP.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente.' },
  ],
};
