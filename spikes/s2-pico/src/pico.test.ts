import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Pico } from './pico.ts';
const f = (n: string) => new Uint8Array(readFileSync(new URL(`../public/${n}`, import.meta.url)));
const ROM = f('bootrom.bin'), FW = f('micropython.bin');

function open() {
  const p = new Pico(ROM, FW);
  p.slow = SLOW;
  const lines: string[] = [];
  let end: string | null = null;
  p.onSerial = (l) => lines.push(l.text);
  p.onEnd = (e) => { end = e; };
  for (let i = 0; i < 500 && !p.ready; i++) p.runNanos(1e6);
  assert.ok(p.ready, 'arranca');
  const until = (ok: () => boolean, ms: number) => { for (let i = 0; i < ms && !ok(); i++) p.runNanos(1e6); return ok(); };
  return { p, lines, until, end: () => end };
}
const SLOW = Number(process.env.SLOW ?? 1);
const speed = (p: Pico, ms: number) => { const t = performance.now(); for (let i = 0; i < ms; i++) p.runNanos(1e6); return ms / (performance.now() - t); };

test('botón con resistencia interna y analógico', () => {
  const { p, lines, until } = open();
  p.setInput(14, true); p.setAnalog(0, 1.65);
  p.start('from machine import Pin, ADC\nfrom time import sleep_ms\nb = Pin(14, Pin.IN, Pin.PULL_UP)\na = ADC(26)\nwhile True:\n    print(b.value(), a.read_u16())\n    sleep_ms(50)\n');
  assert.ok(until(() => lines.length > 1, 400));
  assert.match(lines[0], /^1 32\d{3}$/);
  p.setInput(14, false); p.setAnalog(0, 3.3);
  const n = lines.length;
  until(() => lines.length > n + 1, 400);
  assert.equal(lines.at(-1), '0 65535');
});

test('PWM y servo: pulsos con la duración pedida', () => {
  const { p, until } = open();
  const edges: [boolean, number][] = [];
  p.onPin = (n, h, ms) => { if (n === 16) edges.push([h, ms]); };
  p.start('from machine import Pin, PWM\ns = PWM(Pin(16))\ns.freq(50)\ns.duty_ns(1500000)\nwhile True: pass\n');
  until(() => edges.length > 8, 300);
  const i = edges.findLastIndex(([h], k) => h && k < edges.length - 1);
  assert.ok(Math.abs(edges[i + 1][1] - edges[i][1] - 1.5) < 0.02, `${edges[i + 1][1] - edges[i][1]}`);
});

test('HC-SR04 con time_pulse_us', () => {
  const { p, lines, until } = open();
  let up = 0;
  p.onPin = (n, h) => {
    if (n !== 3) return;
    if (h) up = p.clock.nanos;
    else if (up) { p.clock.createAlarm(() => p.setInput(2, true)).schedule(450e3); p.clock.createAlarm(() => p.setInput(2, false)).schedule(450e3 + 1160e3); up = 0; }
  };
  p.start('from machine import Pin, time_pulse_us\nfrom time import sleep_us, sleep_ms\nt = Pin(3, Pin.OUT)\ne = Pin(2, Pin.IN)\nfor i in range(3):\n    t.on(); sleep_us(10); t.off()\n    print(time_pulse_us(e, 1, 30000))\n    sleep_ms(60)\n');
  assert.ok(until(() => lines.length >= 3, 1000), lines.join());
  for (const l of lines) assert.ok(Math.abs(Number(l) - 1160) < 20, l);
});

test('un error trae su línea y la placa sigue sirviendo', () => {
  const { p, lines, until, end } = open();
  p.start('x = 1\nprint("antes")\nprnt(x)\n');
  assert.ok(until(() => end() !== null, 500));
  assert.deepEqual(lines, ['antes']);
  assert.match(end()!, /line 3[\s\S]*NameError: name 'prnt' isn't defined/);
  p.start('if True\n  pass\n');
  until(() => false, 200);
  assert.match(end()!, /line 1[\s\S]*SyntaxError/);
  p.start('print("otra vez")\n');
  until(() => lines.includes('otra vez'), 300);
  assert.equal(lines.at(-1), 'otra vez');
});

test('se detiene un bucle sin pausa, y un programa largo entra completo', () => {
  const { p, lines, until, end } = open();
  p.start('while True: pass\n');
  p.runNanos(100e6);
  p.type('\x03');
  assert.ok(until(() => end() !== null, 500));
  assert.match(end()!, /KeyboardInterrupt/);
  p.start(`${Array.from({ length: 400 }, (_, i) => `v${i} = ${i}  # comentario con ñ y tildes áéí`).join('\n')}\nprint(v399, "ñandú")\n`);
  const t = performance.now(), n = p.clock.nanos;
  assert.ok(until(() => lines.length > 0, 20000));
  console.log(`  400 líneas: ${((p.clock.nanos - n) / 1e6).toFixed(0)} ms simulados, ${(performance.now() - t).toFixed(0)} ms reales`);
  assert.equal(lines[0], '399 ñandú');
});

test('leer lo que escribe el estudiante', () => {
  const { p, lines, until } = open();
  p.start('import sys\nwhile True:\n    s = sys.stdin.readline().strip()\n    print("recibido", s)\n');
  p.runNanos(100e6);
  p.type('hola\n');
  assert.ok(until(() => lines.some((l) => l.includes('recibido hola')), 500), lines.join('|'));
});

test('velocidad frente al tiempo real', () => {
  const cases = {
    'sleep(1)': 'from machine import Pin\nfrom time import sleep\nl = Pin(15, Pin.OUT)\nwhile True:\n    l.toggle()\n    sleep(1)\n',
    'sleep_ms(1) y PWM': 'from machine import Pin, PWM\nfrom time import sleep_ms\nl = PWM(Pin(15)); l.freq(1000)\ni = 0\nwhile True:\n    i = (i + 100) % 65536\n    l.duty_u16(i)\n    sleep_ms(1)\n',
    'bucle sin pausa': 'from machine import Pin\nb = Pin(14, Pin.IN, Pin.PULL_UP)\nl = Pin(15, Pin.OUT)\nwhile True:\n    l.value(b.value())\n',
  };
  for (const [name, code] of Object.entries(cases)) {
    const { p } = open();
    p.start(code);
    p.runNanos(200e6);
    console.log(`  ${name}: ${speed(p, 400).toFixed(2)}x`);
  }
});
