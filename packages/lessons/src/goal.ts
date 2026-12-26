import { FIRST_CONTROL, glow, type Analysis, type Controls, type Point } from '@learn-micro/core-circuit';

/** Qué tiene que verse en el circuito, con el programa corriendo, para dar la lección por terminada. */
export type Goal = 'blink' | 'button' | 'knob' | 'distance' | 'servo';
export type GoalText = {
  /** El circuito está listo y falta ejecutar. */
  ready: string;
  /** Lo que falta ver o hacer mientras corre. */
  title: string; body: string;
  /** Pide usar una pieza: se dice sin esperar a que se toque Comprobar. */
  hands: boolean;
};
export const GOALS: Record<Goal, GoalText> = {
  blink: { ready: 'Ahora toca Ejecutar y mira cómo parpadea el LED.', title: 'Mira el LED un momento', body: 'Espera a que encienda y se apague, y vuelve a comprobar.', hands: false },
  button: { ready: 'Ahora toca Ejecutar y pulsa el botón del protoboard.', title: 'Pulsa el botón', body: 'Mantenlo pulsado y el LED enciende. Suéltalo y se apaga.', hands: true },
  knob: { ready: 'Ahora toca Ejecutar y gira la perilla.', title: 'Gira la perilla', body: 'Llévala de un tope al otro: el LED pasa de apagado a todo su brillo.', hands: true },
  distance: { ready: 'Ahora toca Ejecutar y cambia la distancia del objeto.', title: 'Mueve el objeto', body: 'Toca el sensor y mueve la barra. El monitor serial debe mostrar la misma distancia.', hands: true },
  servo: { ready: 'Ahora toca Ejecutar y mira cómo gira el servo.', title: 'Mira el servo un momento', body: 'Espera a que llegue a 180 grados y vuelva a 0, y comprueba otra vez.', hands: false },
};

/** Lo que se ve en este momento. */
export type Now = { led: number; pressed: boolean; cm: number; read: number | null; angle: number };
type Live = { controls: Controls; angles: Record<string, number>; /** Última línea del monitor serial. */ line?: string; /** Qué parte del tiempo está en alto un pin. */ power: (source: Point) => number };
export function observe({ paths, used }: Pick<Analysis, 'paths' | 'used'>, { controls, angles, line, power }: Live): Now {
  const number = line?.match(/\d+(?:[.,]\d+)?/g)?.at(-1);
  return {
    led: used.led ? glow(paths, used.led, controls, power) : 0,
    pressed: !!used.button && !!controls[used.button],
    cm: (used.sonar && controls[used.sonar]) || FIRST_CONTROL.sonar!,
    read: number === undefined ? null : Number(number.replace(',', '.')),
    angle: used.servo ? angles[used.servo] ?? 0 : 0,
  };
}

/** Cuánto se ha visto ya del objetivo. `mark` recuerda el primer extremo, o la distancia que había al empezar. */
export type Seen = { stage: number; mark?: number };
export const UNSEEN: Seen = { stage: 0 };
const LAST: Record<Goal, number> = { blink: 2, button: 3, knob: 2, distance: 2, servo: 2 };
export const reached = (goal: Goal, seen: Seen) => seen.stage >= LAST[goal];

/** Avanza si lo que se ve ahora es lo que seguía. Si no, devuelve lo mismo. */
export function watch(goal: Goal, seen: Seen, now: Now): Seen {
  const { stage, mark } = seen;
  if (reached(goal, seen)) return seen;
  const next = (ok: boolean, m?: number): Seen => (ok ? { stage: stage + 1, mark: m } : seen);
  switch (goal) {
    case 'blink': return next(stage ? !now.led : now.led > 0);
    case 'button': return next([now.pressed, now.led > 0, !now.pressed && !now.led][stage]);
    case 'knob': {
      const end = now.led <= 0.1 ? 0 : now.led >= 0.9 ? 1 : null;
      return next(end !== null && end !== mark, end ?? undefined);
    }
    case 'distance': return next(mark === undefined || (now.read !== null && Math.abs(now.read - now.cm) <= 1 + now.cm * 0.02 && Math.abs(now.cm - mark) >= 5), now.cm);
    case 'servo': return next(stage ? now.angle <= 10 : now.angle >= 170);
  }
}
