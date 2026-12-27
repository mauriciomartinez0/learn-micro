import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, gpioNumber, humidityKey, isDangerous, parsePin, type Circuit, type Controls, type LedColor, type Part, type Wire } from '@learn-micro/core-circuit';
import { Harness } from '../../sim/src/harness.ts';
import { Uno } from '../../sim/src/uno.ts';
import { doneSteps, helpFor, isWired, itemsOf, missing, observe, reached, uno01, uno02, uno03, uno04, uno05, uno06, uno07, uno08, UNSEEN, watch, type Lesson } from './index.ts';

const LESSONS = [uno02, uno03, uno04, uno05, uno06, uno07, uno08];
const ticks = (l: Lesson, c: Circuit) => doneSteps(l, c).map(Number).join('');
const wire = (l: Lesson, id: string) => l.solution.wires.find((w) => w.id === id)!;
/** La solución con algunos cables cambiados. */
const rewire = (l: Lesson, change: Record<string, Partial<Wire>>): Circuit => ({ ...l.solution, wires: l.solution.wires.map((w) => ({ ...w, ...change[w.id] })) });
const says = (l: Lesson, c: Circuit) => { const [i] = analyze(c, l.uses, l.board).issues; return i && helpFor(l, i, c); };

/** Corre el programa de la lección con su circuito, como en la página, y sigue su objetivo. */
function play(l: Lesson, circuit = l.solution) {
  const uno = new Uno(readFileSync(new URL(`./${l.id}/${l.file.replace('.ino', '.hex')}`, import.meta.url), 'utf8'));
  const lines: string[] = [];
  uno.onSerial = (s) => lines.push(s.text);
  const h = new Harness(uno, 'uno');
  const controls: Controls = {};
  h.adopt(circuit, controls);
  const a = analyze(circuit, l.uses);
  let seen = UNSEEN;
  const power = (at: string) => { const n = gpioNumber(parsePin(at)!.pin)!; return uno.duties().find(([p]) => p === n)?.[1] ?? Number(uno.output(n) ?? 0); };
  const run = (ms: number) => {
    for (const end = uno.clock + ms; uno.clock < end - 0.01;) {
      h.before(); uno.runTo(Math.min(end, uno.clock + 16)); h.after();
      seen = watch(l.goal, seen, observe(a, { controls, angles: Object.fromEntries(h.angles()), lines, lamp: !!uno.output(13), power }));
    }
    return reached(l.goal, seen);
  };
  return { run, lines, uno, set: (id: string, v: number) => { controls[id] = v; h.control(id, v); } };
}

for (const l of LESSONS) {
  test(`${l.id}: los pasos arman la solución, uno a uno y en las dos mitades`, () => {
    const { parts, wires } = l.solution;
    assert.ok(isWired(l, l.solution));
    assert.deepEqual(analyze(l.solution, l.uses).issues, []);
    assert.equal(l.steps.at(-1)!.adds, undefined);
    assert.deepEqual(l.steps.flatMap(itemsOf).sort(), [...parts, ...wires].map((x) => x.id).sort(), 'cada pieza y cada cable tiene su paso');
    const flip = (p: string) => p.replace(/^bb\.(.)/, (_, r: string) => `bb.${'jihgfedcba'['abcdefghij'.indexOf(r)]}`);
    const turned = (p: Part): Part => (p.kind === 'button' ? p : Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? flip(v) : v])) as Part);
    const swap: Circuit = { parts: parts.map(turned), wires: wires.map((w) => ({ ...w, from: flip(w.from), to: flip(w.to) })) };
    for (const whole of [l.solution, swap]) {
      const c: Circuit = { parts: [], wires: [] };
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
}

