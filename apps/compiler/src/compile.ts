import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkSource, parseErrors, type CodeError } from './check.ts';

export type Result = { ok: true; hex: string } | { ok: false; errors: CodeError[] };
export class Busy extends Error {}

const TIMEOUT_MS = 20_000;
const MAX_OUTPUT = 400_000;
const PARALLEL = Number(process.env.PARALLEL ?? 2);
const MAX_QUEUE = 30;
const MAX_CACHE = 500;
const CACHE_DIR = join(tmpdir(), 'nucleo');

const cache = new Map<string, Result>();
const pending = new Map<string, Promise<Result>>();
let active = 0;
const queue: (() => void)[] = [];

async function turn<T>(job: () => Promise<T>): Promise<T> {
  if (active >= PARALLEL) {
    if (queue.length >= MAX_QUEUE) throw new Busy();
    await new Promise<void>((go) => queue.push(go));
  } else active++;
  // Quien termina cede su turno al siguiente, así que `active` no cambia al esperar.
  try { return await job(); } finally { const next = queue.shift(); if (next) next(); else active--; }
}

function run(args: string[]): Promise<{ code: number | null; output: string; timedOut: boolean }> {
  return new Promise((resolve, reject) => {
    // Grupo propio, para poder matar también a los procesos de avr-gcc. Entorno mínimo: nada que filtrar.
    const child = spawn('arduino-cli', args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: tmpdir(), ARDUINO_DIRECTORIES_DOWNLOADS: join(tmpdir(), 'descargas') } });
    let output = '';
    let timedOut = false;
    const kill = () => { try { process.kill(-child.pid!, 'SIGKILL'); } catch { /* ya terminó */ } };
    const timer = setTimeout(() => { timedOut = true; kill(); }, TIMEOUT_MS);
    const read = (b: Buffer) => { output += b; if (output.length > MAX_OUTPUT) kill(); };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, output, timedOut }); });
  });
}

async function build(source: string): Promise<Result> {
  await mkdir(CACHE_DIR, { recursive: true });
  const dir = await mkdtemp(join(tmpdir(), 'c-'));
  try {
    const sketch = join(dir, 'programa');
    await mkdir(sketch);
    await writeFile(join(sketch, 'programa.ino'), source);
    const { code, output, timedOut } = await run(['compile', '-b', 'arduino:avr:uno', '--no-color', '--build-cache-path', CACHE_DIR,
      '--build-path', join(dir, 'b'), '--output-dir', join(dir, 'o'), sketch]);
    if (timedOut) return { ok: false, errors: [{ line: 1, column: 1, message: 'El programa tarda demasiado en compilar. Prueba a simplificarlo.' }] };
    if (code === 0) return { ok: true, hex: await readFile(join(dir, 'o', 'programa.ino.hex'), 'utf8') };
    const errors = parseErrors(output, source);
    if (errors.length) return { ok: false, errors };
    if (/too big|overflowed|exceeds/i.test(output)) return { ok: false, errors: [{ line: 1, column: 1, message: 'El programa no cabe en la memoria del Uno.' }] };
    // Sin una línea del estudiante a la que culpar, es un fallo nuestro.
    console.error('compilación sin diagnóstico:', output.slice(0, 2000));
    throw new Error('compilación sin diagnóstico');
  } finally { await rm(dir, { recursive: true, force: true }); }
}

export async function compile(source: string): Promise<Result> {
  const errors = checkSource(source);
  if (errors.length) return { ok: false, errors };
  const key = createHash('sha256').update(source).digest('hex');
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  // Una clase entera puede pedir lo mismo a la vez: se compila una sola vez.
  let job = pending.get(key);
  if (!job) {
    job = turn(() => build(source)).then((r) => {
      cache.set(key, r);
      if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
      return r;
    }).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return job;
}
