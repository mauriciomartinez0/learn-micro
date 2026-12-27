import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR, SQUARE, type Track } from '@learn-micro/core-circuit';
import { Rover } from './rover.ts';
import { Scope } from './scope.ts';

const TRACK: Track = { w: 140, h: 120, start: { x: 70, y: 60, angle: 0 }, marks: [], end: { x: 0, y: 0 } };
const near = (a: number, b: number, by = 0.05) => assert.ok(Math.abs(a - b) <= by, `${a} no está cerca de ${b}`);
/** `moves`: fuerza de cada rueda y cuántos milisegundos. Al final espera a que se detenga. */
function after(...moves: [left: number, right: number, ms: number][]) {
  const r = new Rover(TRACK);
  for (const [left, right, ms] of [...moves, [0, 0, 1000] as const]) for (let t = 0; t < ms; t += 8) r.move(left, right, Math.min(8, ms - t));
  return r.pose;
}

test('a toda fuerza recorre un cuadro por segundo, y hacia atrás igual', () => {
  const ahead = after([1, 1, 2000]);
  near(ahead.y, 60 - 2 * SQUARE); near(ahead.x, 70); near(ahead.angle, 0);
  near(ahead.roll[0], 2 * SQUARE);
  near(after([-1, -1, 1000]).y, 60 + SQUARE);
  near(after([0.5, 0.5, 1000]).y, 60 - SQUARE / 2);
});
test('con las ruedas al contrario gira en su sitio: 90 grados en medio segundo', () => {
  const right = after([1, -1, 500]);
  near(right.angle, 90); near(right.x, 70); near(right.y, 60);
  near(after([-1, 1, 500]).angle, -90);
});
test('con una sola rueda da la vuelta alrededor de la otra', () => {
  const p = after([1, 0, 1000]);
  near(p.angle, 90);
  near(p.x, 70 + CAR.axle / 2, 0.2); near(p.y, 60 - CAR.axle / 2, 0.2);
});
test('no se sale de la pista, y al soltar se queda quieto', () => {
  const p = after([1, 1, 9000]);
  assert.equal(p.y, CAR.l / 2);
  assert.deepEqual(p.speed, [0, 0]);
});
test('el tiempo en alto se suma, también a mitad de un pulso', () => {
  const s = new Scope();
  assert.equal(s.highFor(7, 5), 0);
  s.edge(7, true, 10); assert.equal(s.highFor(7, 14), 4);
  s.edge(7, false, 20); assert.equal(s.highFor(7, 30), 10);
  s.edge(7, true, 40); s.duties(); s.edge(7, false, 41);
  assert.equal(s.highFor(7, 99), 11);
});
