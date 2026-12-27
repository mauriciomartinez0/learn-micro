import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, gpioNumber, isDangerous, isGiven, parsePin, type Circuit, type Controls, type Part, type Wire } from '@learn-micro/core-circuit';
import { Harness } from '../../sim/src/harness.ts';
import { Uno } from '../../sim/src/uno.ts';
import { doneSteps, handsOn, helpFor, isWired, itemsOf, missing, observe, reached, robot01, robot02, robot03, ROUTES, UNSEEN, watch, withGiven, type Lesson } from './index.ts';

const LESSONS = [robot01, robot02, robot03];
const ticks = (l: Lesson, c: Circuit) => doneSteps(l, c).map(Number).join('');
/** La solución con algunos cables cambiados. */
const rewire = (l: Lesson, change: Record<string, Partial<Wire>>): Circuit => ({ ...l.solution, wires: l.solution.wires.map((w) => ({ ...w, ...change[w.id] })) });
const says = (l: Lesson, c: Circuit) => { const [i] = analyze(c, l.uses, l.board).issues; return i && helpFor(l, i, c); };

/** Corre el programa de la lección con su circuito, como en la página, y sigue su objetivo. */
function play(l: Lesson, circuit = l.solution) {
  const uno = new Uno(readFileSync(new URL(`./${l.id}/${l.file.replace('.ino', '.hex')}`, import.meta.url), 'utf8'));
  const lines: string[] = [];
  uno.onSerial = (s) => lines.push(s.text);
  const h = new Harness(uno, l.board);
  let moved: Controls = {};
  const controls = () => handsOn(l, circuit, moved);
  h.adopt(circuit, controls());
  const a = analyze(circuit, l.uses);
  let seen = UNSEEN;
  let beats: Record<string, number | null> = {};
  const beeps: [number, boolean][] = [];
  const power = (at: string) => { const n = gpioNumber(parsePin(at)!.pin)!; return Number(uno.output(n) ?? 0); };
  const run = (ms: number) => {
    for (const end = uno.clock + ms; uno.clock < end - 0.01;) {
      h.before(); uno.runTo(Math.min(end, uno.clock + 16)); h.after();
      beats = Object.fromEntries(h.buzzers().map(([id, , every]) => [id, every]));
      beeps.push(...h.beeps());
      seen = watch(l.goal, seen, observe(a, { controls: controls(), angles: Object.fromEntries(h.angles()), beats, lines, lamp: false, power }));
    }
    return reached(l.goal, seen);
  };
  return { run, lines, beeps, every: () => Object.values(beats)[0], angle: () => h.angles()[0]?.[1], set: (id: string, v: number) => { moved = { ...moved, [id]: v }; h.control(id, v); } };
}

