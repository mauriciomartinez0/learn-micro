import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, gpioNumber, isDangerous, parsePin, type Circuit, type Controls, type Wire } from '@learn-micro/core-circuit';
import { esp32Files } from '../../sim/src/esp32-files.ts';
import { Esp32 } from '../../sim/src/esp32.ts';
import { Harness } from '../../sim/src/harness.ts';
import { doneSteps, esp3201, esp3202, esp3203, esp3204, esp3205, esp3206, goalText, helpFor, isWired, itemsOf, missing, observe, reached, UNSEEN, watch, type Lesson } from './index.ts';

const LESSONS = [esp3202, esp3203, esp3204, esp3205, esp3206];
const ticks = (l: Lesson, c: Circuit) => doneSteps(l, c).map(Number).join('');
const rewire = (l: Lesson, change: Record<string, Partial<Wire>>): Circuit => ({ ...l.solution, wires: l.solution.wires.map((w) => ({ ...w, ...change[w.id] })) });
const says = (l: Lesson, c: Circuit) => { const [i] = analyze(c, l.uses, l.board).issues; return i && helpFor(l, i, c); };
const files = esp32Files();

/** Corre el programa ya compilado de la lección con su circuito, como en la página, y sigue su objetivo. */
function play(l: Lesson, circuit = l.solution) {
  const esp = new Esp32(files, new Uint8Array(readFileSync(new URL(`./${l.id}/${l.file.replace('.ino', '.bin')}`, import.meta.url))));
  const lines: string[] = [];
  esp.onSerial = (s) => lines.push(s.text);
  const h = new Harness(esp, 'esp32');
  const controls: Controls = {};
  h.adopt(circuit, controls);
  const a = analyze(circuit, l.uses, 'esp32');
  let seen = UNSEEN;
  const power = (at: string) => { const n = gpioNumber(parsePin(at)!.pin)!; return esp.duties().find(([p]) => p === n)?.[1] ?? Number(esp.output(n) ?? 0); };
  const run = (ms: number) => {
    for (const end = esp.clock + ms; esp.clock < end - 0.01;) {
      h.before(); esp.runTo(Math.min(end, esp.clock + 16)); h.after();
      seen = watch(l.goal, seen, observe(a, { controls, angles: {}, lines, lamp: esp.isHigh(2), power }));
    }
    return reached(l.goal, seen);
  };
  return { run, lines, esp, h, set: (id: string, v: number) => { controls[id] = v; h.control(id, v); } };
}

