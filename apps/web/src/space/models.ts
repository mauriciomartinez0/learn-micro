import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, EdgesGeometry,
  ExtrudeGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Path, PlaneGeometry, Quaternion, RepeatWrapping,
  RingGeometry, Shape, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3, type Material, type Texture,
} from 'three';
import { ledColor, parsePin, terminals, type BoardId, type Button, type Buzzer, type Dht, type LineSensor, type Part, type Point, type Pot, type Servo, type Sonar } from '@learn-micro/core-circuit';
import { LED_ART } from '../art/led';
import type { BenchWire } from '../lib/progress';
import { bands } from '../art/resistor';
import { DRIVER, DRIVER_AT, ESP32, HOLES, PICO, PINS, PITCH, POT, SIDE, SWEEP, knobAt, pinLabel, spot } from '../bench/points';
import { servoSide, wireRole } from '../bench/pieces';
import type { Place } from '../bench/places';

/**
 * Modelos propios, en las mismas coordenadas del tapete: x a la derecha, z hacia abajo del dibujo, y hacia arriba.
 * Un paso (14) son 2,54 mm, así que todo está a escala.
 */
export const Y = { pcb: 23, header: 70, proto: 47, socket: 24, wire: 118 };
/** Altura de los pines de cada placa. Las regletas del ESP32 y de la Pico son bajas para no tapar lo que hay entre ellas. */
export const PIN_Y: Record<BoardId, number> = { uno: Y.header, esp32: Y.socket, pico: Y.socket };
/** Altura de un agujero o un pin. */
export const topOf = (p: Point) => { const pin = parsePin(p); return pin ? PIN_Y[pin.board] : Y.proto; };
/** Altura a la que se conecta en esa parte del tapete. */
export const surfaceY = (board: BoardId, p: { x: number; y: number }) => ((board === 'uno' ? p.y > 340 : board === 'esp32' ? p.x < 150 : p.x > 520) ? PIN_Y[board] : Y.proto);
export const at = (p: { x: number; y: number }, y: number) => new Vector3(p.x, y, p.y);

export const TEXT = '"Atkinson Hyperlegible Mono Variable", ui-monospace, monospace';
export const TITLE = '"Bricolage Grotesque Variable", system-ui, sans-serif';
export const noRay = <T extends Object3D>(o: T): T => { o.raycast = () => {}; return o; };
export const lambert = (color: string, more = {}) => new MeshLambertMaterial({ color, ...more });

/** Sólido con sombra y aristas marcadas. */
export function solid(geometry: BufferGeometry, material: Material | Material[], edges = 0.4): Mesh {
  const m = new Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  if (edges) m.add(noRay(new LineSegments(new EdgesGeometry(geometry, 35), new LineBasicMaterial({ color: '#06100e', transparent: true, opacity: edges }))));
  return m;
}
export const place = <T extends Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); return o; };
/** Caja dada por su rectángulo en el tapete, su base y su alto. */
export const box = (x: number, z: number, w: number, d: number, y: number, h: number, m: Material | Material[], edges?: number) =>
  place(solid(new BoxGeometry(w, h, d), m, edges), x + w / 2, y + h / 2, z + d / 2);
export const tube = (x: number, z: number, r: number, y: number, h: number, color: string, sides = 28) =>
  place(solid(new CylinderGeometry(r, r, h, sides), lambert(color)), x, y + h / 2, z);
