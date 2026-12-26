// Prueba los compiladores reales. Necesita `npm run compiler` y `npm run compiler -- esp32`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { fileURLToPath } from 'node:url';
import { esp32Files } from '../../packages/sim/src/esp32-files.ts';
import { Esp32 } from '../../packages/sim/src/esp32.ts';
import { Uno } from '../../packages/sim/src/uno.ts';

const socket = (name) => fileURLToPath(new URL(`../../.run/${name}.sock`, import.meta.url));
const ask = (method, body, headers = {}, socketPath = socket('compilador')) => new Promise((resolve, reject) => {
  const req = request({ socketPath, path: '/api/compilar', method, headers }, async (res) => {
    let text = '';
    for await (const c of res) text += c;
    resolve({ status: res.statusCode, ok: res.statusCode === 200, json: () => JSON.parse(text) });
  });
  req.on('error', reject);
  req.end(body);
});
const post = (body, headers = { 'content-type': 'application/json' }, to) => ask('POST', body, headers, to);
const compile = async (source, to) => { const r = await post(JSON.stringify({ source }), undefined, to); assert.equal(r.status, 200); return r.json(); };
const wrap = (loop, top = '') => `${top}\nvoid setup() { Serial.begin(9600); }\nvoid loop() { ${loop} }\n`;

describe('compilador', { concurrency: 2 }, () => {
  for (const [lesson, name] of [['uno-02', 'parpadeo'], ['uno-08', 'clima']]) it(`compila el programa de ${lesson} igual que el precompilado`, async () => {
    const dir = new URL(`../../packages/lessons/src/${lesson}/`, import.meta.url);
    const r = await compile(readFileSync(new URL(`${name}.ino`, dir), 'utf8'));
    assert.equal(r.ok, true);
    assert.equal(r.program.trim(), readFileSync(new URL(`${name}.hex`, dir), 'utf8').trim());
  });
  it('trae las librerías de las lecciones', async () => {
    const r = await compile('#include <Servo.h>\n#include <Adafruit_Sensor.h>\n#include <DHT.h>\nServo s;\nDHT d(7, DHT22);\nvoid setup() { s.attach(9); d.begin(); }\nvoid loop() { s.write(d.readHumidity()); }\n');
    assert.equal(r.ok, true, JSON.stringify(r.errors));
  });
  it('un programa cambiado corre en el simulador', async () => {
    const r = await compile(wrap('Serial.println("hola ñandú"); delay(100);'));
    const uno = new Uno(r.program);
    const got = [];
    uno.onSerial = (l) => got.push(l.text);
    uno.runMs(250);
    assert.deepEqual(got.slice(0, 2), ['hola ñandú', 'hola ñandú']);
  });
  it('señala los errores en su línea y en español', async () => {
    const semi = await compile('const int LED = 13;\n\nvoid setup() {\n  pinMode(LED, OUTPUT)\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  digitalwrite(LED, HIGH);\n}\n');
    assert.deepEqual(semi.errors.map((e) => [e.line, e.message.slice(0, 22)]), [[4, 'Falta un punto y coma '], [9, '«digitalwrite» no exis']]);
    const brace = await compile('void setup() {}\nvoid loop() {\n  delay(1);\n');
    assert.match(brace.errors[0].message, /llave/);
    const noLoop = await compile('void setup() {}\n');
    assert.match(noLoop.errors[0].message, /loop\(\)/);
    const quote = await compile(wrap('Serial.println("hola);'));
    assert.match(quote.errors[0].message, /comillas/);
  });
  it('no deja leer archivos del servidor', async () => {
    for (const s of ['#include "/etc/passwd"', '#define X "/etc/passwd"\n#include X', '#inc\\\nlude "/etc/passwd"', 'asm(".incbin \\"/etc/passwd\\"");']) {
      const r = await compile(wrap('', s));
      assert.equal(r.ok, false, s);
      assert.ok(!JSON.stringify(r).includes('root:'), s);
    }
  });
  it('una bomba de macros o de plantillas no lo tumba', async () => {
    const bomb = `#define A(x) x x x x x x x x x x\n#define B(x) A(A(A(x)))\nint a[] = { B(B(B(1,))) };`;
    const t = 'template<int N> struct F { static const long v = F<N-1>::v + F<N-2>::v; };\ntemplate<int N> struct G { typedef G<N+1> T; typename T::T x; }; G<0> g;';
    for (const s of [bomb, t]) { const r = await post(JSON.stringify({ source: wrap('', s) })); assert.ok([200, 500].includes(r.status)); if (r.ok) assert.equal((await r.json()).ok, false); }
    assert.equal((await compile(wrap('delay(7);'))).ok, true, 'sigue atendiendo');
  });
  it('rechaza peticiones mal formadas o enormes', async () => {
    assert.equal((await post('{"source":1}')).status, 400);
    assert.equal((await post('no json')).status, 400);
    assert.equal((await post('{}', { 'content-type': 'text/plain' })).status, 415);
    assert.equal((await post(JSON.stringify({ source: 'a'.repeat(30_000) }))).status, 413);
    assert.equal((await ask('GET')).status, 405);
  });
  it('no tiene red', () => {
    const inside = (...a) => execFileSync('docker', ['exec', 'learn-micro-compiler', ...a], { encoding: 'utf8' }).trim();
    assert.equal(inside('ls', '/sys/class/net'), 'lo');
  });
  it('el límite por minuto es de cada estudiante, y no se esquiva con cabeceras', async () => {
    const from = (ip) => post('{}', { 'content-type': 'application/json', 'x-forwarded-for': ip });
    const seen = [];
    for (let i = 0; i < 125; i++) seen.push((await from(`10.0.0.${i}, 203.0.113.7`)).status);
    assert.equal(seen[0], 400);
    assert.equal(seen.at(-1), 429);
    assert.equal((await from('203.0.113.8')).status, 400, 'los demás siguen');
  });
});

