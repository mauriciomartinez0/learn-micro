/** La pista del carro vista desde arriba, en centímetros: `x` hacia la derecha, `y` hacia abajo. */
export type TrackPoint = { x: number; y: number };
/** `angle`: hacia dónde mira, en grados. 0 es hacia arriba, y crece al girar a la derecha. */
export type Heading = TrackPoint & { angle: number };
export type Track = { w: number; h: number; start: Heading; /** Por dónde debe pasar, en orden. */ marks: TrackPoint[]; end: TrackPoint };
/** `x` y `y` son el centro del carro, justo entre las dos ruedas. De cada rueda, primero la izquierda. */
export type CarPose = Heading & { /** De -1, hacia atrás, a 1, hacia adelante. */ speed: [number, number]; /** Centímetros rodados. */ roll: [number, number] };
/** Lado de cada cuadro de la pista. A toda fuerza, el carro lo recorre en un segundo. */
export const SQUARE = 20;
/** El carro, en centímetros. Con `axle` entre las ruedas, girar 90 grados en su sitio toma medio segundo. */
export const CAR = { w: 15, l: 20, speed: SQUARE, axle: (2 * SQUARE) / Math.PI, wheel: 3.3 };
export const atStart = ({ start }: Track): CarPose => ({ ...start, speed: [0, 0], roll: [0, 0] });
