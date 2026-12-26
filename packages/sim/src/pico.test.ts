import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Fault } from './machine.ts';
import { Pico } from './pico.ts';

const file = (n: string) => new Uint8Array(readFileSync(new URL(`../firmware/${n}`, import.meta.url)));
const ROM = file('bootrom.bin');
const FIRMWARE = file('micropython.bin');

function run(code: string) {
  const p = new Pico(ROM, FIRMWARE);
  const lines: string[] = [];
  const edges: [pin: number, high: boolean, ms: number][] = [];
  let end: Fault | null | undefined;
  p.onSerial = (l) => lines.push(l.text);
  p.onPin = (...e) => edges.push(e);
  p.onEnd = (f) => { end = f; };
  p.start(code);
  const until = (ok: () => boolean, ms: number) => { for (let i = 0; i < ms && !ok(); i++) p.runMs(1); return ok(); };
  return { p, lines, edges, until, end: () => end };
}
const LED = 'from machine import Pin\nfrom time import sleep\nled = Pin(15, Pin.OUT)\n';
const fault = (code: string) => { const r = run(code); assert.ok(r.until(() => r.end() !== undefined, 1500), code); return r.end(); };

test('un programa que termina deja los pines como estaban', () => {
  const { p, lines, until, end } = run(`${LED}led.value(1)\nPin(25, Pin.OUT).on()\nprint("listo, ñandú")\n`);
  assert.ok(until(() => end() !== undefined, 500));
  assert.equal(end(), null);
  assert.deepEqual(lines, ['listo, ñandú']);
  assert.equal(p.levels(), (1 << 15) | (1 << 25));
  const { ms } = p;
  p.runMs(1000);
  assert.ok(Math.abs(p.ms - ms - 1000) < 1);
  assert.equal(p.isHigh(15), true);
});
test('un programa vacío también termina', () => { assert.equal(fault(''), null); });
test('los errores señalan su línea y se explican en español', () => {
  const at = (code: string) => { const f = fault(code)!; return `${f.line}: ${f.message}`; };
  assert.match(at(`${LED}ledd.value(1)\n`), /^4: «ledd» no existe/);
  assert.match(at(`${LED}led.valeu(1)\n`), /^4: «Pin» no tiene «valeu»/);
  assert.match(at(`${LED}def f():\n    slep(1)\nf()\n`), /^5: «slep» no existe/);
  assert.match(at('from machin import Pin\n'), /^1: No existe el módulo «machin»/);
  assert.match(at(`${LED}Pin(99)\n`), /^4: Ese pin no existe/);
  assert.match(at(`${LED}  led.on()\n`), /^4: Sobran espacios/);
  assert.match(at('raise ValueError("mío")\n'), /^1: ValueError: mío$/);
});
test('los descuidos de escritura se reconocen, aunque MicroPython señale la línea siguiente', () => {
  const at = (code: string) => { const f = fault(code)!; return `${f.line}: ${f.message}`; };
  assert.match(at(`${LED}while True\n    led.on()\n`), /^4: Faltan los dos puntos/);
  assert.match(at(`${LED}while True:\nled.on()\n`), /^5: Falta la sangría/);
  assert.match(at(`${LED}led.value(1\nsleep(1)\n`), /^4: Falta cerrar un paréntesis/);
  assert.match(at(`${LED}print("hola)\nsleep(1)\n`), /^4: Faltan unas comillas/);
  assert.match(at('x = 5\nif x = 5:\n    pass\n'), /^2: Para comparar/);
  assert.match(at('print "hola"\n'), /^1: A «print»/);
  assert.match(at('x = 5\ny = x x\n'), /^2: Algo está mal escrito/);
});
test('lo que se escribe antes de que empiece el programa no se pierde', () => {
  const { p, lines, until } = run('print("hola", input())\n');
  p.send('Ana\n');
  assert.ok(until(() => lines.includes('hola Ana'), 500), lines.join('|'));
});
test('recibe texto: el aviso de input se ve aunque no tenga salto de línea', () => {
  const { p, lines, until } = run('n = input("Nombre: ")\nprint("hola", n)\nx = input()\nprint("sigue")\n');
  assert.ok(until(() => lines.length > 0, 1000));
  assert.deepEqual(lines, ['Nombre: ']);
  p.send('Ana\n');
  assert.ok(until(() => lines.includes('hola Ana'), 500), lines.join('|'));
  // Un Ctrl+C pegado en el texto no detiene el programa.
  p.send('\x03\x04b\n');
  assert.ok(until(() => lines.includes('sigue'), 500), lines.join('|'));
});
test('botón con resistencia interna y lectura analógica', () => {
  const { p, lines, until } = run('from machine import Pin, ADC\nfrom time import sleep_ms\nb = Pin(14, Pin.IN, Pin.PULL_UP)\na = ADC(26)\nwhile True:\n    print(b.value(), a.read_u16())\n    sleep_ms(50)\n');
  p.setPin(14, 3.3, true); p.setPin(26, 1.65, true);
  assert.ok(until(() => lines.length > 1, 600));
  assert.match(lines[1], /^1 32\d{3}$/);
  p.setPin(14, 0, false); p.setPin(26, 3.3, true);
  const n = lines.length;
  assert.ok(until(() => lines.length > n + 1, 600));
  assert.equal(lines.at(-1), '0 65535');
});
test('servo: el pulso dura lo pedido aunque el programa no descanse', () => {
  const { p, edges, until } = run('from machine import Pin, PWM\ns = PWM(Pin(16))\ns.freq(50)\ns.duty_ns(1500000)\nwhile True: pass\n');
  const servo = () => edges.filter(([pin]) => pin === 16);
  assert.ok(until(() => servo().length > 8, 600));
  p.ease();
  const i = servo().findLastIndex(([, high], k) => high && k < servo().length - 1);
  assert.ok(Math.abs(servo()[i + 1][2] - servo()[i][2] - 1.5) < 0.05);
});
