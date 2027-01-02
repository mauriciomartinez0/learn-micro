import type { Lesson } from '../index.ts';

export const pico06: Lesson = {
  id: 'pico-06',
  number: '06',
  board: 'pico',
  title: 'Temperatura y humedad',
  intro: 'Vas a medir el aire con un sensor, y a preparar tu programa por si algo falla.',
  uses: { data: 'GP15' },
  goal: 'air',
  file: 'main.py',
  steps: [
    { text: 'DHT11 en las columnas 8 a 11: VCC en la 8.', adds: 'sensor' },
    { text: 'Cable rojo: de 3V3 (pin 36) a la columna 8 (VCC).', adds: 'corriente' },
    { text: 'Cable de señal: de GP15 a la columna 9 (DATA).', adds: 'datos' },
    { text: 'Cable negro: de GND (pin 18) a la columna 11. La 10 queda libre.', adds: 'gnd' },
    { text: 'Ejecuta, toca el sensor y cambia la temperatura y la humedad.' },
  ],
  solution: {
    parts: [{ id: 'sensor', kind: 'dht', at: 'bb.a8' }],
    wires: [
      { id: 'corriente', from: 'pico.3V3', to: 'bb.b8' },
      { id: 'datos', from: 'pico.GP15', to: 'bb.b9' },
      { id: 'gnd', from: 'pico.GND18', to: 'bb.b11' },
    ],
  },
  success: {
    running: 'La consola muestra lo mismo que hay en el aire. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes leer un sensor digital y evitar que un fallo detenga el programa.',
  },
  tip: { title: 'Aquí va a 3V3, no a VBUS', body: 'El DHT11 responde con el mismo voltaje que recibe, y los pines de la Pico solo soportan 3,3 V.' },
  theory: [
    { title: 'Dos medidas por un cable', body: 'El programa pide la medida por DATA. El sensor responde por el mismo cable con 40 bits: la humedad, la temperatura y una suma para detectar errores.' },
    { title: 'Cortos y largos', formula: ['27 µs en alto = 0', '70 µs en alto = 1'], body: 'Cada bit es un pulso, y su duración dice si es un 0 o un 1.' },
    { title: 'import trae ayuda', body: 'El módulo dht ya viene en MicroPython. measure pide una medida nueva; temperature y humidity entregan los números.' },
    { title: 'Intentar con try', body: 'Si el sensor no responde, measure lanza un error y el programa se detendría. try intenta, y except dice qué hacer si falla.' },
    { title: 'Un sensor sin prisa', body: 'El DHT11 necesita uno o dos segundos entre medidas, según el modelo. Por eso el programa espera con sleep(2).' },
    { title: 'Con un sensor de verdad', body: 'Aquí no hace falta nada más, pero si el tuyo tiene cuatro patas, pon una resistencia de 4,7 o 10 kΩ entre VCC y DATA: sin ella, la Pico puede no recibir la respuesta. Los que vienen en una plaquita de tres patas suelen traerla. Además, tarda varios segundos en notar un cambio.' },
  ],
  pins: [
    { pin: 'GP15', use: 'Pin digital: pide la medida y recibe los datos. Es el pin 20.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V para el sensor. Es el pin 36.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente.' },
  ],
};