test('01: no pide circuito, y el LED de la placa parpadea', () => {
  assert.deepEqual(uno01.solution, { parts: [], wires: [] });
  assert.ok(isWired(uno01, uno01.solution));
  assert.ok(uno01.steps.slice(0, -1).every((s) => s.finds?.length));
  const p = play(uno01);
  assert.equal(p.run(400), false, 'falta que se apague');
  assert.equal(p.run(200), true);
  p.run(2000);
  assert.deepEqual(p.lines, ['Hola, soy tu placa'], 'el saludo sale una sola vez');
});
test('03: rojo, verde y amarillo, uno a la vez', () => {
  const p = play(uno03);
  assert.equal(p.run(3900), false, 'falta el amarillo');
  assert.equal(p.run(300), true);
  assert.deepEqual(p.lines, ['Rojo', 'Verde', 'Amarillo']);
  assert.deepEqual([13, 12, 11].map((n) => p.uno.output(n)), [false, true, false]);
  // El orden importa, y dos luces a la vez no cuentan.
  const see = (...turns: string[]) => turns.reduce((s, t) => watch('lights', s, { lamp: false, led: 0, pressed: false, turn: 0.5, cm: 0, read: null, angle: 0, celsius: 24, humidity: 60, reads: [], lights: t.split('+').filter(Boolean) as LedColor[] }), UNSEEN);
  assert.ok(reached('lights', see('red', '', 'green', 'green', 'yellow')));
  assert.ok(reached('lights', see('yellow', 'red', 'red+yellow', 'green', 'yellow')), 'vale empezar por otra luz');
  assert.ok(!reached('lights', see('red', 'yellow', 'green', 'red', 'yellow', 'green')));
  assert.ok(!reached('lights', see('red', 'red+green', 'red+green+yellow')));
});
test('03: cada color va en su pin, y se nombra el LED que falla', () => {
  const swapped = rewire(uno03, { 'senal-rojo': { from: 'uno.12' }, 'senal-amarillo': { from: 'uno.13' } });
  assert.equal(isWired(uno03, swapped), false);
  assert.deepEqual([says(uno03, swapped).title, says(uno03, swapped).body, says(uno03, swapped).step],
    ['El LED rojo está en otro pin', 'El LED rojo va al pin 12, pero el programa lo enciende desde el pin 13.', 4]);
  // Dos LED con los colores cambiados dan el mismo problema: cada uno recibe el pin del otro.
  const parts = uno03.solution.parts.map((p): Part => (p.kind !== 'led' ? p : { ...p, color: p.color === 'red' ? 'green' : p.color === 'green' ? 'red' : p.color }));
  assert.match(says(uno03, { ...uno03.solution, parts }).body, /LED rojo va al pin 11, pero el programa lo enciende desde el pin 13/);
  assert.equal(ticks(uno03, { ...uno03.solution, parts })[0], '0');
  const without = (id: string): Circuit => ({ parts: uno03.solution.parts, wires: uno03.solution.wires.filter((w) => w.id !== id) });
  assert.deepEqual([says(uno03, without('puente-2')).title, says(uno03, without('puente-2')).step], ['Al LED verde le falta el camino a GND', 8]);
  assert.deepEqual(missing(uno03, without('puente-2'), 8), ['puente-2']);
  const direct: Circuit = { parts: uno03.solution.parts.filter((p) => p.id !== 'resistencia-amarillo'), wires: uno03.solution.wires.map((w) => (w.id === 'senal-amarillo' ? { ...w, to: 'bb.a8' } : w)) };
  assert.ok(analyze(direct, uno03.uses).issues.some(isDangerous));
  assert.match(says(uno03, direct).body, /El LED amarillo está conectado directo entre el pin 12 y GND/);
  // Sin puentes también vale: cada LED con su propio GND.
  assert.ok(isWired(uno03, rewire(uno03, { 'puente-1': { from: 'uno.GND2' }, 'puente-2': { from: 'uno.GND3' } })));
  // En las demás lecciones el color da igual.
  const blue = uno02.solution.parts.map((p): Part => (p.kind === 'led' ? { ...p, color: 'green' } : p));
  assert.ok(isWired(uno02, { ...uno02.solution, parts: blue }));
  assert.equal(ticks(uno02, { parts: blue, wires: [] }), '11000');
});

