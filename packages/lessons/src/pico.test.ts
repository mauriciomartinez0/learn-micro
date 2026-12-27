import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, gpioNumber, humidityKey, isDangerous, parsePin, type Circuit, type Controls, type Wire } from '@learn-micro/core-circuit';
import { Harness } from '../../sim/src/harness.ts';
import { Pico } from '../../sim/src/pico.ts';
import { doneSteps, goalText, helpFor, isWired, itemsOf, missing, observe, pico01, pico02, pico03, pico04, pico05, pico06, reached, UNSEEN, watch, type Lesson } from './index.ts';

const LESSONS = [pico02, pico03, pico04, pico05, pico06];
const ticks = (l: Lesson, c: Circuit) => doneSteps(l, c).map(Number).join('');
const rewire = (l: Lesson, change: Record<string, Partial<Wire>>): Circuit => ({ ...l.solution, wires: l.solution.wires.map((w) => ({ ...w, ...change[w.id] })) });
const says = (l: Lesson, c: Circuit) => { const [i] = analyze(c, l.uses, l.board).issues; return i && helpFor(l, i, c); };
const firmware = (n: string) => new Uint8Array(readFileSync(new URL(`../../sim/firmware/${n}`, import.meta.url)));

/** Corre el programa de la lección en MicroPython con su circuito, como en la página, y sigue su objetivo. */
function play(l: Lesson, circuit = l.solution) {
  const pico = new Pico(firmware('bootrom.bin'), firmware('micropython.bin'));
  const lines: string[] = [];
  let fault: unknown = null;
  pico.onSerial = (s) => lines.push(s.text);
  pico.onEnd = (f) => { fault = f ?? 'terminó'; };
  const h = new Harness(pico, 'pico');
  const controls: Controls = {};
  h.adopt(circuit, controls);
  pico.start(readFileSync(new URL(`./${l.id}/${l.file}`, import.meta.url), 'utf8'));
  while (!pico.ms) { h.before(); pico.runMs(1); h.after(); }
  const a = analyze(circuit, l.uses, 'pico');
  let seen = UNSEEN;
  const power = (at: string) => { const n = gpioNumber(parsePin(at)!.pin)!; return pico.duties().find(([p]) => p === n)?.[1] ?? Number(pico.output(n) ?? 0); };
  const run = (ms: number) => {
    for (const end = pico.clock + ms; pico.clock < end - 0.01;) {
      h.before(); pico.runTo(Math.min(end, pico.clock + 16)); h.after();
      seen = watch(l.goal, seen, observe(a, { controls, angles: Object.fromEntries(h.angles()), lines, lamp: pico.isHigh(25), power }));
    }
    assert.equal(fault, null, 'el programa sigue corriendo');
    return reached(l.goal, seen);
  };
  return { run, lines, pico, set: (id: string, v: number) => { controls[id] = v; h.control(id, v); } };
}