for (const l of LESSONS) {
  test(`${l.id}: los pasos arman la solución, uno a uno y sin peligro`, () => {
    const { parts, wires } = l.solution;
    assert.ok(isWired(l, l.solution));
    assert.deepEqual(analyze(l.solution, l.uses, 'esp32').issues, []);
    assert.deepEqual(l.steps.flatMap(itemsOf).sort(), [...parts, ...wires].map((x) => x.id).sort(), 'cada pieza y cada cable tiene su paso');
    const c: Circuit = { parts: [], wires: [] };
    l.steps.slice(0, -1).forEach((s, i) => {
      const adds = itemsOf(s);
      assert.deepEqual(missing(l, c, i), adds);
      c.parts.push(...parts.filter((p) => adds.includes(p.id))); c.wires.push(...wires.filter((w) => adds.includes(w.id)));
      assert.equal(ticks(l, c), '1'.repeat(i + 1).padEnd(l.steps.length, '0'), `paso ${i + 1}`);
      assert.ok(!analyze(c, l.uses, 'esp32').issues.some(isDangerous), 'ningún paso intermedio es peligroso');
      assert.equal(isWired(l, c), i === l.steps.length - 2);
    });
    // Lo que dice cada paso de los pines y las columnas es lo que hace la solución.
    for (const s of l.steps) for (const w of wires.filter((x) => itemsOf(s).includes(x.id))) {
      const pin = parsePin(w.from)?.pin.replace(/^GND\d/, 'GND') ?? `la columna ${/\d+$/.exec(w.from)![0]}`;
      assert.match(s.text, new RegExp(`de ${pin}(?!\\d).* (columna|a la) ${/\d+$/.exec(w.to)![0]}(?!\\d)`), s.text);
    }
  });
}
test('01: no pide circuito, y el LED azul parpadea', () => {
  assert.ok(isWired(esp3201, esp3201.solution));
  assert.ok(esp3201.steps.slice(0, -1).every((s) => s.finds?.length));
  const p = play(esp3201);
  assert.equal(p.run(400), false, 'falta que se apague');
  assert.equal(p.run(200), true);
  p.run(1500);
  assert.deepEqual(p.lines, ['Hola, soy tu placa'], 'el saludo sale una sola vez');
  assert.match(goalText('lamp', 'esp32').title, /Mira el LED azul/);
});
test('03: un toque enciende el LED y otro lo apaga', () => {
  const p = play(esp3203);
  const tap = () => { p.set('boton', 1); p.run(200); p.set('boton', 0); return p.run(200); };
  assert.equal(p.run(300), false, 'sin tocar nada no se da por hecha');
  assert.equal(tap(), false, 'falta apagarlo');
  assert.equal(p.esp.output(23), true, 'sigue encendido al soltar');
  p.run(500);
  assert.equal(p.esp.output(23), true);
  assert.equal(tap(), true);
  assert.equal(p.esp.output(23), false);
  assert.deepEqual(p.lines, ['Encendido', 'Apagado']);
  // Encender solo mientras se pulsa no es lo que pide esta lección.
  const see = (...turns: [pressed: boolean, led: number][]) => turns.reduce((s, [pressed, led]) => watch('toggle', s, { lamp: false, led, lights: [], pressed, turn: 0.5, cm: 0, read: null, angle: 0, celsius: 24, humidity: 60, reads: [] }), UNSEEN);
  assert.ok(!reached('toggle', see([true, 1], [false, 0], [true, 1], [false, 0])));
  assert.ok(reached('toggle', see([true, 1], [false, 1], [true, 0], [false, 0])));
});
test('04: el brillo sigue a la perilla de tope a tope', () => {
  const p = play(esp3204);
  const last = () => p.lines.at(-1)!.match(/\d+/g)!.map(Number);
  assert.equal(p.run(400), false);
  assert.ok(Math.abs(last()[0] - 1872) < 60 && Math.abs(last()[1] - 116) < 5, p.lines.at(-1));
  p.set('perilla', 1);
  assert.equal(p.run(400), false, 'falta el otro tope');
  assert.deepEqual(last(), [4095, 255], 'a la derecha, más brillo');
  p.set('perilla', 0);
  assert.equal(p.run(400), true);
  assert.deepEqual(last(), [0, 0]);
});
test('05: con las dos resistencias, el monitor muestra la distancia de verdad', () => {
  const p = play(esp3205);
  assert.equal(p.run(900), false, 'una sola distancia no basta');
  assert.match(p.lines[0], /^(19\.\d|20\.\d) cm$/, 'la primera medida ya es buena');
  p.set('sensor', 120);
  assert.equal(p.run(900), true);
  assert.match(p.lines.at(-1)!, /^(119|120)\.\d cm$/);
});
test('06: la alarma enciende con el calor y se apaga al bajar', () => {
  const p = play(esp3206);
  assert.equal(p.run(2500), false, 'sin tocar nada no se da por hecha');
  assert.equal(p.lines.at(-1), '24 °C: todo bien');
  assert.equal(p.esp.isHigh(2), false);
  p.set('sensor', 35);
  assert.equal(p.run(2500), false, 'falta bajarla');
  assert.equal(p.lines.at(-1), '35 °C: hace calor');
  assert.equal(p.esp.isHigh(2), true);
  p.set('sensor', 28);
  assert.equal(p.run(2500), true);
  assert.equal(p.esp.isHigh(2), false);
  const off = play(esp3206, { ...esp3206.solution, wires: esp3206.solution.wires.slice(1) });
  assert.equal(off.run(2500), false);
  assert.deepEqual(off.lines, ['El sensor no responde']);
});
test('cada error se explica con los pines del ESP32', () => {
  const cases: [Lesson, Record<string, Partial<Wire>>, RegExp, RegExp, boolean?][] = [
    [esp3203, { entrada: { from: 'esp32.D21' } }, /El botón está en otro pin/, /va al pin D21, pero el programa lee el pin D22/],
    [esp3203, { puente: { to: 'bb.i17' } }, /El botón está a medio conectar/, /une un lado con el otro/],
    [esp3203, { salida: { from: 'esp32.D19' } }, /El cable está en otro pin/, /va a D19, pero el programa enciende D23/],
    [esp3204, { lectura: { from: 'esp32.D35' } }, /La perilla está en otro pin/, /va al pin D35, pero el programa lee el pin D34/],
    [esp3204, { corriente: { from: 'esp32.VIN' } }, /Demasiado voltaje para el pin D34/, /solo soportan 3,3 V/, true],
    [esp3205, { respuesta: { to: 'bb.e7' } }, /Demasiado voltaje para el pin D18/, /ECHO responde con 5 V/, true],
    [esp3205, { puente: { to: 'bb.d16' } }, /Demasiado voltaje para el pin D18/, /ECHO responde con 5 V/, true],
    [esp3205, { corriente: { from: 'esp32.3V3' } }, /Al sensor le falta corriente/, /Necesita 5 V/],
    [esp3205, { orden: { from: 'esp32.D19' } }, /TRIG está en otro pin/, /da la orden por el pin D5/],
    [esp3206, { corriente: { from: 'esp32.VIN' } }, /Demasiado voltaje para el pin D4/, /responde con el mismo voltaje/, true],
    [esp3206, { datos: { from: 'esp32.D15' } }, /DATA está en otro pin/, /pero el programa lee el sensor en el pin D4/],
  ];
  for (const [l, change, title, body, danger = false] of cases) {
    const c = rewire(l, change);
    assert.equal(isWired(l, c), false);
    const h = says(l, c);
    assert.match(h.title, title); assert.match(h.body, body);
    assert.equal(analyze(c, l.uses, 'esp32').issues.some(isDangerous), danger, h.title);
    assert.equal(h.step, l.steps.findIndex((s) => s.adds && String(s.adds) in change), `${h.title}: se ofrece el paso que lo arregla`);
  }
  // Las dos resistencias cambiadas de sitio dejan pasar poco voltaje: el pin no oye al sensor.
  const swapped: Circuit = { ...esp3205.solution, parts: esp3205.solution.parts.map((p) => (p.kind === 'resistor' ? { ...p, ohms: 3000 - p.ohms } : p)) };
  assert.equal(ticks(esp3205, swapped), '100111110', 'cada resistencia tiene su valor');
  assert.match(says(esp3205, swapped).title, /Al pin D18 le llega poco voltaje/);
  assert.equal(says(esp3205, swapped).step, 1);
  // Con dos iguales llega la mitad, 2,5 V: también se lee.
  assert.ok(isWired(esp3205, { ...esp3205.solution, parts: esp3205.solution.parts.map((p) => (p.kind === 'resistor' ? { ...p, ohms: 1000 } : p)) }));
});
