import { BOARDS, LED_COLORS, ledColor, ohmsText, parsePin, terminals, type BoardId, type Part, type Point } from '@learn-micro/core-circuit';
import { bands } from '../art/resistor';
import type { BenchWire } from '../lib/progress';
import { onDriver, spot } from '../bench/points';
import { wireRole } from '../bench/pieces';

export type Info = { title: string; body: string };

/** Qué es cada parte de la placa y del protoboard. */
export const PARTS: Record<string, Info> = {
  usb: { title: 'Conector USB', body: 'Une la placa con el computador: le da energía y por aquí se sube el código.' },
  jack: { title: 'Conector de corriente', body: 'Para usar la placa sin computador, con un adaptador de 7 a 12 V.' },
  chip: { title: 'ATmega328P', body: 'El cerebro de la placa. Guarda tu programa y lo ejecuta, instrucción por instrucción.' },
  usbchip: { title: 'Chip USB (ATmega16U2)', body: 'Traduce entre el USB del computador y el cerebro de la placa.' },
  crystal: { title: 'Cristal de 16 MHz', body: 'Vibra 16 millones de veces por segundo y marca el ritmo del chip USB.' },
  regulator: { title: 'Regulador de voltaje', body: 'Baja a 5 V lo que llega por el conector de corriente.' },
  caps: { title: 'Capacitores', body: 'Guardan un poco de carga para que el voltaje no tiemble.' },
  icsp: { title: 'Conector ICSP', body: 'Seis pines para programar el chip directamente, sin USB.' },
  reset: { title: 'Botón RESET', body: 'Reinicia el programa desde el principio. Haz clic para pulsarlo.' },
  'led-l': { title: 'LED «L»', body: 'Está unido al pin 13: se enciende cuando el pin 13 está encendido.' },
  'led-tx': { title: 'LED «TX»', body: 'Parpadea cuando la placa envía datos al computador.' },
  'led-rx': { title: 'LED «RX»', body: 'Parpadea cuando la placa recibe datos del computador.' },
  'led-on': { title: 'LED «ON»', body: 'Encendido mientras la placa tiene corriente.' },
  pcb: { title: 'Arduino Uno', body: 'Una placa con un microcontrolador y pines para conectar tus circuitos.' },
  proto: { title: 'Protoboard', body: 'Para armar circuitos sin soldar. Por dentro, unas láminas unen los agujeros de cada columna.' },
  rp2040: { title: 'RP2040', body: 'El cerebro de la placa. Ejecuta MicroPython, y MicroPython ejecuta tu programa.' },
  bootsel: { title: 'Botón BOOTSEL', body: 'Si se mantiene pulsado al conectar el USB, se le puede instalar MicroPython a la placa. Aquí ya viene instalado.' },
  flash: { title: 'Memoria flash', body: 'Guarda MicroPython y tus archivos, 2 MB en total, aunque se vaya la corriente.' },
  'led-gp25': { title: 'LED de la placa', body: 'Está unido a GP25. Se enciende desde el código, como cualquier otra salida.' },
  swd: { title: 'Contactos de depuración', body: 'Sirven para revisar el chip por dentro con otra herramienta. En las lecciones no se usan.' },
  canal: { title: 'Canal central', body: 'Separa las dos mitades: la columna de arriba no está unida con la de abajo.' },
};

const ESP32_PARTS: Record<string, Info> = {
  esp32: { title: 'ESP32-WROOM-32', body: 'El cerebro de la placa, bajo una tapa de metal. Tiene dos núcleos, WiFi y Bluetooth.' },
  antenna: { title: 'Antena WiFi y Bluetooth', body: 'Esta línea dorada en zigzag es la antena. Mejor no taparla con metal. Este simulador todavía no usa el WiFi.' },
  usbserial: { title: 'Chip USB', body: 'Traduce entre el USB del computador y el cerebro de la placa.' },
  reset: { title: 'Botón EN', body: 'Reinicia el programa desde el principio. Haz clic para pulsarlo.' },
  boot: { title: 'Botón BOOT', body: 'En algunas placas hay que mantenerlo pulsado mientras se sube el código. Aquí no hace falta.' },
  'led-power': { title: 'LED rojo', body: 'Encendido mientras la placa tiene corriente.' },
  'led-d2': { title: 'LED azul', body: 'Está unido a D2: se enciende cuando D2 está encendido.' },
  pcb: { title: 'ESP32 DevKit V1', body: 'Se programa como un Arduino, pero es más rápida, tiene WiFi y trabaja con 3,3 V.' },
};
const PICO_PARTS: Record<string, Info> = {
  usb: { title: 'Conector USB', body: 'Une la placa con el computador: le da energía, y por aquí entra tu programa y sale lo que escribe print.' },
  pcb: { title: 'Raspberry Pi Pico', body: 'Una placa pequeña que se programa en Python. Aquí está al lado del protoboard para que se vean todos sus pines; a menudo se clava encima.' },
};
const OWN: Partial<Record<BoardId, Record<string, Info>>> = { esp32: ESP32_PARTS, pico: PICO_PARTS };
export const boardPart = (board: BoardId, id: string): Info | undefined => OWN[board]?.[id] ?? PARTS[id];

