import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Uno, parseHex } from './uno.ts';

const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('recibe texto por serial y lo devuelve, con tildes', () => {
  const uno = new Uno(read('../fixtures/eco/eco.hex'));
  const got: string[] = [];
  uno.onSerial = (l) => got.push(l.text);
  uno.runMs(20);
  uno.send('hola ñandú\n');
  uno.runMs(1200);
  assert.deepEqual(got, ['eco: hola ñandú']);
});
test('HEX dañado, incompleto o ajeno se rechaza', () => {
  assert.throws(() => parseHex(':100000000C945C000C946E000C946E000C946E0001'));
  assert.throws(() => parseHex(''), /incompleto/);
  assert.throws(() => parseHex('<!doctype html>'), /no válido/);
});
