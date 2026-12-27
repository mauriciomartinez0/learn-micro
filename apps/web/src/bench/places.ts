import { parsePin, type BoardId } from '@learn-micro/core-circuit';
import type { XY } from '../lib/progress';
import { ESP32, HEADER_BOTTOM, HEADER_TOP, PICO, PINS, PITCH } from './points.ts';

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
/** En la Pico los nombres van fuera de la placa, a los lados. */
const PICO_PLACES: Place[] = [
  place('usb', 588.4, 65, 43.4, 39.2, 24), place('led-gp25', 576.5, 87.4, 7.7, 5.6, 15), place('bootsel', 595.4, 122.4, 21, 30.8, 22),
  place('rp2040', 589.8, 184, 40.6, 40.6, 16), place('flash', 596.8, 248.4, 25.2, 14, 17), place('swd', 591.9, 339.4, 36.4, 8.4, 11),
  ...PINS.pico.map((p) => place(p.id, p.x === PICO.left ? p.x - 7 - NAME : p.x - 7, p.y - PITCH / 2, NAME + 14, PITCH, 24)),
];
/** En el ESP32 también van a los lados, y son más cortos. */
const SHORT = 34;
const ESP32_PLACES: Place[] = [
  place('usb', -13.4, 272.6, 44.8, 40.6, 24), place('esp32', -35.8, 64, 89.6, 99.4, 26), place('antenna', -40, 24.8, 98, 39.2, 13),
  place('led-d2', 37.4, 189, 11.8, 9, 14), place('led-power', -32.6, 189, 11.8, 9, 14), place('usbserial', -7.8, 178.8, 33.6, 33.6, 16),
  place('reset', -37.2, 262.8, 21, 21, 23), place('boot', 34.2, 262.8, 21, 21, 23),
  ...PINS.esp32.map((p) => place(p.id, p.x === ESP32.left ? p.x - 7 - SHORT : p.x - 7, p.y - PITCH / 2, SHORT + 14, PITCH, 24)),
];
/** Lo de debajo: se señala donde no hay nada más. */
const UNDER: Record<BoardId, Place[]> = { esp32: [place('pcb', ESP32.x, ESP32.y, ESP32.w, ESP32.h, 10)], uno: [place('pcb', 181, 344, 378, 294, 24)], pico: [place('pcb', PICO.x, PICO.y, PICO.w, PICO.h, 10)] };

const PLACES: Record<BoardId, Place[]> = { uno: UNO, esp32: ESP32_PLACES, pico: PICO_PLACES };
export const placesOf = (board: BoardId) => PLACES[board];
export const placeOf = (board: BoardId, id: string) => [...placesOf(board), ...UNDER[board]].find((p) => p.id === id);
const gap = (b: Place, p: XY) => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h));
/** Qué hay en ese punto. Lo pequeño se acierta aunque se toque a `reach` de distancia. */
export function placeAt(board: BoardId, p: XY, reach = 5): string | null {
  const near = placesOf(board).map((b) => ({ b, d: gap(b, p) })).filter(({ d }) => d <= reach).sort((m, n) => m.d - n.d);
  return near[0]?.b.id ?? UNDER[board].find((b) => gap(b, p) === 0)?.id ?? null;
}
export const isPin = (id: string) => !!parsePin(id);
