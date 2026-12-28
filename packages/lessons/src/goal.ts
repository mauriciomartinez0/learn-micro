import { FIRST_CONTROL, glow, humidityOf, LINE, onLine, SQUARE, type Analysis, type BoardId, type CarPose, type LedColor, type Controls, type Point, type Track, type TrackPoint } from '@learn-micro/core-circuit';

/** Qué tiene que verse en el circuito, con el programa corriendo, para dar la lección por terminada. */
export type Goal = 'lamp' | 'blink' | 'lights' | 'button' | 'toggle' | 'knob' | 'distance' | 'servo' | 'air' | 'alarm' | 'rhythm' | 'gate' | 'route' | 'avoid' | 'follow';
export type GoalText = {
  /** El circuito está listo y falta ejecutar. */
  ready: string;
  /** Lo que falta ver o hacer mientras corre. */
  title: string; body: string;
  /** Pide usar una pieza: se dice sin esperar a que se toque Comprobar. */
  hands: boolean;
};
const GOALS: Record<Goal, GoalText> = {
  lamp: { ready: 'Ahora toca Ejecutar y mira {luz}.', title: 'Mira {luz} un momento', body: 'Espera a que encienda y se apague, y vuelve a comprobar.', hands: false },
  blink: { ready: 'Ahora toca Ejecutar y mira cómo parpadea el LED.', title: 'Mira el LED un momento', body: 'Espera a que encienda y se apague, y vuelve a comprobar.', hands: false },
  lights: { ready: 'Ahora toca Ejecutar y mira el orden de las luces.', title: 'Mira el semáforo un momento', body: 'Debe pasar por rojo, verde y amarillo, uno a la vez. Luego vuelve a comprobar.', hands: false },
  button: { ready: 'Ahora toca Ejecutar y pulsa el botón del protoboard.', title: 'Pulsa el botón', body: 'Mantenlo pulsado y el LED enciende. Suéltalo y se apaga.', hands: true },
  toggle: { ready: 'Ahora toca Ejecutar y pulsa el botón del protoboard.', title: 'Pulsa el botón dos veces', body: 'Con el primer toque, el LED enciende y se queda encendido. Con el segundo se apaga.', hands: true },
  knob: { ready: 'Ahora toca Ejecutar y gira la perilla.', title: 'Gira la perilla', body: 'Llévala de un tope al otro: el LED pasa de apagado a todo su brillo.', hands: true },
  distance: { ready: 'Ahora toca Ejecutar y cambia la distancia del objeto.', title: 'Mueve el objeto', body: 'Toca el sensor y mueve la barra. {Pantalla} debe mostrar la misma distancia.', hands: true },
  servo: { ready: 'Ahora toca Ejecutar y mira cómo gira el servo.', title: 'Mira el servo un momento', body: 'Espera a que llegue a 180 grados y vuelva a 0, y comprueba otra vez.', hands: false },
  air: { ready: 'Ahora toca Ejecutar y cambia la temperatura y la humedad.', title: 'Cambia el aire', body: 'Toca el sensor y mueve las dos barras. A los dos segundos, {pantalla} debe mostrar los mismos valores.', hands: true },
  alarm: { ready: 'Ahora toca Ejecutar y sube la temperatura.', title: 'Prueba la alarma', body: 'Toca el sensor y sube la temperatura hasta que encienda {luz}. Luego bájala para que se apague.', hands: true },
  rhythm: { ready: 'Ahora toca Ejecutar y acerca el objeto.', title: 'Acerca el objeto', body: 'Toca el sensor y prueba dos distancias de menos de 50 cm: cuanto más cerca, más rápido pita.', hands: true },
  gate: { ready: 'Ahora toca Ejecutar y acerca un objeto al sensor.', title: 'Abre y cierra la barrera', body: 'Toca el sensor y acerca el objeto a menos de 20 cm. Luego aléjalo.', hands: true },
  route: { ready: 'Ahora toca Ejecutar y mira el carro en la pista.', title: 'Sigue el carro en la pista', body: 'Debe pasar por 1 y por 2, y quedarse quieto en la meta. Si no llega, revisa los tiempos.', hands: false },
  avoid: { ready: 'Ahora toca Ejecutar y mira el carro en la pista.', title: 'Mira cómo esquiva', body: 'Debe esquivar tres veces seguidas sin chocar. Si choca, mueve la caja a otro sitio.', hands: false },
  follow: { ready: 'Ahora toca Ejecutar y mira el carro en la pista.', title: 'Sigue el carro en la pista', body: 'Debe recorrer toda la línea y parar en la meta. Si la pierde, revisa hacia dónde gira con cada sensor.', hands: false },
};
/** Cómo se llaman en cada placa su propia luz y el sitio donde sale lo que escribe el programa. */
const WORDS: Record<BoardId, { luz: string; pantalla: string; Pantalla: string }> = {
  uno: { luz: 'el LED «L»', pantalla: 'el monitor serial', Pantalla: 'El monitor serial' },
  esp32: { luz: 'el LED azul', pantalla: 'el monitor serial', Pantalla: 'El monitor serial' },
  pico: { luz: 'el LED de la placa', pantalla: 'la consola', Pantalla: 'La consola' },
};
export function goalText(goal: Goal, board: BoardId): GoalText {
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, w: keyof (typeof WORDS)[BoardId]) => WORDS[board][w]);
  const { ready, title, body, hands } = GOALS[goal];
  return { ready: fill(ready), title: fill(title), body: fill(body), hands };
}