const PIN: Record<string, Info> = {
  '13': { title: 'Pin 13', body: 'Pin digital. También controla el LED «L» de la placa.' },
  '1': { title: 'Pin 1 (TX)', body: 'Por aquí la placa envía datos al computador. Mejor déjalo libre.' },
  '0': { title: 'Pin 0 (RX)', body: 'Por aquí la placa recibe datos del computador. Mejor déjalo libre.' },
  '5V': { title: '5V', body: 'Da 5 V todo el tiempo, sin que el código lo controle.' },
  '3V3': { title: '3V3', body: 'Da 3,3 V todo el tiempo, para piezas que no aguantan 5 V.' },
  VIN: { title: 'VIN', body: 'El voltaje que entra por el conector de corriente, antes de bajarlo a 5 V.' },
  RESET: { title: 'RESET', body: 'Si se une con GND, el programa empieza de nuevo. Igual que el botón.' },
  IOREF: { title: 'IOREF', body: 'Avisa a otras tarjetas de que esta placa trabaja con 5 V.' },
  AREF: { title: 'AREF', body: 'Voltaje de referencia para las lecturas analógicas.' },
  SDA: { title: 'SDA', body: 'Datos para pantallas y sensores I2C. Es el mismo punto que A4.' },
  SCL: { title: 'SCL', body: 'Ritmo para pantallas y sensores I2C. Es el mismo punto que A5.' },
};
const PWM = ['3', '5', '6', '9', '10', '11'];

const PICO_PIN: Record<string, string> = {
  VBUS: 'Los 5 V que llegan por el USB. No lo unas a un pin GP: solo soportan 3,3 V.',
  VSYS: 'Por aquí se alimenta la placa sin computador, por ejemplo con pilas: de 1,8 a 5,5 V.',
  '3V3': 'Da 3,3 V todo el tiempo, para sensores y otras piezas.',
  '3V3_EN': 'Si se une con GND, apaga la salida de 3,3 V. Normalmente se deja libre.',
  VREF: 'Voltaje de referencia para las lecturas analógicas.',
  AGND: 'Tierra para que las lecturas analógicas sean más limpias. También es GND.',
  RUN: 'Si se une con GND, la placa se reinicia. La Pico no trae botón de reinicio.',
};
const PICO_ANALOG = ['GP26', 'GP27', 'GP28'];