for (const l of LESSONS) {
  test(`${l.id}: los pasos arman la solución, uno a uno y en las dos mitades`, () => {
    const { parts, wires } = l.solution;
    assert.ok(isWired(l, l.solution));
    assert.deepEqual(analyze(l.solution, l.uses).issues, []);
    assert.equal(l.steps.at(-1)!.adds, undefined);
    assert.deepEqual(l.steps.flatMap(itemsOf).sort(), [...parts.filter((p) => !isGiven(p)), ...wires].map((x) => x.id).sort(), 'cada pieza y cada cable tiene su paso');
    const flip = (p: string) => p.replace(/^bb\.(.)/, (_, r: string) => `bb.${'jihgfedcba'['abcdefghij'.indexOf(r)]}`);
    const turned = (p: Part): Part => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? flip(v) : v])) as Part;
    const swap: Circuit = { parts: parts.map(turned), wires: wires.map((w) => ({ ...w, from: flip(w.from), to: flip(w.to) })) };
    for (const whole of [l.solution, swap]) {
      const c: Circuit = withGiven(l, { parts: [], wires: [] });
      l.steps.slice(0, -1).forEach((s, i) => {
        const adds = itemsOf(s);
        assert.deepEqual(missing(l, c, i), adds);
        c.parts.push(...whole.parts.filter((p) => adds.includes(p.id))); c.wires.push(...whole.wires.filter((w) => adds.includes(w.id)));
        assert.equal(ticks(l, c), '1'.repeat(i + 1).padEnd(l.steps.length, '0'), `paso ${i + 1}`);
        assert.ok(!analyze(c, l.uses).issues.some(isDangerous), 'ningún paso intermedio es peligroso');
        assert.equal(isWired(l, c), i === l.steps.length - 2);
      });
    }
  });
  test(`${l.id}: la ruta la anuncia con el mismo título, y los textos nombran las columnas de la solución`, () => {
    const route = ROUTES.find((r) => r.id === 'robot')!;
    assert.equal(route.board, l.board);
    assert.equal(route.lessons[Number(l.number) - 1].title, l.title);
    const col = (p: string) => /^bb\.[a-j](\d+)$/.exec(p)?.[1];
    for (const s of l.steps.slice(0, -1)) for (const id of itemsOf(s)) {
      const w = l.solution.wires.find((x) => x.id === id);
      const p = l.solution.parts.find((x) => x.id === id);
      for (const c of w ? [col(w.from), col(w.to)] : [col((p as { at: string }).at)]) if (c) assert.match(s.text, new RegExp(`\\b${c}\\b`), `${id}: ${s.text}`);
    }
    const { motors, ...others } = l.uses;
    for (const pin of Object.values({ ...others, ...motors }) as string[]) assert.ok(l.pins.some((x) => x.pin.replace('~', '') === pin), `falta explicar el pin ${pin}`);
  });
}

test('01: pita más rápido cuanto más cerca está el objeto', () => {
  const p = play(robot01);
  assert.equal(p.run(1500), false);
  assert.deepEqual([p.every(), p.beeps.length], [null, 0], 'empieza lejos, sin pitar');
  assert.ok(Math.abs(Number(p.lines.at(-1)) - 60) < 1, p.lines.at(-1));
  p.set('sensor', 40);
  assert.equal(p.run(1500), false, 'un solo ritmo no basta');
  assert.ok(Math.abs(p.every()! - 455) < 25, `a 40 cm: ${p.every()}`);
  p.set('sensor', 10);
  assert.equal(p.run(1000), true);
  assert.ok(Math.abs(p.every()! - 155) < 25, `a 10 cm: ${p.every()}`);
  const start = p.beeps.findLastIndex(([, on], i) => on && i < p.beeps.length - 1);
  const length = p.beeps[start + 1][0] - p.beeps[start][0];
  assert.ok(Math.abs(length - 50) <= 17, `cada pitido dura unos 50 ms: ${length}`);
  p.set('sensor', 200);
  p.run(2500);
  assert.equal(p.every(), null, 'lejos deja de pitar');
});
test('01: alejarse también cuenta, y un ritmo fijo o al revés no', () => {
  const far = play(robot01);
  far.set('sensor', 5);
  assert.equal(far.run(1000), false);
  far.set('sensor', 30);
  assert.equal(far.run(1500), true);
  const see = (...steps: [cm: number, every: number | null][]) => reached('rhythm', steps.reduce((s, [cm, every]) => watch('rhythm', s, { lamp: false, led: 0, lights: [], pressed: false, turn: 0.5, cm, read: null, angle: 0, every, celsius: 24, humidity: 60, reads: [] }), UNSEEN));
  assert.ok(see([40, 450], [10, 150]));
  assert.ok(see([10, 540], [10, 150], [30, 350]), 'el primer pitido aún lleva la espera de antes');
  assert.ok(!see([40, 300], [10, 300]), 'ritmo fijo');
  assert.ok(!see([40, 150], [10, 450]), 'más lento al acercarse');
  assert.ok(!see([40, 450], [10, null]));
});
test('02: la barrera se abre a menos de 20 cm y se cierra al alejar el objeto', () => {
  const p = play(robot02);
  assert.equal(p.run(1200), false);
  assert.equal(p.angle(), 0, 'empieza cerrada');
  p.set('sensor', 12);
  assert.equal(p.run(900), false, 'falta cerrarla');
  assert.equal(p.angle(), 90);
  p.set('sensor', 60);
  assert.equal(p.run(900), true);
  assert.equal(p.angle(), 0);
});

