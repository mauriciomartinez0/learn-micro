import type { Lesson } from '../index.ts';

export const uno08: Lesson = {
  id: 'uno-08',
  number: '08',
  board: 'uno',
  title: 'Temperatura y humedad',
  intro: 'Vas a medir el aire con un sensor que envía los datos por un solo cable.',
  uses: { data: '2' },
  goal: 'air',
  file: 'clima.ino',
  steps: [
    { text: 'DHT11 en las columnas 8 a 11: VCC en la 8.', adds: 'sensor' },
    { text: 'Cable rojo: de 5V a la columna 8 (VCC).', adds: 'corriente' },
    { text: 'Cable de señal: del pin 2 a la columna 9 (DATA).', adds: 'datos' },
    { text: 'Cable negro: de GND a la columna 11. La 10 queda libre.', adds: 'gnd' },
    { text: 'Ejecuta, toca el sensor y cambia la temperatura y la humedad.' },
  ],
  solution: {
    parts: [{ id: 'sensor', kind: 'dht', at: 'bb.a8' }],
    wires: [
      { id: 'corriente', from: 'uno.5V', to: 'bb.b8' },
      { id: 'datos', from: 'uno.2', to: 'bb.b9' },
      { id: 'gnd', from: 'uno.GND1', to: 'bb.b11' },
    ],
  },
  success: {
    running: 'El monitor muestra lo mismo que hay en el aire. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes leer un sensor digital con una librería.',
  },
  tip: { title: 'La tercera pata no se usa', body: 'El DHT11 tiene cuatro patas, pero solo tres trabajan: VCC, DATA y GND. GND es la última.' },
  theory: [
    { title: 'Dos medidas por un cable', body: 'El programa pide la medida por DATA. El sensor responde por el mismo cable con 40 bits: la humedad, la temperatura y una suma para detectar errores.' },
    { title: 'Cortos y largos', formula: ['27 µs en alto = 0', '70 µs en alto = 1'], body: 'Cada bit es un pulso, y su duración dice si es un 0 o un 1.' },
    { title: 'La librería hace el trabajo', body: 'DHT.h mide esos pulsos por ti. Con readTemperature y readHumidity recibes los números listos.' },
    { title: 'Un sensor sin prisa', body: 'La librería pide una medida nueva cada dos segundos. Por eso el programa espera con delay(2000).' },
    { title: 'Si algo falla', body: 'Cuando el sensor no responde, la librería entrega «nan», que significa «no es un número». isnan lo detecta.' },
    { title: 'Con un sensor de verdad', body: 'Aquí no hace falta nada más, pero si el tuyo tiene cuatro patas, pon una resistencia de 4,7 o 10 kΩ entre VCC y DATA: mantiene el cable en alto cuando nadie habla. Los que vienen en una plaquita de tres patas suelen traerla. Además, tarda varios segundos en notar un cambio.' },
  ],
  pins: [
    { pin: '2', use: 'Pin digital: pide la medida y recibe los datos.' },
    { pin: '5V', use: 'Corriente fija para el sensor.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente.' },
  ],
};
