import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { esp32Files } from './esp32-files.ts';
import { Esp32 } from './esp32.ts';
import { bitOf, type SerialLine } from './machine.ts';

const files = esp32Files();
const app = new Uint8Array(readFileSync(new URL('../fixtures/casos_esp32/casos_esp32.bin', import.meta.url)));

function board() {
  const e = new Esp32(files, app);
  let lines: SerialLine[] = [];
  e.onSerial = (l) => lines.push(l);
  /** Escribe una orden y devuelve lo que aparece después. */
  const say = (order: string, ms = 60) => { lines = []; e.send(`${order}\n`); e.runMs(ms); return lines.map((l) => (l.note ? `(${l.text})` : l.text)); };
  return { e, say, lines: () => lines };
}

test('empieza en cero, sin el texto de arranque, y no pierde lo escrito mientras arrancaba', () => {
  const { e, say, lines } = board();
  assert.equal(e.ms, 0);
  assert.deepEqual(say('hola ñandú', 200), ['listo', 'eco: hola ñandú']);
  assert.ok(lines()[0].ms < 50, String(lines()[0].ms));
});
test('lee pines, voltajes y muestra una pregunta sin salto de línea', () => {
  const { e, say } = board();
  e.runMs(100);
  assert.equal(bitOf(e.levels(), 33), true, 'también por encima del pin 31');
  assert.equal(bitOf(e.levels(), 1 + 32), true);
  assert.equal(bitOf(e.levels(), 23), false);
  assert.deepEqual(say('boton'), ['1'], 'suelto, con la resistencia interna');
  e.setPin(4, 0, false);
  assert.deepEqual(say('boton'), ['0']);
  for (const volts of [0.5, 1.65, 2.4]) { e.setPin(34, volts, false); const [mv] = say('voltaje'); assert.ok(Math.abs(Number(mv) - volts * 1000) < 15, `${volts} V -> ${mv} mV`); }
  assert.deepEqual(say('pregunta', 500), ['Nombre: ']);
});
test('los errores graves y los reinicios se explican en español, y el programa vuelve a empezar', () => {
  const { say } = board();
  assert.deepEqual(say('cero', 1200), ['listo', '(El programa dividió entre cero. La placa se reinicia.)', 'listo']);
  assert.deepEqual(say('memoria', 1200), ['(El programa usó una parte de la memoria que no es suya. Revisa los índices de tus arreglos. La placa se reinicia.)', 'listo']);
  assert.deepEqual(say('reinicio', 1200), ['(La placa se reinició: el programa empieza de nuevo.)', 'listo']);
});
test('un programa que no es del ESP32 se rechaza', () => {
  assert.throws(() => new Esp32(files, new TextEncoder().encode('<!doctype html>')), /no es válido/);
});
