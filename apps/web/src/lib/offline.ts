import { useEffect, useState } from 'react';

/** `null`: este navegador no lo permite, o no se pudo. */
type Ready = 'guardando' | 'listo' | null;
let state: Ready = null;
const listeners = new Set<() => void>();
const set = (next: Ready) => { state = next; listeners.forEach((f) => f()); };

/** Guarda la página en el navegador para la próxima vez. No estorba a la primera carga. */
export function saveForOffline() {
  // En un sitio sin https, o con los datos bloqueados, no existe.
  const sw = navigator.serviceWorker;
  if (!sw || import.meta.env.DEV) return;
  const start = () => {
    set('guardando');
    sw.register('/sw.js').then(() => sw.ready).then(() => set('listo'), () => set(null));
  };
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
}
/** El ESP32 pesa más: se guarda al abrir una de sus lecciones. */
export function saveEsp32() {
  const { serviceWorker: sw, connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (!sw || import.meta.env.DEV || connection?.saveData) return;
  sw.ready.then((r) => r.active?.postMessage('esp32')).catch(() => {});
}
export function useOffline() {
  const [, again] = useState(0);
  useEffect(() => { const f = () => again((n) => n + 1); listeners.add(f); return () => { listeners.delete(f); }; }, []);
  return state;
}
