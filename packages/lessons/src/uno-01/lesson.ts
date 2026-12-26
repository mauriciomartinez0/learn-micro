import type { Lesson } from '../index.ts';

export const uno01: Lesson = {
  id: 'uno-01',
  number: '01',
  board: 'uno',
  title: 'Conoce tu placa',
  intro: 'Vas a explorar el Arduino Uno y a ejecutar tu primer programa. Todavía no hace falta conectar nada.',
  uses: {},
  goal: 'lamp',
  file: 'hola.ino',
  steps: [
    { text: 'Toca el conector USB, la caja metálica grande. Por ahí llegan el código y la energía.', finds: ['usb'] },
    { text: 'Toca el cerebro de la placa: el chip negro más largo.', finds: ['chip'] },
    { text: 'Toca el pin 5V. Da corriente todo el tiempo.', finds: ['uno.5V'] },
    { text: 'Toca un pin GND. Por ahí regresa la corriente. Hay tres.', finds: ['uno.GND1', 'uno.GND2', 'uno.GND3'] },
    { text: 'Toca el pin 13. Es digital: solo conoce encendido y apagado.', finds: ['uno.13'] },
    { text: 'Toca un pin analógico, de A0 a A5. Mide voltajes intermedios.', finds: ['uno.A0', 'uno.A1', 'uno.A2', 'uno.A3', 'uno.A4', 'uno.A5'] },
    { text: 'Toca el LED «L», una luz pequeña unida al pin 13.', finds: ['led-l'] },
    { text: 'Ejecuta y mira cómo parpadea el LED «L».' },
  ],
  solution: { parts: [], wires: [] },
  success: {
    running: 'El LED «L» parpadea: tu programa ya corre en la placa. Toca Comprobar para terminar la lección.',
    done: 'Ya conoces la placa y sabes ejecutar un programa.',
  },
  tip: { title: 'Cada parte se explica sola', body: 'Pasa el cursor por la placa, o tócala, y verás qué es y para qué sirve.' },
  theory: [
    { title: '¿Qué es un microcontrolador?', body: 'Un computador muy pequeño en un solo chip. Guarda un programa y lo repite mientras tenga corriente.' },
    { title: '¿Qué pasa al ejecutar?', body: 'Tu código se traduce a instrucciones del chip y llega por el USB. En una placa real queda guardado, aunque la desconectes.' },
    { title: 'setup y loop', body: 'setup se hace una sola vez, al encender. loop se repite sin parar. Por eso el saludo sale una vez y el LED no deja de parpadear.' },
    { title: 'Digital o analógico', body: 'Un pin digital solo distingue 0 V y 5 V. Uno analógico mide también lo que hay en medio.' },
    { title: 'La corriente da la vuelta', body: 'Sale de 5V o de un pin, pasa por tus piezas y vuelve por GND. Si no puede volver, nada funciona.' },
    { title: 'Tres formas de darle energía', body: 'Por el USB, por el conector de corriente (de 7 a 12 V) o por el pin VIN.' },
  ],
  pins: [
    { pin: '0 a 13', use: 'Pines digitales: encienden, apagan y leen.' },
    { pin: '~', use: 'Los que llevan esta marca también dan potencias intermedias (PWM).' },
    { pin: 'A0 a A5', use: 'Pines analógicos: miden voltajes de 0 a 5 V.' },
    { pin: '5V y 3V3', use: 'Corriente fija para tus piezas.' },
    { pin: 'GND', use: 'Tierra, 0 V. Hay tres y son iguales.' },
  ],
};
