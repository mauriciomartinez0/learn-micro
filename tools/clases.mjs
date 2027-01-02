// Prueba las clases y el panel del profesor en este equipo: npm run clases
// Los datos son inventados y viven en la memoria: al cerrar se pierden. «Continuar con Google» entra directo, sin Google.
import { createServer } from 'vite';
import { createApp } from '../apps/classroom/src/app.ts';
import { openDb } from '../apps/classroom/src/db.ts';
import { createStore } from '../apps/classroom/src/store.ts';
import { uno02, uno03 } from '../packages/lessons/src/index.ts';

const store = createStore(openDb(':memory:'), 'solo-para-probar-'.repeat(3));
const teacher = store.teacherFor({ sub: 'demo', email: 'profe@ejemplo.edu', name: 'Profe de prueba' });
const PIN = '7305';
const bench = (lesson, without) => ({ parts: lesson.solution.parts.filter((p) => p.kind !== without), wires: lesson.solution.wires.map((w, i) => ({ ...w, tone: i })) });

const clase = store.createClass(teacher, '10-A', 35);
store.createClass(teacher, '11-B');
for (let i = 1; i <= 14; i++) {
  const nick = `Estudiante ${String(i).padStart(2, '0')}`;
  const { id } = store.whoIs(await store.join(clase.code, nick, PIN));
  if (i === 14) continue; // entró y no ha empezado
  store.saveWork(id, 'uno-01', { done: true, tries: { n: 1, errors: {} } });
  if (i % 4 === 0) store.saveWork(id, 'uno-02', { bench: bench(uno02, 'resistor'), tries: { n: 4, errors: { 'led-reversed': [1], 'led-no-resistor': [2, 3, 4] } } });
  else store.saveWork(id, 'uno-02', { done: true, bench: bench(uno02), tries: { n: (i % 3) + 1, errors: i % 3 === 2 ? { 'led-no-ground': [1] } : {} } });
  if (i % 4 === 1) store.saveWork(id, 'uno-03', { bench: bench(uno03), tries: { n: 1, errors: {} } });
  if (i % 4 === 2) store.deliver(id, 'uno-02');
}
store.assign(teacher, clase.id, { lessons: ['uno-02', 'uno-03'] });

const accounts = createApp({ store }).listen(0, '127.0.0.1', async () => {
  process.env.CLASSROOM = `http://127.0.0.1:${accounts.address().port}`;
  const enter = {
    name: 'entrar-sin-google',
    configureServer: (server) => void server.middlewares.use('/api/aula/profe/google', (_, res) => {
      res.writeHead(302, { location: '/#/profe', 'set-cookie': `aula_profe=${store.startSession({ kind: 'teacher', id: teacher })}; Path=/api/aula; HttpOnly; SameSite=Lax` }).end();
    }),
  };
  const web = await createServer({ root: 'apps/web', plugins: [enter], server: { host: '127.0.0.1' } });
  await web.listen();
  const url = web.resolvedUrls.local[0];
  console.log(`\n  Profesor:    ${url}#/profe   (toca «Continuar con Google»)\n  Estudiante:  ${url}#/clase/${clase.code}   («Ya tengo PIN», Estudiante 01, PIN ${PIN})\n\n  Ctrl+C para cerrar: los datos de prueba se pierden.\n`);
});
