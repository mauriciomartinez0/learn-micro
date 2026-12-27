import type { Lesson } from '../index.ts';

export const esp3201: Lesson = {
  id: 'esp32-01',
  number: '01',
  board: 'esp32',
  title: 'Conoce tu placa',
  intro: 'Vas a explorar el ESP32 y a ejecutar tu primer programa. Todavía no hace falta conectar nada.',
  uses: {},
  goal: 'lamp',
  file: 'hola_esp32.ino',
  steps: [
    { text: 'Toca el conector USB, abajo. Por ahí llegan el código y la energía.', finds: ['usb'] },
    { text: 'Toca el cerebro de la placa: está bajo la tapa de metal.', finds: ['esp32'] },
    { text: 'Toca la antena, la línea dorada en zigzag. Es para WiFi y Bluetooth.', finds: ['antenna'] },
    { text: 'Toca el pin 3V3, el último de la derecha. Da 3,3 V todo el tiempo.', finds: ['esp32.3V3'] },
    { text: 'Toca un pin GND. Por ahí regresa la corriente. Hay dos.', finds: ['esp32.GND1', 'esp32.GND2'] },
    { text: 'Toca D23, el primero de la derecha. Es digital: enciende, apaga o lee.', finds: ['esp32.D23'] },
    { text: 'Toca D34, D35, VP o VN. Miden voltajes, pero no encienden nada.', finds: ['esp32.D34', 'esp32.D35', 'esp32.VP', 'esp32.VN'] },
    { text: 'Toca el LED azul, una luz pequeña unida a D2.', finds: ['led-d2'] },
    { text: 'Ejecuta y mira cómo parpadea el LED azul.' },
  ],
  solution: { parts: [], wires: [] },
  success: {
    running: 'El LED azul parpadea: tu programa ya corre en la placa. Toca Comprobar para terminar la lección.',
    done: 'Ya conoces el ESP32 y sabes ejecutar un programa.',
  },
  tip: { title: 'Cada parte se explica sola', body: 'Pasa el cursor por la placa, o tócala, y verás qué es y para qué sirve.' },
  theory: [
    { title: '¿Qué es un microcontrolador?', body: 'Un computador muy pequeño en un solo chip. Guarda un programa y lo repite mientras tenga corriente.' },
    { title: '¿En qué se diferencia del Uno?', formula: ['Uno: 16 MHz', 'ESP32: hasta 240 MHz'], body: 'Es unas 15 veces más rápido, tiene mucha más memoria y puede usar WiFi y Bluetooth. Se programa con el mismo lenguaje.' },
    { title: 'setup y loop', body: 'setup se hace una sola vez, al encender. loop se repite sin parar. Por eso el saludo sale una vez y el LED no deja de parpadear.' },
    { title: 'Trabaja con 3,3 V', body: 'Un pin encendido da 3,3 V, y no soporta más. Los 5 V del USB salen por VIN: nunca los unas a un pin.' },
    { title: 'El LED azul está en D2', body: 'Por eso el programa usa el 2. En otras placas con ESP32 puede estar en otro pin, o no existir.' },
    { title: '¿Y el WiFi?', body: 'La placa real se conecta a internet. Este simulador todavía no: aquí aprendes a usar los pines.' },
  ],
  pins: [
    { pin: 'D2 a D33', use: 'Pines digitales: encienden, apagan y leen. Todos dan también potencias intermedias (PWM).' },
    { pin: 'D34, D35, VP y VN', use: 'Solo entradas: miden voltajes de 0 a 3,3 V.' },
    { pin: '3V3', use: 'Corriente fija de 3,3 V para tus piezas.' },
    { pin: 'VIN', use: 'Los 5 V del USB. Nunca lo unas a un pin.' },
    { pin: 'GND', use: 'Tierra, 0 V. Hay dos y son iguales.' },
  ],
};