test('lo que nadie ha movido empieza como pide la lección', () => {
  assert.deepEqual(handsOn(robot02, robot02.solution, {}), { sensor: 60 });
  assert.deepEqual(handsOn(robot02, robot02.solution, { sensor: 5, otro: 1 }), { sensor: 5, otro: 1 });
  assert.deepEqual(handsOn(robot02, { parts: [], wires: [] }, {}), {});
});
test('cada fallo se explica y se ofrece el paso que lo arregla', () => {
  const cases: [Lesson, Record<string, Partial<Wire>>, RegExp, RegExp][] = [
    [robot01, { pitido: { from: 'uno.10' } }, /El zumbador está en otro pin/, /va al pin 10, pero el programa hace sonar el pin 9/],
    [robot01, { pitido: { to: 'bb.j16' }, 'gnd-zumbador': { to: 'bb.j13' } }, /El zumbador está al revés/, /pata larga/],
    [robot01, { 'gnd-zumbador': { from: 'uno.4' } }, /Al zumbador le falta GND/, /no tiene por dónde volver/],
    [robot01, { orden: { from: 'uno.7' }, respuesta: { from: 'uno.8' } }, /TRIG y ECHO están al revés/, /orden por el pin 8 y escucha por el 7/],
    [robot02, { senal: { from: 'uno.5' } }, /El servo está en otro pin/, /va al pin 5, pero el programa mueve el servo desde el pin 6/],
    [robot02, { puente: { to: 'bb.d16' } }, /Al servo le falta corriente/, /5 V/],
    [robot03, { in1: { from: 'uno.8' } }, /IN1 está en otro pin/, /Va al pin 8, pero el programa usa el 7/],
    [robot03, { in3: { from: 'uno.4' }, in4: { from: 'uno.5' } }, /IN3 está en otro pin/, /Va al pin 4, pero el programa usa el 5/],
    [robot03, { gnd: { from: 'uno.12' } }, /Falta unir los GND/, /0 V/],
    [robot03, { gnd: { from: 'uno.5V' } }, /Hay corriente en el GND del controlador/, /dañaría la placa/],
    [robot03, { in2: { to: 'bb.a1' } }, /Faltan cables de los motores/, /IN1 e IN2/],
  ];
  for (const [l, change, title, body] of cases) {
    const c = rewire(l, change);
    assert.equal(isWired(l, c), false);
    const h = says(l, c);
    assert.match(h.title, title); assert.match(h.body, body);
    assert.ok(h.step !== undefined && itemsOf(l.steps[h.step]).some((id) => id in change), `${h.title}: paso ${h.step}`);
  }
  const half: Circuit = { ...robot01.solution, wires: robot01.solution.wires.filter((w) => w.id !== 'pitido') };
  assert.match(says(robot01, half).title, /El zumbador está a medio conectar/);
});

/** Corre la lección del carro y anota en qué segundo llega a cada marca. */
function drive(circuit = robot03.solution, ms = 13_000) {
  const { track } = robot03;
  const uno = new Uno(readFileSync(new URL('./robot-03/carro.hex', import.meta.url), 'utf8'));
  const h = new Harness(uno, 'uno', track);
  h.adopt(circuit, {});
  const a = analyze(circuit, robot03.uses);
  let seen = UNSEEN;
  const stages: number[] = [];
  while (uno.clock < ms - 0.01) {
    h.before(); uno.runTo(Math.min(ms, uno.clock + 16)); h.after();
    const next = watch('route', seen, observe(a, { controls: {}, angles: {}, lines: [], lamp: false, power: () => 0, car: h.car(), track }));
    if (next !== seen) stages.push(Math.round(uno.clock / 100) / 10);
    seen = next;
  }
  return { car: h.car()!, stages, ok: reached('route', seen) };
}
const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} no está cerca de ${b}`);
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
