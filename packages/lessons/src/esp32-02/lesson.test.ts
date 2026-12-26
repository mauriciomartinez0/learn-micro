import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, type Circuit } from '@learn-micro/core-circuit';
import { Esp32 } from '../../../sim/src/esp32.ts';
import { esp32Files } from '../../../sim/src/esp32-files.ts';
import { doneSteps, esp3202 as lesson, helpFor, isWired } from '../index.ts';

const { parts, wires } = lesson.solution;
const [led, resistor] = parts;
const [signal, gnd] = wires;
const ticks = (c: Circuit) => doneSteps(lesson, c).map(Number).join('');
const issue = (c: Circuit) => { const [i] = analyze(c, lesson.uses, lesson.board).issues; return i && helpFor(lesson, i, c); };

test('la solución es correcta, con la corriente que dice la teoría, y su programa parpadea cada segundo', () => {
  assert.ok(isWired(lesson, lesson.solution));
  assert.ok(Math.abs(analyze(lesson.solution, lesson.uses, lesson.board).paths[0].mA! - 5.9) < 0.05);
  const board = new Esp32(esp32Files(), new Uint8Array(readFileSync(new URL('./parpadeo_esp32.bin', import.meta.url))), { trace: true });
  const edges: [boolean, number][] = [];
  const lines: [string, string][] = [];
  board.onPin = (pin, high, ms) => { if (`D${pin}` === lesson.uses.led) edges.push([high, ms]); };
  board.onSerial = (l) => lines.push([(l.ms / 1000).toFixed(1), l.text]);
  board.runMs(3500);
  assert.deepEqual(lines, [['0.0', 'LED encendido'], ['1.0', 'LED apagado'], ['2.0', 'LED encendido'], ['3.0', 'LED apagado']]);
  const change = edges.slice(-4);
  assert.deepEqual(change.map(([high]) => high), [true, false, true, false]);
  for (let i = 1; i < change.length; i++) assert.ok(Math.abs(change[i][1] - change[i - 1][1] - 1000) < 2, String(change));
});
test('los pasos se marcan uno a uno, y vale cualquier GND', () => {
  assert.equal(ticks({ parts: [], wires: [] }), '00000');
  assert.equal(ticks({ parts: [led], wires: [] }), '10000');
  assert.equal(ticks({ parts: [led, resistor], wires: [{ ...signal, to: 'bb.j11' }] }), '11100');
  assert.equal(ticks({ parts: [led, resistor], wires: [signal, { ...gnd, from: 'esp32.GND1' }] }), '11110');
  assert.equal(ticks(lesson.solution), '11110');
});
test('los errores nombran los pines como en la placa', () => {
  assert.match(issue({ parts: [led], wires: [{ ...signal, to: 'bb.j6' }, gnd] }).body, /directo entre D23 y GND/);
  assert.match(issue({ parts, wires: [{ ...signal, from: 'esp32.D22' }, gnd] }).body, /El LED va a D22, pero el programa enciende D23/);
  assert.equal(issue({ parts, wires: [{ ...signal, from: 'esp32.3V3' }, gnd] }).title, 'El LED no depende del programa');
  // 5 V del USB directos a un pin que solo soporta 3,3 V.
  assert.equal(issue({ parts: [], wires: [{ id: 'x', from: 'esp32.VIN', to: 'esp32.D23' }] }).title, 'Cortocircuito');
});
