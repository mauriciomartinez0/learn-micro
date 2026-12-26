import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, type Circuit } from '@learn-micro/core-circuit';
import { Uno } from '../../../sim/src/uno.ts';
import { doneSteps, helpFor, isWired, uno02 as lesson } from '../index.ts';

const { parts, wires } = lesson.solution;
const [led, resistor] = parts;
const [signal, gnd] = wires;
const ticks = (c: Circuit) => doneSteps(lesson, c).map(Number).join('');

test('la solución es correcta y su programa parpadea cada segundo', () => {
  assert.ok(isWired(lesson, lesson.solution));
  const uno = new Uno(readFileSync(new URL('./parpadeo.hex', import.meta.url), 'utf8'));
  const edges: number[] = [];
  const lines: string[] = [];
  uno.onPin = (pin, _high, ms) => { if (pin === Number(lesson.uses.led)) edges.push(ms); };
  uno.onSerial = (l) => lines.push(l.text);
  uno.runMs(3500);
  assert.deepEqual(lines, ['LED encendido', 'LED apagado', 'LED encendido', 'LED apagado']);
  for (let i = 1; i < edges.length; i++) assert.ok(Math.abs(edges[i] - edges[i - 1] - 1000) < 2);
});
test('los pasos se marcan uno a uno y en cualquier orden', () => {
  assert.equal(ticks({ parts: [], wires: [] }), '00000');
  assert.equal(ticks({ parts: [led], wires: [] }), '10000');
  assert.equal(ticks({ parts: [led, resistor], wires: [] }), '11000');
  assert.equal(ticks({ parts: [led], wires: [gnd] }), '10010');
  assert.equal(ticks(lesson.solution), '11110');
});
test('vale en la mitad de arriba, pero no repartido entre las dos', () => {
  const upLed = { ...led, anode: 'bb.d6', cathode: 'bb.d5' } as typeof led;
  const upRes = { ...resistor, a: 'bb.b6', b: 'bb.b11' } as typeof resistor;
  assert.equal(ticks({ parts: [upLed, upRes], wires: [] }), '11000');
  assert.equal(ticks({ parts: [upLed, resistor], wires: [] }), '10000');
});
test('un circuito equivalente en otras columnas también vale', () => {
  const c: Circuit = {
    parts: [{ ...led, anode: 'bb.c3', cathode: 'bb.c2' } as typeof led, { ...resistor, a: 'bb.a2', b: 'bb.a7' } as typeof resistor],
    wires: [{ id: 'x', from: 'bb.b7', to: 'uno.GND3' }, { id: 'y', from: 'bb.a3', to: 'uno.13' }],
  };
  assert.equal(ticks(c), '11110');
});
test('el error sin resistencia nombra el pin y no se marca como hecho', () => {
  const c: Circuit = { parts: [led], wires: [{ ...signal, to: 'bb.j6' }, gnd] };
  assert.equal(isWired(lesson, c), false);
  const [issue] = analyze(c, lesson.uses).issues;
  assert.equal(helpFor(lesson, issue, c).title, 'Falta una resistencia');
  assert.match(helpFor(lesson, issue, c).body, /pin 13 y GND/);
});
