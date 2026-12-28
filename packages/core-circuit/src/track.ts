/** La pista del carro vista desde arriba, en centímetros: `x` hacia la derecha, `y` hacia abajo. */
export type TrackPoint = { x: number; y: number };
/** `angle`: hacia dónde mira, en grados. 0 es hacia arriba, y crece al girar a la derecha. */
export type Heading = TrackPoint & { angle: number };
export type Track = {
  w: number; h: number; start: Heading;
  /** Por dónde debe pasar, en orden. */
  marks: TrackPoint[];
  end?: TrackPoint;
  /** El centro de cada caja. Con cajas, el carro lleva un sensor de distancia delante, y el estudiante las puede mover. */
  boxes?: TrackPoint[];
  /** La línea negra, de la salida a la meta, con sus curvas ya en puntos (ver `bend`). Termina en una franja atravesada. */
  line?: TrackPoint[];
};
/** `x` y `y` son el centro del carro, justo entre las dos ruedas. De cada rueda, primero la izquierda. */
export type CarPose = Heading & {
  /** De -1, hacia atrás, a 1, hacia adelante. */ speed: [number, number]; /** Centímetros rodados. */ roll: [number, number];
  /** Centímetros libres delante del sensor. Nulo si no lleva. */ gap: number | null;
  /** Está tocando una caja o una pared. */ hit: boolean;
  /** Si cada sensor de línea, el izquierdo y el derecho, tiene negro debajo. Nulo si no hay línea. */ dark: [boolean, boolean] | null;
};
/** Lado de cada cuadro de la pista. A toda fuerza, el carro lo recorre en un segundo. */
export const SQUARE = 20;
/** Lado de cada caja. */
export const BOX = 15;
/** El carro, en centímetros. Con `axle` entre las ruedas, girar 90 grados en su sitio toma medio segundo. */
export const CAR = { w: 15, l: 20, speed: SQUARE, axle: (2 * SQUARE) / Math.PI, wheel: 3.3 };
/** Lo que ve el HC-SR04: 15 grados hacia cada lado, desde sus dos ojos, que están a 1,3 cm del centro. */
export const BEAM = { half: 15, eye: 1.3, max: 400 };

const rad = (deg: number) => (deg * Math.PI) / 180;
/** Medio ancho y medio alto de lo que ocupa el carro, contando que esté girado. */
const spread = (angle: number) => {
  const [s, c] = [Math.abs(Math.sin(rad(angle))), Math.abs(Math.cos(rad(angle)))];
  return { x: (c * CAR.w + s * CAR.l) / 2, y: (s * CAR.w + c * CAR.l) / 2 };
};
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Cuánto hay que correr el carro para que deje de pisar una caja, por el camino más corto. Nulo si no la pisa. */
function push(car: Heading, box: TrackPoint): TrackPoint | null {
  const [s, c] = [Math.sin(rad(car.angle)), Math.cos(rad(car.angle))];
  const half = spread(car.angle);
  const [dx, dy] = [car.x - box.x, car.y - box.y];
  const turned = (BOX / 2) * (Math.abs(s) + Math.abs(c));
  let best: { by: number; x: number; y: number } | null = null;
  for (const [x, y, reach] of [[1, 0, half.x + BOX / 2], [0, 1, half.y + BOX / 2], [c, s, CAR.w / 2 + turned], [s, -c, CAR.l / 2 + turned]]) {
    const off = dx * x + dy * y;
    const by = reach - Math.abs(off);
    if (by <= 1e-9) return null;
    if (!best || by < best.by) best = { by, x: off < 0 ? -x : x, y: off < 0 ? -y : y };
  }
  return best && { x: best.x * best.by, y: best.y * best.by };
}

