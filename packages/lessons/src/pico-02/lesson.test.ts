import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, type Circuit } from '@learn-micro/core-circuit';
import { Pico } from '../../../sim/src/pico.ts';
import { doneSteps, helpFor, isWired, pico02 as lesson } from '../index.ts';

const { parts, wires } = lesson.solution;
const [led, resistor] = parts;
const [signal, gnd] = wires;
const ticks = (c: Circuit) => doneSteps(lesson, c).map(Number).join('');
const issue = (c: Circuit) => { const [i] = analyze(c, lesson.uses, lesson.board).issues; return i && helpFor(lesson, i, c); };

test('la solución es correcta, con la corriente que dice la teoría, y su programa parpadea cada segundo', () => {
  assert.ok(isWired(lesson, lesson.solution));
  assert.ok(Math.abs(analyze(lesson.solution, lesson.uses, lesson.board).paths[0].mA! - 5.9) < 0.05);
  const firmware = (n: string) => new Uint8Array(readFileSync(new URL(`../../../sim/firmware/${n}`, import.meta.url)));
  const pico = new Pico(firmware('bootrom.bin'), firmware('micropython.bin'));
  const edges: number[] = [];
  const lines: string[] = [];
  pico.onPin = (pin, _high, ms) => { if (`GP${pin}` === lesson.uses.led) edges.push(ms); };
  pico.onSerial = (l) => lines.push(l.text);
  pico.start(readFileSync(new URL('./main.py', import.meta.url), 'utf8'));
  while (pico.ms < 3500) pico.runMs(10);
  assert.deepEqual(lines, ['LED encendido', 'LED apagado', 'LED encendido', 'LED apagado']);
  const highs = edges.slice(-3);
  assert.equal(highs.length, 3);
  for (let i = 1; i < highs.length; i++) assert.ok(Math.abs(highs[i] - highs[i - 1] - 1000) < 8, `${highs}`);
});
test('los pasos se marcan uno a uno, y vale cualquier GND', () => {
  assert.equal(ticks({ parts: [], wires: [] }), '00000');
  assert.equal(ticks({ parts: [led], wires: [] }), '10000');
  assert.equal(ticks({ parts: [led, resistor], wires: [signal] }), '11100');
  assert.equal(ticks({ parts: [led, resistor], wires: [signal, { ...gnd, from: 'pico.GND38' }] }), '11110');
  assert.equal(ticks(lesson.solution), '11110');
});
test('los errores nombran los pines como en la placa', () => {
  const direct: Circuit = { parts: [led], wires: [{ ...signal, to: 'bb.j10' }, gnd] };
  assert.match(issue(direct).body, /directo entre GP15 y GND/);
  assert.match(issue({ parts, wires: [{ ...signal, from: 'pico.GP14' }, gnd] }).body, /El LED va a GP14, pero el programa enciende GP15/);
  assert.equal(issue({ parts, wires: [{ ...signal, from: 'pico.3V3' }, gnd] }).title, 'El LED no depende del programa');
  // 5 V del USB directos a un pin que solo soporta 3,3 V.
  assert.equal(issue({ parts: [], wires: [{ id: 'x', from: 'pico.VBUS', to: 'pico.GP15' }] }).title, 'Cortocircuito');
  assert.equal(issue({ parts: [], wires: [{ id: 'x', from: 'pico.3V3', to: 'pico.GND18' }] }).title, 'Cortocircuito');
});