/** Lo que se ve en este momento. */
export type Now = { /** El LED que trae la placa. */ lamp: boolean; led: number; /** Colores encendidos, cuando cada uno tiene su pin. */ lights: LedColor[]; pressed: boolean; /** Posición de la perilla, de 0 a 1. */ turn: number; cm: number; read: number | null; angle: number; /** Milisegundos entre un pitido y el siguiente. Nulo si no pita con ritmo. */ every: number | null; /** Lo que hay alrededor del DHT11. */ celsius: number; humidity: number; /** Todos los números de las últimas líneas del monitor. */ reads: number[]; /** Marca de la pista sobre la que está el carro, contando la meta al final; -1 si no está en ninguna. */ place: number; /** El carro está quieto. */ still: boolean; /** Las dos ruedas van hacia adelante. */ ahead: boolean; /** Centímetros libres delante del carro. */ gap: number | null; /** Hacia dónde mira el carro, en grados. */ facing: number; /** Está chocando. */ hit: boolean; /** Por dónde de la línea va el carro, de 0 a 1, y a cuántos centímetros de ella. */ along: number; off: number; /** Los dos sensores de línea ven negro. */ dark: boolean };
type Live = { controls: Controls; angles: Record<string, number>; /** De cada zumbador, los milisegundos entre pitidos. */ beats?: Record<string, number | null>; /** Últimas líneas del monitor serial. */ lines: string[]; /** ¿Está encendido el LED de la placa? */ lamp: boolean; /** Qué parte del tiempo está en alto un pin. */ power: (source: Point) => number; /** En las lecciones con pista. */ car?: CarPose | null; track?: Track };
/** ¿Está el carro encima de esa marca? */
const isOver = (car: TrackPoint, p: TrackPoint) => Math.hypot(car.x - p.x, car.y - p.y) <= SQUARE / 2;
export function observe({ paths, used, lights }: Pick<Analysis, 'paths' | 'used' | 'lights'>, { controls, angles, beats, lines, lamp, power, car, track }: Live): Now {
  const numbers = (line = '') => (line.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(',', '.')));
  return {
    lamp,
    led: used.led ? glow(paths, used.led, controls, power) : 0,
    lights: (Object.keys(lights) as LedColor[]).filter((c) => glow(paths, lights[c]!, controls, power) > 0.1),
    pressed: !!used.button && !!controls[used.button],
    turn: (used.pot === undefined ? undefined : controls[used.pot]) ?? FIRST_CONTROL.pot!,
    cm: (used.sonar && controls[used.sonar]) || FIRST_CONTROL.sonar!,
    read: numbers(lines.at(-1)).at(-1) ?? null,
    angle: used.servo ? angles[used.servo] ?? 0 : 0,
    every: used.buzzer ? beats?.[used.buzzer] ?? null : null,
    celsius: (used.dht === undefined ? undefined : controls[used.dht]) ?? FIRST_CONTROL.dht!,
    humidity: humidityOf(controls, used.dht ?? ''),
    // Las dos medidas pueden ir en la misma línea o en dos.
    reads: lines.slice(-2).flatMap(numbers),
    place: car && track ? [...track.marks, ...(track.end ? [track.end] : [])].findIndex((p) => isOver(car, p)) : -1,
    still: !car || car.speed.every((v) => !v),
    ahead: !!car && car.speed.every((v) => v > 0.5),
    gap: car?.gap ?? null, facing: car?.angle ?? 0, hit: !!car?.hit,
    ...((car && track && onLine(track, car)) ?? { along: 0, off: 0 }), dark: !!car?.dark?.every(Boolean),
  };
}