describe('compilador del ESP32', { concurrency: 2 }, () => {
  const esp = (source) => compile(source, socket('compilador-esp32'));
  it('compila el programa de la lección igual que el precompilado', async () => {
    const dir = new URL('../../packages/lessons/src/esp32-02/', import.meta.url);
    const got = Buffer.from((await esp(readFileSync(new URL('parpadeo_esp32.ino', dir), 'utf8'))).program, 'base64');
    const ready = readFileSync(new URL('parpadeo_esp32.bin', dir));
    // El núcleo graba la fecha y la hora, y de ellas dependen dos huellas: la del .elf (32 bytes desde 0xb0) y la del archivo, al final.
    const code = (b) => Buffer.from(Buffer.concat([b.subarray(0, 0xb0), b.subarray(0xd0, -33)]).toString('latin1').replace(/\d\d:\d\d:\d\d\0|[A-Z][a-z]{2} [ \d]\d \d{4}\0/g, ''));
    assert.equal(got.length, ready.length);
    assert.ok(code(got).equals(code(ready)));
  });
  it('un programa cambiado corre en el simulador', async () => {
    const r = await esp(wrap('Serial.println("hola ñandú"); delay(100);').replace('9600', '115200'));
    const board = new Esp32(esp32Files(), new Uint8Array(Buffer.from(r.program, 'base64')));
    const got = [];
    board.onSerial = (l) => got.push(l.text);
    board.runMs(250);
    assert.deepEqual(got.slice(0, 2), ['hola ñandú', 'hola ñandú']);
  });
  it('señala los errores en su línea y en español', async () => {
    const [semi, noLoop, missing, wifi, big] = await Promise.all([
      esp('const int LED = 23;\n\nvoid setup() {\n  pinMode(LED, OUTPUT)\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  digitalwrite(LED, HIGH);\n}\n'),
      esp('void setup() {}\n'), esp('void sonido(int n);\nvoid setup() { sonido(3); }\nvoid loop() {}\n'),
      esp(wrap('', '#include <WiFi.h>')), esp(wrap('grande[millis() % 9] = 1; Serial.println(grande[3]);', 'char grande[900000];')),
    ]);
    assert.deepEqual(semi.errors.map((e) => [e.line, e.message.slice(0, 22)]), [[4, 'Falta un punto y coma '], [9, '«digitalwrite» no exis']]);
    assert.match(noLoop.errors[0].message, /loop\(\)/);
    assert.deepEqual([missing.errors[0].line, missing.errors[0].message.slice(0, 24)], [1, 'Usas la función «sonido»']);
    assert.match(wifi.errors[0].message, /puedes usar DHT\.h/);
    assert.match(big.errors[0].message, /no cabe en la memoria del ESP32/);
  });
  it('trae la librería del DHT11', async () => {
    const r = await esp(readFileSync(new URL('../../packages/sim/fixtures/dht_esp32/dht_esp32.ino', import.meta.url), 'utf8'));
    assert.equal(r.ok, true, JSON.stringify(r.errors));
  });
  it('no tiene red ni deja leer archivos', async () => {
    assert.equal(execFileSync('docker', ['exec', 'learn-micro-compiler-esp32', 'ls', '/sys/class/net'], { encoding: 'utf8' }).trim(), 'lo');
    const r = await esp(wrap('', '#define X "/etc/passwd"\n#include X'));
    assert.equal(r.ok, false);
    assert.ok(!JSON.stringify(r).includes('root:'));
  });
});