for (const l of LESSONS) {
  test(`${l.id}: los pasos arman la solución, uno a uno y sin peligro`, () => {
    const { parts, wires } = l.solution;
    assert.ok(isWired(l, l.solution));
    assert.deepEqual(analyze(l.solution, l.uses, 'pico').issues, []);
    assert.deepEqual(l.steps.flatMap(itemsOf).sort(), [...parts, ...wires].map((x) => x.id).sort(), 'cada pieza y cada cable tiene su paso');
    const c: Circuit = { parts: [], wires: [] };
    l.steps.slice(0, -1).forEach((s, i) => {
      const adds = itemsOf(s);
      assert.deepEqual(missing(l, c, i), adds);
      c.parts.push(...parts.filter((p) => adds.includes(p.id))); c.wires.push(...wires.filter((w) => adds.includes(w.id)));
      assert.equal(ticks(l, c), '1'.repeat(i + 1).padEnd(l.steps.length, '0'), `paso ${i + 1}`);
      assert.ok(!analyze(c, l.uses, 'pico').issues.some(isDangerous), 'ningún paso intermedio es peligroso');
      assert.equal(isWired(l, c), i === l.steps.length - 2);
    });
    // Lo que dice cada paso de los pines es lo que hace la solución.
    for (const s of l.steps) for (const w of wires.filter((x) => itemsOf(s).includes(x.id))) {
      const { pin } = parsePin(w.from)!;
      const col = /\d+$/.exec(w.to)![0];
      assert.match(s.text, new RegExp(`de ${pin.startsWith('GND') ? `GND \\(pin ${pin.slice(3)}\\)` : pin}(?!\\d).* columna ${col}(?!\\d)`), s.text);
    }
  });
}
test('01: no pide circuito, y el LED de la placa parpadea', () => {
  assert.ok(isWired(pico01, pico01.solution));
  assert.ok(pico01.steps.slice(0, -1).every((s) => s.finds?.length));
  const p = play(pico01);
  assert.equal(p.run(400), false, 'falta que se apague');
  assert.equal(p.run(200), true);
  p.run(1500);
  assert.deepEqual(p.lines, ['Hola, soy tu placa'], 'el saludo sale una sola vez');
  assert.match(goalText('lamp', 'pico').title, /Mira el LED de la placa/);
  assert.match(goalText('lamp', 'uno').title, /Mira el LED «L»/);
});
test('03: el LED enciende al pulsar y se apaga al soltar', () => {
  const p = play(pico03);
  assert.equal(p.run(300), false, 'sin tocar nada no se da por hecha');
  p.set('boton', 1);
  assert.equal(p.run(200), false, 'falta soltarlo');
  assert.equal(p.pico.output(15), true);
  p.set('boton', 0);
  assert.equal(p.run(200), true);
  assert.deepEqual(p.lines, ['Pulsado', 'Suelto']);
});
test('04: el brillo sigue a la perilla de tope a tope', () => {
  const p = play(pico04);
  assert.equal(p.run(400), false);
  assert.match(p.lines.at(-1)!, /^(49|50) %$/);
  p.set('perilla', 1);
  assert.equal(p.run(300), false, 'falta el otro tope');
  assert.equal(p.lines.at(-1), '100 %', 'a la derecha, más brillo');
  p.set('perilla', 0);
  assert.equal(p.run(300), true);
  assert.equal(p.lines.at(-1), '0 %');
  const again = play(pico04);
  again.set('perilla', 1);
  assert.equal(again.run(400), false, 'el LED apagado del arranque no cuenta');
  again.set('perilla', 0);
  assert.equal(again.run(300), true);
});
test('05: el servo va a 180 grados y vuelve', () => {
  const p = play(pico05);
  assert.equal(p.run(2900), false);
  assert.equal(p.run(1100), true);
  assert.deepEqual(p.lines.slice(0, 4), ['0 grados', '90 grados', '180 grados', '0 grados']);
});
test('06: la consola muestra la temperatura y la humedad de verdad, y un fallo no detiene el programa', () => {
  const p = play(pico06);
  assert.equal(p.run(2500), false, 'sin tocar nada no se da por hecha');
  assert.equal(p.lines.at(-1), '24 °C, 60 % de humedad');
  p.set('sensor', 35);
  p.set(humidityKey('sensor'), 80);
  assert.equal(p.run(2500), true);
  assert.equal(p.lines.at(-1), '35 °C, 80 % de humedad');
  const off = play(pico06, { ...pico06.solution, wires: pico06.solution.wires.slice(1) });
  assert.equal(off.run(5000), false);
  assert.deepEqual(off.lines, ['El sensor no responde', 'El sensor no responde']);
});
test('cada error se explica con los pines de la Pico', () => {
  const cases: [Lesson, Record<string, Partial<Wire>>, RegExp, RegExp, boolean?][] = [
    [pico03, { entrada: { from: 'pico.GP13' } }, /El botón está en otro pin/, /va al pin GP13, pero el programa lee el pin GP14/],
    [pico03, { 'gnd-boton': { from: 'pico.GP12' } }, /Al botón le falta GND/, /unir el pin GP14 con GND/],
    [pico03, { 'gnd-boton': { from: 'pico.3V3' }, entrada: { from: 'pico.GND13' } }, /cortocircuito/, /3V3 quedaría unido directo con GND/, true],
    [pico03, { salida: { from: 'pico.GP16' } }, /El cable está en otro pin/, /va a GP16, pero el programa enciende GP15/],
    [pico04, { lectura: { from: 'pico.GP27' } }, /La perilla está en otro pin/, /va al pin GP27, pero el programa lee el pin GP26/],
    [pico04, { corriente: { from: 'pico.VBUS' } }, /Demasiado voltaje para el pin GP26/, /solo soportan 3,3 V/, true],
    [pico05, { corriente: { from: 'pico.3V3' } }, /Al servo le falta corriente/, /Necesita 5 V/],
    [pico05, { senal: { from: 'pico.GP14' } }, /El servo está en otro pin/, /desde el pin GP15/],
    [pico06, { corriente: { from: 'pico.VBUS' } }, /Demasiado voltaje para el pin GP15/, /responde con el mismo voltaje/, true],
    [pico06, { datos: { from: 'pico.GP14' } }, /DATA está en otro pin/, /pero el programa lee el sensor en el pin GP15/],
  ];
  for (const [l, change, title, body, danger = false] of cases) {
    const c = rewire(l, change);
    assert.equal(isWired(l, c), false);
    const h = says(l, c);
    assert.match(h.title, title); assert.match(h.body, body);
    assert.equal(analyze(c, l.uses, 'pico').issues.some(isDangerous), danger, h.title);
    if (Object.keys(change).length === 1) assert.equal(h.step, l.steps.findIndex((s) => s.adds && String(s.adds) in change), `${h.title}: se ofrece el paso que lo arregla`);
  }
});
