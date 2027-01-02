import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ROUTES, type Tries } from '@learn-micro/lessons';
import { ask, type Assigned, type Delivery, type Fail } from '../lib/account';
import { lessonId } from '../cards';

export type ClassCard = { id: number; name: string; code: string; seats: number | null; open: boolean; students: number; stuck: number; toReview: number; assigned: Assigned[] };
export type Pupil = { id: number; nick: string; seenAt: number; reset: boolean; work: { lesson: string; done: boolean; tries?: Tries }[] };
export type ClassDetail = Pick<ClassCard, 'id' | 'name' | 'code' | 'seats' | 'open' | 'assigned' | 'toReview'> & { students: Pupil[] };
export type DeliveryState = Delivery['state'];
export type DeliveryRow = { student: number; nick: string; lesson: string; sentAt: number; tries: number; state: DeliveryState };

/** Pide algo al servidor. Si la sesión del profesor se cerró, vuelve a la entrada. */
type Call = <T = unknown>(method: string, path: string, body?: unknown) => Promise<{ data: T; fail?: undefined } | { data?: undefined; fail: Fail }>;
export const Teacher = createContext<{ call: Call }>({ call: ask as Call });
export const useCall = () => useContext(Teacher).call;
/** Trae algo y lo vuelve a traer cuando cambia `path`. `every`: cada cuántos segundos se actualiza, mientras se esté mirando. */
export function useLoad<T>(path: string, every = 0) {
  const call = useCall();
  const [state, set] = useState<{ path: string; data?: T; fail?: Fail }>({ path });
  const now = useRef(path);
  now.current = path;
  const load = useCallback(async () => {
    const r = await call<T>('GET', path);
    // Un fallo al actualizar no borra lo que ya se ve.
    if (now.current === path) set((s) => (r.fail ? { path, data: s.path === path ? s.data : undefined, fail: r.fail } : { path, data: r.data }));
  }, [call, path]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!every) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, every * 1000);
    return () => clearInterval(t);
  }, [every, load]);
  const mine = state.path === path;
  return { data: mine ? state.data : undefined, fail: mine ? state.fail : undefined, load, set: (data: T) => set({ path, data }) };
}

/** `uno-02` → la ruta, el número y el título. */
export const LESSON_INFO = Object.fromEntries(ROUTES.flatMap((route) => route.lessons.map((l, i) => [lessonId(route, i), { ...l, route, number: String(i + 1).padStart(2, '0') }])));
export const lessonName = (id: string) => `${LESSON_INFO[id]?.number ?? ''} ${LESSON_INFO[id]?.title ?? id}`;

const day = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const daysAgo = (ms: number) => Math.round((day(Date.now()) - day(ms)) / 86_400_000);
export const ago = (ms: number) => { const n = daysAgo(ms); return n <= 0 ? 'Hoy' : n === 1 ? 'Ayer' : n < 30 ? `Hace ${n} días` : new Date(ms).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }); };
export const people = (n: number) => (n === 1 ? '1 estudiante' : `${n} estudiantes`);
export const times = (n: number) => (n === 1 ? '1 intento' : `${n} intentos`);
/** «Estudiante 2» va antes que «Estudiante 10». */
export const byNick = (a: { nick: string }, b: { nick: string }) => a.nick.localeCompare(b.nick, 'es', { numeric: true, sensitivity: 'base' });
export const joinUrl = (code: string) => `${location.origin}/#/clase/${code}`;
