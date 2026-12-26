import { parsePin, type BoardId } from '@learn-micro/core-circuit';
import type { XY } from '../lib/progress';
import { HEADER_BOTTOM, HEADER_TOP, PINS, PITCH } from './points.ts';

/** Lo que se puede señalar de una placa al explorarla. `top` es su altura en 3D. */
export type Place = { id: string; x: number; y: number; w: number; h: number; top: number };
const place = (id: string, x: number, y: number, w: number, h: number, top: number): Place => ({ id, x, y, w, h, top });

/** De un pin vale también su nombre impreso: los agujeros solos son muy pequeños para el dedo. */
const NAME = 45;
const UNO: Place[] = [
  place('usb', 146, 393, 91, 66.5, 82), place('reset', 197.8, 351, 30.8, 30.8, 47),
  ...PINS.uno.map((p) => place(p.id, p.x - PITCH / 2, p.y === HEADER_TOP ? HEADER_TOP - 9 : HEADER_BOTTOM + 9 - NAME, PITCH, NAME, 70)),
  place('led-l', 334, 396, 22, 11, 28), place('led-tx', 334, 423, 26, 10, 28), place('led-rx', 334, 437, 26, 10, 28), place('led-on', 504, 426, 27, 10, 28),
  place('usbchip', 270.6, 419.6, 30.8, 30.8, 31), place('crystal', 259.4, 465.8, 42, 18.2, 42), place('icsp', 524, 461.6, 30.8, 44.8, 66),
  place('chip', 333.6, 513, 198.8, 54, 53), place('regulator', 194, 514, 40, 38, 34), place('caps', 261, 548.5, 50, 22, 52), place('jack', 170.5, 571.5, 73.5, 49, 84),
];
/** Lo de debajo: se señala donde no hay nada más. */
const UNDER: Place[] = [place('pcb', 181, 344, 378, 294, 24)];

const PLACES: Partial<Record<BoardId, Place[]>> = { uno: UNO };
export const placesOf = (board: BoardId) => PLACES[board] ?? [];
export const placeOf = (board: BoardId, id: string) => [...placesOf(board), ...UNDER].find((p) => p.id === id);
const gap = (b: Place, p: XY) => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h));
/** Qué hay en ese punto. Lo pequeño se acierta aunque se toque a `reach` de distancia. */
export function placeAt(board: BoardId, p: XY, reach = 5): string | null {
  const near = placesOf(board).map((b) => ({ b, d: gap(b, p) })).filter(({ d }) => d <= reach).sort((m, n) => m.d - n.d);
  return near[0]?.b.id ?? UNDER.find((b) => gap(b, p) === 0)?.id ?? null;
}
export const isPin = (id: string) => !!parsePin(id);