const ESP32_PIN: Record<string, string> = {
  EN: 'Si se une con GND, el programa empieza de nuevo. Igual que el botón EN.',
  VIN: 'Los 5 V que llegan por el USB. No lo unas a un GPIO: solo soportan 3,3 V.',
  '3V3': 'Da 3,3 V todo el tiempo, para sensores y otras piezas.',
  TX0: 'GPIO 1. Por aquí la placa envía datos al computador. Mejor déjalo libre.',
  RX0: 'GPIO 3. Por aquí la placa recibe datos del computador. Mejor déjalo libre.',
  TX2: 'GPIO 17. Sirve para enviar datos a otra placa, o como un pin digital más.',
  RX2: 'GPIO 16. Sirve para recibir datos de otra placa, o como un pin digital más.',
  VP: 'GPIO 36. Solo entrada: mide voltajes entre 0 y 3,3 V, pero no puede encender nada.',
  VN: 'GPIO 39. Solo entrada: mide voltajes entre 0 y 3,3 V, pero no puede encender nada.',
  D2: 'Pin digital. También controla el LED azul de la placa.',
  D12: 'Pin digital. Si está en alto al encender la placa, no arranca: mejor usa otro.',
  D21: 'Pin digital. Es el de datos (SDA) para pantallas y sensores I2C.',
  D22: 'Pin digital. Es el de ritmo (SCL) para pantallas y sensores I2C.',
};
/** También miden voltajes. Los del otro convertidor no: dejan de leer con el WiFi encendido. */
const ESP32_ANALOG = ['D32', 'D33'];
function esp32Pin(name: string): Info {
  if (/^GND/.test(name)) return { title: 'GND (tierra)', body: 'Por aquí regresa la corriente. La placa tiene dos GND y son iguales.' };
  const n = name.slice(1);
  const title = /^D\d/.test(name) ? `Pin ${name} (GPIO ${n})` : `Pin ${name}`;
  if (ESP32_PIN[name]) return { title, body: ESP32_PIN[name] };
  if (Number(n) >= 34) return { title, body: 'Solo entrada: mide voltajes entre 0 y 3,3 V, pero no puede encender nada.' };
  if (ESP32_ANALOG.includes(name)) return { title, body: 'Pin digital que además mide voltajes entre 0 y 3,3 V, como el de una perilla.' };
  return { title, body: 'Pin digital: el código lo enciende (3,3 V), lo apaga (0 V) o lo lee. También puede dar potencias intermedias (PWM).' };
}

function pinInfo(p: Point): Info {
  const { board, pin: name } = parsePin(p)!;
  if (board === 'esp32') return esp32Pin(name);
  if (board === 'pico') {
    const title = spot(p).name;
    if (/^GND/.test(name)) return { title, body: 'Por aquí regresa la corriente. La placa tiene ocho GND y son iguales.' };
    if (PICO_PIN[name]) return { title, body: PICO_PIN[name] };
    return PICO_ANALOG.includes(name)
      ? { title, body: 'Pin digital que además mide voltajes entre 0 y 3,3 V, como el de una perilla.' }
      : { title, body: 'Pin digital: el código lo enciende (3,3 V), lo apaga (0 V) o lo lee. También puede dar potencias intermedias (PWM).' };
  }
  if (/^GND/.test(name)) return { title: 'GND (tierra)', body: 'Por aquí regresa la corriente. Todo circuito termina en GND.' };
  if (PIN[name]) return PIN[name];
  if (name.startsWith('A')) return { title: `Pin ${name}`, body: 'Entrada analógica: mide un voltaje entre 0 y 5 V, como el de una perilla.' };
  return PWM.includes(name)
    ? { title: `Pin ~${name}`, body: 'Pin digital. Con el signo ~ también puede dar potencias intermedias (PWM).' }
    : { title: `Pin ${name}`, body: 'Pin digital: el código lo enciende (5 V), lo apaga (0 V) o lo lee.' };
}
const DRIVER_PIN: Record<string, Info> = {
  GND: { title: 'GND del controlador', body: 'Es el 0 V de la batería. Unido al GND de la placa, el controlador entiende sus órdenes.' },
  IN1: { title: 'IN1, motor izquierdo', body: 'En alto, con IN2 en bajo, la rueda izquierda va hacia adelante.' },
  IN2: { title: 'IN2, motor izquierdo', body: 'En alto, con IN1 en bajo, la rueda izquierda va hacia atrás.' },
  IN3: { title: 'IN3, motor derecho', body: 'En alto, con IN4 en bajo, la rueda derecha va hacia adelante.' },
  IN4: { title: 'IN4, motor derecho', body: 'En alto, con IN3 en bajo, la rueda derecha va hacia atrás.' },
};
export function spotInfo(p: Point, high: boolean): Info {
  const pin = parsePin(p);
  if (pin) {
    const i = pinInfo(p);
    return high ? { ...i, body: `${i.body} Ahora está en ${String(BOARDS[pin.board].volts).replace('.', ',')} V.` } : i;
  }
  if (onDriver(p)) return DRIVER_PIN[p.slice(6)];
  const [, row, col] = /^bb\.([a-j])(\d+)$/.exec(p)!;
  return { title: `Columna ${col}, fila ${row}`, body: `Los agujeros ${row <= 'e' ? 'a-e' : 'f-j'} de la columna ${col} están unidos por dentro.` };
}
const where = (p: Point) => (parsePin(p) ? pinInfo(p).title.replace(/^Pin/, 'pin') : spot(p).name.toLowerCase());

