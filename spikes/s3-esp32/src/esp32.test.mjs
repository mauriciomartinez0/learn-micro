// Lo que decide si el ESP32 entra en la v1. Corre el programa compilado tal cual, desde la ROM.
// CPI=12 repite todo con la CPU 12 veces más lenta y el reloj en hora, como iría en la app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Esp32 } from './esp32.mjs';
import { files, wasm } from './files.mjs';

const module = await WebAssembly.compile(wasm());
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, se esperaba ${b} ± ${tol}`);
async function start(name, setup) {
  const e = await Esp32.create(module, files(name), { cpi: +(process.env.CPI ?? 1) });
  setup?.(e);
  e.boot();
  return e;
}
function runUntil(e, done, max) { while (!done()) { assert.equal(e.run(5), 0, 'el motor se detuvo'); assert.ok(e.seconds < max, `pasaron ${max} s sin llegar:\n${e.serial.slice(-600)}`); } }
/** Líneas «boton=… pot=… us=…» recibidas después de `from`. */
const readings = (e, from = 0) => [...e.serial.slice(from).matchAll(/boton=(\d) pot=(\d+) us=(\d+)\r?\n/g)].map((m) => m.slice(1).map(Number));
/** Deja pasar `ms` y devuelve la última lectura completa. */
function settle(e, ms) { const from = e.serial.length, end = e.seconds + ms / 1000; while (e.seconds < end) assert.equal(e.run(5), 0); return readings(e, from).at(-1); }

test('parpadeo: GPIO23 cambia cada segundo y Serial lo cuenta', async () => {
  const e = await start('parpadeo');
  runUntil(e, () => e.edges.filter((x) => x[1] === 23).length >= 6, 8);
  const [first, ...led] = e.edges.filter((x) => x[1] === 23);
  assert.equal(first[2], 0, 'pinMode deja el pin en bajo');
  assert.equal(led[0][2], 1);
  for (let i = 1; i < led.length; i++) { near((led[i][0] - led[i - 1][0]) / 1e6, 1000, 1, 'medio periodo (ms)'); assert.notEqual(led[i][2], led[i - 1][2]); }
  assert.ok(e.pin(23).output, 'GPIO23 es salida');
  assert.match(e.serial, /LED encendido\r?\nLED apagado\r?\nLED encendido/);
  assert.doesNotMatch(e.serial, /panic|Guru|rst:0x[^1]/);
});

test('botón con pull-up interno', async () => {
  const e = await start('pulso');
  runUntil(e, () => readings(e).length > 1, 5);
  assert.ok(e.pin(4).up && !e.pin(34).up && !e.pin(19).up, 'solo el botón lleva pull-up');
  assert.deepEqual(readings(e).map((r) => r[0]), readings(e).map(() => 1), 'suelto desde la primera lectura');
  e.setInput(4, 0); assert.equal(settle(e, 300)[0], 0);
  e.release(4); assert.equal(settle(e, 300)[0], 1);
});

test('analógico: 0 a 3,3 V en GPIO34', async () => {
  const e = await start('pulso');
  runUntil(e, () => readings(e).length > 1, 5);
  const seen = [0, 0.8, 1.65, 2.4, 3.3].map((v) => { e.setVolts(34, v); return settle(e, 300)[1]; });
  console.log('   voltios 0 / 0,8 / 1,65 / 2,4 / 3,3 ->', seen.join(' / '));
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1], `no crece: ${seen}`);
  near(seen[0], 0, 5, '0 V'); near(seen[2], 1900, 250, '1,65 V'); assert.ok(seen[4] > 4000);
});

test('PWM: analogWrite(18, 64)', async () => {
  const e = await start('pulso');
  runUntil(e, () => readings(e).length > 0, 5);
  const p = e.pwm(18);
  assert.ok(p, 'hay PWM'); near(p.hz, 1000, 5, 'frecuencia'); near(p.duty, 64 / 255, 0.01, 'ciclo');
});

test('HC-SR04: el eco mide la distancia', async () => {
  const e = await start('pulso', (e) => e.setDistance(5, 19, 20));
  runUntil(e, () => readings(e).length > 1, 5);
  near(settle(e, 300)[2] / 58, 20, 0.5, 'cm');
  e.setDistance(5, 19, 100); near(settle(e, 400)[2] / 58, 100, 1, 'cm');
  e.setDistance(5, 19, null); assert.equal(settle(e, 600)[2], 0, 'sin objeto, pulseIn vence');
});

test('Serial de entrada: el programa lee lo que se le escribe', async () => {
  const e = await start('pulso');
  runUntil(e, () => readings(e).length > 0, 5);
  e.type('hola\n');
  runUntil(e, () => e.serial.includes('recibido: hola'), e.seconds + 3);
});

test('interrupción, pull-down, servo y tiempos cortos', async () => {
  const e = await start('extras');
  const last = () => { const m = [...e.serial.matchAll(/pulsos=(\d+) us=(\d+) abajo=(\d)/g)].at(-1); return m && m.slice(1).map(Number); };
  runUntil(e, last, 5);
  assert.deepEqual([last()[0], last()[2]], [0, 0]);
  near(last()[1], 500, 25, 'delayMicroseconds(500)');
  e.run(40);   // LEDC aplica el ciclo nuevo al terminar el periodo
  const servo = e.pwm(18); near(servo.hz, 50, 0.1, 'Hz'); near(servo.duty * 20000, 1500, 10, 'pulso del servo (us)');
  for (let i = 0; i < 3; i++) { e.setInput(27, 0); e.run(20); e.release(27); e.run(20); }
  e.run(200);
  assert.equal(last()[0], 3);
});
