import type { Lesson } from '../index.ts';

export const pico01: Lesson = {
  id: 'pico-01',
  number: '01',
  board: 'pico',
  title: 'Conoce tu placa',
  intro: 'Vas a explorar la Raspberry Pi Pico y a ejecutar tu primer programa en Python. Todavía no hace falta conectar nada.',
  uses: {},
  goal: 'lamp',
  file: 'main.py',
  steps: [
    { text: 'Toca el conector USB, arriba. Por ahí llegan el código y la energía.', finds: ['usb'] },
    { text: 'Toca el cerebro de la placa: el chip negro cuadrado del centro.', finds: ['rp2040'] },
    { text: 'Toca el pin 3V3, a la derecha. Da 3,3 V todo el tiempo.', finds: ['pico.3V3'] },
    { text: 'Toca un pin GND. Por ahí regresa la corriente. Hay ocho.', finds: ['pico.GND3', 'pico.GND8', 'pico.GND13', 'pico.GND18', 'pico.GND23', 'pico.GND28', 'pico.AGND', 'pico.GND38'] },
    { text: 'Toca GP15, el último de la izquierda. Es digital: enciende, apaga o lee.', finds: ['pico.GP15'] },
    { text: 'Toca GP26, GP27 o GP28. Además, miden voltajes intermedios.', finds: ['pico.GP26', 'pico.GP27', 'pico.GP28'] },
    { text: 'Toca el LED de la placa, una luz pequeña junto al USB.', finds: ['led-gp25'] },
    { text: 'Ejecuta y mira cómo parpadea el LED de la placa.' },
  ],
  solution: { parts: [], wires: [] },
  success: {
    running: 'El LED de la placa parpadea: tu programa ya corre en ella. Toca Comprobar para terminar la lección.',
    done: 'Ya conoces la placa y sabes ejecutar un programa en Python.',
  },
  tip: { title: 'Cada parte se explica sola', body: 'Pasa el cursor por la placa, o tócala, y verás qué es y para qué sirve.' },
  theory: [
    { title: '¿Qué es un microcontrolador?', body: 'Un computador muy pequeño en un solo chip. Guarda un programa y lo ejecuta mientras tenga corriente.' },
    { title: 'Python dentro de la placa', body: 'La Pico tiene MicroPython instalado: lee tu programa y lo ejecuta de arriba abajo. No hay que compilarlo antes.' },
    { title: 'Una vez o para siempre', body: 'Lo que está antes de «while True:» se hace una sola vez. Lo que está cuatro espacios adentro se repite sin parar. Por eso el saludo sale una vez y el LED no deja de parpadear.' },
    { title: 'Trabaja con 3,3 V', body: 'Un pin encendido da 3,3 V, y no soporta más. Los 5 V del USB salen por VBUS: nunca los unas a un pin GP.' },
    { title: 'El nombre no es el lugar', body: 'GP15 es el nombre que usa el código. Su lugar en la placa es el pin 20: se cuentan desde el USB, bajando por la izquierda y subiendo por la derecha.' },
    { title: 'Si tu placa es una Pico W', body: 'Su LED no está unido a GP25. Allí se escribe Pin("LED", Pin.OUT), que también funciona en la Pico normal.' },
  ],
  pins: [
    { pin: 'GP0 a GP22', use: 'Pines digitales: encienden, apagan y leen. Todos dan también potencias intermedias (PWM).' },
    { pin: 'GP26 a GP28', use: 'Digitales que además miden voltajes de 0 a 3,3 V.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V para tus piezas.' },
    { pin: 'VBUS', use: 'Los 5 V del USB. Nunca lo unas a un pin GP.' },
    { pin: 'GND', use: 'Tierra, 0 V. Hay ocho y son iguales. Uno se llama AGND.' },
  ],
};
