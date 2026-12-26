import { FIRST_CONTROL, glow, type Analysis, type LedColor, type Controls, type Point } from '@learn-micro/core-circuit';

/** Qué tiene que verse en el circuito, con el programa corriendo, para dar la lección por terminada. */
export type Goal = 'lamp' | 'blink' | 'lights' | 'button' | 'knob' | 'distance' | 'servo';
export type GoalText = {
  /** El circuito está listo y falta ejecutar. */
  ready: string;
  /** Lo que falta ver o hacer mientras corre. */
  title: string; body: string;
  /** Pide usar una pieza: se dice sin esperar a que se toque Comprobar. */
  hands: boolean;
};
export const GOALS: Record<Goal, GoalText> = {
  lamp: { ready: 'Ahora toca Ejecutar y mira el LED «L».', title: 'Mira el LED «L» un momento', body: 'Espera a que encienda y se apague, y vuelve a comprobar.', hands: false },
  blink: { ready: 'Ahora toca Ejecutar y mira cómo parpadea el LED.', title: 'Mira el LED un momento', body: 'Espera a que encienda y se apague, y vuelve a comprobar.', hands: false },
  lights: { ready: 'Ahora toca Ejecutar y mira el orden de las luces.', title: 'Mira el semáforo un momento', body: 'Debe pasar por rojo, verde y amarillo, uno a la vez. Luego vuelve a comprobar.', hands: false },
  button: { ready: 'Ahora toca Ejecutar y pulsa el botón del protoboard.', title: 'Pulsa el botón', body: 'Mantenlo pulsado y el LED enciende. Suéltalo y se apaga.', hands: true },
  knob: { ready: 'Ahora toca Ejecutar y gira la perilla.', title: 'Gira la perilla', body: 'Llévala de un tope al otro: el LED pasa de apagado a todo su brillo.', hands: true },
  distance: { ready: 'Ahora toca Ejecutar y cambia la distancia del objeto.', title: 'Mueve el objeto', body: 'Toca el sensor y mueve la barra. El monitor serial debe mostrar la misma distancia.', hands: true },
  servo: { ready: 'Ahora toca Ejecutar y mira cómo gira el servo.', title: 'Mira el servo un momento', body: 'Espera a que llegue a 180 grados y vuelva a 0, y comprueba otra vez.', hands: false },
};

/** Lo que se ve en este momento. */
export type Now = { /** El LED que trae la placa. */ lamp: boolean; led: number; /** Colores encendidos, cuando cada uno tiene su pin. */ lights: LedColor[]; pressed: boolean; cm: number; read: number | null; angle: number };
type Live = { controls: Controls; angles: Record<string, number>; /** Última línea del monitor serial. */ line?: string; /** ¿Está encendido el LED de la placa? */ lamp: boolean; /** Qué parte del tiempo está en alto un pin. */ power: (source: Point) => number };
export function observe({ paths, used, lights }: Pick<Analysis, 'paths' | 'used' | 'lights'>, { controls, angles, line, lamp, power }: Live): Now {
  const number = line?.match(/\d+(?:[.,]\d+)?/g)?.at(-1);
  return {
    lamp,
    led: used.led ? glow(paths, used.led, controls, power) : 0,
    lights: (Object.keys(lights) as LedColor[]).filter((c) => glow(paths, lights[c]!, controls, power) > 0.1),
    pressed: !!used.button && !!controls[used.button],
    cm: (used.sonar && controls[used.sonar]) || FIRST_CONTROL.sonar!,
    read: number === undefined ? null : Number(number.replace(',', '.')),
    angle: used.servo ? angles[used.servo] ?? 0 : 0,
  };
}

/** Cuánto se ha visto ya del objetivo. `mark` recuerda el primer extremo, o la distancia que había al empezar. */
export type Seen = { stage: number; mark?: number };
export const UNSEEN: Seen = { stage: 0 };
const LAST: Record<Goal, number> = { lamp: 2, blink: 2, lights: 3, button: 3, knob: 2, distance: 2, servo: 2 };
/** Un semáforo pasa del rojo al verde, y avisa con el amarillo antes de volver al rojo. */
const TURNS: LedColor[] = ['red', 'green', 'yellow'];
export const reached = (goal: Goal, seen: Seen) => seen.stage >= LAST[goal];

/** Avanza si lo que se ve ahora es lo que seguía. Si no, devuelve lo mismo. */
export function watch(goal: Goal, seen: Seen, now: Now): Seen {
  const { stage, mark } = seen;
  if (reached(goal, seen)) return seen;
  const next = (ok: boolean, m?: number): Seen => (ok ? { stage: stage + 1, mark: m } : seen);
  switch (goal) {
    case 'lamp': return next(stage ? !now.lamp : now.lamp);
    case 'blink': return next(stage ? !now.led : now.led > 0);
    case 'lights': {
      if (now.lights.length !== 1) return seen;
      const [on] = now.lights;
      if (on === TURNS[stage]) return next(true);
      // En otro orden se vuelve a empezar.
      return stage && on !== TURNS[stage - 1] ? { stage: on === TURNS[0] ? 1 : 0 } : seen;
    }
    case 'button': return next([now.pressed, now.led > 0, !now.pressed && !now.led][stage]);
    case 'knob': {
      const end = now.led <= 0.1 ? 0 : now.led >= 0.9 ? 1 : null;
      return next(end !== null && end !== mark, end ?? undefined);
    }
    case 'distance': return next(mark === undefined || (now.read !== null && Math.abs(now.read - now.cm) <= 1 + now.cm * 0.02 && Math.abs(now.cm - mark) >= 5), now.cm);
    case 'servo': return next(stage ? now.angle <= 10 : now.angle >= 170);
  }
}