/** Dónde queda el carro si quiere llegar a `to`: ni las cajas ni las paredes se dejan atravesar. */
export function settle(track: Track, from: Heading, to: Heading): Heading & { hit: boolean } {
  const half = spread(to.angle);
  const inside = (p: TrackPoint) => ({ x: clamp(p.x, half.x, track.w - half.x), y: clamp(p.y, half.y, track.h - half.y) });
  let at = inside(to);
  for (const b of track.boxes ?? []) { const by = push({ ...at, angle: to.angle }, b); if (by) at = { x: at.x + by.x, y: at.y + by.y }; }
  const hit = at.x !== to.x || at.y !== to.y;
  // Entre dos cosas no hay por dónde salir: se queda como estaba.
  const free = inside(at);
  if (free.x !== at.x || free.y !== at.y || track.boxes?.some((b) => push({ ...at, angle: to.angle }, b))) return { x: from.x, y: from.y, angle: from.angle, hit: true };
  return { ...at, angle: to.angle, hit };
}

/** Rayos con los que se busca lo más cercano. */
const RAYS = 12;
/** A cuántos centímetros del sensor está lo primero que tiene delante. */
export function gapAhead(track: Track, car: Heading): number | null {
  if (!track.boxes) return null;
  let near = BEAM.max;
  const [fx, fy] = [Math.sin(rad(car.angle)), -Math.cos(rad(car.angle))];
  for (let i = -RAYS; i <= RAYS; i++) {
    const side = (i / RAYS) * BEAM.eye;
    const [x, y] = [car.x + (fx * CAR.l) / 2 - fy * side, car.y + (fy * CAR.l) / 2 + fx * side];
    const a = rad(car.angle + (i / RAYS) * BEAM.half);
    const [dx, dy] = [Math.sin(a), -Math.cos(a)];
    /** Entrada y salida del rayo en una franja. */
    const span = (o: number, d: number, min: number, max: number) => { const [p, q] = [(min - o) / d, (max - o) / d]; return Math.abs(d) < 1e-9 ? (o >= min && o <= max ? [-Infinity, Infinity] : [1, 0]) : [Math.min(p, q), Math.max(p, q)]; };
    near = Math.min(near, span(x, dx, 0, track.w)[1], span(y, dy, 0, track.h)[1]);
    for (const b of track.boxes) {
      const [[inX, outX], [inY, outY]] = [span(x, dx, b.x - BOX / 2, b.x + BOX / 2), span(y, dy, b.y - BOX / 2, b.y + BOX / 2)];
      const [first, last] = [Math.max(inX, inY), Math.min(outX, outY)];
      if (first <= last && last >= 0) near = Math.min(near, first);
    }
  }
  return Math.max(0, near);
}

/** Aire que se deja entre una caja y el carro al soltarla. */
const AIR = 1;
/** Las cajas con la número `i` en `to`: dentro de la pista. Las mismas si ahí hay otra caja, está el carro o es la salida. */
export function moveBox(track: Track, i: number, to: TrackPoint, car: Heading): TrackPoint[] {
  const boxes = track.boxes ?? [];
  const p = { x: clamp(to.x, BOX / 2, track.w - BOX / 2), y: clamp(to.y, BOX / 2, track.h - BOX / 2) };
  const near = [[0, 0], [AIR, 0], [-AIR, 0], [0, AIR], [0, -AIR]];
  const taken = [car, track.start].some((c) => near.some(([x, y]) => push({ ...c, x: c.x + x, y: c.y + y }, p)))
    || boxes.some((b, k) => k !== i && Math.abs(b.x - p.x) < BOX && Math.abs(b.y - p.y) < BOX);
  return taken || (boxes[i].x === p.x && boxes[i].y === p.y) ? boxes : boxes.map((b, k) => (k === i ? p : b));
}

