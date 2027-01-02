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
  for (let v = at; v < STEPS.length; v++) db.exec(`BEGIN; ${STEPS[v]} PRAGMA user_version = ${v + 1}; COMMIT;`);
  return db;
}
/** Tras borrar: que tampoco quede en el diario de SQLite. */
export const scrub = (db: DatabaseSync) => db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
