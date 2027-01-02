import type { BoardId } from '@learn-micro/core-circuit';

export type Route = {
  id: string;
  channel: string;
  name: string;
  tagline: string;
  /** Placa que se simula. Sin ella, la ruta todavía no está lista. */
  board?: BoardId;
  /** Lecciones previstas. Los títulos son una propuesta: solo se pueden abrir las que ya existen. */
  total: number;
  lessons: { title: string; /** Para una columna angosta. */ short: string; detail: string }[];
};

export const ROUTES: Route[] = [
  {
    id: 'uno', channel: 'CH1', name: 'Arduino Uno', tagline: 'De tu primer LED a leer sensores', board: 'uno', total: 8,
    lessons: [
      { title: 'Conoce tu placa', short: 'Placa', detail: 'Pines, alimentación y USB' },
      { title: 'Haz que un LED parpadee', short: 'LED', detail: 'LED · resistencia 220 Ω' },
      { title: 'Semáforo con tres LED', short: 'Semáf.', detail: '3 LED · 3 resistencias' },
      { title: 'Botón que enciende', short: 'Botón', detail: 'Botón · LED' },
      { title: 'Perilla y brillo', short: 'Perilla', detail: 'Potenciómetro · LED' },
      { title: 'Mide una distancia', short: 'Dist.', detail: 'HC-SR04' },
      { title: 'Mueve un servo', short: 'Servo', detail: 'Servo SG90' },
      { title: 'Temperatura y humedad', short: 'Temp.', detail: 'DHT11' },
    ],
  },
  {
    id: 'esp32', channel: 'CH2', name: 'ESP32', tagline: 'Una placa de 3,3 V, más rápida y con WiFi', board: 'esp32', total: 6,
    lessons: [{ title: 'Conoce tu placa', short: 'Placa', detail: 'Pines, 3,3 V y USB' }, { title: 'LED en el GPIO 23', short: 'LED', detail: 'LED · resistencia 220 Ω' },
      { title: 'Enciende y apaga con un botón', short: 'Botón', detail: 'Botón · LED' }, { title: 'Perilla y brillo', short: 'Perilla', detail: 'Potenciómetro · LED' },
      { title: 'Mide una distancia', short: 'Dist.', detail: 'HC-SR04 · 2 resistencias' }, { title: 'Alarma de calor', short: 'Alarma', detail: 'DHT11 · LED de la placa' }],
  },
  {
    id: 'pico', channel: 'CH3', name: 'Raspberry Pi Pico', tagline: 'Programa la placa con Python', board: 'pico', total: 6,
    lessons: [{ title: 'Conoce tu placa', short: 'Placa', detail: 'Pines, 3,3 V y USB' }, { title: 'LED en GP15 con MicroPython', short: 'LED', detail: 'LED · resistencia 220 Ω' },
      { title: 'Botón que enciende', short: 'Botón', detail: 'Botón · LED' }, { title: 'Perilla y brillo', short: 'Perilla', detail: 'Potenciómetro · LED' },
      { title: 'Mueve un servo', short: 'Servo', detail: 'Servo SG90' }, { title: 'Temperatura y humedad', short: 'Temp.', detail: 'DHT11' }],
  },
  {
    id: 'robot', channel: 'CH4', name: 'Robótica', tagline: 'Sensores y motores que trabajan juntos, con el Uno', board: 'uno', total: 5,
    lessons: [{ title: 'Sensor de reversa', short: 'Reversa', detail: 'HC-SR04 · zumbador' }, { title: 'Barrera que se abre sola', short: 'Barrera', detail: 'HC-SR04 · servo SG90' },
      { title: 'Un carro que avanza y gira', short: 'Carro', detail: 'Carro · motores · L298N' }, { title: 'Robot que esquiva', short: 'Esquiva', detail: 'Carro · HC-SR04' },
      { title: 'Sigue la línea', short: 'Línea', detail: 'Carro · 2 sensores de línea' }],
  },
];