/** La línea y sus sensores: van bajo la punta del carro, a 2 cm del centro, así que la línea cabe entre los dos. */
export const LINE = { width: 2, eye: 2, ahead: 9, stripe: 14, depth: 4, /** Más lejos que esto, el carro ya la perdió. */ lost: 8 };
/** Cada cuántos grados se pone un punto en las curvas. */
const FINE = 5;
/** Une las esquinas con rectas y redondea cada una con ese radio. */
export function bend(corners: TrackPoint[], radius: number): TrackPoint[] {
  return corners.flatMap((p, i) => {
    const [a, b] = [corners[i - 1], corners[i + 1]];
    if (!a || !b) return [p];
    const unit = (q: TrackPoint) => { const l = Math.hypot(q.x - p.x, q.y - p.y); return { x: (q.x - p.x) / l, y: (q.y - p.y) / l }; };
    const [u, v] = [unit(a), unit(b)];
    const half = Math.acos(clamp(u.x * v.x + u.y * v.y, -1, 1)) / 2;
    // El centro del arco, sobre la mitad de la esquina.
    const mid = unit({ x: p.x + u.x + v.x, y: p.y + u.y + v.y });
    const c = { x: p.x + (mid.x * radius) / Math.sin(half), y: p.y + (mid.y * radius) / Math.sin(half) };
    const cut = radius / Math.tan(half);
    const from = Math.atan2(p.y + u.y * cut - c.y, p.x + u.x * cut - c.x);
    const sweep = (Math.PI - 2 * half) * Math.sign(u.y * v.x - u.x * v.y);
    const n = Math.ceil((Math.abs(sweep) * 180) / Math.PI / FINE);
    return Array.from({ length: n + 1 }, (_, k) => { const t = from + (sweep * k) / n; return { x: c.x + radius * Math.cos(t), y: c.y + radius * Math.sin(t) }; });
  });
}
/** La franja atravesada donde termina la línea: hacia dónde llega la línea y sus dos puntas. */
export function stripeOf(line: TrackPoint[]) {
  const [a, b] = line.slice(-2);
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  const [dx, dy] = [(b.x - a.x) / l, (b.y - a.y) / l];
  const side = LINE.stripe / 2;
  return { dx, dy, ends: [{ x: b.x + dy * side, y: b.y - dx * side }, { x: b.x - dy * side, y: b.y + dx * side }] as const };
}
/** Lo que hay en un punto del carro, contado desde su centro. */
const onCar = (car: Heading, side: number, ahead: number): TrackPoint => {
  const [s, c] = [Math.sin(rad(car.angle)), Math.cos(rad(car.angle))];
  return { x: car.x + s * ahead + c * side, y: car.y - c * ahead + s * side };
};
/** El punto de la línea más cercano: a cuántos centímetros está y qué parte de la línea queda atrás, de 0 a 1. */
export function nearLine(line: TrackPoint[], p: TrackPoint) {
  let best = { off: Infinity, along: 0 };
  let done = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l = Math.hypot(dx, dy);
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (l * l), 0, 1);
    const off = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
    if (off < best.off) best = { off, along: done + t * l };
    done += l;
  }
  return { off: best.off, along: best.along / done };
}
/** Lo que ve cada sensor de línea. */
export function darkBelow(track: Track, car: Heading): [boolean, boolean] | null {
  const { line } = track;
  if (!line) return null;
  const { dx, dy } = stripeOf(line);
  const end = line[line.length - 1];
  const see = (side: number) => {
    const p = onCar(car, side * LINE.eye, LINE.ahead);
    const [x, y] = [p.x - end.x, p.y - end.y];
    return nearLine(line, p).off <= LINE.width / 2 || (Math.abs(x * dx + y * dy) <= LINE.depth / 2 && Math.abs(y * dx - x * dy) <= LINE.stripe / 2);
  };
  return [see(-1), see(1)];
}
/** Por dónde de la línea va la punta del carro. */
export const onLine = (track: Track, car: Heading) => (track.line ? nearLine(track.line, onCar(car, 0, LINE.ahead)) : null);

/** Lo que miden los sensores del carro ahí. */
export const sense = (track: Track, car: Heading): Pick<CarPose, 'gap' | 'dark'> => ({ gap: gapAhead(track, car), dark: darkBelow(track, car) });
export const atStart = (track: Track): CarPose => ({ ...track.start, speed: [0, 0], roll: [0, 0], hit: false, ...sense(track, track.start) });
