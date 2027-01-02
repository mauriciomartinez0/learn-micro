import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { ROUTES } from '@learn-micro/lessons/routes.ts';
import { scrub } from './db.ts';
import type { Person } from './google.ts';
import { nickKey, nickProblem, tidy } from './names.ts';
import { checkPin, hashPin, isEasy, isPin, newCode, newToken, readCode, resetKey, tokenKey, waitFor } from './secrets.ts';

/** Algo que se le explica a quien lo pidió. `wait`: segundos antes de volver a intentar. */
export class Refused extends Error {
  status: number; more: { wait?: number; reason?: string };
  constructor(status: number, message: string, more: { wait?: number; reason?: string } = {}) { super(message); this.status = status; this.more = more; }
}
export type Who = { kind: 'student' | 'teacher'; id: number };
type Row = Record<string, string | number | null>;
type Student = { id: number; nick: string; pin: string | null; fails: number; wait_until: number; reset: string | null; reset_until: number | null };

const HOUR = 3600_000;
/** En el colegio varios usan el mismo computador: la sesión de un estudiante dura una jornada. */
export const SESSION = { student: 12 * HOUR, teacher: 7 * 24 * HOUR };
const RESET_FOR = 24 * HOUR;
const MAX = { classes: 30, students: 60, bench: 60_000, code: 20_000, found: 60 };
const LESSONS = new Set(ROUTES.flatMap((r) => r.lessons.map((_, i) => `${r.id}-${String(i + 1).padStart(2, '0')}`)));
const NO_CLASS = 'No encontramos una clase con ese código. Revísalo con tu profe.';
const PIN_RULE = 'El PIN son cuatro números.';

