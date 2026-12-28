import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, brightness, Grid, isDangerous, type Circuit, type Part, type Wire } from './index.ts';

const w = (from: string, to: string): Wire => ({ id: `${from}>${to}`, from, to });
const led: Part = { id: 'led', kind: 'led', anode: 'bb.e10', cathode: 'bb.e11' };
const r: Part = { id: 'r', kind: 'resistor', a: 'bb.a5', b: 'bb.a10', ohms: 220 };
const good: Circuit = { parts: [led, r], wires: [w('uno.13', 'bb.b5'), w('bb.a11', 'bb.t-3'), w('bb.t-9', 'uno.GND1')] };
const codes = (c: Circuit, pin = '13') => analyze(c, { led: pin }).issues.map((i) => i.code);

test('circuito correcto: sin avisos y corriente calculada', () => {
  const a = analyze(good, { led: '13' });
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
  assert.deepEqual(analyze(at('uno.12'), { led: '13' }).issues, [{ code: 'wrong-pin', part: 'led', pin: '12', expectedPin: '13' }]);
  assert.deepEqual(codes(at('uno.5V')), ['led-always-on']);
});

const button: Part = { id: 'b', kind: 'button', at: 'bb.e3' };
const pot: Part = { id: 'p', kind: 'pot', at: 'bb.g3', ohms: 10_000 };
const sonar: Part = { id: 's', kind: 'sonar', at: 'bb.c8' };
const servo: Part = { id: 'm', kind: 'servo', at: 'bb.a13', x: 0, y: 0 };
const dht: Part = { id: 'd', kind: 'dht', at: 'bb.a8' };
const on = (c: Circuit, board: 'uno' | 'esp32' | 'pico' = 'uno') => analyze(c, {}, board).issues.map((i) => i.code);

