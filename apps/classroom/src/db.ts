import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Cada paso lleva la base de una versión a la siguiente. Los que ya se publicaron no se cambian: se añade otro. */
const STEPS = [`
  CREATE TABLE teachers (
    id INTEGER PRIMARY KEY, google TEXT NOT NULL UNIQUE, email TEXT NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE classes (
    id INTEGER PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES teachers ON DELETE CASCADE,
    name TEXT NOT NULL, code TEXT NOT NULL UNIQUE, seats INTEGER, open INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX classes_teacher ON classes (teacher_id);
  CREATE TABLE students (
    id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes ON DELETE CASCADE,
    nick TEXT NOT NULL, nick_key TEXT NOT NULL,
    pin TEXT, fails INTEGER NOT NULL DEFAULT 0, wait_until INTEGER NOT NULL DEFAULT 0,
    reset TEXT, reset_until INTEGER, note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL, seen_at INTEGER NOT NULL,
    UNIQUE (class_id, nick_key)
  ) STRICT;
  CREATE TABLE sessions (
    token TEXT PRIMARY KEY, until INTEGER NOT NULL,
    teacher_id INTEGER REFERENCES teachers ON DELETE CASCADE, student_id INTEGER REFERENCES students ON DELETE CASCADE,
    CHECK ((teacher_id IS NULL) <> (student_id IS NULL))
  ) STRICT, WITHOUT ROWID;
  CREATE INDEX sessions_teacher ON sessions (teacher_id);
  CREATE INDEX sessions_student ON sessions (student_id);
  CREATE TABLE work (
    student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, lesson TEXT NOT NULL,
    done_at INTEGER, bench TEXT, code TEXT, found TEXT, tries TEXT, updated_at INTEGER NOT NULL,
    PRIMARY KEY (student_id, lesson)
  ) STRICT, WITHOUT ROWID;
  CREATE TABLE assigned (
    class_id INTEGER NOT NULL REFERENCES classes ON DELETE CASCADE, lesson TEXT NOT NULL, due TEXT, created_at INTEGER NOT NULL,
    PRIMARY KEY (class_id, lesson)
  ) STRICT, WITHOUT ROWID;
  -- El circuito y el código, como estaban al entregar: después puede seguir probando.
  CREATE TABLE deliveries (
    student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, lesson TEXT NOT NULL,
    sent_at INTEGER NOT NULL, bench TEXT, code TEXT, tries INTEGER NOT NULL,
    state TEXT NOT NULL CHECK (state IN ('por-revisar', 'revisada', 'cambio')), comment TEXT NOT NULL DEFAULT '', reviewed_at INTEGER,
    PRIMARY KEY (student_id, lesson)
  ) STRICT, WITHOUT ROWID;
`];

export function openDb(path: string) {
  const db = new DatabaseSync(path);
  // `secure_delete`: lo que un profesor borra se sobrescribe, no queda en el archivo.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 3000;');
  const { user_version: at } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  if (at > STEPS.length) throw new Error(`la base es de una versión más nueva (${at})`);
  // Antes de cambiar su forma, una copia de como estaba. Si no se puede hacer, mejor no seguir.
  if (at && at < STEPS.length) copy(db, `antes-de-v${STEPS.length}`);
  for (let v = at; v < STEPS.length; v++) db.exec(`BEGIN; ${STEPS[v]} PRAGMA user_version = ${v + 1}; COMMIT;`);
  return db;
}

// ── Copias: en la carpeta `copias`, junto a la base. Sirven si la base se daña, no si se pierde el disco. ──
const KEEP = 6;
const folder = (db: DatabaseSync) => { const path = db.location(); return path && join(dirname(path), 'copias'); };
function copy(db: DatabaseSync, name: string) {
  const dir = folder(db);
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  // Con otro nombre hasta que esté entera: una a medias no debe pasar por buena.
  const draft = join(dir, 'a-medias');
  rmSync(draft, { force: true });
  db.prepare('VACUUM INTO ?').run(draft);
  renameSync(draft, join(dir, `${name}.db`));
  for (const old of readdirSync(dir).filter((f) => /^\d/.test(f)).sort().slice(0, -KEEP)) rmSync(join(dir, old));
}
const today = (now: number) => new Date(now).toISOString().slice(0, 10);
/** La copia de hoy, si falta. Un fallo aquí se anota, pero no detiene el servicio. */
export function copyDaily(db: DatabaseSync, now = Date.now()) {
  const dir = folder(db);
  if (!dir || existsSync(join(dir, `${today(now)}.db`))) return;
  try { copy(db, today(now)); } catch (e) { console.error('No se pudo hacer la copia de hoy.', e); }
}
/** Tras borrar: que tampoco quede en el diario de SQLite ni en las copias. */
export function scrub(db: DatabaseSync, now = Date.now()) {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  const dir = folder(db);
  if (dir) rmSync(dir, { recursive: true, force: true });
  copyDaily(db, now);
}
