import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { target } from './boards.ts';
import { checkSource, parseErrors, type CodeError } from './check.ts';

/** `program`: el HEX del Uno tal cual, o el binario del ESP32 en base64. */
export type Result = { ok: true; program: string } | { ok: false; errors: CodeError[] };
export class Busy extends Error {}

const MAX_OUTPUT = 400_000;
const PARALLEL = Number(process.env.PARALLEL ?? 2);
const MAX_QUEUE = 30;
/** Los puestos con el núcleo ya compilado. Se guarda al construir la imagen: ver prepare.ts. */
const READY = '/home/builder/listo.tar';
const tar = (...args: string[]) => promisify(execFile)('tar', ['-C', tmpdir(), '-f', READY, ...args]);
const folder = (slot: number) => `puesto-${slot}`;

const cache = new Map<string, Result>();
const pending = new Map<string, Promise<Result>>();
/**
 * Puestos de compilación. Cada uno usa siempre la misma carpeta: así arduino-cli reutiliza el núcleo ya compilado, que
 * en el ESP32 es casi todo el tiempo.
 */
const free = Array.from({ length: PARALLEL }, (_, i) => i);
const queue: ((slot: number) => void)[] = [];

async function turn<T>(job: (slot: number) => Promise<T>): Promise<T> {
  if (!free.length && queue.length >= MAX_QUEUE) throw new Busy();
  const slot = free.shift() ?? await new Promise<number>((go) => queue.push(go));
  // Quien termina cede su puesto al siguiente.
  try { return await job(slot); } finally { const next = queue.shift(); if (next) next(slot); else free.push(slot); }
}

function run(args: string[], timeoutMs: number): Promise<{ code: number | null; output: string; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    // Grupo propio, para poder matar también a los procesos de gcc. Entorno mínimo: nada que filtrar.
    const child = spawn('arduino-cli', args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: tmpdir(), ARDUINO_DIRECTORIES_DOWNLOADS: join(tmpdir(), 'descargas') } });
    let output = '';
    let timedOut = false;
    const kill = () => { try { process.kill(-child.pid!, 'SIGKILL'); } catch { /* ya terminó */ } };
    const timer = setTimeout(() => { timedOut = true; kill(); }, timeoutMs);
    const read = (b: Buffer) => { output += b; if (output.length > MAX_OUTPUT) kill(); };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, output, timedOut }); });
  });
}

const whole = (message: string): Result => ({ ok: false, errors: [{ line: 1, column: 1, message }] });

async function build(source: string, slot: number, timeoutMs = target.timeoutMs): Promise<Result> {
  const dir = join(tmpdir(), folder(slot));
  const sketch = join(dir, 'programa');
  const out = join(dir, 'b');
  await mkdir(sketch, { recursive: true });
  await writeFile(join(sketch, 'programa.ino'), source);
  await rm(join(out, target.output), { force: true });
  const { code, output, timedOut } = await run(['compile', '-b', target.fqbn, '--no-color', '--jobs', '2', '--build-path', out, sketch], timeoutMs);
  if (code === 0) return { ok: true, program: await readFile(join(out, target.output), target.binary ? 'base64' : 'utf8') };
  // Si se cortó a medias, el puesto puede quedar con archivos incompletos. Compilar otra vez el núcleo del ESP32 no cabe en el tiempo de una petición.
  if (code === null) { await rm(dir, { recursive: true, force: true }); await restore([slot]); }
  if (timedOut) return whole('El programa tarda demasiado en compilar. Prueba a simplificarlo.');
  const errors = parseErrors(output, source);
  if (errors.length) return { ok: false, errors };
  if (/too big|overflowed|exceeds/i.test(output)) return whole(target.full);
  // Sin una línea del estudiante a la que culpar, es un fallo nuestro.
  console.error('compilación sin diagnóstico:', output.slice(0, 2000));
  throw new Error('compilación sin diagnóstico');
}

/** Al construir la imagen: compila el núcleo en cada puesto y lo guarda. */
export async function prepare() {
  for (const slot of free) {
    const r = await build(target.warmUp, slot, 1_200_000);
    if (!r.ok) throw new Error(`el núcleo no compila: ${JSON.stringify(r)}`);
  }
  // pax guarda la hora exacta de cada archivo: arduino-cli la mira para saber qué ya está compilado.
  await tar('-c', '--format=pax', ...free.map(folder));
}
/** Al arrancar: deja los puestos listos, sin compilar nada. */
export const restore = (slots = free) => tar('-x', ...slots.map(folder));

export async function compile(source: string): Promise<Result> {
  const errors = checkSource(source, target);
  if (errors.length) return { ok: false, errors };
  const key = createHash('sha256').update(source).digest('hex');
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  // Una clase entera puede pedir lo mismo a la vez: se compila una sola vez.
  let job = pending.get(key);
  if (!job) {
    job = turn((slot) => build(source, slot)).then((r) => {
      cache.set(key, r);
      if (cache.size > target.cache) cache.delete(cache.keys().next().value!);
      return r;
    }).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return job;
}
