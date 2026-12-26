import type { Part, Point } from '@learn-micro/core-circuit';
import type { BenchWire } from '../lib/progress';
import { spot } from '../bench/points';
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
  canal: { title: 'Canal central', body: 'Separa las dos mitades: la columna de arriba no está unida con la de abajo.' },
};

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

function pinInfo(name: string): Info {
  if (/^GND/.test(name)) return { title: 'GND (tierra)', body: 'Por aquí regresa la corriente. Todo circuito termina en GND.' };
  if (PIN[name]) return PIN[name];
  if (name.startsWith('A')) return { title: `Pin ${name}`, body: 'Entrada analógica: mide un voltaje entre 0 y 5 V, como el de una perilla.' };
  return PWM.includes(name)
    ? { title: `Pin ~${name}`, body: 'Pin digital. Con el signo ~ también puede dar potencias intermedias (PWM).' }
    : { title: `Pin ${name}`, body: 'Pin digital: el código lo enciende (5 V), lo apaga (0 V) o lo lee.' };
}
export function spotInfo(p: Point, high: boolean): Info {
  if (p.startsWith('uno.')) {
    const i = pinInfo(p.slice(4));
    return high ? { ...i, body: `${i.body} Ahora está en 5 V.` } : i;
  }
  const [, row, col] = /^bb\.([a-j])(\d+)$/.exec(p)!;
  return { title: `Columna ${col}, fila ${row}`, body: `Los agujeros ${row <= 'e' ? 'a-e' : 'f-j'} de la columna ${col} están unidos por dentro.` };
}
const where = (p: Point) => (p.startsWith('uno.') ? pinInfo(p.slice(4)).title.replace(/^Pin/, 'pin') : spot(p).name.toLowerCase());

export function partInfo(part: Part, lit: boolean): Info {
  if (part.kind === 'resistor') return { title: `Resistencia de ${part.ohms} Ω`, body: 'Limita la corriente para que el LED no se queme. Sus franjas son rojo, rojo y marrón.' };
  return {
    title: `LED rojo${lit ? ' (encendido)' : ''}`,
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