test('botón: une sus dos lados solo al pulsarlo, y cada lado cruza el canal', () => {
  const grid = new Grid({ parts: [button], wires: [w('uno.2', 'bb.a3'), w('uno.GND1', 'bb.j5')] }, 'uno');
  assert.equal(grid.solve({ b: 0 })('uno.2'), null, 'suelto, el pin queda al aire');
  assert.ok(Math.abs(grid.solve({ b: 1 })('uno.2')!) < 0.01);
  assert.deepEqual(on({ parts: [button], wires: [w('uno.2', 'bb.a3'), w('uno.GND1', 'bb.j5')] }), []);
  assert.deepEqual(on({ parts: [button], wires: [w('uno.2', 'bb.a3'), w('uno.GND1', 'bb.j3')] }), ['short', 'no-signal'], 'mismo lado: siempre unidos');
  assert.deepEqual(on({ parts: [button], wires: [w('uno.2', 'bb.a3')] }), ['no-signal']);
  assert.deepEqual(on({ parts: [button], wires: [] }), []);
});
test('botón entre 5 V y GND: corto al pulsar', () => {
  const [issue] = analyze({ parts: [button], wires: [w('uno.5V', 'bb.a3'), w('uno.GND1', 'bb.j5')] }).issues;
  assert.deepEqual(issue, { code: 'button-short', part: 'b', pin: '5V' });
  assert.ok(isDangerous(issue));
});
test('botón con resistencia a GND y a 5 V: lee 5 V al pulsar y 0 V al soltar', () => {
  const down: Part = { id: 'd', kind: 'resistor', a: 'bb.b3', b: 'bb.b9', ohms: 10_000 };
  const c = { parts: [button, down], wires: [w('uno.5V', 'bb.a5'), w('uno.2', 'bb.a3'), w('uno.GND1', 'bb.a9')] };
  assert.deepEqual(on(c), []);
  const grid = new Grid(c, 'uno');
  assert.ok(grid.solve({ b: 1 })('uno.2')! > 4.99);
  assert.ok(grid.solve({ b: 0 })('uno.2')! < 0.01);
});
test('LED con botón: solo brilla pulsado, y sin resistencia sigue siendo peligroso', () => {
  const far: Part = { ...led, anode: 'bb.d10', cathode: 'bb.d11' } as Part;
  const c: Circuit = { parts: [button, far, r], wires: [w('uno.5V', 'bb.a3'), w('bb.b5', 'bb.c5')] };
  // La resistencia ya va de la columna 5 a la 10.
  c.wires.push(w('bb.a11', 'uno.GND1'));
  const { issues, paths } = analyze(c);
  assert.deepEqual(issues, []);
  assert.equal(brightness(paths[0], { b: 0 }), 0);
  assert.equal(brightness(paths[0], { b: 1 }), 1);
  assert.ok(on({ parts: [button, far], wires: [...c.wires, w('bb.c5', 'bb.c10')] }).includes('led-no-resistor'));
});
test('potenciómetro: reparte el voltaje según la perilla', () => {
  const c = { parts: [pot], wires: [w('uno.GND1', 'bb.j3'), w('uno.A0', 'bb.j4'), w('uno.5V', 'bb.j5')] };
  assert.deepEqual(on(c), []);
  const grid = new Grid(c, 'uno');
  for (const turn of [0, 0.25, 0.5, 1]) assert.ok(Math.abs(grid.solve({ p: turn })('uno.A0')! - 5 * turn) < 0.01, String(turn));
  assert.deepEqual(on({ parts: [pot], wires: [w('uno.5V', 'bb.j4'), w('uno.GND1', 'bb.j3')] }), ['pot-short']);
  assert.deepEqual(on({ parts: [pot], wires: [w('uno.A0', 'bb.j4'), w('uno.5V', 'bb.j5')] }), ['no-power']);
  assert.deepEqual(on({ parts: [pot], wires: [w('uno.GND1', 'bb.j3'), w('uno.5V', 'bb.j5')] }), ['no-signal']);
});
test('perilla en serie con un LED: el brillo cambia, y sola no protege', () => {
  const lamp: Part = { ...led, anode: 'bb.h9', cathode: 'bb.h10' } as Part;
  const guard: Part = { id: 'r', kind: 'resistor', a: 'bb.j4', b: 'bb.j9', ohms: 220 };
  const gnd = w('bb.j10', 'uno.GND1');
  const { issues, paths } = analyze({ parts: [pot, lamp, guard], wires: [w('uno.9', 'bb.i3'), gnd] });
  assert.deepEqual(issues, []);
  assert.equal(brightness(paths[0], { p: 0 }), 1);
  assert.ok(brightness(paths[0], { p: 1 }) < 0.1);
  assert.equal(brightness(paths[0], { p: 0 }, 0.5), 0.5);
  assert.deepEqual(on({ parts: [pot, lamp], wires: [w('uno.9', 'bb.i3'), w('bb.j4', 'bb.j9'), gnd] }), ['led-no-resistor']);
});
test('HC-SR04: corriente, señales y polaridad', () => {
  const wires = [w('uno.5V', 'bb.a8'), w('uno.8', 'bb.a9'), w('uno.7', 'bb.a10'), w('uno.GND1', 'bb.a11')];
  assert.deepEqual(on({ parts: [sonar], wires }), []);
  assert.deepEqual(on({ parts: [sonar], wires: wires.slice(0, 3) }), ['no-power']);
  assert.deepEqual(on({ parts: [sonar], wires: [wires[0], wires[1], wires[3]] }), ['no-signal']);
  assert.deepEqual(on({ parts: [sonar], wires: [w('uno.GND1', 'bb.a8'), w('uno.5V', 'bb.a11')] }), ['power-reversed']);
});
test('en una placa de 3,3 V, ECHO necesita dos resistencias', () => {
  const base = [w('esp32.VIN', 'bb.a8'), w('esp32.D5', 'bb.a9'), w('esp32.GND1', 'bb.a11')];
  const straight = analyze({ parts: [sonar], wires: [...base, w('esp32.D18', 'bb.a10')] }, {}, 'esp32').issues;
  assert.deepEqual(straight, [{ code: 'over-voltage', pin: 'D18', part: 's' }]);
  const half: Part = { id: 'x', kind: 'resistor', a: 'bb.b10', b: 'bb.b15', ohms: 220 };
  const low: Part = { id: 'y', kind: 'resistor', a: 'bb.c15', b: 'bb.g15', ohms: 220 };
  const c = { parts: [sonar, half, low], wires: [...base, w('esp32.D18', 'bb.a15'), w('bb.h15', 'esp32.GND2')] };
  assert.deepEqual(on(c, 'esp32'), []);
  // Con 5 V y una sola resistencia, el pin sigue recibiendo 5 V.
  assert.deepEqual(on({ parts: [sonar, half], wires: c.wires.slice(0, 4) }, 'esp32'), ['over-voltage']);
});
test('perilla a 5 V en la Pico: demasiado para su pin; a 3,3 V, bien', () => {
  const c = (supply: string) => ({ parts: [pot], wires: [w('pico.GND38', 'bb.j3'), w('pico.GP26', 'bb.j4'), w(supply, 'bb.j5')] });
  assert.deepEqual(on(c('pico.VBUS'), 'pico'), ['over-voltage']);
  assert.deepEqual(on(c('pico.3V3'), 'pico'), []);
});
test('servo: necesita 5 V, GND y una señal', () => {
  const wires = [w('uno.GND1', 'bb.b13'), w('uno.5V', 'bb.b14'), w('uno.6', 'bb.b15')];
  assert.deepEqual(on({ parts: [servo], wires }), []);
  assert.deepEqual(on({ parts: [servo], wires: wires.slice(1) }), ['no-power']);
  assert.deepEqual(on({ parts: [servo], wires: wires.slice(0, 2) }), ['no-signal']);
  assert.deepEqual(on({ parts: [servo], wires: [w('pico.GND3', 'bb.b13'), w('pico.3V3', 'bb.b14'), w('pico.GP15', 'bb.b15')] }, 'pico'), ['no-power']);
});
test('DHT11: corriente, señal, polaridad y la pata que no se usa', () => {
  const wires = [w('uno.5V', 'bb.b8'), w('uno.2', 'bb.b9'), w('uno.GND1', 'bb.b11')];
  const uses = { data: '2' };
  assert.deepEqual(analyze({ parts: [dht], wires }, uses).used, { dht: 'd' });
  assert.ok(analyze({ parts: [dht], wires }, uses).complete);
  assert.deepEqual(on({ parts: [dht], wires }), []);
  assert.deepEqual(on({ parts: [dht], wires: [w('uno.3V3', 'bb.b8'), ...wires.slice(1)] }), [], 'también funciona a 3,3 V');
  assert.deepEqual(on({ parts: [dht], wires: wires.slice(1) }), ['no-power']);
  assert.deepEqual(on({ parts: [dht], wires: [wires[0], wires[1], w('uno.GND1', 'bb.b10')] }), ['no-power'], 'GND en la tercera pata no sirve');
  assert.deepEqual(on({ parts: [dht], wires: [wires[0], w('uno.2', 'bb.b10'), wires[2]] }), ['no-signal']);
  assert.deepEqual(on({ parts: [dht], wires: [w('uno.GND1', 'bb.b8'), w('uno.5V', 'bb.b11')] }), ['power-reversed']);
  assert.deepEqual(analyze({ parts: [dht], wires: [wires[0], w('uno.7', 'bb.b9'), wires[2]] }, uses).issues, [{ code: 'part-wrong-pin', part: 'd', pin: '7', expectedPin: '2', leg: 'DATA' }]);
});
test('DHT11 en una placa de 3,3 V: con 5 V, DATA la dañaría', () => {
  const c = (supply: string) => ({ parts: [sonar, { ...dht, at: 'bb.a13' }] as Part[], wires: [w(supply, 'bb.b13'), w('pico.GP15', 'bb.b14'), w('pico.GND38', 'bb.b16')] });
  assert.deepEqual(on(c('pico.3V3'), 'pico'), []);
  assert.deepEqual(analyze(c('pico.VBUS'), {}, 'pico').issues, [{ code: 'over-voltage', pin: 'GP15', part: 'd' }], 'y se culpa al sensor que es');
});
test('sensor de línea: corriente, señal, polaridad, y cada lado en su pin', () => {
  const line = (id: string, col: number): Part => ({ id, kind: 'line', at: `bb.a${col}` });
  const feed = (col: number, five: string, gnd: string, pin: string) => [w(five, `bb.b${col}`), w(gnd, `bb.b${col + 1}`), w(pin, `bb.b${col + 2}`)];
  const [l, r] = [line('izq', 2), line('der', 10)];
  const good = [...feed(2, 'uno.5V', 'uno.GND1', 'uno.12'), ...feed(10, 'uno.IOREF', 'uno.GND2', 'uno.11')];
  const uses = { lines: { left: '12', right: '11' } };
  // El orden en que se pusieron no importa: manda el sitio.
  const both = analyze({ parts: [r, l], wires: good }, uses);
  assert.deepEqual([both.issues, both.complete], [[], true]);
  assert.deepEqual(analyze({ parts: [l, r], wires: good }, { lines: { left: '11', right: '12' } }).issues, [{ code: 'lines-swapped', part: 'izq', pin: '12', expectedPin: '11' }]);
  assert.deepEqual(analyze({ parts: [l, r], wires: good }, { lines: { left: '12', right: '10' } }).issues, [{ code: 'part-wrong-pin', part: 'der', pin: '11', expectedPin: '10', side: 'right' }]);
  assert.equal(analyze({ parts: [l], wires: good.slice(0, 3) }, uses).complete, false, 'hacen falta los dos');
  assert.deepEqual(on({ parts: [l], wires: good.slice(1, 3) }), ['no-power']);
  assert.deepEqual(on({ parts: [l], wires: good.slice(0, 2) }), ['no-signal']);
  assert.deepEqual(on({ parts: [l], wires: feed(2, 'uno.GND1', 'uno.5V', 'uno.12') }), ['power-reversed']);
  // Responde con el voltaje que recibe.
  assert.deepEqual(on({ parts: [l], wires: feed(2, 'pico.3V3', 'pico.GND3', 'pico.GP15') }, 'pico'), []);
  assert.deepEqual(analyze({ parts: [l], wires: feed(2, 'pico.VBUS', 'pico.GND3', 'pico.GP15') }, {}, 'pico').issues, [{ code: 'over-voltage', pin: 'GP15', part: 'izq' }]);
});
test('una pieza a medio conectar no tapa los avisos del LED', () => {
  assert.deepEqual(on({ parts: [led, servo], wires: [w('uno.13', 'bb.a10'), w('uno.6', 'bb.b15')] }), ['led-no-ground', 'no-power']);
});

