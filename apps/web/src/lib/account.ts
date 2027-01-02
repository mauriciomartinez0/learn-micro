import { createContext, useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import { empty, loadProgress, readProgress, saveProgress, type Progress } from './progress';

/** ¿Esta página tiene servidor de cuentas? Se decide al compilar: ver vite.config.ts. */
export const AULA = document.documentElement.dataset.aula === '1';

export type Me = { id: number; nick: string; class: string; code: string };
/** `status` 0: no hubo conexión. `wait`: segundos antes de volver a intentar. */
export type Fail = { status: number; error: string; reason?: string; wait?: number };
type Work = { lesson: string; done: boolean; bench?: unknown; code?: string; found?: unknown; tries?: unknown };
/** Lo que el profesor asignó, y lo que el estudiante entregó con su respuesta. */
export type Assigned = { lesson: string; due: string | null };
export type Delivery = { lesson: string; sentAt: number; state: 'por-revisar' | 'revisada' | 'cambio'; comment: string };
type Tasks = { assigned: Assigned[]; deliveries: Delivery[] };
const NO_TASKS: Tasks = { assigned: [], deliveries: [] };
type Student = Me & Tasks & { kind: 'student'; work: Work[] };

/** Un código se lee mejor en dos partes: K7M4-P2. */
export const showCode = (code: string) => (/^[a-z\d]{6}$/i.test(code) ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

/** Una fecha sin hora, como `2027-02-01`: 1 feb. */
export const dueText = (due: string) => new Date(`${due}T12:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' });

export async function ask<T>(method: string, path: string, body?: unknown): Promise<{ data: T; fail?: undefined } | { fail: Fail }> {
  const text = method === 'GET' ? undefined : JSON.stringify(body ?? {});
  try {
    // `keepalive`: que lo último se guarde aunque se cierre la pestaña. Los navegadores lo permiten hasta 64 kB.
    const res = await fetch(`/api/aula/${path}`, { method, body: text, headers: text ? { 'content-type': 'application/json' } : undefined, keepalive: !!text && text.length < 30_000, signal: AbortSignal.timeout(30_000) });
    const data = await res.json();
    return res.ok ? { data } : { fail: { error: 'Algo falló de nuestro lado. Prueba otra vez en un momento.', ...data, status: res.status } };
  } catch { return { fail: { status: 0, error: 'No pudimos conectar. Revisa tu internet y prueba otra vez.' } }; }
}

// ── Lo de cada lección, por separado: así se guarda y así se junta ──
const PARTS = ['benches', 'code', 'found', 'tries'] as const;
const has = (p: Progress, id: string) => p.done.includes(id) || PARTS.some((k) => p[k]?.[id] !== undefined);
const lessonsOf = (...ps: Progress[]) => [...new Set(ps.flatMap((p) => [...p.done, ...PARTS.flatMap((k) => Object.keys(p[k] ?? {}))]))];
/** Las lecciones que cambiaron de un momento a otro. */
const changed = (a: Progress, b: Progress) => lessonsOf(a, b).filter((id) => a.done.includes(id) !== b.done.includes(id) || PARTS.some((k) => a[k]?.[id] !== b[k]?.[id]));
/** `to`, con esas lecciones como están en `from`. Lo terminado no se destermina. */
function carry(to: Progress, from: Progress, lessons: string[]): Progress {
  const next = { ...to, done: [...new Set([...to.done, ...lessons.filter((id) => from.done.includes(id))])] };
  for (const k of PARTS) {
    const all: Record<string, unknown> = { ...to[k] };
    for (const id of lessons) { const v = from[k]?.[id]; if (v === undefined) delete all[id]; else all[id] = v; }
    (next as Record<string, unknown>)[k] = all;
  }
  return next;
}
/** Lo de este navegador que a la cuenta le falta, o que aquí está terminado y allá no. */
const loose = (own: Progress, theirs: Progress) => lessonsOf(own).filter((id) => (has(theirs, id) ? own.done.includes(id) && !theirs.done.includes(id) : own.done.includes(id) || id in own.code || !!own.found[id]?.length || !!own.benches[id]?.parts.length || !!own.benches[id]?.wires.length));
/** El avance que mandó el servidor, revisado igual que un archivo importado. */
export function fromWork(work: Work[]): Progress {
  const raw: Record<string, unknown> & { done: string[] } = { version: 1, done: work.filter((w) => w.done).map((w) => w.lesson), last: work.at(-1)?.lesson };
  const pick = (k: keyof Work) => Object.fromEntries(work.filter((w) => w[k] !== undefined).map((w) => [w.lesson, w[k]]));
  return readProgress({ ...raw, benches: pick('bench'), code: pick('code'), found: pick('found'), tries: pick('tries') })?.progress ?? empty();
}
const put = (me: Me, p: Progress, id: string) => ask('PUT', `avance/${id}`, { me: me.id, done: p.done.includes(id), bench: p.benches[id] ?? null, code: p.code[id] ?? null, found: p.found[id] ?? null, tries: p.tries?.[id] ?? null });

// ── Lo que recuerda este navegador ──
/** La copia de una cuenta. `pending`: lecciones que el servidor aún no tiene. */
type Kept = { me: Me; progress: Progress; pending: string[] };
/**
 * `now`: quién está dentro. `kept`: su copia, y la de quien salió sin poder guardar: no se pierde y se sube cuando vuelva a entrar.
 * `last`: a quién se le cerró la sesión sin que saliera. `leaving`: salió sin conexión y falta avisarle al servidor.
 * `answered`: qué avance suelto dijo cada quien que es suyo o no, para no volver a preguntar.
 */
type Box = { now: number | null; kept: Record<string, Kept>; last?: Me; leaving?: number; answered: Record<string, string> };
const KEY = 'learn-micro:clase';
const isMe = (m: Me) => Number.isInteger(m?.id) && [m.nick, m.class, m.code].every((t) => typeof t === 'string');
function readBox(): Box {
  const box: Box = { now: null, kept: {}, answered: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Box>;
    for (const k of Object.values(raw.kept ?? {})) {
      const progress = isMe(k.me) && readProgress(k.progress)?.progress;
      if (progress) box.kept[k.me.id] = { me: k.me, progress, pending: Array.isArray(k.pending) ? k.pending.filter((id) => has(progress, id)) : [] };
    }
    if (raw.now && box.kept[raw.now]) box.now = raw.now;
    if (raw.last && isMe(raw.last)) box.last = raw.last;
    if (Number.isInteger(raw.leaving)) box.leaving = raw.leaving;
    box.answered = { ...raw.answered };
  } catch { /* dañado o sin almacenamiento: como si nadie hubiera entrado */ }
  return box;
}
const editBox = (change: (b: Box) => void) => { const b = readBox(); change(b); try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* sin almacenamiento */ } };

/** Termina la salida de alguien: guarda lo que falte y cierra su sesión. Sin conexión, se vuelve a intentar al abrir la página. */
async function goodbye(id: number) {
  const k = readBox().kept[id];
  const sent = k ? await Promise.all(k.pending.map((lesson) => put(k.me, k.progress, lesson))) : [];
  if (sent.some((r) => r.fail && r.fail.status !== 401)) return;
  if (k && sent.every((r) => !r.fail)) editBox((b) => { if (b.now !== id) delete b.kept[id]; });
  if (!(await ask('POST', 'salir', { me: id })).fail) editBox((b) => { if (b.leaving === id) delete b.leaving; });
}

export type Saving = 'guardado' | 'guardando' | 'sin-guardar' | 'cerrada';
/**
 * El avance: el de la cuenta de quien entró a una clase, o el de este navegador. Son dos cosas aparte: entrar no toca el del navegador.
 * Con cuenta, cada cambio queda aquí enseguida y se manda al servidor al segundo, lección por lección.
 */
export function useAccount() {
  const [s, set] = useState(() => { const b = AULA ? readBox() : null; return { own: loadProgress(), kept: b?.now ? b.kept[b.now] : null, last: b?.last, tasks: NO_TASKS }; });
  const [saving, setSaving] = useState<Saving>('guardado');
  const live = useRef(s);
  live.current = s;
  const { own, kept, last, tasks } = s;

  const setProgress = useCallback((next: SetStateAction<Progress>) => set((s) => {
    const before = s.kept?.progress ?? s.own;
    const p = typeof next === 'function' ? next(before) : next;
    if (p === before) return s;
    return s.kept ? { ...s, kept: { ...s.kept, progress: p, pending: [...new Set([...s.kept.pending, ...changed(before, p)])] } } : { ...s, own: p };
  }), []);
  useEffect(() => { saveProgress(own); }, [own]);
  useEffect(() => {
    if (AULA) editBox((b) => {
      for (const k of Object.values(b.kept)) if (k.me.id !== kept?.me.id && !k.pending.length && b.leaving !== k.me.id) delete b.kept[k.me.id];
      if (kept) b.kept[kept.me.id] = kept;
      b.now = kept?.me.id ?? null;
      b.last = last;
    });
  }, [kept, last]);

  /** Entra, o llega lo último de su cuenta. Lo que aquí faltaba por guardar se conserva. */
  const adopt = useCallback(({ id, nick, class: name, code, work, assigned, deliveries }: Student) => {
    const theirs = fromWork(work);
    const mine = live.current.kept?.me.id === id ? live.current.kept : readBox().kept[id];
    const pending = mine?.pending ?? [];
    set((s) => ({ ...s, last: undefined, tasks: { assigned, deliveries }, kept: { me: { id, nick, class: name, code }, progress: { ...(mine ? carry(theirs, mine.progress, pending) : theirs), last: mine?.progress.last ?? theirs.last }, pending } }));
    setSaving('guardado');
    return theirs;
  }, []);
  /** El servidor ya no reconoce la sesión. Si no falta nada por guardar, la copia se va: el computador puede ser de varios. */
  const closed = useCallback(() => {
    setSaving('cerrada');
    set((s) => (s.kept && !s.kept.pending.length ? { ...s, kept: null, last: s.kept.me, tasks: NO_TASKS } : s));
  }, []);

  const busy = useRef(false);
  const save = useCallback(async () => {
    const k = live.current.kept;
    if (!k?.pending.length || busy.current) return;
    busy.current = true;
    setSaving('guardando');
    const sent = await Promise.all(k.pending.map(async (id) => ({ id, fail: (await put(k.me, k.progress, id)).fail })));
    busy.current = false;
    if (live.current.kept?.me.id !== k.me.id) return;
    const ok = sent.filter((r) => !r.fail).map((r) => r.id);
    // Lo que cambió mientras se mandaba sigue pendiente.
    set((s) => { if (s.kept?.me.id !== k.me.id) return s; const again = changed(k.progress, s.kept.progress); return { ...s, kept: { ...s.kept, pending: s.kept.pending.filter((id) => !ok.includes(id) || again.includes(id)) } }; });
    setSaving(sent.some((r) => r.fail?.status === 401) ? 'cerrada' : ok.length < sent.length ? 'sin-guardar' : 'guardado');
  }, []);
  useEffect(() => {
    if (!kept?.pending.length || saving === 'cerrada') return;
    const t = setTimeout(save, saving === 'sin-guardar' ? 5000 : 1000);
    return () => clearTimeout(t);
  }, [kept, saving, save]);

  useEffect(() => {
    if (!AULA) return;
    const { leaving } = readBox();
    if (leaving) goodbye(leaving);
    const id = live.current.kept?.me.id;
    if (id) ask<Student>('GET', 'yo').then(({ data, fail }: { data?: Student; fail?: Fail }) => {
      if (live.current.kept?.me.id !== id) return;
      if (data?.id === id && data.kind === 'student') adopt(data); else if (data || fail?.status === 401) closed();
    });
    const back = () => { save(); const { leaving } = readBox(); if (leaving) goodbye(leaving); };
    const hide = () => { if (document.visibilityState === 'hidden') save(); };
    // En otra pestaña entró o salió alguien: esta se pone al día.
    const other = (e: StorageEvent) => { if (e.key === KEY && readBox().now !== (live.current.kept?.me.id ?? null)) location.reload(); };
    addEventListener('online', back); document.addEventListener('visibilitychange', hide); addEventListener('storage', other);
    return () => { removeEventListener('online', back); document.removeEventListener('visibilitychange', hide); removeEventListener('storage', other); };
  }, [adopt, closed, save]);

  /** Devuelve por qué no pudo entrar, o las lecciones sueltas de este navegador por las que hay que preguntar. */
  const enter = async (path: 'unirme' | 'entrar' | 'renovar', body: object): Promise<{ fail: Fail } | { ask: string[] }> => {
    const { data, fail } = await ask<Student>('POST', path, body) as { data?: Student; fail?: Fail };
    if (!data) return { fail: fail! };
    const ids = loose(live.current.own, adopt(data));
    return { ask: readBox().answered[data.id] === ids.join() ? [] : ids };
  };
  /** «¿Este avance es tuyo?» El del navegador se queda donde está: se copia. */
  const answer = (ids: string[], mine: boolean) => {
    const id = live.current.kept?.me.id;
    editBox((b) => { if (id) b.answered[id] = ids.join(); });
    if (mine) setProgress((p) => carry(p, live.current.own, ids));
  };
  /** Entrega una lección terminada, tal como está ahora. Devuelve por qué no se pudo. */
  const deliver = async (lesson: string): Promise<Fail | undefined> => {
    const k = live.current.kept;
    if (!k) return;
    // El servidor copia lo que tiene guardado: primero, lo último.
    const { fail } = k.pending.includes(lesson) ? await put(k.me, k.progress, lesson) : {};
    const sent = fail ? { fail } : await ask('PUT', `entregas/${lesson}`, { me: k.me.id });
    if (sent.fail) return sent.fail;
    set((s) => (s.kept?.me.id !== k.me.id ? s : { ...s, tasks: { ...s.tasks, deliveries: [...s.tasks.deliveries.filter((d) => d.lesson !== lesson), { lesson, sentAt: Date.now(), state: 'por-revisar', comment: '' }] } }));
  };
  /** Sale ya; lo que falte por guardar se manda por detrás. */
  const leave = () => {
    const k = live.current.kept;
    if (!k) { set((s) => ({ ...s, last: undefined })); return; }
    editBox((b) => { b.leaving = k.me.id; b.kept[k.me.id] = k; });
    set((s) => ({ ...s, kept: null, last: undefined, tasks: NO_TASKS }));
    setSaving('guardado');
    // Después de que se anote que ya no hay nadie dentro.
    setTimeout(() => goodbye(k.me.id));
  };
  return { progress: kept?.progress ?? own, own, setProgress, me: kept?.me ?? null, last, saving, ...tasks, deliver, enter, answer, leave };
}
export type AccountState = ReturnType<typeof useAccount>;
/** Nulo si la página no tiene cuentas. */
export const Account = createContext<AccountState | null>(null);
