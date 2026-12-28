import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyze, terminals, type Circuit, type Part } from '@learn-micro/core-circuit';
import { Harness } from '../../sim/src/harness.ts';
import { Uno } from '../../sim/src/uno.ts';
import { PART_PAGES, robot03, ROUTES, upNext, type PartPage } from './index.ts';

const LESSON_FILE: Record<string, string> = { 'uno-02': 'parpadeo', 'uno-06': 'distancia', 'uno-07': 'servo', 'uno-08': 'clima' };
const fileOf = (p: PartPage) => ('lesson' in p.sketch! ? `./${p.sketch.lesson}/${LESSON_FILE[p.sketch.lesson]}` : `./partes/${p.sketch!.file.replace('.ino', '')}`);
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const pages = PART_PAGES.filter((p) => p.sketch);
const page = (slug: string) => PART_PAGES.find((p) => p.slug === slug)!;

const PIECE: Record<string, Part> = {
  led: { id: 'x', kind: 'led', anode: 'bb.g6', cathode: 'bb.g5' }, button: { id: 'x', kind: 'button', at: 'bb.e5' }, pot: { id: 'x', kind: 'pot', at: 'bb.h13', ohms: 10_000 },
  servo: { id: 'x', kind: 'servo', at: 'bb.h13', x: 552, y: 212 }, sonar: { id: 'x', kind: 'sonar', at: 'bb.a8' }, dht: { id: 'x', kind: 'dht', at: 'bb.a8' }, line: { id: 'x', kind: 'line', at: 'bb.a8' }, buzzer: { id: 'x', kind: 'buzzer', at: 'bb.h13' }, driver: { id: 'x', kind: 'driver' },
};
/** El circuito que describe la tabla de una ficha, tal cual. */
function build({ kind, legs }: PartPage): Circuit {
  const part = PIECE[kind];
  const at = terminals(part);
  let grounds = 0;
  const wires = legs.flatMap((l, i) => (l.pin ? [{ id: l.name, from: `uno.${l.pin === 'GND' ? `GND${++grounds}` : l.pin.replace(/^D/, '')}`, to: at[i] }] : []));
  if (kind !== 'led') return { parts: [part], wires };
  // La del LED pide una resistencia antes de la pata larga.
  return { parts: [part, { id: 'r', kind: 'resistor', a: 'bb.h6', b: 'bb.h11', ohms: 220 }], wires: wires.map((w) => (w.id === 'ÁNODO' ? { ...w, to: 'bb.j11' } : w)) };
}
function play(slug: string) {
  const p = page(slug);
  const uno = new Uno(read(`${fileOf(p)}.hex`));
  const lines: string[] = [];
  uno.onSerial = (s) => lines.push(s.text);
  const h = new Harness(uno, 'uno', p.kind === 'driver' ? robot03.track! : undefined);
  h.adopt(build(p), {});
  const run = (ms: number) => { for (const end = uno.clock + ms; uno.clock < end - 0.01;) { h.before(); uno.runTo(Math.min(end, uno.clock + 8)); h.after(); } return lines.at(-1); };
  return { h, lines, run };
}

test('hay una ficha por pieza, con nombres de página distintos', () => {
  assert.equal(new Set(PART_PAGES.map((p) => p.slug)).size, PART_PAGES.length);
  assert.deepEqual([...PART_PAGES.map((p) => p.kind)].sort(), [...Object.keys(PIECE), 'resistor'].sort());
  for (const p of PART_PAGES) { assert.match(p.slug, /^[a-z\d-]+$/); assert.ok(p.specs.length >= 2 && p.specs.length <= 3, p.slug); }
});
for (const p of pages) test(`${p.slug}: la tabla da un circuito correcto, y el programa usa esos pines`, () => {
  assert.equal(p.legs.length, terminals(PIECE[p.kind]).length === 4 && p.kind === 'button' ? 2 : terminals(PIECE[p.kind]).length, 'una fila por pata');
  assert.deepEqual(analyze(build(p), {}).issues, []);
  const code = read(`${fileOf(p)}.ino`);
  for (const { pin, role } of p.legs) if (role === 'signal') assert.match(code, new RegExp(`\\b${pin!.replace(/^D/, '')}\\b`), pin);
});
test('cada programa hace lo que dice su ficha', () => {
  const button = play('boton');
  assert.equal(button.run(300), 'Suelto'); button.h.control('x', 1); assert.equal(button.run(500), 'Pulsado');
  const pot = play('potenciometro');
  assert.ok(Math.abs(Number(pot.run(300)) - 512) < 12, pot.lines.at(-1)); pot.h.control('x', 1); assert.ok(Number(pot.run(500)) > 1010);
  const floor = play('sensor-de-linea');
  assert.equal(floor.run(300), 'Blanco'); floor.h.control('x', 1); assert.equal(floor.run(500), 'Negro');
  const sonar = play('hc-sr04');
  sonar.h.control('x', 100); assert.ok(Math.abs(Number(sonar.run(800)) - 100) < 2, sonar.lines.at(-1));
  const buzzer = play('zumbador');
  buzzer.run(3200); assert.ok(Math.abs(buzzer.h.buzzers()[0][2]! - 1000) < 20, 'un pitido por segundo');
  const servo = play('servo');
  servo.run(1800); assert.ok(Math.abs(servo.h.angles()[0][1] - 90) < 4);
  assert.match(play('dht11').run(2600)!, /^24\.00 °C, 60\.00 %/);
  const { start } = robot03.track!;
  const motors = play('l298n');
  motors.run(900); assert.deepEqual(motors.h.car()!.speed.map((v) => v > 0), [true, true]);
  motors.run(900); assert.deepEqual(motors.h.car()!.speed, [0, 0]);
  assert.ok(Math.abs(motors.h.car()!.x - start.x) < 1 && motors.h.car()!.y !== start.y, 'avanza derecho');
});

test('qué lección sigue: desde la última abierta, su ruta y luego las demás', () => {
  const all = ROUTES.flatMap((r) => r.lessons.map((_, i) => `${r.id}-0${i + 1}`));
  assert.deepEqual(upNext([]), all, 'sin nada hecho, desde el principio');
  assert.deepEqual(upNext(['uno-01'], 'uno-02').slice(0, 4), ['uno-02', 'uno-03', 'uno-04', 'uno-05']);
  assert.equal(upNext(['uno-01', 'uno-02'], 'uno-02')[0], 'uno-03', 'terminada, sigue la siguiente');
  assert.deepEqual(upNext(['pico-06'], 'pico-06').slice(0, 7), ['pico-01', 'pico-02', 'pico-03', 'pico-04', 'pico-05', 'robot-01', 'robot-02'], 'antes de otra ruta, lo que quedó atrás');
  assert.equal(upNext(ROUTES[3].lessons.map((_, i) => `robot-0${i + 1}`), 'robot-05')[0], 'uno-01', 'tras la última ruta vuelve a la primera');
  assert.equal(upNext(['uno-01'], 'nada-99')[0], 'uno-02');
  assert.deepEqual(upNext(all, 'uno-01'), []);
});
