import test from 'node:test';
import assert from 'node:assert/strict';
import { TARGETS } from './boards.ts';
import { checkSource, parseErrors } from './check.ts';

const err = (line: number, col: number, m: string) => `/tmp/c-1/programa/programa.ino:${line}:${col}: error: ${m}`;

test('solo se incluyen librerías conocidas', () => {
  assert.deepEqual(checkSource('#include <Servo.h>\n  #  include "Servo.h" // ok\n// #include "/etc/passwd"\nvoid setup(){}'), []);
  for (const bad of ['#include "/etc/passwd"', '#include </proc/self/environ>', '%:include "/etc/passwd"', '#include RUTA', '/**/#include "../x.h"', '#include_next <x>']) {
    assert.equal(checkSource(`int a;\n${bad}`)[0]?.line, 2, bad);
  }
  assert.equal(checkSource('#inc\\\nlude "/etc/passwd"').length, 1);
});
test('un #include no se puede esconder con comillas', () => {
  const hidden = '\n#include "/etc/passwd"\n//*/\nvoid setup(){}';
  for (const s of ['const char* a = R"(" /* )";', 'int a = 1\'0; const char* s = "\' /* ";', "#if 0\nit's /*\n#endif", 'const char* a = u8R"x(" /* )x";']) {
    assert.notDeepEqual(checkSource(s + hidden), [], s);
  }
  // Lo normal sigue pasando: una letra, un texto que acaba en R y un comentario con comillas.
  assert.deepEqual(checkSource('char c = \'"\'; // it\'s\nconst char* s = "LED R"; /* "\n#include <x.h> */\nint n = 100; char d = \'R\';\nvoid setup(){ Serial.print("R"); }'), []);
});
test('cada placa tiene sus librerías', () => {
  assert.match(checkSource('#include <WiFi.h>', TARGETS.esp32)[0].message, /«WiFi.h». Por ahora, en el ESP32 puedes usar DHT.h/);
  assert.equal(checkSource('#include <Servo.h>', TARGETS.esp32).length, 1);
  for (const t of Object.values(TARGETS)) assert.deepEqual(checkSource('#include <math.h>\n#include <Adafruit_Sensor.h>\n#include <DHT.h>', t), []);
});
test('ensamblador no, pero la palabra en un texto sí', () => {
  assert.equal(checkSource('void setup(){ asm("nop"); }').length, 1);
  assert.equal(checkSource('#define P(a, b) a##b\nP(as, m)("nop");').length, 1);
  assert.deepEqual(checkSource('void setup(){ Serial.println("## Menu ##"); }'), []);
  assert.deepEqual(checkSource('void setup(){ Serial.println("asm es ensamblador"); }'), []);
});
test('el punto y coma se señala en la línea donde falta', () => {
  const src = 'void setup() {\n  pinMode(13, OUTPUT)\n  // nota\n\n  Serial.begin(9600);\n}';
  assert.deepEqual(parseErrors(err(5, 3, "expected ';' before 'Serial'"), src), [{ line: 2, column: 22, message: 'Falta un punto y coma (;) al final de esta línea.' }]);
});
test('errores traducidos, sin repetir línea y sin rutas del servidor', () => {
  const src = 'a\nb\nc';
  const out = [err(2, 1, "'digitalwrite' was not declared in this scope"), err(2, 9, 'otro'), '/home/builder/x.h:1:1: error: secreto', err(3, 1, 'algo raro')].join('\n');
  const got = parseErrors(out, src);
  assert.deepEqual(got.map((e) => e.line), [2, 3]);
  assert.match(got[0].message, /«digitalwrite» no existe/);
  assert.ok(!JSON.stringify(got).includes('secreto'));
  // El enlazador del Uno y el del ESP32 lo escriben distinto.
  for (const name of ['loop', 'loop()', '_Z4loopv']) assert.match(parseErrors(`main.cpp: undefined reference to \`${name}'`, src)[0].message, /Falta la función loop/);
  assert.deepEqual(parseErrors("x.o: undefined reference to `_Z6sonidoi'", 'void setup() {}\nvoid sonido(int n);\n'), [{ line: 2, column: 1, message: 'Usas la función «sonido», pero no está escrita en el programa.' }]);
  assert.deepEqual(parseErrors("x.o: undefined reference to `esp_ajeno'", src), []);
});
