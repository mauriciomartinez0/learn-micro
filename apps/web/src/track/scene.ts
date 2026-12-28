import { BufferAttribute, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { BEAM, BOX, CAR, LINE, SQUARE, type CarPose, type Track, type TrackPoint } from '@learn-micro/core-circuit';
import { box, cover, lambert, noRay, place, Prints, roundRect, slab, solid, TEXT, TITLE, tube, type Board } from '../space/models';
import { lineArt } from './TrackFlat';

/** Unidades de la escena por centímetro. La pista mide así lo mismo que el tapete, y sirven la misma cámara y las mismas luces. */
export const CM = 4;
/** Altura del piso de la pista. */
export const FLOOR = 4;
const INK = '#10201c';
const over = (p: TrackPoint, y: number) => new Vector3(p.x * CM, y, p.y * CM);

export const buildTrack = ({ w, h, start, end, line }: Track) => (prints: Prints): Board => {
  const [W, H] = [w * CM, h * CM];
  const face = prints.make(w, h, 14, (c) => {
    c.fillStyle = '#f7f5ef'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d3d0c4'; c.lineWidth = 0.4;
    for (let x = SQUARE; x < w; x += SQUARE) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = SQUARE; y < h; y += SQUARE) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = INK; c.lineWidth = 0.7;
    const right = w - SQUARE;
    c.stroke(new Path2D(`M${right - SQUARE} ${h - 4}V${h - 2}H${right}V${h - 4}`));
    c.fillStyle = '#3c5049'; c.textAlign = 'center'; c.font = `500 4.5px ${TEXT}`; c.fillText('20 cm', right - SQUARE / 2, h - 4.5);
    c.save();
    c.translate(start.x, start.y); c.rotate((start.angle * Math.PI) / 180);
    c.strokeStyle = '#1b554c'; c.lineWidth = 0.9; c.setLineDash([2.4, 1.6]);
    c.beginPath(); c.roundRect(-CAR.w / 2 - 1.5, -CAR.l / 2 - 1.5, CAR.w + 3, CAR.l + 3, 3); c.stroke();
    c.restore();
    c.fillStyle = INK; c.font = `700 6px ${TITLE}`;
    c.fillText('Salida', start.x, start.y + CAR.l / 2 + 7);
    if (line) {
      const { path, stripe, name } = lineArt(line);
      c.setLineDash([]); c.lineJoin = 'round'; c.strokeStyle = INK;
      c.lineWidth = LINE.width; c.stroke(new Path2D(path));
      c.lineWidth = LINE.depth; c.stroke(new Path2D(stripe));
      c.fillText('Meta', name.x, name.y);
    }
    if (!end) return;
    const cell = SQUARE / 5;
    c.fillStyle = '#fff'; c.fillRect(end.x - SQUARE / 2, end.y - SQUARE / 2, SQUARE, SQUARE);
    c.fillStyle = INK;
    for (let i = 0; i < 25; i += 2) c.fillRect(end.x - SQUARE / 2 + (i % 5) * cell, end.y - SQUARE / 2 + Math.floor(i / 5) * cell, cell, cell);
    c.fillText('Meta', end.x, end.y + SQUARE / 2 + 6);
  });
  const wall = (x: number, z: number, dx: number, dz: number) => box(x, z, dx, dz, 0, 16, lambert('#1b554c'));
  const group = new Group().add(
    slab(roundRect(0, 0, W, H, [2, 2, 2, 2]), 0, FLOOR, lambert('#dcd9ce', { map: cover(face, 0, 0, W, H) }), lambert('#dcdad0')),
    wall(-8, -8, W + 16, 8), wall(-8, H, W + 16, 8), wall(-8, 0, 8, H), wall(W, 0, 8, H),
  );
  return { group, frame: { x: [-8, W + 8], z: [-8, H + 8], top: 30 } };
};

