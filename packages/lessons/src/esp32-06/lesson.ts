import type { Lesson } from '../index.ts';

export const esp3206: Lesson = {
  id: 'esp32-06',
  number: '06',
  board: 'esp32',
  title: 'Alarma de calor',
  intro: 'El LED azul de la placa avisará cuando haga más de 30 °C.',
  uses: { data: 'D4' },
  goal: 'alarm',
  file: 'alarma_esp32.ino',
  steps: [
    { text: 'DHT11 en las columnas 8 a 11: VCC en la 8.', adds: 'sensor' },
    { text: 'Cable rojo: de 3V3 a la columna 8 (VCC).', adds: 'corriente' },
    { text: 'Cable de señal: de D4 a la columna 9 (DATA).', adds: 'datos' },
    { text: 'Cable negro: de GND a la columna 11. La 10 queda libre.', adds: 'gnd' },
    { text: 'Ejecuta, toca el sensor y sube la temperatura. Luego bájala.' },
  ],
  solution: {
    parts: [{ id: 'sensor', kind: 'dht', at: 'bb.a8' }],
    wires: [
      { id: 'corriente', from: 'esp32.3V3', to: 'bb.b8' },
      { id: 'datos', from: 'esp32.D4', to: 'bb.b9' },
      { id: 'gnd', from: 'esp32.GND2', to: 'bb.b11' },
    ],
  },
  success: {
    running: 'La alarma enciende con el calor y se apaga sola. Toca Comprobar para terminar la lección.',
    done: 'Ya sabes unir un sensor, una decisión y una salida: así funciona un termostato.',
  },
  tip: { title: 'Aquí va a 3V3, no a VIN', body: 'El DHT11 responde con el mismo voltaje que recibe, y los pines del ESP32 solo soportan 3,3 V.' },
  theory: [
    { title: 'Medir, decidir y actuar', body: 'El sensor mide, el programa compara y el LED avisa. Un termostato, una nevera o un riego automático hacen lo mismo.' },
    { title: 'Una pregunta que se guarda', body: '«grados > LIMITE» es verdadero o falso. La variable calor guarda la respuesta, y digitalWrite la usa para encender o apagar.' },
    { title: 'Los valores, arriba', body: 'LIMITE está al principio del programa. Para que la alarma avise a otra temperatura solo hay que cambiar ese número.' },
    { title: 'Todo por un cable', body: 'El programa pide la medida por DATA, y el sensor responde por el mismo cable con 40 bits. La librería DHT.h los convierte en números.' },
    { title: 'Un sensor sin prisa', body: 'La librería pide una medida nueva cada dos segundos. Por eso la alarma tarda un poco en reaccionar.' },
    { title: 'Si algo falla', body: 'Cuando el sensor no responde, la librería entrega «nan», que significa «no es un número». isnan lo detecta.' },
    { title: 'Con un sensor de verdad', body: 'Aquí no hace falta nada más, pero si el tuyo tiene cuatro patas, pon una resistencia de 4,7 o 10 kΩ entre VCC y DATA: mantiene el cable en alto cuando nadie habla. Los que vienen en una plaquita de tres patas suelen traerla. Además, tarda varios segundos en notar un cambio.' },
  ],
  pins: [
    { pin: 'D4', use: 'Pin digital: pide la medida y recibe los datos.' },
    { pin: 'D2', use: 'Salida digital: enciende el LED azul de la placa.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V para el sensor.' },
    { pin: 'GND', use: 'Tierra, 0 V. Por aquí vuelve la corriente.' },
  ],
};
