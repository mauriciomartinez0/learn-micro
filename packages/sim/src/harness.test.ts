import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { humidityKey, type BoardId, type Circuit, type Controls, type Part } from '@learn-micro/core-circuit';
import { esp32Files } from './esp32-files.ts';
import { Esp32 } from './esp32.ts';
import { Harness } from './harness.ts';
import type { Machine } from './machine.ts';
import { Pico } from './pico.ts';
import { Uno } from './uno.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url));
const near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, se esperaba ${b} ± ${tol}`);
const wires = (list: [string, string][]) => list.map(([from, to], i) => ({ id: `w${i}`, from, to }));

/** Corre como en la página: en tramos cortos, con el circuito delante de los pines. */
function rig(machine: Machine, board: BoardId, circuit: Circuit, controls: Controls = {}) {
  const lines: string[] = [];
  machine.onSerial = (l) => lines.push(l.text);
  const h = new Harness(machine, board);
  h.adopt(circuit, controls);
  let duties: [number, number][] = [];
  const run = (ms: number) => {
    const end = machine.clock + ms;
    for (let next = 0; machine.clock < end - 0.01;) {
      h.before(); machine.runTo(Math.min(end, machine.clock + 8)); h.after();
      if (machine.clock >= next) { duties = machine.duties(); next = machine.clock + 33; }
    }
    return lines.at(-1)?.split(' ').map(Number) ?? [];
  };
  return { h, run, lines, /** Botón, perilla y distancia. */ read: (ms: number) => { const v = run(ms); return [v[0], ...v.slice(-2)]; }, duty: (pin: number) => duties.find(([p]) => p === pin)?.[1], angle: () => h.angles()[0]?.[1] };
}

const button: Part = { id: 'b', kind: 'button', at: 'bb.e1' };
const pot: Part = { id: 'p', kind: 'pot', at: 'bb.i5', ohms: 10_000 };
const sonar: Part = { id: 's', kind: 'sonar', at: 'bb.a8' };
const servo: Part = { id: 'm', kind: 'servo', at: 'bb.a14', x: 0, y: 0 };

/** Baja a la mitad los 5 V de ECHO, de la columna 10 a la 13. */
const divider: Part[] = [{ id: 'r1', kind: 'resistor', a: 'bb.c10', b: 'bb.c13', ohms: 220 }, { id: 'r2', kind: 'resistor', a: 'bb.d13', b: 'bb.h13', ohms: 220 }];

/** Las comprobaciones que valen para cualquier placa. */
function check(r: ReturnType<typeof rig>, { max, pwm }: { max: number; pwm: number }) {
  r.run(500);
  let [push, turn, cm] = r.read(100);
  assert.equal(push, 1, 'suelto');
  near(turn, max / 2, max * 0.09, 'perilla a la mitad');
  near(cm, 20, 1, 'distancia');
  r.h.control('b', 1); r.h.control('p', 1); r.h.control('s', 150);
  [push, turn, cm] = r.read(600);
  assert.equal(push, 0, 'pulsado');
  near(turn, max, max * 0.02, 'perilla al máximo');
  near(cm, 150, 2, 'distancia');
  near(r.angle(), 180, 3, 'servo');
  near(r.duty(pwm) ?? 1, 1, 0.02, 'PWM');
  r.h.control('b', 0); r.h.control('p', 0.25);
  [push, turn] = r.read(700);
  assert.equal(push, 1, 'suelto otra vez');
  near(turn, max / 4, max * 0.06, 'perilla a un cuarto');
  near(r.angle(), (turn / max) * 180, 4, 'servo');
  near(r.duty(pwm)!, turn / max, 0.03, 'PWM');
}

const UNO = wires([
  ['uno.2', 'bb.a1'], ['uno.GND1', 'bb.a3'], ['uno.GND2', 'bb.j5'], ['uno.A0', 'bb.j6'], ['uno.5V', 'bb.j7'],
  ['bb.h7', 'bb.b8'], ['uno.8', 'bb.b9'], ['uno.7', 'bb.b10'], ['uno.GND3', 'bb.b11'], ['bb.c11', 'bb.b14'], ['bb.c8', 'bb.b15'], ['uno.6', 'bb.b16'],
]);
const uno = () => new Uno(read('../fixtures/piezas/piezas.hex').toString());

test('Uno: botón, perilla, PWM, HC-SR04 y servo', () => {
  check(rig(uno(), 'uno', { parts: [button, pot, sonar, servo], wires: UNO }), { max: 1023, pwm: 5 });
});
test('Uno: un clic muy corto también se lee, y el servo tarda en girar', () => {
  const r = rig(uno(), 'uno', { parts: [button, pot, sonar, servo], wires: UNO }, { p: 0 });
  r.run(400);
  assert.equal(r.angle(), 0);
  r.h.control('b', 1); r.h.control('b', 0);
  const from = r.lines.length;
  r.run(200);
  assert.ok(r.lines.slice(from).some((l) => l.startsWith('0')), 'pulsado un momento');
  assert.ok(r.lines.at(-1)!.startsWith('1'), 'y suelto');
  r.h.control('p', 1);
  r.run(150);
  assert.ok(r.angle() > 20 && r.angle() < 90, `a medio camino: ${r.angle()}`);
});
test('Uno: un botón sin resistencia deja el pin al aire, y se avisa', () => {
  const c: Circuit = { parts: [button], wires: wires([['uno.3', 'bb.a1'], ['uno.5V', 'bb.a3']]) };
  const r = rig(uno(), 'uno', c);
  r.run(900);
  assert.deepEqual(r.h.floating(), ['3']);
  const seen = new Set(r.lines.map((l) => l.split(' ')[1]));
  assert.deepEqual([...seen].sort(), ['0', '1'], 'lee cualquier cosa');
  r.h.control('b', 1); r.run(80);
  const from = r.lines.length;
  r.run(300);
  assert.ok(r.lines.slice(from).every((l) => l.split(' ')[1] === '1'), 'pulsado sí es claro');
  // En el pin 2, el programa activa la resistencia interna.
  r.h.adopt({ parts: [button], wires: wires([['uno.2', 'bb.a1'], ['uno.GND1', 'bb.a3']]) }, {});
  r.run(100);
  assert.deepEqual(r.h.floating(), []);
});
test('Uno: sin corriente, ni el sensor ni el servo funcionan', () => {
  const r = rig(uno(), 'uno', { parts: [pot, sonar, servo], wires: UNO.filter((w) => w.to !== 'bb.b8') }, { p: 1 });
  assert.equal(r.run(700)[3], 0);
  assert.equal(r.angle(), 0);
});

test('ESP32: botón, perilla, PWM, HC-SR04 con dos resistencias y servo', () => {
  const machine = new Esp32(esp32Files(), new Uint8Array(read('../fixtures/piezas_esp32/piezas_esp32.bin')));
  const circuit: Circuit = {
    parts: [button, pot, sonar, servo, ...divider],
    wires: wires([
      ['esp32.D4', 'bb.a1'], ['esp32.GND2', 'bb.a3'], ['bb.b3', 'bb.j5'], ['esp32.D34', 'bb.j6'], ['esp32.3V3', 'bb.j7'],
      ['esp32.VIN', 'bb.b8'], ['esp32.D5', 'bb.b9'], ['esp32.D18', 'bb.b13'], ['esp32.GND1', 'bb.b11'], ['bb.c11', 'bb.b14'], ['bb.c8', 'bb.b15'], ['esp32.D13', 'bb.b16'], ['bb.j13', 'bb.d11'],
    ]),
  };
  check(rig(machine, 'esp32', circuit), { max: 4095, pwm: 23 });
});

const PICO = `from machine import Pin, ADC, PWM, time_pulse_us
from time import sleep_us, sleep_ms
b = Pin(15, Pin.IN, Pin.PULL_UP)
a = ADC(26)
t = Pin(3, Pin.OUT)
e = Pin(2, Pin.IN)
s = PWM(Pin(16)); s.freq(50)
l = PWM(Pin(13)); l.freq(1000)
while True:
    v = a.read_u16()
    t.on(); sleep_us(10); t.off()
    us = time_pulse_us(e, 1, 30000)
    s.duty_ns(544000 + (2400000 - 544000) * v // 65535)
    l.duty_u16(v)
    print(b.value(), v, us // 58)
    sleep_ms(20)
`;
test('Pico: botón, perilla, PWM, HC-SR04 con dos resistencias y servo', () => {
  const machine = new Pico(new Uint8Array(read('../firmware/bootrom.bin')), new Uint8Array(read('../firmware/micropython.bin')));
  const circuit: Circuit = {
    parts: [button, pot, sonar, servo, ...divider],
    wires: wires([
      ['pico.GP15', 'bb.a1'], ['pico.GND18', 'bb.a3'], ['pico.GND38', 'bb.j5'], ['pico.GP26', 'bb.j6'], ['pico.3V3', 'bb.j7'],
      ['pico.VBUS', 'bb.b8'], ['pico.GP3', 'bb.b9'], ['pico.GP2', 'bb.b13'], ['pico.GND3', 'bb.b11'], ['bb.c11', 'bb.b14'], ['bb.c8', 'bb.b15'], ['pico.GP16', 'bb.b16'], ['bb.j13', 'bb.d11'],
    ]),
  };
  const r = rig(machine, 'pico', circuit);
  machine.start(PICO);
  check(r, { max: 65535, pwm: 13 });
});

test('Uno: el sensor de línea da alto sobre negro y bajo sobre blanco, y sin corriente queda en bajo', () => {
  const part: Part = { id: 'l', kind: 'line', at: 'bb.a2' };
  const circuit: Circuit = { parts: [part], wires: wires([['uno.5V', 'bb.b2'], ['uno.GND1', 'bb.b3'], ['uno.12', 'bb.b4']]) };
  const reads: boolean[] = [];
  const uno = new Uno(read('../../lessons/src/robot-05/linea.hex').toString());
  const set = uno.setPin.bind(uno);
  uno.setPin = (n, v, high) => { if (n === 12) reads.push(high); set(n, v, high); };
  const h = new Harness(uno, 'uno');
  h.adopt(circuit, {});
  const now = () => { for (const end = uno.clock + 40; uno.clock < end - 0.01;) { h.before(); uno.runTo(Math.min(end, uno.clock + 8)); h.after(); } return reads.at(-1); };
  assert.equal(now(), false);
  h.control('l', 1); assert.equal(now(), true);
  h.control('l', 0); assert.equal(now(), false);
  h.control('l', 1); now();
  reads.length = 0;
  h.adopt({ ...circuit, wires: circuit.wires.slice(1) }, { l: 1 });
  assert.notEqual(now(), true);
});

/** El DHT11 con la librería de cada placa: responde con lo que se le ponga, y calla si le falta la corriente. */
const dht: Part = { id: 'd', kind: 'dht', at: 'bb.a8' };
function climate(machine: Machine, board: BoardId, [five, data, gnd]: string[], start?: () => void) {
  const circuit: Circuit = { parts: [dht], wires: wires([[five, 'bb.b8'], [data, 'bb.b9'], [gnd, 'bb.b11']]) };
  const r = rig(machine, board, circuit);
  start?.();
  const now = (ms = 3000) => { r.run(ms); return r.lines.at(-1)?.match(/[\d.]+/g)?.map(Number); };
  assert.deepEqual(now(), [24, 60], 'lo que hay al empezar');
  r.h.control('d', 0); r.h.control(humidityKey('d'), 90);
  assert.deepEqual(now(), [0, 90]);
  r.h.control('d', 50); r.h.control(humidityKey('d'), 21);
  assert.deepEqual(now(), [50, 21]);
  r.h.adopt({ ...circuit, wires: circuit.wires.slice(1) }, {});
  assert.equal(now(), undefined, `sin corriente no responde: ${r.lines.at(-1)}`);
  r.h.adopt(circuit, { d: 31 });
  assert.deepEqual(now(), [31, 60], 'y vuelve a medir al conectarla');
}
test('Uno: DHT11 con el programa de la lección', () => {
  climate(new Uno(read('../../lessons/src/uno-08/clima.hex').toString()), 'uno', ['uno.5V', 'uno.2', 'uno.GND1']);
});
test('Uno: el DHT11 también funciona a 3,3 V', () => {
  climate(new Uno(read('../../lessons/src/uno-08/clima.hex').toString()), 'uno', ['uno.3V3', 'uno.2', 'uno.GND1']);
});
test('ESP32: DHT11 con la librería', () => {
  climate(new Esp32(esp32Files(), new Uint8Array(read('../fixtures/dht_esp32/dht_esp32.bin'))), 'esp32', ['esp32.3V3', 'esp32.D4', 'esp32.GND1']);
});
test('Pico: DHT11 con el módulo de MicroPython', () => {
  const machine = new Pico(new Uint8Array(read('../firmware/bootrom.bin')), new Uint8Array(read('../firmware/micropython.bin')));
  climate(machine, 'pico', ['pico.3V3', 'pico.GP15', 'pico.GND18'], () => machine.start(`from dht import DHT11
from machine import Pin
from time import sleep
s = DHT11(Pin(15))
while True:
    try:
        s.measure()
        print(s.temperature(), s.humidity())
    except OSError:
        print('El sensor no responde')
    sleep(1)
`));
});

test('zumbador: suena con su pin en alto y GND al otro lado, y al revés no', () => {
  const buzzer: Part = { id: 'z', kind: 'buzzer', at: 'bb.h1' };
  const hex = read('../../lessons/src/uno-02/parpadeo.hex').toString();
  const on = (list: [string, string][], more: Part[] = []) => {
    const r = rig(new Uno(hex), 'uno', { parts: [buzzer, ...more], wires: wires(list) });
    r.run(2600);
    return r.h.beeps();
  };
  const beeps = on([['uno.13', 'bb.j1'], ['uno.GND1', 'bb.j4']]);
  assert.deepEqual(beeps.map(([, b]) => b), [true, false, true, false, true].slice(0, beeps.length));
  assert.ok(beeps.length >= 3, `${beeps.length} cambios`);
  near(beeps[1][0] - beeps[0][0], 1000, 20, 'lo que dura cada pitido');
  assert.deepEqual(on([['uno.13', 'bb.j4'], ['uno.GND1', 'bb.j1']]), [], 'al revés');
  assert.deepEqual(on([['uno.13', 'bb.j1']]), [], 'sin GND');
  assert.deepEqual(on([['uno.5V', 'bb.j1'], ['uno.GND1', 'bb.j4']]).map(([, b]) => b), [true], 'directo a 5 V suena sin parar');
  const r: Part = { id: 'r', kind: 'resistor', a: 'bb.a8', b: 'bb.a13', ohms: 220 };
  assert.ok(on([['uno.13', 'bb.b8'], ['bb.b13', 'bb.j1'], ['uno.GND1', 'bb.j4']], [r]).length >= 3, 'con una resistencia en medio también');
});
