import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, type Circuit, type Part, type Wire } from './index.ts';

const w = (from: string, to: string): Wire => ({ id: `${from}>${to}`, from, to });
const led: Part = { id: 'led', kind: 'led', anode: 'bb.e10', cathode: 'bb.e11' };
const r: Part = { id: 'r', kind: 'resistor', a: 'bb.a5', b: 'bb.a10', ohms: 220 };
const good: Circuit = { parts: [led, r], wires: [w('uno.13', 'bb.b5'), w('bb.a11', 'bb.t-3'), w('bb.t-9', 'uno.GND1')] };
const codes = (c: Circuit, pin = '13') => analyze(c, pin).issues.map((i) => i.code);

test('circuito correcto: sin avisos y corriente calculada', () => {
  const a = analyze(good, '13');
  assert.deepEqual(a.issues, []);
  assert.equal(a.paths[0].source, 'uno.13');
  assert.ok(Math.abs(a.paths[0].mA! - 13.6) < 0.1);
});
test('la resistencia también sirve del lado de GND', () => {
  const c: Circuit = { parts: [led, { ...r, a: 'bb.a11', b: 'bb.a15' } as Part], wires: [w('uno.13', 'bb.a10'), w('bb.b15', 'uno.GND2')] };
  assert.deepEqual(codes(c), []);
});
test('LED sin resistencia', () => {
  const c = { parts: [led], wires: [w('uno.13', 'bb.a10'), w('bb.a11', 'uno.GND1')] };
  assert.deepEqual(codes(c), ['led-no-resistor']);
  assert.equal(analyze(c).paths[0].mA, null);
});
test('resistencia puenteada por un cable: es peligroso y se distingue de no tenerla', () => {
  assert.deepEqual(codes({ ...good, wires: [...good.wires, w('bb.c5', 'bb.c10')] }), ['resistor-bypassed']);
  // Un segundo cable del pin al LED, sin tocar la resistencia.
  assert.deepEqual(codes({ ...good, wires: [...good.wires, w('uno.12', 'bb.c10')] }), ['resistor-bypassed']);
});
test('LED al revés', () => {
  assert.deepEqual(codes({ ...good, parts: [{ ...led, anode: 'bb.e11', cathode: 'bb.e10' } as Part, r] }), ['led-reversed']);
});
test('falta GND y falta el pin', () => {
  assert.deepEqual(codes({ ...good, wires: good.wires.slice(0, 1) }), ['led-no-ground']);
  assert.deepEqual(codes({ ...good, wires: good.wires.slice(1) }), ['led-no-source']);
  assert.deepEqual(codes({ parts: [led], wires: [] }), ['led-no-source']);
});
test('las dos patas en la misma columna', () => {
  assert.ok(codes({ ...good, parts: [{ ...led, cathode: 'bb.d10' } as Part, r] }).includes('led-shorted'));
});
test('la ranura central separa las mitades de la columna', () => {
  assert.deepEqual(codes({ ...good, wires: [w('uno.13', 'bb.f5'), ...good.wires.slice(1)] }), ['led-no-source']);
});
test('cortos: 5V-GND, pin-GND y pin-5V', () => {
  assert.ok(codes({ parts: [], wires: [w('uno.5V', 'bb.t+1'), w('bb.t+2', 'uno.GND1')] }).includes('short'));
  assert.ok(codes({ parts: [], wires: [w('uno.13', 'uno.GND3')] }).includes('short'));
  assert.ok(codes({ parts: [], wires: [w('uno.13', 'uno.5V')] }).includes('short'));
});
test('pin distinto al del código y LED directo a 5 V', () => {
  const at = (p: string) => ({ ...good, wires: [w(p, 'bb.b5'), ...good.wires.slice(1)] });
  assert.deepEqual(analyze(at('uno.12'), '13').issues, [{ code: 'wrong-pin', part: 'led', pin: '12', expectedPin: '13' }]);
  assert.deepEqual(codes(at('uno.5V')), ['led-always-on']);
});
