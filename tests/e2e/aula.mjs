// El servidor de cuentas para las pruebas en Chrome: con la base en memoria, detrás de la misma página compilada.
import { after, before } from 'node:test';
import { readFileSync } from 'node:fs';
import { createApp } from '../../apps/classroom/src/app.ts';
import { openDb } from '../../apps/classroom/src/db.ts';
import { createStore } from '../../apps/classroom/src/store.ts';
import { answerWith } from './helpers.mjs';

/** `down`: el servidor de cuentas no contesta. `calls`: lo que se le pidió. */
export function useAula() {
  let ahead = 0;
  const store = createStore(openDb(':memory:'), 'solo-para-pruebas-'.repeat(3), () => Date.now() + ahead);
  const app = createApp({ store });
  const teacher = store.teacherFor({ sub: 'profe', email: 'profe@ejemplo.edu', name: 'Ana Profe' });
  const aula = {
    store, teacher, down: false, calls: [],
    newClass: (name) => store.createClass(teacher, name),
    skip: (seconds) => { ahead += seconds * 1000; },
    /** Lo que ve el servidor de un estudiante. */
    student: (clase, nick) => { const s = store.classDetail(teacher, clase.id).students.find((s) => s.nick === nick); return s && store.studentDetail(teacher, s.id); },
  };
  before(() => {
    const html = readFileSync('apps/web/dist/index.html', 'utf8').replace(/data-aula="\d?"/, 'data-aula="1"');
    answerWith((req, res) => {
      if (req.url === '/') { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(html); return true; }
      if (!req.url.startsWith('/api/aula/')) return false;
      aula.calls.push(`${req.method} ${req.url.slice('/api/aula/'.length)}`);
      if (aula.down) req.socket.destroy(); else app.emit('request', req, res);
      return true;
    });
  });
  after(() => answerWith(null));
  return aula;
}
/** Chrome anota en la consola cada respuesta que no es un acierto: aquí se esperan. */
export const expected = (v, pattern) => v.errors.splice(0, v.errors.length, ...v.errors.filter((e) => !pattern.test(e)));
export const fill = async (page, field, text) => { await page.click(`#f-${field}`, { count: 3 }); await page.keyboard.press('Backspace'); await page.type(`#f-${field}`, text); };
/** Entra a una clase desde la pantalla. `tab`: «Primera vez» o «Ya tengo PIN». */
export async function enter(v, tab, { code, nick, pin }) {
  await v.button(tab);
  await fill(v.page, 'code', code); await fill(v.page, 'nick', nick); await fill(v.page, 'pin', pin);
  await v.button('Entrar a la clase');
}
