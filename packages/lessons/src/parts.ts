import type { Part } from '@learn-micro/core-circuit';

export type Leg = {
  name: string;
  /** Dónde va en el Arduino Uno, en el ejemplo. Sin él, esa pata no se conecta. */
  pin?: string;
  use: string;
  role: 'vcc' | 'gnd' | 'signal' | 'none' | 'band';
  /** Color del cable, si la pieza ya trae el suyo. */
  tone?: string;
};
/** La ficha de una pieza en la biblioteca. */
export type PartPage = {
  kind: Part['kind'];
  /** Cómo se llama en la dirección de la página. */
  slug: string;
  name: string;
  short: string;
  /** Otras palabras con las que se busca. */
  words: string;
  about: string;
  specs: [label: string, value: string][];
  /** Títulos de la tabla, si no son los de los pines. */
  columns?: [string, string, string];
  legs: Leg[];
  /** Programa de ejemplo: el de una lección, o uno propio de la carpeta `partes`. */
  sketch?: { lesson: string } | { file: string };
  tip: { title: string; body: string };
};

const OTHERS = 'Con ESP32 o Pico';

export const PART_PAGES: PartPage[] = [
  {
    kind: 'led', slug: 'led', name: 'LED rojo', short: '5 mm', words: 'luz diodo bombillo amarillo verde',
    about: 'Una luz pequeña. Solo enciende si la corriente entra por la pata larga y sale por la corta.',
    specs: [['Voltaje', 'unos 2 V'], ['Corriente', 'hasta 20 mA'], ['Tamaño', '5 mm']],
    legs: [
      { name: 'ÁNODO', pin: 'D13', use: 'Pata larga (+). Entre ella y el pin va una resistencia de 220 Ω', role: 'signal' },
      { name: 'CÁTODO', pin: 'GND', use: 'Pata corta (−). Por aquí vuelve la corriente', role: 'gnd' },
    ],
    sketch: { lesson: 'uno-02' },
    tip: { title: OTHERS, body: 'Sus pines dan 3,3 V. Con la misma resistencia también enciende, con un poco menos de brillo.' },
  },
  {
    kind: 'resistor', slug: 'resistencia', name: 'Resistencia', short: '220 Ω', words: 'ohm ohmio franjas colores',
    about: 'Frena la corriente. Junto a un LED, evita que se queme. Sus franjas de color dicen cuánto frena.',
    specs: [['Valor', '220 Ω'], ['Tolerancia', '± 5 %'], ['Patas', 'sin orden']],
    columns: ['Franja', 'Color', 'Qué dice'],
    legs: [
      { name: '1.ª', pin: 'Rojo', use: 'Primera cifra: 2', role: 'band' },
      { name: '2.ª', pin: 'Rojo', use: 'Segunda cifra: 2', role: 'band' },
      { name: '3.ª', pin: 'Marrón', use: 'Cuántos ceros siguen: uno. Son 220 Ω', role: 'band' },
      { name: '4.ª', pin: 'Dorado', use: 'El valor real puede variar un 5 %', role: 'band' },
    ],
    tip: { title: '¿Por qué 220 Ω?', body: 'El pin da 5 V y el LED rojo usa unos 2 V. Los 3 V que sobran, entre 220 Ω, dan unos 14 mA: brilla bien y no se quema.' },
  },
  {
    kind: 'button', slug: 'boton', name: 'Botón', short: 'pulsador', words: 'pulsador interruptor tecla',
    about: 'Une sus dos lados mientras lo pulsas. Al soltarlo, se separan.',
    specs: [['Patas', '4, unidas por lados'], ['Suelto', 'no pasa corriente']],
    legs: [
      { name: 'LADO A', pin: 'D2', use: 'El pin lee si está pulsado', role: 'signal' },
      { name: 'LADO B', pin: 'GND', use: 'Al pulsar, lleva el pin a 0 V', role: 'gnd' },
    ],
    sketch: { file: 'boton.ino' },
    tip: { title: 'Pulsado es LOW', body: 'INPUT_PULLUP mantiene el pin en alto. Al pulsar, el botón lo une con GND y pasa a LOW. No hace falta otra resistencia.' },
  },
  {
    kind: 'pot', slug: 'potenciometro', name: 'Potenciómetro', short: '10 kΩ', words: 'perilla resistencia variable volumen',
    about: 'Una perilla. Al girarla, la pata de en medio da un voltaje entre 0 y 5 V.',
    specs: [['Valor', '10 kΩ'], ['Lectura', '0 a 1023'], ['Patas', '3']],
    legs: [
      { name: 'LADO 1', pin: 'GND', use: 'El 0 V de un extremo', role: 'gnd' },
      { name: 'CENTRO', pin: 'A0', use: 'Voltaje que cambia al girar', role: 'signal' },
      { name: 'LADO 2', pin: '5V', use: 'Los 5 V del otro extremo', role: 'vcc' },
    ],
    sketch: { file: 'perilla.ino' },
    tip: { title: OTHERS, body: 'Une el lado de la corriente con 3V3, no con 5 V: sus pines solo soportan 3,3 V.' },
  },
  {
    kind: 'sonar', slug: 'hc-sr04', name: 'HC-SR04', short: 'ultrasonido', words: 'sensor distancia sonar ultrasonico',
    about: 'Sensor de distancia por ultrasonido. Envía un pulso y mide cuánto tarda en volver.',
    specs: [['Alcance', '2 a 400 cm'], ['Voltaje', '5 V'], ['Sonido', '40 kHz']],
    legs: [
      { name: 'VCC', pin: '5V', use: 'Alimentación de 5 V', role: 'vcc' },
      { name: 'TRIG', pin: 'D8', use: 'Dispara el pulso de 10 µs', role: 'signal' },
      { name: 'ECHO', pin: 'D7', use: 'Dura lo que tarda el eco', role: 'signal' },
      { name: 'GND', pin: 'GND', use: 'Tierra común', role: 'gnd' },
    ],
    sketch: { lesson: 'uno-06' },
    tip: { title: OTHERS, body: 'ECHO sale a 5 V y sus pines son de 3,3 V. Baja el voltaje con dos resistencias.' },
  },
  {
    kind: 'servo', slug: 'servo', name: 'Servo SG90', short: '180°', words: 'motor angulo grados',
    about: 'Un motor que gira hasta el ángulo que le pides y se queda ahí.',
    specs: [['Giro', '0 a 180°'], ['Voltaje', '5 V'], ['Peso', '9 g']],
    legs: [
      { name: 'CAFÉ', pin: 'GND', use: 'Tierra común', role: 'gnd', tone: '#7a4a21' },
      { name: 'ROJO', pin: '5V', use: 'Alimentación de 5 V', role: 'vcc' },
      { name: 'NARANJA', pin: 'D6', use: 'Señal: dice a qué ángulo ir', role: 'signal', tone: '#ff9f45' },
    ],
    sketch: { lesson: 'uno-07' },
    tip: { title: OTHERS, body: 'Aliméntalo con 5 V: VIN en el ESP32 o VBUS en la Pico. La señal de 3,3 V le basta.' },
  },
  {
    kind: 'dht', slug: 'dht11', name: 'DHT11', short: 'temp. y humedad', words: 'sensor clima temperatura calor humedad',
    about: 'Mide la temperatura y la humedad del aire, y envía las dos por un solo cable. Uno real de cuatro patas necesita una resistencia de 4,7 o 10 kΩ entre VCC y DATA; en plaquita, suele traerla.',
    specs: [['Temperatura', '0 a 50 °C'], ['Humedad', '20 a 90 %'], ['Lectura', 'cada 2 s']],
    legs: [
      { name: 'VCC', pin: '5V', use: 'Alimentación', role: 'vcc' },
      { name: 'DATA', pin: 'D2', use: 'Envía las dos medidas', role: 'signal' },
      { name: 'NC', use: 'No se conecta', role: 'none' },
      { name: 'GND', pin: 'GND', use: 'Tierra común', role: 'gnd' },
    ],
    sketch: { lesson: 'uno-08' },
    tip: { title: OTHERS, body: 'Une VCC con 3V3. Si lo alimentas con 5 V, DATA responde con 5 V y puede dañar el pin.' },
  },
  {
    kind: 'line', slug: 'sensor-de-linea', name: 'Sensor de línea', short: 'TCRT5000', words: 'infrarrojo seguidor negro blanco robot piso',
    about: 'Alumbra el piso con luz infrarroja. Lo blanco la devuelve y lo negro no: así un robot sigue una línea.',
    specs: [['Distancia', 'hasta 15 mm'], ['Voltaje', '3,3 a 5 V'], ['Luz', 'infrarroja']],
    legs: [
      { name: 'VCC', pin: '5V', use: 'Alimentación', role: 'vcc' },
      { name: 'GND', pin: 'GND', use: 'Tierra común', role: 'gnd' },
      { name: 'DO', pin: 'D12', use: 'HIGH sobre negro y LOW sobre blanco', role: 'signal' },
      { name: 'AO', use: 'Da un valor de grises. En las lecciones no se usa', role: 'none' },
    ],
    sketch: { file: 'piso.ino' },
    tip: { title: 'Mira los nombres de las patas', body: 'En algunos modelos vienen en otro orden. Con ESP32 o Pico, une VCC con 3V3.' },
  },
  {
    kind: 'buzzer', slug: 'zumbador', name: 'Zumbador', short: 'activo 5 V', words: 'buzzer sonido pito alarma',
    about: 'Pita mientras recibe corriente. Al ser activo, hace el tono él solo.',
    specs: [['Voltaje', '5 V'], ['Corriente', 'hasta 30 mA'], ['Tono', 'unos 2300 Hz']],
    legs: [
      { name: 'LARGA', pin: 'D9', use: 'Pata larga (+). En alto, pita', role: 'signal' },
      { name: 'CORTA', pin: 'GND', use: 'Pata corta (−)', role: 'gnd' },
    ],
    sketch: { file: 'zumbador.ino' },
    tip: { title: OTHERS, body: 'Es de 5 V. Con los 3,3 V de sus pines apenas suena.' },
  },
  {
    kind: 'driver', slug: 'l298n', name: 'L298N', short: 'motores', words: 'controlador puente h carro robot driver',
    about: 'Controlador de dos motores. Un pin no puede mover un motor: el L298N toma la corriente de la batería y obedece a la placa.',
    specs: [['Motores', '2'], ['Batería', '5 a 35 V'], ['Corriente', '2 A por motor']],
    legs: [
      { name: 'GND', pin: 'GND', use: 'Une el 0 V de la batería con el de la placa', role: 'gnd' },
      { name: 'IN1', pin: 'D7', use: 'Motor izquierdo, adelante', role: 'signal' },
      { name: 'IN2', pin: 'D6', use: 'Motor izquierdo, atrás', role: 'signal' },
      { name: 'IN3', pin: 'D5', use: 'Motor derecho, adelante', role: 'signal' },
      { name: 'IN4', pin: 'D4', use: 'Motor derecho, atrás', role: 'signal' },
    ],
    sketch: { file: 'motores.ino' },
    tip: { title: 'Nunca un motor directo al pin', body: 'Un motor pide mucha más corriente de la que da un pin, y puede dañar la placa. Por eso va el controlador en medio.' },
  },
];
