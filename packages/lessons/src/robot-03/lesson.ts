import type { Lesson } from '../index.ts';

export const robot03: Lesson = {
  id: 'robot-03',
  number: '03',
  board: 'uno',
  title: 'Un carro que avanza y gira',
  intro: 'El carro ya trae los motores y la batería unidos al controlador L298N. Tú conectas las órdenes.',
  uses: { motors: { IN1: '7', IN2: '6', IN3: '5', IN4: '4' } },
  goal: 'route',
  track: { w: 140, h: 120, start: { x: 30, y: 90, angle: 0 }, marks: [{ x: 30, y: 30 }, { x: 110, y: 30 }], end: { x: 110, y: 70 } },
  file: 'carro.ino',
  steps: [
    { text: 'Cable negro: del GND del Uno al GND del controlador.', adds: 'gnd' },
    { text: 'Motor izquierdo: del pin 7 a IN1, y del 6 a IN2.', adds: ['in1', 'in2'] },
    { text: 'Motor derecho: del pin 5 a IN3, y del 4 a IN4.', adds: ['in3', 'in4'] },
    { text: 'Ejecuta y mira la pista: el carro pasa por 1 y 2, y para en la meta.' },
  ],
  solution: {
    parts: [{ id: 'carro', kind: 'driver' }],
    wires: [
      { id: 'gnd', from: 'uno.GND1', to: 'l298n.GND' },
      { id: 'in1', from: 'uno.7', to: 'l298n.IN1' },
      { id: 'in2', from: 'uno.6', to: 'l298n.IN2' },
      { id: 'in3', from: 'uno.5', to: 'l298n.IN3' },
      { id: 'in4', from: 'uno.4', to: 'l298n.IN4' },
    ],
  },
  success: {
    running: 'El carro hizo el recorrido y paró en la meta. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes escribir tus propias funciones y mover un carro con ellas.',
  },
  tip: { title: 'Un cuadro por segundo', body: 'Cada cuadro de la pista mide 20 cm, y el carro lo recorre en 1 segundo. Un giro de 90° toma medio segundo.' },
  theory: [
    { title: 'Tus propias funciones', body: 'Una función es un grupo de órdenes con nombre. Se escribe una vez y se usa las veces que haga falta. Lo que va entre paréntesis cambia en cada uso: aquí, el tiempo.', formula: ['avanzar(3000);', 'girar(500);'] },
    { title: 'Para qué sirve el controlador', body: 'Un motor pide mucha más corriente de la que puede dar un pin. El L298N la toma de la batería, y el Uno solo le da las órdenes.' },
    { title: 'Hacia dónde gira cada rueda', body: 'Cada motor tiene dos entradas. Con una en alto y la otra en bajo, gira. Si las cambias, gira al revés. Con las dos iguales, para.', formula: ['IN1 alto, IN2 bajo → adelante', 'IN1 bajo, IN2 alto → atrás'] },
    { title: 'Reto', body: 'Escribe girarIzquierda() y haz que el carro vuelva a la salida por el mismo camino.' },
    { title: 'En un carro de verdad', body: 'Las ruedas patinan y la batería se gasta, así que los tiempos cambian. Mide cuánto avanza el tuyo en un segundo y ajusta los números.' },
  ],
  pins: [
    { pin: '7', use: 'Salida digital: IN1, motor izquierdo hacia adelante.' },
    { pin: '~6', use: 'Salida digital: IN2, motor izquierdo hacia atrás.' },
    { pin: '~5', use: 'Salida digital: IN3, motor derecho hacia adelante.' },
    { pin: '4', use: 'Salida digital: IN4, motor derecho hacia atrás.' },
    { pin: 'GND', use: 'Tierra, 0 V. El Uno y el controlador deben compartirla para entenderse.' },
  ],
};