test('04: el LED enciende al pulsar y se apaga al soltar', () => {
  const p = play(uno04);
  assert.equal(p.run(400), false, 'sin tocar nada no se da por hecha');
  assert.equal(p.uno.output(13), false);
  p.set('boton', 1);
  assert.equal(p.run(200), false, 'falta soltarlo');
  assert.equal(p.uno.output(13), true);
  p.set('boton', 0);
  assert.equal(p.run(200), true);
  assert.deepEqual(p.lines, ['Pulsado', 'Suelto']);
});
test('05: el brillo sigue a la perilla de tope a tope', () => {
  const p = play(uno05);
  assert.equal(p.run(600), false);
  assert.ok(Math.abs(Number(p.lines.at(-1)) - 127) <= 1, p.lines.at(-1));
  p.set('perilla', 1);
  assert.equal(p.run(400), false, 'falta el otro tope');
  assert.equal(p.lines.at(-1), '255');
  p.set('perilla', 0);
  assert.equal(p.run(400), true);
  assert.equal(p.lines.at(-1), '0');
  // Si la perilla ya estaba en un tope al ejecutar, vale igual: basta con llevarla al otro.
  const again = play(uno05);
  again.set('perilla', 1);
  assert.equal(again.run(400), false);
  again.set('perilla', 0);
  assert.equal(again.run(400), true);
});
test('06: el monitor muestra la distancia de verdad', () => {
  const p = play(uno06);
  assert.equal(p.run(900), false, 'una sola distancia no basta');
  assert.ok(Math.abs(Number(p.lines.at(-1)) - 20) < 0.5, p.lines.at(-1));
  p.set('sensor', 120);
  assert.equal(p.run(900), true);
  assert.ok(Math.abs(Number(p.lines.at(-1)) - 120) < 1, p.lines.at(-1));
});
test('07: el servo va a 180 grados y vuelve', () => {
  const p = play(uno07);
  assert.equal(p.run(2900), false);
  assert.equal(p.run(1000), true);
  assert.deepEqual(p.lines, ['0 grados', '90 grados', '180 grados', '0 grados']);
});

test('08: el monitor muestra la temperatura y la humedad de verdad', () => {
  const p = play(uno08);
  assert.equal(p.run(2500), false, 'sin tocar nada no se da por hecha');
  assert.equal(p.lines.at(-1), '24.00 °C, 60.00 % de humedad');
  p.set('sensor', 35);
  assert.equal(p.run(2500), false, 'falta la humedad');
  p.set(humidityKey('sensor'), 80);
  assert.equal(p.run(500), false, 'el programa aún no la ha vuelto a medir');
  assert.equal(p.run(2000), true);
  assert.equal(p.lines.at(-1), '35.00 °C, 80.00 % de humedad');
  // Sin corriente, el programa lo dice.
  const off = play(uno08, { ...uno08.solution, wires: uno08.solution.wires.slice(1) });
  assert.equal(off.run(2500), false);
  assert.deepEqual(off.lines, ['El sensor no responde']);
  // También vale mostrar cada medida en su línea, o con coma decimal.
  const now = (celsius: number, humidity: number, ...lines: string[]) => observe({ paths: [], used: { dht: 's' }, lights: {} }, { controls: { s: celsius, [humidityKey('s')]: humidity }, angles: {}, lines, lamp: false, power: () => 0 });
  const seen = watch('air', UNSEEN, now(24, 60));
  assert.ok(reached('air', watch('air', seen, now(30, 45, 'Temperatura: 30,0', 'Humedad: 45,0'))));
  assert.ok(!reached('air', watch('air', seen, now(30, 45, '24.00 60.00'))));
  assert.ok(!reached('air', watch('air', seen, now(30, 60, '30.00 60.00'))));
  assert.ok(reached('air', watch('air', watch('air', UNSEEN, now(0, 90)), now(5, 20, '5.00 20.00'))), 'el cero también es una temperatura');
});