export function createStore(db: DatabaseSync, pepper: string, now: () => number = Date.now) {
  const one = <T = Row>(sql: string, ...v: SQLInputValue[]) => db.prepare(sql).get(...v) as T | undefined;
  const all = <T = Row>(sql: string, ...v: SQLInputValue[]) => db.prepare(sql).all(...v) as T[];
  const run = (sql: string, ...v: SQLInputValue[]) => Number(db.prepare(sql).run(...v).changes);

  /** Todo o nada. Dentro no puede haber esperas. */
  function whole(change: () => void) {
    db.exec('BEGIN');
    try { change(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  // ── Sesiones ──
  function startSession({ kind, id }: Who) {
    const token = newToken();
    run(`INSERT INTO sessions (token, until, ${kind}_id) VALUES (?, ?, ?)`, tokenKey(token), now() + SESSION[kind], id);
    return token;
  }
  function whoIs(token: string): Who | null {
    const s = one('SELECT teacher_id, student_id FROM sessions WHERE token = ? AND until > ?', tokenKey(token), now());
    return !s ? null : s.student_id ? { kind: 'student', id: Number(s.student_id) } : { kind: 'teacher', id: Number(s.teacher_id) };
  }
  const endSession = (token: string) => run('DELETE FROM sessions WHERE token = ?', tokenKey(token));
  const sweep = () => run('DELETE FROM sessions WHERE until <= ?', now());

  // ── Estudiantes: entrar a una clase ──
  function classBy(raw: unknown) {
    const code = readCode(raw);
    const c = code && one<{ id: number; name: string; open: number }>('SELECT id, name, open FROM classes WHERE code = ?', code);
    if (!c) throw new Refused(404, NO_CLASS, { reason: 'codigo' });
    return c;
  }
  const findClass = (code: unknown) => { const { name, open } = classBy(code); return { name, open: !!open }; };
  const findStudent = (classId: number, nick: unknown) => {
    const s = one<Student>('SELECT * FROM students WHERE class_id = ? AND nick_key = ?', classId, nickKey(tidy(nick)));
    if (!s) throw new Refused(404, 'No encontramos ese apodo en la clase. Si es tu primera vez, elige «Primera vez».', { reason: 'apodo' });
    return s;
  };
  const goodPin = (pin: unknown) => {
    if (!isPin(pin)) throw new Refused(400, PIN_RULE, { reason: 'pin' });
    if (isEasy(pin)) throw new Refused(400, 'Ese PIN es muy fácil de adivinar. Elige otro.', { reason: 'pin' });
    return pin;
  };

  async function join(rawCode: unknown, rawNick: unknown, rawPin: unknown) {
    const c = classBy(rawCode);
    const nick = tidy(rawNick);
    const problem = nickProblem(nick);
    if (problem) throw new Refused(400, problem, { reason: 'apodo' });
    const pin = await hashPin(goodPin(rawPin), pepper);
    // Desde aquí no hay esperas: nadie se cuela entre la revisión y el registro.
    const { open, n } = one<{ open: number; n: number }>('SELECT open, (SELECT count(*) FROM students WHERE class_id = c.id) n FROM classes c WHERE id = ?', c.id) ?? { open: 0, n: 0 };
    if (one('SELECT 1 FROM students WHERE class_id = ? AND nick_key = ?', c.id, nickKey(nick))) throw new Refused(409, 'Ese apodo ya está en la clase. Si es el tuyo, entra con tu PIN. Si no, elige otro.', { reason: 'apodo' });
    if (!open) throw new Refused(403, 'Tu profe cerró la entrada a esta clase. Pídele que la abra.', { reason: 'cerrada' });
    if (n >= MAX.students) throw new Refused(403, 'La clase está llena. Avísale a tu profe.', { reason: 'llena' });
    const { id } = one<{ id: number }>('INSERT INTO students (class_id, nick, nick_key, pin, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id', c.id, nick, nickKey(nick), pin, now(), now())!;
    return startSession({ kind: 'student', id });
  }

  /** El fallo se anota antes de comprobar, y se borra si acierta: así, muchos intentos a la vez no esquivan la espera. */
  function attempt(s: Student) {
    const left = Math.ceil((s.wait_until - now()) / 1000);
    if (left > 0) throw new Refused(429, 'Demasiados intentos. Espera un momento y vuelve a probar.', { wait: left, reason: 'espera' });
    const wait = waitFor(s.fails + 1);
    run('UPDATE students SET fails = fails + 1, wait_until = ? WHERE id = ?', now() + wait * 1000, s.id);
    return wait;
  }
  async function enter(code: unknown, nick: unknown, pin: unknown) {
    const s = findStudent(classBy(code).id, nick);
    if (!isPin(pin)) throw new Refused(400, PIN_RULE, { reason: 'pin' });
    if (!s.pin) throw new Refused(409, 'Tu profe restableció tu PIN. Pídele el código temporal para poner uno nuevo.', { reason: 'restablecer' });
    const wait = attempt(s);
    // Si mientras tanto el profesor lo restableció o lo borró, el PIN viejo ya no entra.
    if (await checkPin(pin, s.pin, pepper) && run('UPDATE students SET fails = 0, wait_until = 0, seen_at = ? WHERE id = ? AND pin = ?', now(), s.id, s.pin)) return startSession({ kind: 'student', id: s.id });
    throw new Refused(401, 'Ese no es tu PIN.', { wait, reason: 'pin' });
  }
  async function renew(code: unknown, nick: unknown, temporary: unknown, rawPin: unknown) {
    const s = findStudent(classBy(code).id, nick);
    const pin = goodPin(rawPin);
    const wait = attempt(s);
    const key = resetKey(s.id, readCode(temporary) ?? '', pepper);
    const hash = await hashPin(pin, pepper);
    // Se gasta al usarlo: la segunda vez ya no coincide.
    if (run('UPDATE students SET pin = ?, reset = NULL, reset_until = NULL, fails = 0, wait_until = 0, seen_at = ? WHERE id = ? AND reset = ? AND reset_until > ?', hash, now(), s.id, key, now())) return startSession({ kind: 'student', id: s.id });
    throw new Refused(401, 'Ese código temporal no sirve o ya venció. Pídele otro a tu profe.', { wait, reason: 'temporal' });
  }

  // ── Avance ──
  const json = (s: unknown) => (typeof s === 'string' ? JSON.parse(s) : undefined);
  const workOf = (student: number) => all('SELECT * FROM work WHERE student_id = ? ORDER BY updated_at', student)
    .map((w) => ({ lesson: w.lesson, done: w.done_at !== null, doneAt: w.done_at, updatedAt: w.updated_at, bench: json(w.bench), code: w.code ?? undefined, found: json(w.found) }));
  /** Guarda lo que venga de una lección; lo que no venga se queda como estaba. Nulo lo quita. Una lección terminada no se destermina. */
  function saveWork(student: number, lesson: string, raw: unknown) {
    if (!LESSONS.has(lesson)) throw new Refused(404, 'Esa lección no existe.');
    const w = (raw && typeof raw === 'object' ? raw : {}) as { done?: unknown; bench?: { parts?: unknown; wires?: unknown } | null; code?: unknown; found?: unknown };
    const bad = () => new Refused(400, 'Ese avance no se pudo leer.');
    const keep = (v: unknown, ok: boolean, most: number) => {
      if (v === undefined || v === null) return v;
      const text = typeof v === 'string' ? v : JSON.stringify(v);
      if (!ok || text.length > most) throw bad();
      return text;
    };
    const next = {
      bench: keep(w.bench, Array.isArray(w.bench?.parts) && Array.isArray(w.bench?.wires), MAX.bench),
      code: keep(w.code, typeof w.code === 'string', MAX.code),
      found: keep(w.found, Array.isArray(w.found) && w.found.length <= MAX.found && w.found.every((f) => typeof f === 'string' && f.length < 20), 2000),
    };
    if (w.done !== undefined && typeof w.done !== 'boolean') throw bad();
    whole(() => {
      run('INSERT INTO work (student_id, lesson, updated_at) VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET updated_at = excluded.updated_at', student, lesson, now());
      for (const [column, v] of Object.entries(next)) if (v !== undefined) run(`UPDATE work SET ${column} = ? WHERE student_id = ? AND lesson = ?`, v, student, lesson);
      if (w.done) run('UPDATE work SET done_at = coalesce(done_at, ?) WHERE student_id = ? AND lesson = ?', now(), student, lesson);
      run('UPDATE students SET seen_at = ? WHERE id = ?', now(), student);
    });
  }
  function me({ kind, id }: Who) {
    if (kind === 'teacher') return { kind, ...one('SELECT name, email FROM teachers WHERE id = ?', id) };
    return { kind, ...one('SELECT s.nick, c.name AS class, c.code FROM students s JOIN classes c ON c.id = s.class_id WHERE s.id = ?', id) };
  }

  // ── Profesor ── Cada consulta lleva su `teacher_id`: lo de otro profesor es como si no existiera.
  const gone = (what: string) => new Refused(404, `No encontramos ${what}.`);
  const ownClass = (teacher: number, id: number) => {
    const c = one<{ id: number; name: string; code: string; open: number; created_at: number }>('SELECT * FROM classes WHERE id = ? AND teacher_id = ?', id, teacher);
    if (!c) throw gone('esa clase');
    return c;
  };
  const ownStudent = (teacher: number, id: number) => {
    const s = one<Student & { class_id: number; seen_at: number; created_at: number }>('SELECT s.* FROM students s JOIN classes c ON c.id = s.class_id WHERE s.id = ? AND c.teacher_id = ?', id, teacher);
    if (!s) throw gone('a ese estudiante');
    return s;
  };
  const className = (raw: unknown) => {
    const name = tidy(raw);
    if (!name || name.length > 40) throw new Refused(400, 'El nombre de la clase debe tener entre 1 y 40 letras.', { reason: 'nombre' });
    return name;
  };
  /** Un código que nadie tenga. Con 887 millones posibles, repetir ya es raro. */
  const freeCode = () => { for (;;) { const code = newCode(); if (!one('SELECT 1 FROM classes WHERE code = ?', code)) return code; } };

  /** El profesor que ya comprobó Google. Se crea la primera vez; se reconoce por su cuenta, no por su correo. */
  const teacherFor = ({ sub, email, name }: Person) => one<{ id: number }>('INSERT INTO teachers (google, email, name, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (google) DO UPDATE SET email = excluded.email, name = excluded.name RETURNING id', sub, email, tidy(name).slice(0, 60), now())!.id;
  const classes = (teacher: number) => all(`SELECT c.id, c.name, c.code, c.open, c.created_at AS createdAt,
      (SELECT count(*) FROM students s WHERE s.class_id = c.id) AS students,
      (SELECT count(*) FROM work w JOIN students s ON s.id = w.student_id WHERE s.class_id = c.id AND w.done_at IS NOT NULL) AS done
    FROM classes c WHERE teacher_id = ? ORDER BY c.created_at DESC, c.id DESC`, teacher).map((c) => ({ ...c, open: !!c.open }));
  function createClass(teacher: number, rawName: unknown) {
    const name = className(rawName);
    if (one<{ n: number }>('SELECT count(*) n FROM classes WHERE teacher_id = ?', teacher)!.n >= MAX.classes) throw new Refused(403, `Puedes tener hasta ${MAX.classes} clases. Borra alguna que ya no uses.`);
    return one('INSERT INTO classes (teacher_id, name, code, created_at) VALUES (?, ?, ?, ?) RETURNING id, name, code', teacher, name, freeCode(), now())!;
  }
  function classDetail(teacher: number, id: number) {
    const c = ownClass(teacher, id);
    const students = all('SELECT id, nick, seen_at AS seenAt, pin IS NULL AS reset FROM students WHERE class_id = ? ORDER BY nick_key', id);
    const work = all('SELECT w.student_id, w.lesson, w.done_at FROM work w JOIN students s ON s.id = w.student_id WHERE s.class_id = ? ORDER BY w.lesson', id);
    return {
      id: c.id, name: c.name, code: c.code, open: !!c.open,
      students: students.map((s) => {
        const own = work.filter((w) => w.student_id === s.id);
        return { ...s, reset: !!s.reset, done: own.filter((w) => w.done_at !== null).map((w) => w.lesson), started: own.filter((w) => w.done_at === null).map((w) => w.lesson) };
      }),
    };
  }
  function editClass(teacher: number, id: number, raw: { name?: unknown; open?: unknown; code?: unknown }) {
    ownClass(teacher, id);
    const name = raw.name === undefined ? undefined : className(raw.name);
    if (name) run('UPDATE classes SET name = ? WHERE id = ?', name, id);
    if (typeof raw.open === 'boolean') run('UPDATE classes SET open = ? WHERE id = ?', Number(raw.open), id);
    // El código viejo deja de servir; quien ya entró sigue dentro.
    if (raw.code === 'nuevo') run('UPDATE classes SET code = ? WHERE id = ?', freeCode(), id);
    const c = ownClass(teacher, id);
    return { id: c.id, name: c.name, code: c.code, open: !!c.open };
  }
  /** Borra la clase con sus estudiantes y su avance. No se puede deshacer: hay que escribir su nombre. */
  function removeClass(teacher: number, id: number, typed: unknown) {
    if (tidy(typed) !== ownClass(teacher, id).name) throw new Refused(400, 'Escribe el nombre de la clase tal como aparece.', { reason: 'nombre' });
    run('DELETE FROM classes WHERE id = ?', id);
    scrub(db);
  }
  function studentDetail(teacher: number, id: number) {
    const s = ownStudent(teacher, id);
    return { id: s.id, nick: s.nick, classId: s.class_id, joinedAt: s.created_at, seenAt: s.seen_at, reset: !s.pin, work: workOf(id) };
  }
  /** El PIN viejo deja de servir ya y se cierran sus sesiones. El código se muestra esta vez y no se guarda. */
  function resetPin(teacher: number, id: number) {
    ownStudent(teacher, id);
    const code = newCode();
    whole(() => {
      run('UPDATE students SET pin = NULL, reset = ?, reset_until = ?, fails = 0, wait_until = 0 WHERE id = ?', resetKey(id, code, pepper), now() + RESET_FOR, id);
      run('DELETE FROM sessions WHERE student_id = ?', id);
    });
    return { code, until: now() + RESET_FOR };
  }
  function removeStudent(teacher: number, id: number) {
    ownStudent(teacher, id);
    run('DELETE FROM students WHERE id = ?', id);
    scrub(db);
  }

  return { startSession, whoIs, endSession, sweep, findClass, join, enter, renew, workOf, saveWork, me, teacherFor, classes, createClass, classDetail, editClass, removeClass, studentDetail, resetPin, removeStudent };
}
export type Store = ReturnType<typeof createStore>;