const buzzer: Part = { id: 'z', kind: 'buzzer', at: 'bb.h13' };
test('zumbador: la pata larga a su pin y la corta a GND', () => {
  const uses = { buzzer: '9' };
  const seen = (wires: Wire[], parts: Part[] = [buzzer]) => analyze({ parts, wires }, uses);
  const good = [w('uno.9', 'bb.j13'), w('uno.GND2', 'bb.j16')];
  assert.deepEqual([seen(good).issues, seen(good).used, seen(good).complete], [[], { buzzer: 'z' }, true]);
  const codes = (wires: Wire[], parts?: Part[]) => seen(wires, parts).issues.map((i) => i.code);
  assert.deepEqual(codes([w('uno.9', 'bb.j16'), w('uno.GND2', 'bb.j13')]), ['buzzer-reversed']);
  assert.deepEqual(seen([w('uno.10', 'bb.j13'), good[1]]).issues, [{ code: 'part-wrong-pin', part: 'z', pin: '10', expectedPin: '9' }]);
  assert.deepEqual(codes(good.slice(0, 1)), ['no-signal']);
  assert.deepEqual(codes([good[0], w('uno.5V', 'bb.j16')]), ['no-power']);
  assert.equal(seen(good.slice(0, 1)).complete, false);
  // Con una resistencia en medio también vale.
  const guard: Part = { id: 'r', kind: 'resistor', a: 'bb.g8', b: 'bb.g13', ohms: 220 };
  assert.deepEqual(codes([w('uno.9', 'bb.j8'), good[1]], [buzzer, guard]), []);
  // No hace de resistencia de un LED.
  const lamp: Part = { id: 'l', kind: 'led', anode: 'bb.f16', cathode: 'bb.f17' };
  assert.ok(analyze({ parts: [buzzer, lamp], wires: [w('uno.9', 'bb.j13'), w('uno.GND2', 'bb.j17')] }).issues.some((i) => i.code === 'led-no-source'));
});