test('cada pieza en otro pin se explica con los dos pines', () => {
  const cases: [Lesson, Record<string, Partial<Wire>>, RegExp, RegExp][] = [
    [uno04, { entrada: { from: 'uno.3' } }, /El botón está en otro pin/, /va al pin 3, pero el programa lee el pin 2/],
    [uno04, { 'gnd-boton': { from: 'uno.4' } }, /Al botón le falta GND/, /unir el pin 2 con GND/],
    [uno05, { lectura: { from: 'uno.A1' } }, /La perilla está en otro pin/, /va al pin A1, pero el programa lee el pin A0/],
    [uno05, { salida: { from: 'uno.10' } }, /El LED está en otro pin/, /va al pin 10, pero el programa enciende el pin 9/],
    [uno05, { 'gnd-perilla': { from: 'uno.IOREF' } }, /A la perilla le falta un lado/, /GND en la otra/],
    [uno06, { orden: { from: 'uno.7' }, respuesta: { from: 'uno.8' } }, /TRIG y ECHO están al revés/, /orden por el pin 8 y escucha por el 7/],
    [uno06, { respuesta: { from: 'uno.4' } }, /ECHO está en otro pin/, /ECHO del sensor va al pin 4, pero el programa escucha por el pin 7/],
    [uno07, { senal: { from: 'uno.5' } }, /El servo está en otro pin/, /va al pin 5, pero el programa mueve el servo desde el pin 6/],
    [uno08, { datos: { from: 'uno.4' } }, /DATA está en otro pin/, /DATA del sensor va al pin 4, pero el programa lee el sensor en el pin 2/],
    [uno08, { datos: { to: 'bb.b10' } }, /Al sensor le falta la señal/, /DATA, la segunda pata/],
    [uno08, { gnd: { to: 'bb.b10' } }, /Al sensor le falta corriente/, /Necesita 5 V y GND/],
  ];
  for (const [l, change, title, body] of cases) {
    const c = rewire(l, change);
    assert.equal(isWired(l, c), false);
    const h = says(l, c);
    assert.match(h.title, title); assert.match(h.body, body);
    const changed = l.steps.findIndex((s) => s.adds && s.adds in change);
    assert.equal(h.step, changed, `${h.title}: se ofrece el paso que lo arregla`);
  }
});
test('vale en otras columnas, con la perilla al derecho o al revés y con una pieza de sobra', () => {
  assert.ok(isWired(uno05, rewire(uno05, { 'gnd-perilla': { to: 'bb.j15' }, corriente: { to: 'bb.j13' } })));
  const other: Circuit = {
    parts: [{ id: 'b', kind: 'button', at: 'bb.e1' }, { id: 's', kind: 'button', at: 'bb.e8' }, { id: 'l', kind: 'led', anode: 'bb.c13', cathode: 'bb.c12' }, { id: 'r', kind: 'resistor', a: 'bb.b12', b: 'bb.b17', ohms: 220 }],
    wires: [{ id: '1', from: 'uno.2', to: 'bb.a1' }, { id: '2', from: 'uno.GND3', to: 'bb.j3' }, { id: '3', from: 'uno.13', to: 'bb.a13' }, { id: '4', from: 'bb.a17', to: 'bb.c3' }],
  };
  assert.ok(isWired(uno04, other));
  assert.equal(ticks(uno04, other), '11111110');
  // El cable del botón vale en cualquiera de sus dos patas unidas, aunque el resto esté en la otra mitad.
  const upper: Circuit = { parts: uno04.solution.parts, wires: [{ ...wire(uno04, 'entrada'), to: 'bb.a16' }] };
  assert.equal(ticks(uno04, upper), '11001100');
});
test('con la corriente cruzada no se ejecuta, y se dice cómo arreglarlo', () => {
  const servo = rewire(uno07, { gnd: { from: 'uno.5V' }, corriente: { from: 'uno.GND2' } });
  assert.ok(analyze(servo, uno07.uses).issues.some(isDangerous));
  assert.match(says(uno07, servo).title, /El servo está conectado al revés/);
  const sonar = rewire(uno06, { corriente: { from: 'uno.GND2' }, gnd: { from: 'uno.5V' } });
  assert.match(says(uno06, sonar).fix!, /VCC va a 5V/);
  const dht = rewire(uno08, { corriente: { from: 'uno.GND2' }, gnd: { from: 'uno.5V' } });
  assert.ok(analyze(dht, uno08.uses).issues.some(isDangerous));
  assert.match(says(uno08, dht).fix!, /VCC, la primera pata, va a 5V. La última va a GND/);
});