/** Una marca por la que hay que pasar. */
export function buildMark(p: TrackPoint, n: number, passed: boolean) {
  const prints = new Prints();
  const t = prints.make(12, 12, 14, (c) => {
    c.fillStyle = passed ? '#166534' : '#ffc928'; c.fillRect(0, 0, 12, 12);
    c.fillStyle = passed ? '#fff' : INK; c.font = `700 7.5px ${TITLE}`; c.textAlign = 'center'; c.fillText(String(n), 6, 8.7);
  });
  void prints.fonts();
  const g = new Group();
  const face = new Mesh(new CircleGeometry(5.5 * CM, 48), lambert('#dcd9ce', { map: t }));
  face.rotation.x = -Math.PI / 2;
  g.add(tube(0, 0, 5.8 * CM, 0, 2, INK, 48), place(face, 0, 2.2, 0));
  const { x, y, z } = over(p, FLOOR);
  return place(g, x, y, z);
}
/** Una caja de cartón, cerrada con cinta. */
export function buildBox(p: TrackPoint, i: number) {
  const g = new Group();
  const size = BOX * CM;
  const [half, tall] = [size / 2, 44];
  g.add(box(-half, -half, size, size, 0, tall, lambert('#c98f4e')), box(-5, -half - 0.4, 10, size + 0.8, tall, 0.8, lambert('#e8c795'), 0), ...[-1, 1].map((s) => box(-5, s * half + (s < 0 ? -0.6 : 0), 10, 0.6, tall - 14, 14, lambert('#e8c795'), 0)));
  g.userData.item = `caja${i}`;
  const { x, y, z } = over(p, FLOOR);
  return place(g, x, y, z);
}
/** Lo que abarca el sensor: un abanico de un centímetro, que se estira hasta lo que encuentra. */
function buildBeam() {
  const a = (BEAM.half * Math.PI) / 180;
  const fan = new Mesh(new CircleGeometry(CM, 20, Math.PI / 2 - a, 2 * a), new MeshBasicMaterial({ color: '#2f9bff', transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false }));
  fan.rotation.x = -Math.PI / 2;
  return noRay(place(fan, 0, 2.6, (-CAR.l / 2) * CM));
}
/** La huella: una cinta plana sobre el piso. */
export function buildTrail(points: TrackPoint[]) {
  const half = 0.8 * CM;
  const at: number[] = [];
  const index: number[] = [];
  points.forEach((p, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [nx, nz] = [((a.y - b.y) / l) * half, ((b.x - a.x) / l) * half];
    at.push(p.x * CM + nx, FLOOR + 1, p.y * CM + nz, p.x * CM - nx, FLOOR + 1, p.y * CM - nz);
    if (i) { const k = i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  return noRay(new Mesh(g, new MeshBasicMaterial({ color: '#2f86d6', side: DoubleSide })));
}

/** El carro: chasis, dos ruedas con motor, una rueda loca, la batería, el controlador y el Uno. Mira hacia arriba de la pista. Con cajas lleva el HC-SR04 delante; con línea, sus dos sensores bajo la punta. */
export function buildCar({ boxes, line }: Track) {
  const g = new Group();
  const wheel = CAR.wheel * CM;
  const gauge = CAR.axle * CM * 0.5;
  const deck = wheel + 14;
  const spin = [-1, 1].map((side) => {
    const w = new Group();
    const lay = (r: number, d: number, color: string, dx: number) => { const m = solid(new CylinderGeometry(r, r, d, 28), lambert(color), 0.3); m.rotation.z = Math.PI / 2; return place(m, dx, 0, 0); };
    w.add(lay(wheel, 10, '#1c2225', 0), lay(wheel * 0.62, 11, '#ffc928', 0), ...[0, 1, 2].map((k) => { const s = box(-5.8, -1.6, 11.6, 3.2, -wheel * 0.58, wheel * 1.16, lambert(INK), 0); s.position.y = 0; s.rotation.x = (k * Math.PI) / 3; return s; }));
    return place(w, side * gauge, wheel, 0);
  });
  const plate = () => slab(roundRect(-20, -40, 40, 80, [14, 14, 6, 6]), deck, 4, lambert('#ffc928'), lambert('#c9a21b'));
  const caster = place(solid(new SphereGeometry(6, 18, 12), lambert('#c3cbce'), 0), 0, 6, 30);
  g.add(...spin, plate(), caster, tube(0, 30, 7, 10, deck - 10, '#59646a', 16),
    ...[-1, 1].map((s) => box(s > 0 ? 6 : -18, -9, 12, 34, wheel - 6, 12, lambert('#e0b64a'))),
    // Batería atrás, el Uno en medio y el controlador delante.
    box(-15, 16, 30, 20, deck + 4, 13, lambert('#15191b')), box(-13, 18, 26, 16, deck + 17, 1, lambert('#3a4347'), 0),
    box(-11.5, -13, 23, 27, deck + 8, 2.4, lambert('#00727a')), box(-8, 9, 9, 8, deck + 10, 8, lambert('#c3cbce')), box(-10, -11, 2.6, 21, deck + 10, 6, lambert('#15191b'), 0), box(7.4, -11, 2.6, 21, deck + 10, 6, lambert('#15191b'), 0),
    box(-9, -33, 18, 17, deck + 7, 2.4, lambert('#b3261e')), box(-5, -31, 10, 6, deck + 9, 13, lambert('#22282b')),
    ...[-1, 1].map((s) => box(s * 12 - 3.5, -42, 7, 4, deck - 5, 6, lambert('#fff'))),
  );
  const beam = buildBeam();
  // Cada uno alumbra en rojo mientras ve negro.
  const [red, dim] = [new MeshBasicMaterial({ color: '#ff3b2f' }), lambert('#e7ecee')];
  const eyes = !line ? [] : [-1, 1].map((side) => {
    const lamp = tube(side * LINE.eye * CM, -LINE.ahead * CM, 3.4, deck + 7, 2.4, '#e7ecee', 20);
    g.add(box(side * LINE.eye * CM - 6.5, -43, 13, 13, deck + 4, 3, lambert('#24387a')), box(side * LINE.eye * CM - 4, -43, 8, 9, 4, deck - 4, lambert('#0c1012')), lamp);
    return lamp;
  });
  if (boxes) {
    const eye = (side: number) => { const m = solid(new CylinderGeometry(4.6, 4.6, 5, 24), lambert('#d5dbdd'), 0.2); m.rotation.x = Math.PI / 2; const dark = solid(new CylinderGeometry(3.2, 3.2, 0.6, 24), lambert('#2a3033'), 0); dark.rotation.x = Math.PI / 2; return [place(m, side * 6, deck + 11, -40), place(dark, side * 6, deck + 11, -42.7)]; };
    g.add(beam, box(-12, -38, 24, 2.4, deck + 4, 13, lambert('#1f5fa8')), ...eye(-1), ...eye(1));
  }
  g.userData.pose = (p: CarPose) => {
    eyes.forEach((m, i) => { m.material = p.dark?.[i] ? red : dim; });
    if (p.gap !== null) beam.scale.setScalar(Math.max(0.1, p.gap));
    g.position.copy(over(p, FLOOR));
    g.rotation.y = (-p.angle * Math.PI) / 180;
    spin.forEach((w, i) => { w.rotation.x = -p.roll[i] / CAR.wheel; });
  };
  return g;
}