function rod(a: Vector3, b: Vector3, r: number, m: Material) {
  const o = new Mesh(new CylinderGeometry(r, r, a.distanceTo(b), 8), m);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.copy(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  o.castShadow = true;
  return o;
}

type Draw = (c: CanvasRenderingContext2D) => void;
/** Texturas dibujadas aquí mismo. Se vuelven a dibujar cuando llegan las fuentes. */
export class Prints {
  private all: (() => void)[] = [];
  make(w: number, h: number, scale: number, draw: Draw): CanvasTexture {
    const el = document.createElement('canvas');
    el.width = Math.round(w * scale);
    el.height = Math.round(h * scale);
    const c = el.getContext('2d')!;
    const t = new CanvasTexture(el);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    const paint = () => { c.setTransform(scale, 0, 0, scale, 0, 0); c.clearRect(0, 0, w, h); draw(c); t.needsUpdate = true; };
    paint();
    this.all.push(paint);
    return t;
  }
  async fonts() {
    await Promise.all([document.fonts.load(`600 10px ${TEXT}`), document.fonts.load(`700 20px ${TITLE}`)]).catch(() => {});
    this.all.forEach((p) => p());
  }
}

export const roundRect = (x: number, z: number, w: number, d: number, r: [number, number, number, number]) => {
  // Las figuras se dibujan con y = -z, porque al acostarlas el eje se invierte.
  const s = new Shape();
  const [nw, ne, se, sw] = r;
  s.moveTo(x + nw, -z); s.lineTo(x + w - ne, -z); s.quadraticCurveTo(x + w, -z, x + w, -z - ne);
  s.lineTo(x + w, -z - d + se); s.quadraticCurveTo(x + w, -z - d, x + w - se, -z - d);
  s.lineTo(x + sw, -z - d); s.quadraticCurveTo(x, -z - d, x, -z - d + sw);
  s.lineTo(x, -z - nw); s.quadraticCurveTo(x, -z, x + nw, -z);
  return s;
};
export function slab(shape: Shape, y: number, h: number, top: Material, side: Material, edges?: number) {
  const g = new ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return place(solid(g, [top, side], edges), 0, y, 0);
}
/** Ajusta una textura para que cubra ese rectángulo del tapete en una figura extruida. */
export function cover(t: Texture, x: number, z: number, w: number, d: number) {
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(1 / w, 1 / d);
  t.offset.set(-x / w, (z + d) / d);
  return t;
}
const named = (info: string, ...children: Object3D[]) => { const g = new Group(); g.userData.info = info; g.add(...children); return g; };

const TEAL = '#00727a';
const METAL = '#c3cbce';
const GOLD = '#e0b64a';

const HEADERS: { x: number; z: number; pins: (Point | null)[] }[] = [
  { x: 277.6, z: 351, pins: ['SCL', 'SDA', 'AREF', 'GND1', '13', '12', '11', '10', '9', '8'] },
  { x: 426, z: 351, pins: ['7', '6', '5', '4', '3', '2', '1', '0'] },
  { x: 328, z: 617, pins: [null, 'IOREF', 'RESET', '3V3', '5V', 'GND2', 'GND3', 'VIN'] },
  { x: 454, z: 617, pins: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'] },
];

export type Frame = { x: [number, number]; z: [number, number]; top: number };
export type Board = {
  group: Group;
  /** La pista del carro no tiene luces. */
  lamps?: { l: MeshLambertMaterial; tx?: MeshLambertMaterial };
  /** Lo que siempre debe caber en pantalla, con el protoboard: de dónde a dónde en el tapete, y su altura. */
  frame: Frame;
  /** Lo mismo, sin el protoboard. */
  alone?: Frame;
};
function buildUno(prints: Prints): Board {
  const group = new Group();
  const face = prints.make(378, 294, 5, (c) => {
    c.translate(-181, -344);
    c.fillStyle = TEAL; c.fillRect(181, 344, 378, 294);
    c.strokeStyle = '#1b8a91'; c.lineWidth = 1.7;
    c.stroke(new Path2D('M197.8 477L279 477L307 505L503 505M349 463L468 463M293 540L265 565.2L265 596M430 380L430 410L500 410M250 500L262 512L262 535'));
    c.fillStyle = '#fff';
    c.font = `600 10px ${TEXT}`;
    for (const h of HEADERS) h.pins.forEach((p, i) => {
      if (!p) return;
      c.save();
      c.translate(h.x + 7 + i * 14 + 3, h.z < 400 ? 369 : 613);
      c.rotate(-Math.PI / 2);
      c.textAlign = h.z < 400 ? 'right' : 'left';
      c.fillText(pinLabel(`uno.${p}`), 0, 0);
      c.restore();
    });
    c.textAlign = 'left';
    c.font = `700 20px ${TITLE}`; c.fillText('UNO', 401, 451);
    c.font = `600 8px ${TEXT}`;
    for (const [t, x, y] of [['L', 349, 404], ['TX', 349, 431], ['RX', 349, 445], ['ON', 518, 434]] as const) c.fillText(t, x, y);
    c.font = `600 7px ${TEXT}`; c.fillText('RESET', 200, 391);
    c.strokeStyle = '#d9e4e5'; c.lineWidth = 3;
    for (const [x, y] of MOUNTS) { c.beginPath(); c.arc(x, y, 10, 0, 7); c.stroke(); }
  });
  const outline = new Shape();
  ([[181, 632.4], [186.59, 638], [545, 638], [545, 624], [559, 610], [559, 429.4], [545, 415.4], [545, 352.39], [536.6, 344], [186.59, 344], [181, 349.6]] as const)
    .forEach(([x, z], i) => (i ? outline.lineTo(x, -z) : outline.moveTo(x, -z)));
  for (const [x, z] of MOUNTS) { const h = new Path(); h.absarc(x, -z, 7.5, 0, Math.PI * 2, true); outline.holes.push(h); }
  group.add(named('pcb', slab(outline, 14, 9, lambert('#fff', { map: cover(face, 181, 344, 378, 294) }), lambert('#003b40')),
    ...[[200, 362], [200, 620], [530, 362], [530, 620]].map(([x, z]) => tube(x, z, 7, 0, 14, '#2a3033', 16))));

  // Regletas: agujeros por arriba y el nombre de cada pin en los costados, como en la placa real.
  for (const h of HEADERS) {
    const w = h.pins.length * 14;
    const top = prints.make(w, 14, 5, (c) => {
      c.fillStyle = '#1a1f22'; c.fillRect(0, 0, w, 14);
      h.pins.forEach((_, i) => { c.fillStyle = '#050707'; c.fillRect(i * 14 + 3, 3, 8, 8); c.fillStyle = '#8a7430'; c.fillRect(i * 14 + 5, 5, 4, 4); });
    });
    const side = (reverse: boolean) => prints.make(w, 47, 5, (c) => {
      c.fillStyle = '#1a1f22'; c.fillRect(0, 0, w, 47);
      c.fillStyle = '#fff'; c.font = `600 10.5px ${TEXT}`;
      (reverse ? [...h.pins].reverse() : h.pins).forEach((p, i) => {
        if (!p) return;
        c.save(); c.translate(i * 14 + 10.5, 43); c.rotate(-Math.PI / 2); c.fillText(pinLabel(`uno.${p}`), 0, 0); c.restore();
      });
    });
    const dark = lambert('#15191b');
    group.add(named('header', box(h.x, h.z, w, 14, Y.pcb, Y.header - Y.pcb, [dark, dark, lambert('#fff', { map: top }), dark, lambert('#fff', { map: side(false) }), lambert('#fff', { map: side(true) })])));
  }

  const usbBody = box(146, 393, 91, 66.5, Y.pcb, 58, lambert(METAL));
  group.add(named('usb', usbBody, box(145.4, 401, 2, 50.5, Y.pcb + 9, 40, lambert('#1c2225')), box(144.8, 413, 2, 26, Y.pcb + 20, 18, lambert('#f2f4f4'))));
  const mouth = solid(new CylinderGeometry(17, 17, 3, 28), lambert('#050707'));
  mouth.rotation.z = Math.PI / 2;
  const needle = solid(new CylinderGeometry(3.5, 3.5, 6, 12), lambert(METAL));
  needle.rotation.z = Math.PI / 2;
  group.add(named('jack', box(170.5, 571.5, 18, 49, Y.pcb, 60, lambert('#22282b')), box(188.5, 574, 55.5, 44, Y.pcb, 50, lambert('#15191b')), place(mouth, 169.8, Y.pcb + 32, 596), place(needle, 168, Y.pcb + 32, 596)));

  const legs = Array.from({ length: 14 }, (_, i) => [513.5, 560].map((z) => box(339.2 + i * 14, z, 5.6, 6, Y.pcb, 20, lambert(METAL), 0))).flat();
  const label = prints.make(199, 36.4, 5, (c) => {
    c.fillStyle = '#1c2225'; c.fillRect(0, 0, 199, 36.4);
    c.fillStyle = '#aab6ba'; c.font = `600 12px ${TEXT}`; c.fillText('ATMEGA328P-PU', 42, 22);
    c.fillStyle = '#0b0f10'; c.beginPath(); c.arc(0, 18, 7, 0, 7); c.fill();
  });
  const black = lambert('#1c2225');
  group.add(named('chip', box(333.6, 514.8, 198.8, 50.4, Y.pcb, 12, lambert('#0b1012')), ...legs, box(333.6, 521.8, 198.8, 36.4, Y.pcb + 12, 17, [black, black, lambert('#fff', { map: label }), black, black, black])));
  group.add(named('usbchip', box(270.6, 419.6, 30.8, 30.8, Y.pcb + 1, 6, lambert('#1c2225')),
    ...Array.from({ length: 7 }, (_, i) => [box(272.5 + i * 4, 415.6, 2, 38.8, Y.pcb, 2.5, lambert(METAL), 0), box(266.6, 421.5 + i * 4, 38.8, 2, Y.pcb, 2.5, lambert(METAL), 0)]).flat()));
  group.add(named('crystal', slab(roundRect(259.4, 465.8, 42, 18.2, [9, 9, 9, 9]), Y.pcb, 18, lambert(METAL), lambert('#aeb8bb'))));
  group.add(named('reset', box(197.8, 351, 30.8, 30.8, Y.pcb, 15, lambert(METAL)), tube(213.2, 366.4, 8.4, Y.pcb + 15, 8, '#b3261e')));
  group.add(named('caps', ...[272, 300].flatMap((x) => [tube(x, 559.6, 10.5, Y.pcb, 28, '#d5dbdd'), tube(x, 559.6, 10.6, Y.pcb, 4, '#15191b'), box(x - 9, 551.5, 18, 4, Y.pcb + 27.8, 0.8, lambert('#15191b'), 0)])));
  group.add(named('regulator', box(196, 524, 36, 19, Y.pcb + 1, 9, lambert('#1c2225')), box(205, 516, 18, 9, Y.pcb, 3, lambert(METAL), 0),
    ...[199, 211, 223].map((x) => box(x, 542, 5, 9, Y.pcb, 3, lambert(METAL), 0))));
  group.add(named('icsp', box(524, 461.6, 30.8, 44.8, Y.pcb, 14, lambert('#15191b')),
    ...[531.7, 545.7].flatMap((x) => [470, 484, 498].map((z) => box(x - 1.8, z - 1.8, 3.6, 3.6, Y.pcb + 14, 28, lambert(GOLD), 0)))));

  const lamp = (color: string) => lambert(color, { emissive: new Color('#000') });
  const lamps = { l: lamp('#e7ecee'), tx: lamp('#e7ecee'), on: lamp('#9adb6a') };
  lamps.on.emissive.set('#3f7a1c');
  group.add(named('led-l', box(336, 398.4, 9, 6, Y.pcb, 4, lamps.l)), named('led-tx', box(336.6, 425.5, 8, 5, Y.pcb, 4, lamps.tx)),
    named('led-rx', box(336.6, 439.5, 8, 5, Y.pcb, 4, lamp('#e7ecee'))), named('led-on', box(506, 428.3, 8, 5, Y.pcb, 4, lamps.on)));
  return { group, lamps, frame: { x: [146, 559], z: [72, 638], top: 125 }, alone: { x: [146, 559], z: [344, 638], top: 84 } };
}

/** Dos regletas de pines, una a cada lado de la placa. Los nombres van en el tapete, como en 2D: en la placa no caben. */
function sideHeaders(board: keyof typeof SIDE, prints: Prints, top: number): Object3D[] {
  const b = SIDE[board];
  const parts: Object3D[] = [];
  for (const col of [b.left, b.right]) {
    const pins = PINS[board].filter((p) => p.x === col);
    const long = pins.length * 14;
    const holes = prints.make(14, long, 5, (c) => {
      c.fillStyle = '#1a1f22'; c.fillRect(0, 0, 14, long);
      pins.forEach((_, i) => { c.fillStyle = '#050707'; c.fillRect(3, i * 14 + 3, 8, 8); c.fillStyle = '#8a7430'; c.fillRect(5, i * 14 + 5, 4, 4); });
    });
    const dark = lambert('#15191b');
    parts.push(named('header', box(col - 7, pins[0].y - 7, 14, long, top, Y.socket - top, [dark, dark, lambert('#fff', { map: holes }), dark, dark, dark])));
    const left = col === b.left;
    const names = prints.make(44, long, 5, (c) => {
      c.fillStyle = '#fff'; c.font = `600 11px ${TEXT}`; c.textAlign = left ? 'right' : 'left';
      pins.forEach((p, i) => c.fillText(pinLabel(p.id), left ? 43 : 1, i * 14 + 10.8));
    });
    const floor = noRay(new Mesh(new PlaneGeometry(44, long), new MeshBasicMaterial({ map: names, transparent: true, depthWrite: false })));
    floor.rotation.x = -Math.PI / 2;
    // A la derecha van más lejos: vistas en ángulo, la regleta les taparía la primera letra.
    parts.push(place(floor, left ? b.x - 5 - 22 : b.x + b.w + 17 + 22, 0.8, pins[0].y - 7 + long / 2));
  }
  return parts;
}

function buildPico(prints: Prints): Board {
  const { x, y: z, w, h } = PICO;
  const group = new Group();
  const base = 4;
  const top = base + 6;
  const green = '#1f6b3a';
  const face = prints.make(w, h, 5, (c) => {
    c.fillStyle = green; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#2f8450'; c.lineWidth = 1.4;
    c.stroke(new Path2D('M58 160L58 175M40 120L26 120L26 60M78 120L90 120L90 70M48 260L48 236L30 220M62 260L62 232M76 260L76 240L88 228'));
    c.fillStyle = '#c9d8cd';
    for (const [cx, cy] of [[26, 11], [90, 11], [26, 270], [90, 270]]) { c.beginPath(); c.arc(cx, cy, 5.8, 0, 7); c.fill(); }
    c.fillStyle = '#0e2d18';
    for (const [cx, cy] of [[26, 11], [90, 11], [26, 270], [90, 270]]) { c.beginPath(); c.arc(cx, cy, 4, 0, 7); c.fill(); }
  });
  group.add(named('pcb', slab(roundRect(x, z, w, h, [4, 4, 4, 4]), base, top - base, lambert('#fff', { map: cover(face, x, z, w, h) }), lambert('#0b3a1d'))));

  group.add(...sideHeaders('pico', prints, top));

  const plate = (px: number, pz: number, pw: number, pd: number, tall: number, color: string, edges?: number) => box(x + px, z + pz, pw, pd, top, tall, lambert(color), edges);
  group.add(named('usb', plate(36.4, -7, 43.4, 32, 14, METAL), box(x + 41, z - 7.6, 34, 2, top + 3, 8, lambert('#1c2225'))));
  group.add(named('bootsel', plate(43.4, 50.4, 21, 30.8, 8, '#e7ecee'), plate(46.9, 54.6, 14, 22.4, 12, '#c3cbce')));
  const chip = prints.make(40.6, 40.6, 6, (c) => {
    c.fillStyle = '#1c2225'; c.fillRect(0, 0, 41, 41);
    c.fillStyle = '#aab6ba'; c.font = `600 8px ${TEXT}`; c.textAlign = 'center'; c.fillText('RP2040', 20.3, 23);
    c.beginPath(); c.arc(6, 35, 1.8, 0, 7); c.fill();
  });
  const black = lambert('#1c2225');
  group.add(named('rp2040', box(x + 37.8, z + 112, 40.6, 40.6, top, 6, [black, black, lambert('#fff', { map: chip }), black, black, black]),
    ...Array.from({ length: 7 }, (_, i) => [plate(40.5 + i * 5.4, 109.6, 2.4, 45.4, 1.2, METAL, 0), plate(35.4, 114.7 + i * 5.4, 45.4, 2.4, 1.2, METAL, 0)]).flat()));
  group.add(named('flash', plate(44.8, 176.4, 25.2, 14, 7, '#1c2225'), ...[0, 1, 2, 3].map((i) => plate(47.4 + i * 5.7, 173.4, 2.6, 20, 1.4, METAL, 0))));
  group.add(named('swd', ...[44.1, 58.1, 72.1].map((px) => tube(x + px, z + 271.6, 4.4, top - 1, 2, GOLD, 20))));
  const l = lambert('#5d8a43', { emissive: new Color('#000') });
  group.add(named('led-gp25', plate(24.5, 15.4, 7.7, 5.6, 4, '#d5e6c8', 0), box(x + 25.4, z + 16, 5.9, 4.4, top + 4, 0.8, l, 0)));
  return { group, lamps: { l }, frame: { x: [212, 712], z: [66, 356], top: 125 }, alone: { x: [x - 48, x + w + 60], z: [z - 8, z + h + 4], top: 30 } };
}
function buildEsp32(prints: Prints): Board {
  const { x, y: z, w, h } = ESP32;
  const group = new Group();
  const base = 4;
  const top = base + 6;
  const face = prints.make(w, h, 5, (c) => {
    c.fillStyle = '#20272b'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#39444a'; c.lineWidth = 1.4;
    c.stroke(new Path2D('M46 150L46 158L20 184L20 226M108 150L108 160L132 184L132 230M60 194L60 214L50 232M94 194L94 214L104 232M77 194L77 246'));
    c.fillStyle = '#dde3e5'; c.font = `600 8px ${TEXT}`; c.textAlign = 'center';
    c.fillText('EN', 41.3, 236); c.fillText('BOOT', 112.7, 236);
    c.fillStyle = '#0c1012';
    for (const [cx, cy] of [[9, 24], [145, 24], [9, 274], [145, 274]]) { c.beginPath(); c.arc(cx, cy, 5.5, 0, 7); c.fill(); }
  });
  group.add(named('pcb', slab(roundRect(x, z, w, h, [7, 7, 7, 7]), base, top - base, lambert('#fff', { map: cover(face, x, z, w, h) }), lambert('#0c1113'))));
  group.add(...sideHeaders('esp32', prints, top));

  const plate = (px: number, pz: number, pw: number, pd: number, tall: number, color: string, edges?: number) => box(x + px, z + pz, pw, pd, top, tall, lambert(color), edges);
  // El módulo: una placa negra con la antena a la vista y el chip bajo una tapa de metal.
  const black = lambert('#111618');
  const antenna = prints.make(98, 142.8, 5, (c) => {
    c.fillStyle = '#111618'; c.fillRect(0, 0, 98, 143);
    c.strokeStyle = GOLD; c.lineWidth = 4.2; c.stroke(new Path2D('M9.8 32.2V8.4h12.6v18.2h12.6V8.4h12.6v18.2h12.6V8.4h12.6v18.2h14V8.4'));
  });
  group.add(named('antenna', box(x + 28, z + 2.8, 98, 142.8, top, 3, [black, black, lambert('#fff', { map: antenna }), black, black, black])));
  const lid = prints.make(89.6, 99.4, 5, (c) => {
    c.fillStyle = METAL; c.fillRect(0, 0, 90, 100);
    c.fillStyle = '#5e6a6f'; c.textAlign = 'center'; c.font = `700 15px ${TITLE}`; c.fillText('ESP32', 44.8, 46);
    c.font = `600 7.5px ${TEXT}`; c.fillText('WROOM-32', 44.8, 60);
  });
  const metal = lambert('#aeb8bb');
  group.add(named('esp32', box(x + 32.2, z + 42, 89.6, 99.4, top + 3, 13, [metal, metal, lambert('#fff', { map: lid }), metal, metal, metal])));
  group.add(named('usbserial', plate(60.2, 156.8, 33.6, 33.6, 6, '#0c1012'),
    ...Array.from({ length: 6 }, (_, i) => [plate(62.6 + i * 5.2, 154.4, 2.4, 38.4, 1.2, METAL, 0), plate(57.8, 159.2 + i * 5.2, 38.4, 2.4, 1.2, METAL, 0)]).flat()));
  for (const [name, px] of [['reset', 30.8], ['boot', 102.2]] as const)
    group.add(named(name, plate(px, 240.8, 21, 21, 8, METAL), tube(x + px + 10.5, z + 251.3, 5.6, top + 8, 5, '#20272b', 20)));
  group.add(named('usb', plate(54.6, 250.6, 44.8, 40.6, 14, METAL), box(x + 59.4, z + 289.8, 35.2, 2, top + 3, 8, lambert('#1c2225'))));
  const power = lambert('#ff6b5e', { emissive: new Color('#7a1f18') });
  const l = lambert('#2d5f86', { emissive: new Color('#000') });
  group.add(named('led-power', plate(35.4, 167, 11.8, 9, 3, '#dfe5e7', 0), box(x + 36.4, z + 168, 9.8, 7, top + 3, 1.2, power, 0)),
    named('led-d2', plate(105.4, 167, 11.8, 9, 3, '#dfe5e7', 0), box(x + 106.4, z + 168, 9.8, 7, top + 3, 1.2, l, 0)));
  return { group, lamps: { l }, frame: { x: [-112, 478], z: [22, 314], top: 125 }, alone: { x: [x - 38, x + w + 50], z: [z - 8, z + h + 4], top: 30 } };
}
export const BUILD: Record<BoardId, (prints: Prints) => Board> = { uno: buildUno, esp32: buildEsp32, pico: buildPico };
const MOUNTS = [[545, 540], [545, 456], [258, 358]] as const;

export function buildProto(prints: Prints) {
  const face = prints.make(266, 196, 6, (c) => {
    c.translate(-212, -72);
    c.fillStyle = '#f7f5ef'; c.fillRect(212, 72, 266, 196);
    for (const h of HOLES) {
      c.fillStyle = '#fff'; c.fillRect(h.x - 3.4, h.y - 3.4, 6.8, 7.6);
      c.fillStyle = '#4a4f4c'; c.fillRect(h.x - 3, h.y - 3, 6, 6);
      c.fillStyle = '#23282a'; c.fillRect(h.x - 3, h.y - 3, 6, 2.6);
    }
    c.fillStyle = '#3c5049'; c.font = `500 9.5px ${TEXT}`; c.textAlign = 'center';
    for (const n of [1, 5, 10, 15]) c.fillText(String(n), spot(`bb.a${n}`).x, 85);
    for (const h of HOLES) if (/^bb\.[a-j]1$/.test(h.id)) c.fillText(h.id[3], 220.5, h.y + 3);
  });
  const map = cover(face, 212, 72, 266, 196);
  const side = lambert('#dcdad0');
  const top = () => lambert('#fff', { map });
  return named('proto',
    slab(roundRect(212, 72, 266, 91.7, [7, 7, 0, 0]), 0, Y.proto, top(), side),
    slab(roundRect(212, 176.3, 266, 91.7, [0, 0, 7, 7]), 0, Y.proto, top(), side),
    box(212.4, 163, 265.2, 14, 0, 30, lambert('#cfccc0'), 0));
}

/** Destello redondo, suave en el borde. */
let halo: CanvasTexture | null = null;
function glow(size: number, color: string, opacity: number) {
  halo ??= (() => {
    const el = document.createElement('canvas'); el.width = el.height = 128;
    const c = el.getContext('2d')!;
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    return new CanvasTexture(el);
  })();
  const s = noRay(new Sprite(new SpriteMaterial({ map: halo, color, opacity, blending: AdditiveBlending, depthWrite: false, transparent: true })));
  s.scale.set(size, size, 1);
  return s;
}
/** Zona invisible que hace más fácil acertar. Se puede tocar, pero no se dibuja. */
const target = (g: BufferGeometry) => { const m = new Mesh(g, new MeshBasicMaterial()); m.visible = false; return m; };

function buildLed(part: Extract<Part, { kind: 'led' }>, level: number) {
  const lit = level > 0;
  const light = Math.sqrt(level);
  const g = new Group();
  const a = at(spot(part.anode), Y.proto);
  const k = at(spot(part.cathode), Y.proto);
  const mid = a.clone().add(k).multiplyScalar(0.5);
  const dir = a.clone().sub(k).normalize();
  const base = Y.proto + 24;
  const metal = lambert('#aeb8bb');
  const art = LED_ART[ledColor(part)];
  const color = lit ? art.on3 : art.off3;
  const lens = () => lambert(color, { transparent: true, opacity: lit ? 0.95 : 0.88, emissive: new Color(lit ? art.deep : '#000'), emissiveIntensity: lit ? 0.9 * light : 1 });
  const leg = (from: Vector3, side: number, up: number) => rod(from.clone().setY(Y.proto - 6), mid.clone().addScaledVector(dir, side * 7).setY(up), 1.7, metal);
  const dome = new Mesh(new SphereGeometry(15, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), lens());
  dome.castShadow = true;
  g.add(leg(a, 1, base + 14), leg(k, -1, base + 10), place(solid(new CylinderGeometry(18.5, 18.5, 6, 32), lens(), 0.3), mid.x, base + 3, mid.z),
    place(solid(new CylinderGeometry(15, 15, 24, 32, 1, true), lens(), 0), mid.x, base + 18, mid.z), place(dome, mid.x, base + 30, mid.z));
  // Signo + en la pata larga, como en la vista 2D.
  const plus = lambert('#b3261e');
  const p = mid.clone().addScaledVector(dir, 17);
  g.add(box(p.x - 4, p.z - 1, 8, 2, Y.proto, 0.8, plus, 0), box(p.x - 1, p.z - 4, 2, 8, Y.proto, 0.8, plus, 0));
  if (lit) g.add(place(glow(190, art.halo, 0.55 * light), mid.x, base + 24, mid.z), place(glow(70, art.core3, 0.8 * light), mid.x, base + 26, mid.z));
  g.add(place(target(new CylinderGeometry(20, 14, 78, 10)), mid.x, Y.proto + 36, mid.z));
  return g;
}
function buildResistor(part: Extract<Part, { kind: 'resistor' }>) {
  const g = new Group();
  const a = at(spot(part.a), Y.proto);
  const b = at(spot(part.b), Y.proto);
  const metal = lambert('#aeb8bb');
  const y = Y.proto + 9;
  const dir = b.clone().sub(a).normalize();
  const mid = a.clone().add(b).multiplyScalar(0.5).setY(y);
  const wire = new CatmullRomCurve3([a.clone().setY(Y.proto - 6), a.clone().setY(y - 4), a.clone().addScaledVector(dir, 4).setY(y), b.clone().addScaledVector(dir, -4).setY(y), b.clone().setY(y - 4), b.clone().setY(Y.proto - 6)], false, 'catmullrom', 0.2);
  const lead = new Mesh(new TubeGeometry(wire, 40, 1.4, 6), metal);
  lead.castShadow = true;
  const body = new Group();
  const beige = lambert('#e5cfa0');
  const core = new Mesh(new CapsuleGeometry(5.4, 26, 6, 18), beige);
  core.castShadow = true;
  body.add(core, ...[-13, 13].map((v) => { const s = new Mesh(new SphereGeometry(6.6, 16, 12), beige); s.scale.y = 0.85; s.castShadow = true; return place(s, 0, v, 0); }));
  const [first, second, zeros] = bands(part.ohms).tones;
  for (const [v, c, r] of [[-12.5, first, 6.9], [-5, second, 5.7], [2, zeros, 5.7], [12, '#cfa53a', 6.9]] as const) body.add(place(new Mesh(new CylinderGeometry(r, r, 3.4, 18), lambert(c)), 0, v, 0));
  body.position.copy(mid);
  body.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir);
  const zone = target(new CapsuleGeometry(10, a.distanceTo(b) - 16, 4, 8));
  zone.position.copy(mid); zone.quaternion.copy(body.quaternion);
  g.add(lead, body, zone);
  return g;
}

/** Pata de metal, desde el agujero hasta la pieza. */
const pin = (p: Point, y: number, dz = 0) => { const s = spot(p); return rod(new Vector3(s.x, Y.proto - 6, s.y), new Vector3(s.x, y, s.y + dz), 2, lambert('#aeb8bb')); };
/** Lo que se mueve de una pieza sin tener que construirla de nuevo. */
export type Pose = (value: number) => void;
const zone = (name: string, ...children: Object3D[]) => { const g = new Group(); g.userData.zone = name; g.add(...children); return g; };
/** Altura a la que se agarra cada parte: por ahí pasa el plano que sigue al puntero. */
export const GRIP = { perilla: Y.proto + 44, cuerpo: 40, enchufe: Y.proto };

function buildButton(part: Button) {
  const g = new Group();
  const [a, b, c] = terminals(part).map(spot);
  const x = (a.x + b.x) / 2;
  const z = (a.y + c.y) / 2;
  const base = Y.proto + 3;
  const cap = new Group().add(tube(x, z, 11, base + 14, 14, '#e0b64a'));
  g.add(...terminals(part).map((t) => { const s = spot(t); return box(s.x - 2, Math.min(s.y, z + (s.y > z ? 15 : 0)), 4, Math.abs(s.y - z) - 15, base + 3, 2, lambert('#aeb8bb'), 0); }),
    ...terminals(part).map((t) => pin(t, base + 4)), box(x - 18, z - 16, 36, 32, base, 17, lambert('#30393d')), box(x - 15, z - 13, 30, 26, base + 17, 1, lambert(METAL), 0), cap);
  g.userData.pose = ((v) => { cap.position.y = v ? -5 : 0; }) satisfies Pose;
  return g;
}
function buildPot(part: Pot) {
  const g = new Group();
  const c = knobAt(part);
  const half = POT.size / 2;
  const base = Y.proto + 2;
  const mark = box(-2.2, -POT.knob + 1.5, 4.4, 17, 30, 0.8, lambert('#10201c'), 0);
  const ribs = Array.from({ length: 18 }, (_, i) => { const t = (i / 18) * Math.PI * 2; return place(new Mesh(new CylinderGeometry(1.3, 1.3, 13, 6), lambert('#c3cbce')), Math.sin(t) * POT.knob, 22, Math.cos(t) * POT.knob); });
  const knob = place(zone('perilla', tube(0, 0, POT.knob, 14, 16, '#e7ecee', 36), mark, ...ribs), c.x, base + 14, c.y);
  g.add(...terminals(part).map((t) => pin(t, base + 7, -POT.gap)), box(c.x - half, c.y - half, POT.size, POT.size, base, 26, lambert('#2a73b5')), tube(c.x, c.y, 8, base + 26, 4, METAL), knob);
  g.userData.pose = ((v) => { knob.rotation.y = -(((v - 0.5) * SWEEP) * Math.PI) / 180; }) satisfies Pose;
  return g;
}
/** De pie sobre sus patas, mirando hacia quien está sentado frente al tapete. Más pequeño que el real, como en 2D. */
const SONAR = { w: 156.8, h: 74, lift: 22 };
function buildSonar(part: Sonar) {
  const g = new Group();
  const l = terminals(part).map(spot);
  const x = (l[0].x + l[3].x) / 2;
  const z = l[0].y;
  const base = Y.proto + SONAR.lift;
  const eye = (dx: number) => {
    const ring = (r: number, depth: number, at: number, color: string) => { const m = solid(new CylinderGeometry(r, r, depth, 40), lambert(color), 0.3); m.rotation.x = Math.PI / 2; return place(m, x + dx, base + 40, z + at); };
    return [ring(30, 30, 13, '#d5dbdd'), ring(24, 2, 28, '#2a3033'), ring(8, 2, 29, '#59646a')];
  };
  g.add(...terminals(part).map((t) => pin(t, base + 6)), box(l[0].x - 7, z - 7, 3 * PITCH + 14, 9, base - 8, 9, lambert('#17191a')),
    box(x - SONAR.w / 2, z - 7, SONAR.w, 5, base, SONAR.h, lambert('#1f5fa8')), box(x - 9, z - 2, 18, 8, base + 60, 10, lambert(METAL)), ...eye(-40.6), ...eye(40.6));
  return g;
}
/** De pie sobre sus patas, con la rejilla hacia quien está sentado frente al tapete. */
const DHT = { w: 72.8, h: 86, d: 32, lift: 18 };
function buildDht(part: Dht) {
  const g = new Group();
  const l = terminals(part).map(spot);
  const x = (l[0].x + l[3].x) / 2 - DHT.w / 2;
  const z = l[0].y - DHT.d / 2;
  const base = Y.proto + DHT.lift;
  const slots = [0, 1, 2, 3, 4].flatMap((row) => [0, 1, 2].map((col) => box(x + 11.2 + col * 18.2, z + DHT.d - 0.4, 12.6, 0.9, base + DHT.h - 17 - row * 14, 7.5, lambert('#14557e'), 0)));
  g.add(...terminals(part).map((t) => pin(t, base + 4)), box(x, z, DHT.w, DHT.d, base, DHT.h, lambert('#3ba0db')), ...slots);
  return g;
}
/** De pie sobre sus patas. Su luz verde enciende cuando ve blanco: `pose` recibe 1 si ve negro. */
const LINE_SENSOR = { w: 66, h: 80, lift: 18 };
function buildLine(part: LineSensor) {
  const g = new Group();
  const l = terminals(part).map(spot);
  const x = (l[0].x + l[3].x) / 2 - LINE_SENSOR.w / 2;
  const z = l[0].y;
  const base = Y.proto + LINE_SENSOR.lift;
  const eye = (dx: number, color: string) => { const m = solid(new SphereGeometry(5.6, 18, 12), lambert(color), 0); return place(m, x + dx, base + 67, z + 8); };
  const lamp = box(x + 57, z - 1, 5, 3, base + 63, 7, lambert('#3f6b4a'), 0);
  g.add(...terminals(part).map((t) => pin(t, base + 6)), box(l[0].x - 7, z - 7, 3 * PITCH + 14, 9, base - 8, 9, lambert('#17191a')), box(x, z - 6, LINE_SENSOR.w, 5, base, LINE_SENSOR.h, lambert('#24387a')),
    box(x + 4, z - 1, 32, 8, base + 58, 18, lambert('#0c1012')), eye(12.5, '#9fb4ff'), eye(27.5, '#3a4347'),
    box(x + 41, z - 1, 13, 8, base + 60, 13, lambert('#3ba0db')), box(x + 44, z + 7, 7, 0.6, base + 65.5, 2, lambert('#fff'), 0), box(x + 46.5, z + 7, 2, 0.6, base + 63, 7, lambert('#fff'), 0),
    box(x + 10, z - 1, 20, 4, base + 30, 13, lambert('#0c1012')), lamp);
  const [on, off] = [new MeshBasicMaterial({ color: '#7bf08a' }), lambert('#3f6b4a')];
  g.userData.pose = ((v) => { lamp.material = v ? off : on; }) satisfies Pose;
  return g;
}
/** Un cilindro con un agujero arriba, por donde sale el sonido. Deja sitio a los cables de sus patas. */
const BUZZER = { r: 26, h: 42, lift: 4 };
function buildBuzzer(part: Buzzer) {
  const g = new Group();
  const [a, b] = terminals(part).map(spot);
  const x = (a.x + b.x) / 2;
  const base = Y.proto + BUZZER.lift;
  const top = base + BUZZER.h;
  const plus = [box(a.x + 5, a.y - 12, 8, 2, top, 0.8, lambert('#e7ecee'), 0), box(a.x + 8, a.y - 15, 2, 8, top, 0.8, lambert('#e7ecee'), 0)];
  const waves = noRay(new Group().add(...[0, 1, 2].map((n) => {
    const m = new Mesh(new TorusGeometry(14 + n * 11, 1.5, 8, 44), new MeshBasicMaterial({ color: '#ffc928', transparent: true, opacity: 0.95 - n * 0.25 }));
    m.rotation.x = Math.PI / 2;
    return place(noRay(m), x, top + 12 + n * 12, a.y);
  })));
  waves.visible = false;
  g.add(...terminals(part).map((t) => pin(t, base + 3)), tube(x, a.y, BUZZER.r, base, BUZZER.h, '#262e32', 40), tube(x, a.y, 5, top, 0.6, '#05090b'), ...plus, waves);
  g.userData.pose = ((v) => { waves.visible = v > 0; }) satisfies Pose;
  return g;
}
const STRANDS = ['#7a4a21', '#e5352b', '#ff9f45'];
const SERVO = { w: 90.7, d: 46, h: 82 };
function buildServo(part: Servo) {
  const g = new Group();
  const l = terminals(part).map(spot);
  const { x, y: z } = part;
  const side = servoSide(part);
  const blue = () => lambert('#2f86d6');
  const { w, d, h } = SERVO;
  const cable = l.map((s, i) => {
    const curve = new CatmullRomCurve3([
      new Vector3(s.x, Y.proto + 20, s.y), new Vector3(s.x, Y.proto + 44, s.y - 4), new Vector3((s.x + x - (side * w) / 2) / 2, Y.proto + 30, (s.y + z) / 2),
      new Vector3(x - side * (w / 2 + 16), 16, z + (i - 1) * 6), new Vector3(x - side * (w / 2 - 4), 14, z + (i - 1) * 6),
    ], false, 'centripetal');
    const m = new Mesh(new TubeGeometry(curve, 48, 3, 8), lambert(STRANDS[i]));
    m.castShadow = true;
    return m;
  });
  const holes = [16, 26, 36].map((r) => place(new Mesh(new CylinderGeometry(1.7, 1.7, 0.6, 10), lambert('#59646a')), r, 6.2, 0));
  const arm = slab(roundRect(-8, -7.5, 56, 15, [7, 6, 6, 7]), 0, 6, lambert('#f7f5ef'), lambert('#dcd9cf'));
  const horn = place(new Group().add(arm, tube(0, 0, 10, 0, 9, '#f7f5ef'), tube(0, 0, 3.5, 9, 1.5, METAL), ...holes), x, h + 24, z);
  g.add(zone('enchufe', box(l[0].x - 7, l[0].y - 7, 2 * PITCH + 14, 14, Y.proto, 24, lambert('#17191a')), ...terminals(part).map((t) => pin(t, Y.proto + 2))), ...cable,
    zone('cuerpo', box(x - w / 2, z - d / 2, w, d, 0, h, blue()), box(x - 59.5, z - d / 2, 119, d, h - 26, 7, blue()), tube(x, z, 21, h, 14, '#2f86d6'), tube(x + side * -22, z, 9, h, 14, '#2f86d6'), tube(x, z, 6, h + 14, 10, '#e7ecee'), horn));
  g.userData.pose = ((v) => { horn.rotation.y = (v * Math.PI) / 180; }) satisfies Pose;
  return g;
}
/** Sus pines quedan a la altura del protoboard, así que los cables se conectan igual que en él. */
function buildDriver() {
  const { x, y: z, w, h } = DRIVER;
  const g = new Group();
  const base = 12;
  const face = 20;
  const prints = new Prints();
  const print = prints.make(w, h, 4, (c) => {
    c.fillStyle = '#b3261e'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d4483f'; c.lineWidth = 2;
    c.stroke(new Path2D('M60 114H90V160M177 114H150V160M148 200V168M162 200V176M176 200V176M190 200V168'));
    c.fillStyle = '#fff'; c.font = `600 10px ${TEXT}`;
    c.fillText('Motor izq.', 12, 94); c.textAlign = 'right'; c.fillText('Motor der.', w - 12, 94); c.textAlign = 'center';
    for (const [t, dx] of [['12V', -27.5], ['GND', 0], ['5V', 27.5]] as const) c.fillText(t, DRIVER_AT.gnd + dx, 190);
    c.fillText('Batería', DRIVER_AT.gnd - 13.7, 176);
    c.textAlign = 'left';
    ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'].forEach((t, i) => { c.save(); c.translate(DRIVER_AT.ena + i * PITCH + 3.5, 206); c.rotate(-Math.PI / 2); c.fillText(t, 0, 0); c.restore(); });
  });
  void prints.fonts();
  const screw = (px: number, pz: number, top: number) => tube(x + px, z + pz, 8, top, 1.5, '#d5dbdd', 20);
  const lead = (color: string, ...points: [number, number, number][]) => {
    const m = new Mesh(new TubeGeometry(new CatmullRomCurve3(points.map(([px, py, pz]) => new Vector3(x + px, py, z + pz)), false, 'centripetal'), 24, 3, 8), lambert(color));
    m.castShadow = true;
    return m;
  };
  const block = (px: number, pz: number, pw: number, pd: number) => box(x + px, z + pz, pw, pd, face, 40, lambert('#2f86d6'));
  g.add(
    slab(roundRect(x, z, w, h, [5, 5, 5, 5]), base, face - base, lambert('#fff', { map: cover(print, x, z, w, h) }), lambert('#6d1510')),
    ...[[14, 14], [223, 14], [14, 223], [225, 225]].map(([px, pz]) => tube(x + px, z + pz, 6, 0, face + 3, '#d5dbdd', 16)),
    ...Array.from({ length: 8 }, (_, i) => box(x + 56 + i * 15.9, z + 6, 7, 62, face, 118, lambert('#22282b'))), box(x + 56, z + 30, 118, 12, face, 118, lambert('#15191b'), 0),
    box(x + 86, z + 68, 65, 20, face, 80, lambert('#15191b')), box(x + 104, z + 116, 29, 24, face, 14, lambert('#15191b')),
    ...[78, 159].flatMap((px) => [tube(x + px, z + 132, 16, face, 56, '#2a3033'), tube(x + px, z + 132, 15, face + 56, 1, '#c3cbce')]),
    block(0, 100, 41, 56), block(196, 100, 41, 56), block(26.5, 197, 83, 40),
    ...[[22, 114], [22, 142], [215, 114], [215, 142], [40.5, 217], [68, 217], [95.5, 217]].map(([px, pz]) => screw(px, pz, face + 40)),
    lead('#e5352b', [4, 34, 114], [-14, 30, 114], [-26, 4, 112]), lead('#17191a', [4, 34, 142], [-14, 30, 142], [-26, 4, 144]),
    lead('#e5352b', [233, 34, 114], [251, 30, 114], [263, 4, 112]), lead('#17191a', [233, 34, 142], [251, 30, 142], [263, 4, 144]),
    lead('#e5352b', [40.5, 34, 234], [38, 26, 248], [8, 4, 250], [-26, 4, 250]), lead('#17191a', [58, 34, 234], [54, 26, 256], [20, 4, 260], [-26, 4, 260]),
    box(x + 127, z + 210, 84, 14, face, 14, lambert('#15191b')), ...[148, 162, 176, 190].map((px) => box(x + px - 1.8, z + DRIVER_AT.y - 1.8, 3.6, 3.6, face + 14, 24, lambert(GOLD), 0)),
    ...[134, 204].map((px) => box(x + px - 6, z + 206, 12, 22, face + 14, 26, lambert('#3a4347'))),
  );
  return g;
}
/** `level`: brillo del LED, de 0 a 1. */
export function buildPart(p: Part, level = 0): Group {
  switch (p.kind) {
    case 'led': return buildLed(p, level);
    case 'resistor': return buildResistor(p);
    case 'button': return buildButton(p);
    case 'pot': return buildPot(p);
    case 'sonar': return buildSonar(p);
    case 'servo': return buildServo(p);
    case 'dht': return buildDht(p);
    case 'line': return buildLine(p);
    case 'buzzer': return buildBuzzer(p);
    case 'driver': return buildDriver();
  }
}
/** Esquinas de lo que sobresale del protoboard, para que la cámara no lo deje fuera. */
export function partCorners(p: Part): Vector3[] {
  if (p.kind === 'driver') return [DRIVER.x, DRIVER.x + DRIVER.w].flatMap((x) => [DRIVER.y, DRIVER.y + DRIVER.h].flatMap((z) => [new Vector3(x, 0, z), new Vector3(x, z === DRIVER.y ? 138 : 60, z)]));
  if (p.kind !== 'sonar' && p.kind !== 'servo' && p.kind !== 'dht' && p.kind !== 'line') return [];
  const [a] = terminals(p).map(spot);
  const [x, z, w, d, top] = p.kind === 'servo' ? [p.x, p.y, 62, SERVO.d / 2, SERVO.h + 34]
    : p.kind === 'dht' ? [a.x + 1.5 * PITCH, a.y, DHT.w / 2, DHT.d / 2, Y.proto + DHT.lift + DHT.h]
      : p.kind === 'line' ? [a.x + 1.5 * PITCH, a.y, LINE_SENSOR.w / 2, 8, Y.proto + LINE_SENSOR.lift + LINE_SENSOR.h] : [a.x + 1.5 * PITCH, a.y, SONAR.w / 2, 8, Y.proto + SONAR.lift + SONAR.h];
  return [-w, w].flatMap((dx) => [-d, d].flatMap((dz) => [0, top].map((y) => new Vector3(x + dx, y, z + dz))));
}
/** Punto alto de la pieza, para colgarle el menú y el nombre. */
export function partTop(p: Part) {
  const l = terminals(p).map(spot);
  const [a, b] = [l[0], l[l.length - 1]];
  const mid = (y: number) => new Vector3((a.x + b.x) / 2, y, (a.y + b.y) / 2);
  switch (p.kind) {
    case 'led': return mid(Y.proto + 72);
    case 'resistor': return mid(Y.proto + 18);
    case 'button': return mid(Y.proto + 34);
    case 'pot': { const c = knobAt(p); return new Vector3(c.x, Y.proto + 48, c.y); }
    case 'sonar': return mid(Y.proto + SONAR.lift + SONAR.h + 4);
    case 'servo': return new Vector3(p.x, SERVO.h + 36, p.y);
    case 'dht': return mid(Y.proto + DHT.lift + DHT.h + 4);
    case 'line': return mid(Y.proto + LINE_SENSOR.lift + LINE_SENSOR.h + 4);
    case 'buzzer': return mid(Y.proto + BUZZER.lift + BUZZER.h + 4);
    case 'driver': return new Vector3(DRIVER.x + DRIVER.w / 2, 140, DRIVER.y + 40);
  }
}

const PLUG = 30;
/** Extremos y dobleces del cable. Sin dobleces hace un arco, así que no necesita el recorrido automático de 2D. */
export const wirePath3 = (w: BenchWire) => [spot(w.from), ...(w.bends ?? []), spot(w.to)].map(({ x, y }) => ({ x, y }));
/** El cable pasa por los mismos dobleces que en 2D, levantado del tapete. `lift` separa los arcos entre sí. */
function wireCurve(from: Vector3, bends: { x: number; y: number }[], to: Vector3, lift: number) {
  const apex = () => from.clone().add(to).multiplyScalar(0.5).setY(Math.max(from.y, to.y) + PLUG + 16 + Math.min(60, from.distanceTo(to) * 0.22) + lift);
  const middle = bends.length ? bends.map((b) => at(b, Y.wire)) : [apex()];
  const up = (v: Vector3, d: number) => v.clone().setY(v.y + d);
  return new CatmullRomCurve3([up(from, PLUG - 4), up(from, PLUG + 5), ...middle, up(to, PLUG + 5), up(to, PLUG - 4)], false, 'centripetal');
}
const plug = (v: Vector3) => place(solid(new BoxGeometry(10.5, PLUG, 10.5), lambert('#1a1f22')), v.x, v.y + PLUG / 2, v.z);

let dashes: CanvasTexture | null = null;
export function buildWire(w: BenchWire, colors: { signals: string[]; vcc: string }, selected = false) {
  const g = new Group();
  const p = wirePath3(w);
  const a = at(p[0], topOf(w.from));
  const b = at(p[p.length - 1], topOf(w.to));
  const role = wireRole(w);
  // Un puente entre agujeros va más bajo, para no tapar las piezas.
  const low = parsePin(w.from) || parsePin(w.to) ? 0 : -22;
  const curve = wireCurve(a, p.slice(1, -1), b, low + (role === 'gnd' ? 0 : 7 + (w.tone % 5) * 7));
  const parts = Math.min(180, 32 + p.length * 14);
  let skin: Material;
  if (role === 'gnd') {
    // Negro con guiones blancos, igual que en 2D: el negro solo se pierde sobre el tapete.
    dashes ??= (() => {
      const el = document.createElement('canvas'); el.width = 64; el.height = 64;
      const c = el.getContext('2d')!;
      c.fillStyle = '#17191a'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#fff';
      for (const v of [4, 25, 46]) c.fillRect(8, v, 30, 6);
      const t = new CanvasTexture(el); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping;
      return t;
    })();
    const map = dashes.clone();
    map.repeat.set(Math.round(curve.getLength() / 16), 1);
    skin = lambert('#fff', { map });
  } else skin = lambert(role === 'vcc' ? colors.vcc : colors.signals[w.tone % colors.signals.length]);
  const cable = new Mesh(new TubeGeometry(curve, parts, 3.6, 10), skin);
  cable.castShadow = cable.receiveShadow = true;
  g.add(cable, plug(a), plug(b), target(new TubeGeometry(curve, 40, 5.5, 6)));
  if (selected) g.add(noRay(new Mesh(new TubeGeometry(curve, parts, 7, 10), new MeshBasicMaterial({ color: '#ffc928', transparent: true, opacity: 0.4, depthWrite: false }))));
  return g;
}
export function buildPending(from: Vector3, to: Vector3) {
  const curve = new CatmullRomCurve3([from, from.clone().setY(from.y + 34), to.clone().setY(to.y + 34), to]);
  return noRay(new Mesh(new TubeGeometry(curve, 40, 3.6, 8), new MeshBasicMaterial({ color: '#ffc928', transparent: true, opacity: 0.85 })));
}

const accent = (more = {}) => new MeshBasicMaterial({ color: '#ffc928', transparent: true, depthTest: false, ...more });
const above = <T extends Object3D>(o: T) => { o.renderOrder = 10; return noRay(o); };
export function buildRing(p: Point) {
  const r = above(new Mesh(new TorusGeometry(8.5, 1.5, 8, 28), accent()));
  r.rotation.x = Math.PI / 2;
  return place(r, spot(p).x, topOf(p) + 1, spot(p).y);
}
/** Marco alrededor de una parte de la placa. */
export function buildFrame({ x, y, w, h, top }: Place) {
  const g = new Group();
  const bar = (cx: number, cz: number, dx: number, dz: number) => g.add(place(above(new Mesh(new BoxGeometry(dx, 3, dz), accent())), cx, top + 2, cz));
  for (const s of [-3, h + 3]) bar(x + w / 2, y + s, w + 9, 3);
  for (const s of [-3, w + 3]) bar(x + s, y + h / 2, 3, h + 9);
  return g;
}
export function buildCursor(p: Point) {
  const g = new Group();
  for (const [r0, r1, color, order] of [[8, 13.5, '#10201c', 10], [9, 12.5, '#ffc928', 11]] as const) {
    const m = noRay(new Mesh(new RingGeometry(r0, r1, 4, 1, Math.PI / 4), accent({ color, side: DoubleSide })));
    m.rotation.x = -Math.PI / 2; m.renderOrder = order;
    g.add(m);
  }
  return place(g, spot(p).x, topOf(p) + 1.5, spot(p).y);
}
/** Los cinco agujeros que están unidos por dentro con el que se señala. */
export function buildStrip(p: Point) {
  const [, row, col] = /^bb\.([a-j])(\d+)$/.exec(p)!;
  const m = above(new Mesh(new BoxGeometry(12, 1, 68), accent({ opacity: 0.5 })));
  return place(m, spot(`bb.a${col}`).x, Y.proto + 0.5, row <= 'e' ? 121 : 219);
}
export function buildHandle(id: string, v: Vector3, small = false) {
  const g = new Group();
  g.userData.handle = id;
  const ball = (r: number, color: string, order: number) => { const m = noRay(new Mesh(new SphereGeometry(r, 16, 12), accent({ color }))); m.renderOrder = order; return m; };
  if (small) g.add(ball(3.4, '#10201c', 10), ball(2.6, '#fff', 11));
  else { g.add(ball(6.2, '#10201c', 10), ball(4.8, '#fff', 11), target(new SphereGeometry(12, 8, 6))); }
  g.position.copy(v);
  return g;
}
export function buildDanger(v: Vector3) {
  const g = new Group();
  g.add(above(new Mesh(new TorusGeometry(44, 3.4, 8, 48), accent({ color: '#fff' }))), above(new Mesh(new TorusGeometry(44, 2.2, 8, 48), accent({ color: '#b3261e' }))));
  g.children[1].renderOrder = 11;
  g.userData.billboard = true;
  g.position.copy(v);
  return g;
}

/** Vuelve translúcida una pieza y la quita del alcance del puntero. */
export function fade(o: Object3D, opacity: number) {
  o.traverse((c) => {
    noRay(c);
    c.castShadow = false;
    const m = (c as Mesh).material as Material | Material[] | undefined;
    for (const x of m ? [m].flat() : []) { x.transparent = true; x.opacity *= opacity; }
  });
  return o;
}
export function dispose(o: Object3D) {
  o.traverse((c) => {
    const { geometry, material } = c as Mesh;
    // Los destellos comparten geometría y textura entre sí.
    if (geometry && !(c instanceof Sprite)) geometry.dispose();
    for (const m of material ? [material].flat() : []) { const map = (m as MeshLambertMaterial).map; if (map && map !== halo) map.dispose(); m.dispose(); }
  });
}