export const partName = (p: Part) => ({ led: p.kind === 'led' && p.color ? `LED ${LED_COLORS[p.color]}` : 'LED', resistor: p.kind === 'resistor' ? ohmsText(p.ohms) : '', button: 'Botón', pot: 'Potenciómetro', sonar: 'HC-SR04', servo: 'Servo SG90', dht: 'DHT11', line: 'Sensor de línea', buzzer: 'Zumbador', driver: 'L298N' })[p.kind];
const columns = (part: Part) => terminals(part).map((t) => spot(t).name.replace(/^Columna (\d+).*/, '$1'));

/** `value`: brillo, posición de la perilla, centímetros o grados, según la pieza. `humidity`: la otra medida del DHT11. `side`: el lado del carro donde va un sensor de línea. */
export function partInfo(part: Part, value: number, running: boolean, humidity = 0, side?: string): Info {
  const lit = part.kind === 'led' && value > 0;
  if (part.kind === 'button') {
    const [a, b] = columns(part);
    return { title: `Botón${running && value ? ' (pulsado)' : ''}`, body: `Al pulsarlo, une la columna ${a} con la ${b}. Las dos patas de cada lado ya están unidas por dentro.` };
  }
  if (part.kind === 'pot') return { title: `Potenciómetro de ${part.ohms / 1000} kΩ (${Math.round(value * 100)} %)`, body: 'Con corriente en un lado y GND en el otro, la pata de en medio da un voltaje que cambia al girar la perilla.' };
  if (part.kind === 'sonar') return { title: `HC-SR04 (${value} cm)`, body: `Mide distancias con sonido. TRIG recibe la orden y ECHO queda en alto lo que tarda el sonido en ir y volver. Columnas ${columns(part)[0]} a ${columns(part)[3]}: VCC, TRIG, ECHO y GND.` };
  if (part.kind === 'dht') return { title: `DHT11 (${value} °C, ${humidity} %)`, body: `Mide la temperatura y la humedad del aire, y envía las dos por DATA. Columnas ${columns(part)[0]} a ${columns(part)[3]}: VCC, DATA, una pata que no se usa y GND.` };
  if (part.kind === 'line') return { title: `Sensor ${side ? side.toLowerCase() : 'de línea'} (ve ${value ? 'negro' : 'blanco'})`, body: `Alumbra el piso con luz infrarroja. Si es blanco, la luz vuelve y DO queda en bajo. Si es negro, DO pasa a alto. Columnas ${columns(part)[0]} a ${columns(part)[3]}: VCC, GND, DO y AO, que no se usa.` };
  if (part.kind === 'buzzer') return { title: `Zumbador${running && value ? ' (sonando)' : ''}`, body: `Pita mientras recibe corriente. Entra por la pata larga (+), en la columna ${columns(part)[0]}, y sale por la corta, en la ${columns(part)[1]}.` };
  if (part.kind === 'driver') return { title: 'Controlador L298N', body: 'Toma la corriente de la batería y la lleva a los dos motores, según las órdenes de IN1 a IN4. Los puentes de ENA y ENB los dejan a toda fuerza.' };
  if (part.kind === 'servo') return { title: `Servo SG90 (${value}°)`, body: 'Un motor que gira hasta el ángulo que se le pide, de 0 a 180 grados. Café: GND. Rojo: 5 V. Naranja: la señal.' };
  if (part.kind === 'resistor') return { title: `Resistencia de ${ohmsText(part.ohms)}`, body: `${part.ohms < 1000 ? 'Limita la corriente para que el LED no se queme.' : 'Deja pasar poca corriente. Dos seguidas se reparten el voltaje.'} Sus franjas son ${bands(part.ohms).names}.` };
  return {
    title: `LED ${LED_COLORS[ledColor(part)]}${lit ? ' (encendido)' : ''}`,
    body: lit ? 'Le llega corriente por la pata larga (+) y sale por la corta.' : 'Se enciende si la corriente entra por la pata larga (+) y sale por la corta.',
  };
}
export function wireInfo(w: BenchWire): Info {
  const role = wireRole(w);
  return {
    title: role === 'gnd' ? 'Cable a tierra' : role === 'vcc' ? 'Cable de alimentación' : 'Cable de señal',
    body: `Une ${where(w.from)} con ${where(w.to)}.`,
  };
}