test('el controlador necesita el GND de la placa y las cuatro órdenes en su pin', () => {
  const motors = { IN1: '7', IN2: '6', IN3: '5', IN4: '4' };
  const car = (...links: [string, string][]): Circuit => ({ parts: [{ id: 'carro', kind: 'driver' }], wires: links.map(([from, leg], i) => ({ id: `w${i}`, from: `uno.${from}`, to: `l298n.${leg}` })) });
  const all: [string, string][] = [['GND1', 'GND'], ['7', 'IN1'], ['6', 'IN2'], ['5', 'IN3'], ['4', 'IN4']];
  const codes = (c: Circuit) => analyze(c, { motors }).issues.map((i) => `${i.code}${i.leg ? ` ${i.leg}` : ''}`);
  const good = analyze(car(...all), { motors });
  assert.deepEqual([good.issues, good.complete, good.used.driver], [[], true, 'carro']);
  assert.deepEqual(codes(car()), [], 'sin cables no se dice nada');
  assert.equal(analyze(car(), { motors }).complete, false);
  assert.deepEqual(codes(car(...all.slice(1))), ['no-power']);
  assert.deepEqual(codes(car(...all.slice(0, 3))), ['no-signal']);
  assert.deepEqual(codes(car(all[0], ['6', 'IN1'], ['7', 'IN2'], all[3], all[4])), ['part-wrong-pin IN1', 'part-wrong-pin IN2']);
  assert.ok(analyze(car(['5V', 'GND']), { motors }).issues.some((i) => i.code === 'power-reversed' && isDangerous(i)));
});
