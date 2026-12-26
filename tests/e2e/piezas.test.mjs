// Botón, potenciómetro, HC-SR04 y servo en Chrome, en 2D y 3D. Uso: npm run test:e2e (con los compiladores encendidos).
import { describe, it as test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { card, on, open as visit, seed, still, stored, to3d, useBrowser } from './helpers.mjs';

useBrowser();
const ROW = { a: 93, c: 121, e: 149, f: 191, g: 205, h: 219, i: 233, j: 247 };
const TILE = { led: 1, boton: 3, perilla: 4, sonar: 5, servo: 6 };
const w = (id, from, to, tone = 0) => ({ id: `w${id}`, from, to, tone });
const only = (id, bench, code) => ({ version: 1, done: [], benches: { [id]: bench }, code: code ? { [id]: code } : {} });

const UNO = {
  parts: [
    { id: 'boton', kind: 'button', at: 'bb.e2' }, { id: 'perilla', kind: 'pot', at: 'bb.h7', ohms: 10000 }, { id: 'sonar', kind: 'sonar', at: 'bb.a8' },
    { id: 'servo', kind: 'servo', at: 'bb.h13', x: 552, y: 212 }, { id: 'led', kind: 'led', anode: 'bb.f12', cathode: 'bb.f11' }, { id: 'r', kind: 'resistor', a: 'bb.g12', b: 'bb.g17', ohms: 220 },
  ],
  wires: [
    w(1, 'uno.5V', 'bb.b8'), w(2, 'bb.c8', 'bb.i9'), w(3, 'bb.d8', 'bb.i14'), w(4, 'uno.GND1', 'bb.j4'), w(5, 'uno.GND2', 'bb.j7'), w(6, 'uno.GND3', 'bb.j13'), w(7, 'bb.a4', 'bb.b11'), w(8, 'bb.i7', 'bb.i11'),
    w(9, 'uno.2', 'bb.j2'), w(10, 'uno.A0', 'bb.i8', 1), w(11, 'uno.8', 'bb.b9', 2), w(12, 'uno.7', 'bb.b10', 3), w(13, 'uno.6', 'bb.i15', 4), w(14, 'uno.5', 'bb.i17', 5),
  ],
};
const SKETCH = readFileSync('packages/sim/fixtures/piezas/piezas.ino', 'utf8');

const PICO = {
  parts: [
    { id: 'boton', kind: 'button', at: 'bb.e1' }, { id: 'perilla', kind: 'pot', at: 'bb.h5', ohms: 10000 },
    { id: 'sonar', kind: 'sonar', at: 'bb.a7' }, { id: 'servo', kind: 'servo', at: 'bb.h11', x: 134, y: 212 },
    { id: 'r1', kind: 'resistor', a: 'bb.c9', b: 'bb.c14', ohms: 1000 }, { id: 'r2', kind: 'resistor', a: 'bb.d14', b: 'bb.d10', ohms: 1000 },
  ],
  wires: [
    w(1, 'pico.VBUS', 'bb.b7'), w(2, 'bb.d7', 'bb.j12'), w(3, 'pico.GND38', 'bb.b10'), w(4, 'pico.GND18', 'bb.j3'), w(5, 'bb.i3', 'bb.i5'), w(6, 'bb.j5', 'bb.j11'), w(7, 'pico.3V3', 'bb.j7'),
    w(8, 'pico.GP15', 'bb.j1'), w(9, 'pico.GP26', 'bb.j6', 1), w(10, 'pico.GP3', 'bb.b8', 2), w(11, 'pico.GP2', 'bb.b14', 3), w(12, 'pico.GP13', 'bb.j13', 4),
  ],
};
const PYTHON = `from machine import ADC, PWM, Pin, time_pulse_us
from time import sleep_ms, sleep_us
boton = Pin(15, Pin.IN, Pin.PULL_UP)
perilla = ADC(26)
trig = Pin(3, Pin.OUT)
echo = Pin(2, Pin.IN)
servo = PWM(Pin(13), freq=50)
while True:
    v = perilla.read_u16()
    trig.on(); sleep_us(10); trig.off()
    us = time_pulse_us(echo, 1, 30000)
    servo.duty_ns(544000 + 1856000 * v // 65535)
    print(boton.value(), v * 100 // 65535, us // 58)
    sleep_ms(40)
`;
/** Espera a que la última línea del monitor cumpla la condición. */
const last = (page, check, timeout = 9000) => page.waitForFunction((c) => {
  const line = [...document.querySelectorAll('.output p:not(.empty)')].at(-1)?.innerText.replace(/^\d+:\d+,\d\s*/, '').trim().split(/\s+/).map(Number);
  return !!line && new Function('v', `return ${c}`)(line);
}, { timeout, polling: 60 }, check);
const angle = (page) => page.$eval('[data-kind="servo"] .part-chip text', (e) => parseInt(e.textContent));
const slide = (page, value) => page.$eval('.item-menu input[type=range]', (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, String(value));

describe('Piezas', { concurrency: 3 }, () => {
test('2D: poner, mover y quitar las cuatro piezas', async (t) => {
  const { page, shot, at, col, drag, tile, button, waitText, settled } = await visit(t, 'uno-02', 1440, 900);
  const parts = async () => (await stored(page)).benches['uno-02'].parts;
  await drag(await tile(TILE.boton), await col(2, ROW.g));
  await drag(await tile(TILE.perilla), await col(7, ROW.h));
  await drag(await tile(TILE.sonar), await col(17, ROW.a));
  await settled();
  await drag(await tile(TILE.servo), await col(13, ROW.h));
  await settled();
  assert.deepEqual((await parts()).map(({ id, ...p }) => p), [
    { kind: 'button', at: 'bb.e2' }, { kind: 'pot', at: 'bb.h7', ohms: 10000 }, { kind: 'sonar', at: 'bb.a14' }, { kind: 'servo', at: 'bb.h13', x: 552, y: 212 },
  ], 'el botón va sobre el canal y el sensor se ajusta para caber');
  await shot('q1-piezas');
  await drag(await tile(TILE.sonar), await col(2, ROW.a));
  await waitText('Solo cabe un HC-SR04');
  // El cuerpo del servo se mueve por el tapete; el enchufe, por el protoboard.
  await drag(await at(552, 220), await at(600, 260));
  await settled();
  await drag(await col(13, ROW.h), await col(14, ROW.i));
  let servo = (await parts()).find((p) => p.kind === 'servo');
  assert.deepEqual([servo.at, servo.x, servo.y], ['bb.i14', 600, 252]);
  // Detenido, el botón se mueve; queda en su fila.
  const b = await at(233 + 14 * 2, 170);
  await drag(b, await at(233 + 14 * 4, 200));
  assert.equal((await parts())[0].at, 'bb.e4');
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown'); await page.keyboard.up('Shift');
  assert.equal((await parts())[0].at, 'bb.e5');
  await button('Quitar');
  assert.equal((await parts()).length, 3);
  await page.keyboard.down('Control'); await page.keyboard.press('z'); await page.keyboard.up('Control');
  await page.reload({ waitUntil: 'networkidle0' });
  assert.equal((await parts()).length, 4, 'se conservan al recargar');
  // De un progreso dañado se conserva solo lo que vale.
  const [ok] = UNO.parts;
  await seed(page, only('uno-02', { wires: [], parts: [ok, { ...ok, id: 'x1', at: 'bb.g9' }, { id: 'x2', kind: 'pot', at: 'bb.h16', ohms: 10000 }, { id: 'x3', kind: 'servo', at: 'bb.h13', x: 1e9, y: 0 }, { id: 'x4', kind: 'toString', at: 'bb.a1' }, { id: 's1', kind: 'sonar', at: 'bb.a8' }, { id: 's2', kind: 'sonar', at: 'bb.b1' }, { id: 'd1', kind: 'dht', at: 'bb.a13' }, { id: 'd2', kind: 'dht', at: 'bb.h1' }] }));
  assert.deepEqual((await page.$$eval('.item[data-kind]', (g) => g.map((e) => e.dataset.item))).sort(), ['boton', 'd1', 's1'], 'y de cada sensor, uno solo');
});

test('2D: el programa del Uno lee botón, perilla y sensor, y mueve servo y LED', async (t) => {
  const { page, shot, at, drag, button, waitText, settled } = await visit(t, 'uno-02', 1440, 900);
  await seed(page, only('uno-02', UNO, SKETCH));
  await button('Ejecutar');
  await waitText('Corriendo', 25000);
  await last(page, 'v[0] === 1 && v[3] >= 19 && v[3] <= 21 && Math.abs(v[2] - 512) < 8');
  await page.waitForFunction(() => Math.abs(parseInt(document.querySelector('[data-kind="servo"] .part-chip text')?.textContent) - 90) < 4, { timeout: 5000 });
  // Mantener pulsado.
  const cap = await at(233 + 14 * 2, 170);
  await page.mouse.move(cap.x, cap.y); await page.mouse.down();
  await last(page, 'v[0] === 0');
  await shot('q2-corriendo');
  await page.mouse.up();
  await last(page, 'v[0] === 1');
  assert.equal((await stored(page)).benches['uno-02'].parts[0].at, 'bb.e2', 'pulsar no lo mueve');
  // Girar la perilla hasta el tope: LED a tope y servo a 180.
  const knob = [233 + 14 * 7, 182];
  const dim = Number(await page.$eval('[data-kind="led"] g[opacity]', (g) => g.getAttribute('opacity')));
  await drag(await at(knob[0], knob[1] - 14), await at(knob[0] + 14, knob[1] + 13));
  await last(page, 'v[2] > 1000');
  await page.waitForFunction(() => parseInt(document.querySelector('[data-kind="servo"] .part-chip text').textContent) > 176, { timeout: 5000 });
  const bright = Number(await page.$eval('[data-kind="led"] g[opacity]', (g) => g.getAttribute('opacity')));
  assert.ok(dim < 0.8 && bright > 0.95, `el brillo sigue a la perilla: ${dim} y ${bright}`);
  // El objeto delante del sensor.
  const eye = await at(233 + 14 * 7, 30);
  await page.mouse.click(eye.x, eye.y);
  await slide(page, 50);
  await waitText('102 cm');
  await last(page, 'v[3] >= 100 && v[3] <= 104');
  await shot('q3-perilla-y-distancia');
  await button('Detener');
  assert.ok(await page.$eval('[data-kind="servo"] g[transform^="rotate"]', (g) => /rotate\(-1(7|8)\d/.test(g.getAttribute('transform'))), 'el servo se queda donde estaba');
  await settled();
});

test('3D: pulsar, girar la perilla y ver moverse el servo con MicroPython', async (t) => {
  const { page, shot, button, waitText } = await visit(t, 'pico-02', 1440, 900);
  await seed(page, only('pico-02', PICO, PYTHON));
  await to3d(page, button);
  await shot('q4-3d');
  await button('Ejecutar');
  await last(page, 'v[0] === 1 && v[2] >= 19 && v[2] <= 21 && Math.abs(v[1] - 50) < 3', 15000);
  const cap = await on(page, [247, 60, 170]);
  await page.mouse.move(cap.x, cap.y);
  await card(page, 'Botón');
  await page.mouse.down();
  await last(page, 'v[0] === 0');
  await page.mouse.up();
  await last(page, 'v[0] === 1');
  const [from, to] = [await on(page, [303, 74, 170]), await on(page, [289, 74, 195])];
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up();
  await last(page, 'v[1] < 8');
  const servo = await on(page, [134, 60, 212]);
  await page.mouse.move(servo.x, servo.y);
  await card(page, 'Servo SG90');
  await page.waitForFunction(() => /\((\d|1\d)°\)/.test(document.querySelector('.info-card').innerText), { timeout: 5000 });
  await shot('q5-3d-corriendo');
  const sonar = await on(page, [233 + 14 * 7.5, 100, 93]);
  await page.mouse.click(sonar.x, sonar.y);
  await slide(page, 0);
  await last(page, 'v[2] >= 1 && v[2] <= 3');
  await waitText('2 cm');
  // Mover el cuerpo del servo también en 3D.
  const goal = await on(page, [120, 40, 260]);
  const grab = await on(page, [134, 40, 212]);
  await page.mouse.move(grab.x, grab.y); await page.mouse.down(); await page.mouse.move(goal.x, goal.y, { steps: 8 }); await page.mouse.up();
  const moved = (await stored(page)).benches['pico-02'].parts.find((p) => p.kind === 'servo');
  assert.ok(Math.abs(moved.y - 260) < 12 && moved.at === 'bb.h11', JSON.stringify(moved));
  await still(page);
});

test('teclado y móvil: el botón también se pulsa', async (t) => {
  const bench = { parts: [{ id: 'boton', kind: 'button', at: 'bb.e1' }], wires: [w(1, 'pico.GP15', 'bb.j1'), w(2, 'pico.GND18', 'bb.j3')] };
  const code = 'from machine import Pin\nfrom time import sleep_ms\nb = Pin(15, Pin.IN, Pin.PULL_UP)\nwhile True:\n    print(b.value())\n    sleep_ms(50)\n';
  const { page, shot, button } = await visit(t, 'pico-02', 1440, 900);
  await seed(page, only('pico-02', bench, code));
  await button('Ejecutar');
  await last(page, 'v[0] === 1', 15000);
  await page.$eval('[data-bench]', (e) => e.focus());
  const go = async (key, name) => { for (let i = 0; i < 12 && !(await page.$eval('#cursor-tapete', (e) => e.innerText)).includes(name); i++) await page.keyboard.press(key); };
  await go('ArrowLeft', 'Columna 1,'); await go('ArrowUp', 'fila e');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.item-menu');
  await page.$$eval('.item-menu button', (bs) => bs.find((b) => b.innerText === 'Pulsar').focus());
  await page.keyboard.down('Space');
  await last(page, 'v[0] === 0');
  await page.keyboard.up('Space');
  await last(page, 'v[0] === 1');
  // Detener con el botón abajo no lo deja pegado.
  await page.keyboard.down('Space');
  await last(page, 'v[0] === 0');
  await button('Detener');
  await button('Ejecutar');
  await last(page, 'v[0] === 1', 15000);

  const phone = await visit(t, 'pico-02', 390, 844, true);
  await seed(phone.page, only('pico-02', { ...bench, parts: [...bench.parts, PICO.parts[2], PICO.parts[3]] }, code));
  await phone.button('Circuito'); await phone.settled();
  await phone.button('Ejecutar');
  await last(phone.page, 'v[0] === 1', 15000);
  const cap = await phone.at(247, 170);
  await phone.page.touchscreen.touchStart(cap.x, cap.y);
  await last(phone.page, 'v[0] === 0');
  await phone.shot('q6-movil');
  await phone.page.touchscreen.touchEnd();
  await last(phone.page, 'v[0] === 1');
  await shot('q7-teclado');
});

test('avisos: 5 V en el ESP32, pieza a medias y pin al aire', async (t) => {
  const { page, shot, button, waitText } = await visit(t, 'esp32-02', 1440, 900);
  const direct = { parts: [{ id: 's', kind: 'sonar', at: 'bb.a5' }], wires: [w(1, 'esp32.VIN', 'bb.b5'), w(2, 'esp32.GND1', 'bb.b8'), w(3, 'esp32.D5', 'bb.b6', 1), w(4, 'esp32.D18', 'bb.b7', 2)] };
  await seed(page, only('esp32-02', direct));
  await button('Ejecutar');
  await waitText('Detenido por seguridad');
  await waitText('Demasiado voltaje para el pin D18');
  await shot('q8-voltaje');
  await seed(page, only('esp32-02', { parts: [{ id: 'm', kind: 'servo', at: 'bb.h5', x: 552, y: 212 }], wires: [w(1, 'esp32.D5', 'bb.j7')] }));
  await button('Ejecutar');
  await waitText('Al servo le falta corriente', 15000);
  await shot('q9-esp32-servo');

  const pico = await visit(t, 'pico-02', 1366, 640);
  await seed(pico.page, only('pico-02', { parts: [{ id: 'b', kind: 'button', at: 'bb.e1' }], wires: [w(1, 'pico.GP15', 'bb.j1'), w(2, 'pico.GND18', 'bb.j3')] }, 'from machine import Pin\nb = Pin(15, Pin.IN)\nwhile True: b.value()\n'));
  await pico.button('Ejecutar');
  await pico.waitText('El pin GP15 está al aire', 15000);
  await pico.shot('q10-al-aire');
});
});
