import test from 'node:test';
import assert from 'node:assert/strict';
import { atStart, BEAM, bend, BOX, CAR, darkBelow, gapAhead, LINE, moveBox, onLine, settle, type Track } from './track.ts';

const track = (...boxes: [number, number][]): Track => ({ w: 160, h: 120, start: { x: 80, y: 100, angle: 0 }, marks: [], boxes: boxes.map(([x, y]) => ({ x, y })) });
const near = (a: number, b: number, by = 0.01) => assert.ok(Math.abs(a - b) <= by, `${a} no está cerca de ${b}`);

test('el sensor mide hasta lo primero que tiene delante', () => {
  const at = { x: 80, y: 60, angle: 0 };
  near(gapAhead(track(), at)!, 60 - CAR.l / 2);
  near(gapAhead(track(), { ...at, angle: 90 })!, 80 - CAR.l / 2);
  near(gapAhead(track([80, 20]), at)!, 60 - CAR.l / 2 - 20 - BOX / 2);
  near(gapAhead(track([80, 100]), at)!, 50, 0.01);
  assert.equal(gapAhead({ ...track(), boxes: undefined }, at), null, 'sin cajas, el carro no lleva sensor');
});
test('ve todo lo que estorba a 25 cm, y no lo que está al lado', () => {
  const at = { x: 80, y: 90, angle: 0 };
  // La caja apenas se mete en el camino del carro.
  const edge = CAR.w / 2 + BOX / 2 - 0.2;
  for (const side of [-1, 1]) assert.ok(gapAhead(track([80 + side * edge, 80 - 25 - BOX / 2]), at)! < 27);
  near(gapAhead(track([80 + 20, 90]), at)!, 80);
  assert.ok(BEAM.half <= 15, 'el de verdad no ve más');
});
test('una caja detiene el carro, y puede volver a salir', () => {
  const t = track([80, 40]);
  const from = { x: 80, y: 58, angle: 0 };
  const stop = settle(t, from, { x: 80, y: 57, angle: 0 });
  near(stop.y, 40 + BOX / 2 + CAR.l / 2); assert.equal(stop.hit, true);
  assert.deepEqual(settle(t, stop, { x: 80, y: 60, angle: 0 }), { x: 80, y: 60, angle: 0, hit: false });
  // De esquina, girado 45 grados.
  assert.equal(settle(t, { x: 100, y: 60, angle: 45 }, { x: 92, y: 52, angle: 45 }).hit, true);
  assert.equal(settle(t, { x: 100, y: 62, angle: 45 }, { x: 100, y: 61, angle: 45 }).hit, false);
});
test('entre una caja y la pared se queda como estaba', () => {
  const t = track([25, 60]);
  const from = { x: 7.5, y: 60, angle: 0 };
  assert.deepEqual(settle(t, from, { ...from, angle: 30 }), { ...from, hit: true });
});
test('una caja no cabe sobre el carro, la salida u otra caja, ni sale de la pista', () => {
  const t = track([30, 30], [120, 30]);
  const car = { x: 80, y: 60, angle: 90 };
  assert.deepEqual(moveBox(t, 0, { x: -50, y: 500 }, car)[0], { x: BOX / 2, y: 120 - BOX / 2 });
  assert.deepEqual(moveBox(t, 0, { x: 50, y: 40 }, car), [{ x: 50, y: 40 }, { x: 120, y: 30 }]);
  for (const to of [{ x: 80, y: 60 }, { x: 80 + CAR.l / 2 + BOX / 2, y: 60 }, { x: 80, y: 100 }, { x: 110, y: 30 }]) assert.equal(moveBox(t, 0, to, car), t.boxes, JSON.stringify(to));
});
test('en la salida, el carro ya sabe lo que tiene delante', () => {
  near(atStart(track([80, 40])).gap!, 100 - CAR.l / 2 - 40 - BOX / 2);
});

const path = bend([{ x: 20, y: 100 }, { x: 20, y: 20 }, { x: 80, y: 20 }], 20);
const lined: Track = { w: 160, h: 120, start: { x: 20, y: 90, angle: 0 }, marks: [], line: path };
test('una esquina se redondea con su radio', () => {
  assert.deepEqual([path[0], path.at(-1)], [{ x: 20, y: 100 }, { x: 80, y: 20 }]);
  for (const p of path.slice(1, -1)) near(Math.hypot(p.x - 40, p.y - 40), 20);
  near(path[1].x, 20); near(path[1].y, 40); near(path.at(-2)!.x, 40); near(path.at(-2)!.y, 20);
  // También hacia el otro lado.
  const left = bend([{ x: 80, y: 100 }, { x: 80, y: 20 }, { x: 20, y: 20 }], 10);
  for (const p of left.slice(1, -1)) near(Math.hypot(p.x - 70, p.y - 30), 10);
});
test('cada sensor de línea ve lo que tiene debajo', () => {
  const see = (x: number, y: number, angle = 0) => darkBelow(lined, { x, y, angle });
  assert.deepEqual(see(20, 80), [false, false], 'la línea cabe entre los dos');
  assert.deepEqual(see(22, 80), [true, false]); assert.deepEqual(see(18, 80), [false, true]);
  assert.deepEqual(see(80 - LINE.ahead, 20, 90), [true, true], 'en la franja de la meta');
  assert.deepEqual(see(120, 80), [false, false]);
  assert.equal(darkBelow(track(), track().start), null, 'sin línea no hay sensores');
  assert.equal(onLine(track(), track().start), null);
});
test('sabe por dónde de la línea va el carro', () => {
  near(onLine(lined, { x: 20, y: 100 + LINE.ahead, angle: 0 })!.along, 0);
  near(onLine(lined, { x: 80 - LINE.ahead, y: 20, angle: 90 })!.along, 1);
  near(onLine(lined, { x: 32, y: 90, angle: 0 })!.off, 12);
});
