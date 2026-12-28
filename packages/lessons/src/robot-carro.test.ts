import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, isGiven, moveBox, type Circuit, type TrackPoint, type Wire } from '@learn-micro/core-circuit';
import { Harness } from '../../sim/src/harness.ts';
import { Uno } from '../../sim/src/uno.ts';
import { helpFor, observe, reached, robot03, robot04, robot05, UNSEEN, watch, type Lesson } from './index.ts';

// Las lecciones con carro, con su programa ya compilado y su pista.
const rewire = (l: Lesson, change: Record<string, Partial<Wire>>): Circuit => ({ ...l.solution, wires: l.solution.wires.map((w) => ({ ...w, ...change[w.id] })) });
/** Corre una lección con pista y anota en qué segundo avanza el objetivo. `boxes`: con las cajas en otro sitio; `then`: lo que se hace mientras corre. */
function drive(circuit = robot03.solution, ms = 13_000, l: Lesson = robot03, boxes = l.track!.boxes, then?: (h: Harness, ms: number) => void) {
  let track = l.track!.boxes ? { ...l.track!, boxes } : l.track!;
  const uno = new Uno(readFileSync(new URL(`./${l.id}/${l.file.replace('.ino', '.hex')}`, import.meta.url), 'utf8'));
  const lines: string[] = [];
  uno.onSerial = (s) => lines.push(s.text);
  const h = new Harness(uno, 'uno', track);
  h.adopt(circuit, {});
  const a = analyze(circuit, l.uses);
  let seen = UNSEEN;
  let hits = 0;
  let was = false;
  const stages: number[] = [];
  while (uno.clock < ms - 0.01) {
    h.before(); uno.runTo(Math.min(ms, uno.clock + 16)); h.after();
    then?.(h, uno.clock);
    const car = h.car()!;
    if (car.hit && !was) hits++;
    was = car.hit;
    const next = watch(l.goal, seen, observe(a, { controls: {}, angles: {}, lines: [], lamp: false, power: () => 0, car, track }));
    if (next.stage !== seen.stage) stages.push(Math.round(uno.clock / 100) / 10);
    seen = next;
  }
  return { car: h.car()!, stages, ok: reached(l.goal, seen), seen, hits, lines };
}
const reach = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} no está cerca de ${b}`);
test('03: el carro pasa por las dos marcas y para en la meta', () => {
  const { car, stages, ok } = drive();
  assert.ok(ok);
  reach(car.x, 110, 2); reach(car.y, 70, 2); reach(car.angle, 180, 2);
  assert.deepEqual(car.speed, [0, 0]);
  // Llega a cada marca medio cuadro antes de su centro. A la meta, solo cuenta cuando se detiene.
  [1 + 2.5, 5 + 3.5, 12.5].forEach((s, i) => reach(stages[i], s, 0.3));
  const { track } = robot03;
  assert.equal(track!.marks.length, 2, 'el objetivo cuenta dos marcas y la meta');
});
test('03: sin los GND unidos el carro no se mueve, y con los cables cruzados va hacia otro lado', () => {
  const { track } = robot03;
  const home = [track!.start.x, track!.start.y];
  const without = (id: string): Circuit => ({ ...robot03.solution, wires: robot03.solution.wires.filter((w) => w.id !== id) });
  const still = drive(without('gnd'), 4000);
  assert.deepEqual([still.car.x, still.car.y], home);
  // Con IN1 e IN2 cambiados, la rueda izquierda va hacia atrás: gira en su sitio.
  const swapped = drive(rewire(robot03, { in1: { from: 'uno.6' }, in2: { from: 'uno.7' } }), 1900);
  reach(swapped.car.x, home[0], 1); reach(swapped.car.y, home[1], 1);
  assert.ok(swapped.car.angle < -100, `gira a la izquierda: ${swapped.car.angle}`);
  // Sin IN3, la rueda derecha no avanza.
  assert.ok(drive(without('in3'), 1900).car.angle > 60);
});
test('03: la marca 2 no cuenta sin pasar antes por la 1, ni la meta sin detenerse', () => {
  const see = (...steps: [place: number, still: boolean][]) => steps.reduce((s, [place, still]) => watch('route', s, { place, still } as Parameters<typeof watch>[2]), UNSEEN).stage;
  assert.equal(see([1, false], [2, true]), 0);
  assert.equal(see([0, false], [-1, false], [2, true]), 1);
  assert.equal(see([0, false], [1, false], [2, false]), 2);
  assert.equal(see([0, false], [1, false], [2, false], [2, true]), 3);
});

type See = Parameters<typeof watch>[2];
const without = (l: Lesson, id: string): Circuit => ({ ...l.solution, wires: l.solution.wires.filter((w) => w.id !== id) });
test('04: el carro esquiva tres veces sin chocar, y mide lo que tiene delante', () => {
  const { ok, stages, hits, lines } = drive(robot04.solution, 12_000, robot04);
  assert.ok(ok);
  assert.equal(hits, 0);
  assert.equal(stages.length, 6);
  // De la salida a la pared de arriba: 95 cm menos medio carro.
  reach(Number(lines[0]), 85, 1);
});
test('04: al poner una caja delante mientras anda, para y gira antes', () => {
  let moved: TrackPoint[] | null = null;
  const run = drive(robot04.solution, 5000, robot04, robot04.track!.boxes, (h, ms) => {
    if (moved || ms < 2000) return;
    moved = moveBox({ ...robot04.track!, boxes: robot04.track!.boxes }, 0, { x: 25, y: 35 }, h.car()!);
    h.place(moved);
  });
  assert.deepEqual(moved![0], { x: 25, y: 35 });
  assert.equal(run.hits, 0);
  // Sin la caja habría subido hasta los 33 cm.
  assert.ok(run.car.y > 60 && run.car.y < 75, `paró en ${run.car.y}`);
});
test('04: sin la señal del sensor no ve nada: choca y la cuenta no avanza', () => {
  // Sin respuesta, pulseIn espera un segundo en cada medida: la caja va cerca para no alargar la prueba.
  const { hits, ok, seen, car } = drive(without(robot04, 'respuesta'), 4500, robot04, [{ x: 25, y: 50 }]);
  assert.ok(hits > 0 && !ok);
  assert.deepEqual([seen.stage, seen.hit], [0, true]);
  reach(car.y, 50 + 7.5 + 10, 0.1);
});
test('04: un choque borra la cuenta, y solo vale girar yendo hacia algo', () => {
  const now = { ahead: true, gap: 80, facing: 0, hit: false };
  const see = (...steps: Partial<typeof now>[]) => steps.reduce((s, x) => watch('avoid', s, { ...now, ...x } as See), UNSEEN);
  const dodge = [{ gap: 50 }, { gap: 24 }, { gap: 24, ahead: false }, { gap: 70, facing: 90 }];
  assert.equal(see(...dodge).stage, 2);
  assert.equal(see({ gap: 50 }, { gap: 24 }, { gap: 70 }).stage, 1, 'sin girar no cuenta');
  assert.equal(see({ gap: 50, ahead: false }, { gap: 80, facing: 90 }).stage, 0, 'dando vueltas en el sitio no cuenta');
  const hit = see(...dodge, { gap: 0, hit: true });
  assert.deepEqual([hit.stage, hit.hit], [0, true]);
  assert.equal(watch('avoid', hit, { ...now, hit: true } as See), hit, 'mientras siga tocando no cambia nada');
  assert.equal(see({ hit: true }, ...dodge).hit, undefined, 'al volver a esquivar se olvida el choque');
});
test('04: los errores de cableado se explican', () => {
  const says = (c: Circuit) => { const [i] = analyze(c, robot04.uses, 'uno').issues; const h = i && helpFor(robot04, i, c); return `${h?.title} ${h?.body} ${h?.fix}`; };
  assert.match(says(rewire(robot04, { orden: { from: 'uno.11' }, respuesta: { from: 'uno.12' } })), /TRIG/);
  assert.match(says(rewire(robot04, { gnd: { from: 'uno.8' } })), /Falta unir los GND/);
  assert.match(says(rewire(robot04, { in2: { to: 'bb.a1' } })), /Faltan cables de los motores/);
  assert.equal(robot04.solution.parts.filter(isGiven).length, 1);
});

test('05: el carro sigue la línea hasta la meta y se queda ahí', () => {
  const { ok, stages, hits, car } = drive(robot05.solution, 17_000, robot05);
  assert.ok(ok);
  assert.equal(hits, 0);
  assert.equal(stages.length, 4);
  assert.deepEqual([car.dark, car.speed], [[true, true], [0, 0]]);
  // La punta del carro, sobre la franja.
  reach(car.x, 130, 2); reach(car.y, 35 + 9, 2); reach(car.angle, 0, 5);
});
test('05: con los sensores cruzados pierde la línea, y sin uno de ellos también', () => {
  const lost = (c: Circuit) => { const { seen, ok } = drive(c, 9000, robot05); assert.ok(!ok); assert.deepEqual([seen.stage, seen.hit], [0, true]); };
  lost(rewire(robot05, { 've-izquierdo': { from: 'uno.11' }, 've-derecho': { from: 'uno.12' } }));
  lost(without(robot05, 've-derecho'));
});
test('05: la meta no cuenta sin haber recorrido la línea, ni sin detenerse', () => {
  const now = { along: 0, off: 0.5, still: false, dark: false };
  const see = (...steps: Partial<typeof now>[]) => steps.reduce((s, x) => watch('follow', s, { ...now, ...x } as See), UNSEEN);
  const whole = [{ along: 0.3 }, { along: 0.55 }, { along: 0.8 }];
  assert.equal(see({ along: 1, dark: true, still: true }).stage, 0);
  assert.equal(see(...whole, { along: 1, dark: true }).stage, 3);
  assert.equal(see(...whole, { along: 1, dark: true, still: true }).stage, 4);
  const lost = see(...whole, { along: 0.85, off: 9 });
  assert.deepEqual([lost.stage, lost.hit], [0, true]);
});
test('05: los errores de los sensores se explican', () => {
  const says = (c: Circuit) => { const [i] = analyze(c, robot05.uses, 'uno').issues; const h = i && helpFor(robot05, i, c); return `${h?.title} ${h?.body} ${h?.fix}`; };
  assert.equal(says(robot05.solution), 'undefined undefined undefined');
  assert.match(says(rewire(robot05, { 've-izquierdo': { from: 'uno.11' }, 've-derecho': { from: 'uno.12' } })), /cruzados.*izquierdo en el pin 12 y el derecho en el 11/);
  assert.match(says(rewire(robot05, { 've-derecho': { from: 'uno.10' } })), /sensor derecho está en otro pin.*pin 10.*11/);
  assert.match(says(without(robot05, 've-izquierdo')), /le falta la señal/);
  assert.match(says(without(robot05, 'corriente-2')), /le falta corriente/);
  assert.match(says(rewire(robot05, { corriente: { to: 'bb.e3' }, 'corriente-2': { from: 'bb.d3', to: 'bb.d11' }, 'gnd-sensor': { to: 'bb.e2' }, 'gnd-sensor-2': { from: 'bb.b2', to: 'bb.b10' } })), /al revés.*segunda va a GND/);
  // Con un solo sensor no está completa, aunque esté bien puesto.
  const one = { parts: robot05.solution.parts.filter((p) => p.id !== 'derecho'), wires: robot05.solution.wires.filter((w) => !['corriente-2', 'gnd-sensor-2', 've-derecho'].includes(w.id)) };
  const a = analyze(one, robot05.uses, 'uno');
  assert.deepEqual([a.issues, a.complete], [[], false]);
});
