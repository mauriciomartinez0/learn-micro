import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { Uno } from './uno';
const load = (n: string) => { const u = new Uno(readFileSync(`public/hex/${n}.hex`, 'utf8')); const log: [string, number][] = []; u.onSerial = (l, ms) => log.push([l, ms]); return { u, log }; };
const near = (a: number, b: number, tol: number) => assert.ok(Math.abs(a - b) <= tol, `${a} no está a ±${tol} de ${b}`);
test('parpadeo: LED cada 1 s y serial', () => {
  const { u, log } = load('parpadeo'); const ev: number[] = []; u.onPin = (e) => { if (e.pin === 13) ev.push(e.ms); };
  u.runMs(4500);
  assert.deepEqual(log.map((l) => l[0]), ['LED encendido', 'LED apagado', 'LED encendido', 'LED apagado', 'LED encendido']);
  for (let i = 1; i < ev.length; i++) near(ev[i] - ev[i - 1], 1000, 2);
});
test('barrera: HC-SR04 y servo', () => {
  const { u, log } = load('barrera'); u.sonar = { trig: 8, echo: 7, cm: 50 }; u.runMs(1000);
  near(+log.at(-1)![0], 50, 1); near(u.servoDeg[6], 0, 2);
  u.sonar.cm = 15; u.runMs(1000); near(+log.at(-1)![0], 15, 0.5); near(u.servoDeg[6], 90, 2);
});
test('pwm_adc: A0 y PWM en D9', () => {
  const { u, log } = load('pwm_adc'); u.setAnalog(0, 2.5); u.runMs(1000); near(+log.at(-1)![0], 512, 2); near(u.duty[9], 0.5, 0.02);
  u.setAnalog(0, 1); u.runMs(1000); near(+log.at(-1)![0], 205, 2); near(u.duty[9], 0.2, 0.02);
});
test('sin eco: pulseIn devuelve 0 y el servo no abre', () => {
  const { u, log } = load('barrera'); u.runMs(2500); assert.equal(log.at(-1)![0], '0.00'); near(u.servoDeg[6], 0, 2);
});
test('hex dañado se rechaza', () => { assert.throws(() => new Uno(':100000000C945C000C946E000C946E000C946E0001')); });