/** Cuánto se ha visto ya del objetivo. `mark` recuerda el primer extremo, o la distancia o la temperatura que había al empezar (en la alarma, al encender; en la barrera, al abrirse); `mark2`, la humedad, el lado al que estaba la perilla o el ritmo de los pitidos. En el carro que esquiva: hacia dónde miraba y lo más cerca que estuvo. */
export type Seen = { stage: number; mark?: number; mark2?: number; /** El carro chocó, y aún no ha vuelto a esquivar. O perdió la línea. */ hit?: boolean };
export const UNSEEN: Seen = { stage: 0 };
const LAST: Record<Goal, number> = { lamp: 2, blink: 2, lights: 3, button: 3, toggle: 4, knob: 2, distance: 2, servo: 2, air: 2, alarm: 2, rhythm: 2, gate: 2, route: 3, avoid: 6, follow: 4 };
/** Desde esta distancia hay algo que esquivar. */
const AHEAD_CM = 60;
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
    case 'toggle': return next([now.pressed, !now.pressed && now.led > 0, now.pressed, !now.pressed && !now.led][stage]);
    case 'knob': {
      // Los dos extremos del brillo, cada uno con la perilla hacia un lado: al arrancar, el LED también está apagado y no cuenta.
      const end = now.led <= 0.1 ? 0 : now.led >= 0.9 ? 1 : null;
      const side = now.turn < 0.35 ? 0 : now.turn > 0.65 ? 1 : null;
      if (end === null || side === null) return seen;
      // El LED tarda un instante en seguir a la perilla: mientras no cambie, se espera.
      if (stage && end === mark) return seen;
      return stage && side !== seen.mark2 ? { stage: 2 } : { stage: 1, mark: end, mark2: side };
    }
    case 'distance': return next(mark === undefined || (now.read !== null && Math.abs(now.read - now.cm) <= 1 + now.cm * 0.02 && Math.abs(now.cm - mark) >= 5), now.cm);
    case 'air': {
      if (!stage) return { stage: 1, mark: now.celsius, mark2: now.humidity };
      const shown = (value: number) => now.reads.some((r) => Math.abs(r - value) <= 0.5);
      return next(shown(now.celsius) && shown(now.humidity) && Math.abs(now.celsius - mark!) >= 3 && Math.abs(now.humidity - seen.mark2!) >= 3);
    }
    // Enciende con el calor, y se apaga al bajar la temperatura.
    case 'alarm': return next(stage ? !now.lamp && now.celsius < mark! : now.lamp, now.celsius);
    // Más cerca y pitando más rápido, o más lejos y más despacio.
    case 'rhythm': {
      if (now.every === null) return seen;
      const [far, slow] = [now.cm / mark!, now.every / seen.mark2!];
      // Hasta que el objeto se mueva se afina el ritmo: el primer pitido aún lleva la espera de antes.
      if (!stage || far === 1) return stage && Math.abs(slow - 1) < 0.05 ? seen : { stage: 1, mark: now.cm, mark2: now.every };
      return next((far <= 0.7 && slow <= 0.8) || (far >= 1.4 && slow >= 1.25));
    }
    // Se abre con algo cerca, y se cierra al alejarlo.
    case 'gate': return next(stage ? now.angle <= 10 && now.cm > mark! : now.angle >= 80, now.cm);
    // Por las dos marcas, en orden, y quieto en la meta.
    case 'route': return next(now.place === stage && (stage < 2 || now.still));
    // Va hacia algo, gira y le queda más espacio: esquivó. Con un choque se vuelve a empezar.
    case 'avoid': {
      if (now.hit) return stage || !seen.hit ? { stage: 0, hit: true } : seen;
      if (now.gap === null) return seen;
      if (stage % 2 === 0) return now.ahead && now.gap <= AHEAD_CM ? { ...seen, stage: stage + 1, mark: now.facing, mark2: now.gap } : seen;
      if (now.gap < seen.mark2!) return { ...seen, mark2: now.gap };
      return next(now.ahead && Math.abs(now.facing - mark!) >= 45 && now.gap >= seen.mark2! + 5);
    }
    // Por los cuatro tramos de la línea, en orden, y quieto en la franja del final.
    case 'follow': {
      if (now.off > LINE.lost) return seen.hit ? seen : { stage: 0, hit: true };
      return next(stage < 3 ? now.along >= (stage + 1) / 4 && now.along < (stage + 2) / 4 : now.along > 0.95 && now.dark && now.still);
    }
    case 'servo': return next(stage ? now.angle <= 10 : now.angle >= 170);
  }
}
