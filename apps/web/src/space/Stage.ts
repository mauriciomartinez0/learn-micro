import {
  Box3, CanvasTexture, CircleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry,
  PointLight, Raycaster, RepeatWrapping, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import type { BoardId, CarPose } from '@learn-micro/core-circuit';
import type { Zone } from '../bench/useBench';
import { BUILD, buildProto, dispose, PIN_Y, Prints, surfaceY, Y, type Board } from './models';

type Mouse = { clientX: number; clientY: number };
type Pose = { az: number; pol: number; dist: number; x: number; z: number };
export type Hit = { item: string | null; handle: string | null; info: string | null; zone: Zone | null; point: Vector3 };

const HOME = { az: -0.42, pol: 0.86 };
/** Color del LED de cada placa. */
const LAMP: Record<BoardId, string> = { uno: '#ffb000', esp32: '#2f9bff', pico: '#a8ff3c' };
/** Lo que se aclara al señalar. */
const HOT = new Color('#3a3420');
/** Altura del punto al que mira la cámara. */
const TARGET_Y = 20;
const FOV = 26;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** La escena, la cámara y el dibujo. No sabe nada de React ni de circuitos: solo muestra lo que se le pide. */
export class Stage {
  readonly canvas: HTMLCanvasElement;
  /** Se llama tras cada dibujo, para recolocar lo que flota encima. */
  onDraw = () => {};
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 20, 8000);
  private prints = new Prints();
  private board: Board;
  /** Esquinas de lo que siempre debe caber en pantalla, y su centro. */
  private corners: Vector3[];
  private base: Vector3[];
  private extra = '';
  private middle: Vector3;
  private floor: Mesh<PlaneGeometry, MeshLambertMaterial>;
  private halo: Mesh;
  private lamp = new PointLight('#ff5a4d', 0, 420, 1);
  private world = new Group();
  private slots = new Map<string, { sig: string; object: Object3D; used: boolean }>();
  private ray = new Raycaster();
  private size = { w: 1, h: 1 };
  private pose: Pose = { ...HOME, dist: 1500, x: 352, z: 352 };
  private auto = true;
  private front: typeof HOME;
  private frame = 0;
  private tween: { from: Pose; to: Pose; start: number; ms: number } | null = null;
  private hot: string | null = null;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** `alone`: solo la placa, sin el protoboard. `build`: otra escena en vez de la placa, como la pista. `home`: desde dónde se mira. */
  constructor(host: HTMLElement, private kind: BoardId, { alone = false, build, home = HOME }: { alone?: boolean; build?: (prints: Prints) => Board; home?: typeof HOME } = {}) {
    this.front = home;
    this.board = (build ?? BUILD[kind])(this.prints);
    const { x, z, top } = (alone && this.board.alone) || this.board.frame;
    this.corners = this.base = x.flatMap((a) => [0, top].flatMap((b) => z.map((c) => new Vector3(a, b, c))));
    this.middle = new Vector3((x[0] + x[1]) / 2, TARGET_Y, (z[0] + z[1]) / 2);
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    this.canvas = this.renderer.domElement;
    host.prepend(this.canvas);
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Las sombras solo se recalculan cuando cambia el circuito, no al girar la cámara.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    const sun = new DirectionalLight('#fff', 2.3);
    sun.target.position.copy(this.middle).setY(0);
    sun.position.copy(sun.target.position).add(new Vector3(-312, 760, 208));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 3;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 1.2;
    Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 100, far: 1700 });
    this.floor = new Mesh(new PlaneGeometry(7000, 7000), new MeshLambertMaterial());
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.floor.raycast = () => {};
    this.halo = this.buildHalo();
    this.world.add(this.board.group, this.halo);
    if (!alone && !build) this.world.add(buildProto(this.prints));
    this.scene.add(new HemisphereLight('#fff', '#9fb8b0', 1.75), sun, sun.target, this.floor, this.lamp, this.world);
    this.paint();
    void this.prints.fonts().then(() => this.invalidate());
  }

  /** Colores del tema actual. */
  paint() {
    const css = getComputedStyle(document.documentElement);
    const color = css.getPropertyValue('--tapete').trim();
    const line = css.getPropertyValue('--tapete-linea').trim();
    const el = document.createElement('canvas');
    el.width = el.height = 560;
    const c = el.getContext('2d')!;
    c.scale(4, 4);
    c.fillStyle = color; c.fillRect(0, 0, 140, 140);
    c.strokeStyle = line;
    for (let i = 0; i < 5; i++) { c.lineWidth = i ? 0.8 : 1.6; c.strokeRect(-10, i * 28, 200, 200); c.strokeRect(i * 28, -10, 200, 200); }
    this.floor.material.map?.dispose();
    const map = new CanvasTexture(el);
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(50, 50);
    map.anisotropy = 8;
    this.floor.material.map = map;
    this.floor.material.needsUpdate = true;
    this.scene.background = new Color(color);
    this.scene.fog = new Fog(color, 1, 2);
    this.invalidate();
  }

  // ——— Contenido ———
  /** Muestra exactamente lo que se pide en `fill`: rehace lo que cambió y quita lo que sobra. */
  show(fill: (slot: (key: string, sig: unknown, build: () => Object3D) => void) => void) {
    let changed = false;
    for (const s of this.slots.values()) s.used = false;
    fill((key, value, build) => {
      const sig = JSON.stringify(value) ?? '';
      const old = this.slots.get(key);
      if (old?.sig === sig) { old.used = true; return; }
      if (old) { this.world.remove(old.object); dispose(old.object); }
      const object = build();
      this.world.add(object);
      this.slots.set(key, { sig, object, used: true });
      changed = true;
    });
    for (const [key, s] of this.slots) if (!s.used) { this.world.remove(s.object); dispose(s.object); this.slots.delete(key); changed = true; }
    if (!changed) return;
    this.tint(this.hot);
    this.renderer.shadowMap.needsUpdate = true;
    this.invalidate();
  }
  /** Cuenta también con lo que sobresale del protoboard. Si la vista está ajustada, se vuelve a ajustar. */
  include(extra: Vector3[]) {
    const key = extra.map((v) => v.toArray().join()).join(' ');
    if (key === this.extra) return;
    this.extra = key;
    this.corners = [...this.base, ...extra];
    if (this.auto) { const { az, pol } = this.tween?.to ?? this.pose; this.go(this.fitting(az, pol)); }
  }
  /** Mueve la parte móvil de una pieza: la tapa del botón, la perilla, el brazo del servo o el carro entero. */
  setPart(key: string, value: number | CarPose) {
    const o = this.slots.get(key)?.object;
    if (!o?.userData.pose || o.userData.value === value) return;
    o.userData.pose(value);
    o.userData.value = value;
    this.renderer.shadowMap.needsUpdate = true;
    this.invalidate();
  }
  lights(on: boolean, tx: boolean, led: Vector3 | null, level = 1, color = '#ff5a4d') {
    const { lamps } = this.board;
    if (lamps) this.shine(lamps.l, on, LAMP[this.kind]);
    if (lamps?.tx) this.shine(lamps.tx, tx, '#ffb000');
    this.halo.visible = on;
    this.lamp.intensity = led ? 150 * level : 0;
    if (led) { this.lamp.position.copy(led); this.lamp.color.set(color); }
    this.invalidate();
  }
  /** Enciende una luz de la placa, también mientras se la señala. */
  private shine(m: MeshLambertMaterial, on: boolean, color: string) {
    m.userData.base ??= m.color.getHex();
    m.color.set(on ? color : m.userData.base);
    const glow = new Color(on ? color : '#000');
    if (m.userData.hot) { m.userData.rest = glow.getHex(); glow.add(HOT); }
    m.emissive.copy(glow);
  }
  /** Resplandor del LED de la placa: es tan pequeño que solo con el color casi no se ve. */
  private buildHalo() {
    const box = new Box3();
    if (this.board.lamps) this.board.group.traverse((o) => { if ((o as Mesh).material === this.board.lamps?.l) box.setFromObject(o); });
    const size = box.getSize(new Vector3());
    const disc = new Mesh(new CircleGeometry(Math.max(size.x, size.z) * 1.3, 32), new MeshBasicMaterial({ color: LAMP[this.kind], transparent: true, opacity: 0.45, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    box.getCenter(disc.position).setY(box.max.y + 0.5);
    disc.raycast = () => {};
    disc.visible = false;
    return disc;
  }
  /** Aclara la pieza que se está señalando. */
  tint(key: string | null) {
    this.hot = key;
    this.world.traverse((o) => {
      const mats = (o as Mesh).material;
      if (!mats || !(o as Mesh).isMesh) return;
      let owner: Object3D | null = o;
      while (owner && !owner.userData.info && !owner.userData.item) owner = owner.parent;
      const on = key !== null && (owner?.userData.item ?? owner?.userData.info) === key;
      for (const m of [mats].flat()) {
        if (!(m instanceof MeshLambertMaterial) || !!m.userData.hot === on) continue;
        if (on) m.userData.rest = m.emissive.getHex();
        m.emissive.set(on ? new Color(m.userData.rest).add(HOT) : m.userData.rest);
        m.userData.hot = on;
      }
    });
    this.invalidate();
  }

  // ——— Puntero ———
  private aim(e: Mouse) {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
  }
  /** Lo primero que toca el puntero. Los tiradores se ven siempre, así que ganan. */
  hit(e: Mouse): Hit | null {
    this.aim(e);
    let first: Hit | null = null;
    for (const h of this.ray.intersectObject(this.world, true)) {
      let o: Object3D | null = h.object;
      let zone: Zone | null = null;
      while (o && !o.userData.info && !o.userData.item && !o.userData.handle) { zone ??= o.userData.zone ?? null; o = o.parent; }
      if (!o) continue;
      const found = { item: o.userData.item ?? null, handle: o.userData.handle ?? null, info: o.userData.info ?? null, zone, point: h.point };
      if (found.handle) return found;
      first ??= found;
    }
    return first;
  }
  /** Punto del tapete bajo el puntero, a cierta altura. */
  plane(e: Mouse, y: number) {
    this.aim(e);
    const p = this.ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -y), new Vector3());
    return p ? { x: p.x, y: p.z } : { x: -9999, y: -9999 };
  }
  /** Punto a la altura de los agujeros: los de la placa están más altos que los del protoboard. */
  surface(e: Mouse, hit: Hit | null = null) {
    const pins = PIN_Y[this.kind];
    const onBoard = this.plane(e, pins);
    return hit?.info !== 'proto' && surfaceY(this.kind, onBoard) === pins ? onBoard : this.plane(e, Y.proto);
  }
  contains(e: Mouse) {
    const r = this.canvas.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }
  /** Posición en pantalla, relativa al lienzo. */
  project(v: Vector3) {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.w, y: ((1 - p.y) / 2) * this.size.h };
  }
  /** Píxeles por unidad del tapete. */
  get scale() { return this.size.h / (2 * Math.tan((FOV * Math.PI) / 360) * this.pose.dist); }
  /** Cuartos de vuelta de la cámara. */
  get turn() { return ((Math.round(this.pose.az / (Math.PI / 2)) % 4) + 4) % 4; }

  // ——— Cámara ———
  private direction({ az, pol }: { az: number; pol: number }) { return new Vector3(Math.sin(pol) * Math.sin(az), Math.cos(pol), Math.sin(pol) * Math.cos(az)); }
  /** Distancia y centro justos para que todo quepa, centrado, mirando en esa dirección. */
  private fitting(az: number, pol: number): Pick<Pose, 'dist' | 'x' | 'z'> {
    const back = this.direction({ az, pol });
    const right = new Vector3(Math.cos(az), 0, -Math.sin(az));
    const up = back.clone().cross(right);
    const ahead = new Vector3(-Math.sin(az), 0, -Math.cos(az));
    const v = Math.tan((FOV * Math.PI) / 360);
    const h = v * (this.size.w / this.size.h);
    const center = this.middle.clone();
    let dist = 1500;
    // Con perspectiva, centrar cambia la distancia y al revés: unas pocas vueltas bastan.
    for (let i = 0; i < 8; i++) {
      const seen = this.corners.map((c) => { const d = c.clone().sub(center); return { r: d.dot(right), u: d.dot(up), b: d.dot(back) }; });
      dist = 1.06 * Math.max(...seen.map((q) => q.b + Math.max(Math.abs(q.r) / h, Math.abs(q.u) / v)));
      const mid = (k: 'r' | 'u') => { const e = seen.map((q) => q[k] / (dist - q.b)); return ((Math.min(...e) + Math.max(...e)) / 2) * dist; };
      center.addScaledVector(right, mid('r')).addScaledVector(ahead, mid('u') / Math.max(0.35, Math.cos(pol)));
    }
    return { dist, x: center.x, z: center.z };
  }
  resize(w: number, h: number) {
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.auto) { const t = this.tween?.to ?? this.pose; Object.assign(t, this.fitting(t.az, t.pol)); }
    this.invalidate();
  }
  private go(to: Partial<Pose>, ms = 320) {
    const goal = { ...(this.tween?.to ?? this.pose), ...to };
    if (this.calm) { this.tween = null; this.pose = goal; } else this.tween = { from: { ...this.pose }, to: goal, start: performance.now(), ms };
    this.invalidate();
  }
  /** Empieza mirando desde arriba, como en 2D, y se inclina. */
  enter() { this.pose = { az: 0, pol: 0.02, ...this.fitting(0, 0.02) }; this.home(900); }
  home(ms = 450) {
    this.auto = true;
    // La vuelta más corta hasta la posición inicial.
    this.pose.az = Math.atan2(Math.sin(this.pose.az), Math.cos(this.pose.az));
    this.tween = null;
    const { az, pol } = this.front;
    this.go({ az, pol, ...this.fitting(az, pol) }, ms);
  }
  rotate(by: number) {
    const az = (this.tween?.to ?? this.pose).az + by;
    this.go({ az, ...(this.auto ? this.fitting(az, (this.tween?.to ?? this.pose).pol) : {}) });
  }
  /** Acerca hacia el puntero: lo que hay debajo no se mueve. */
  zoomAt(factor: number, e: Mouse) {
    const p = this.plane(e, TARGET_Y);
    const old = this.pose.dist;
    this.zoom(factor);
    if (Math.hypot(p.x - this.pose.x, p.y - this.pose.z) > 900) return; // apunta al horizonte
    const k = 1 - this.pose.dist / old;
    this.moveTo(this.pose.x + (p.x - this.pose.x) * k, this.pose.z + (p.y - this.pose.z) * k);
  }
  /** Mira a otro punto, sin alejarse de lo que hay en el tapete. */
  private moveTo(x: number, z: number) {
    const xs = this.corners.map((c) => c.x);
    const zs = this.corners.map((c) => c.z);
    this.pose.x = clamp(x, Math.min(...xs) - 46, Math.max(...xs) + 61);
    this.pose.z = clamp(z, Math.min(...zs) - 32, Math.max(...zs) + 32);
  }
  zoom(factor: number, smooth = false) {
    this.auto = false;
    const base = smooth ? this.tween?.to ?? this.pose : this.pose;
    const dist = clamp(base.dist / factor, 320, 4200);
    if (smooth) this.go({ dist }, 180); else { this.tween = null; this.pose.dist = dist; this.invalidate(); }
  }
  orbit(dx: number, dy: number) {
    this.tween = null;
    this.pose.az -= dx * 0.008;
    this.pose.pol = clamp(this.pose.pol - dy * 0.006, 0.02, 1.42);
    this.invalidate();
  }
  pan(dx: number, dy: number) {
    this.tween = null;
    this.auto = false;
    const k = 1 / this.scale;
    const depth = dy / Math.max(0.35, Math.cos(this.pose.pol));
    const { az } = this.pose;
    this.moveTo(this.pose.x - (dx * Math.cos(az) + depth * Math.sin(az)) * k, this.pose.z - (depth * Math.cos(az) - dx * Math.sin(az)) * k);
    this.invalidate();
  }
  get moving() { return this.tween !== null; }

  invalidate() { this.frame ||= requestAnimationFrame(this.draw); }
  private draw = (now: number) => {
    this.frame = 0;
    if (this.tween) {
      const { from, to, start, ms } = this.tween;
      const t = clamp((now - start) / ms, 0, 1);
      const k = 1 - (1 - t) ** 3;
      for (const p of ['az', 'pol', 'dist', 'x', 'z'] as const) this.pose[p] = from[p] + (to[p] - from[p]) * k;
      if (t === 1) this.tween = null;
      this.invalidate();
    }
    const target = new Vector3(this.pose.x, TARGET_Y, this.pose.z);
    this.camera.position.copy(target).addScaledVector(this.direction(this.pose), this.pose.dist);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    Object.assign(this.scene.fog!, { near: this.pose.dist * 1.25, far: this.pose.dist * 2.6 });
    for (const s of this.slots.values()) if (s.object.userData.billboard) s.object.quaternion.copy(this.camera.quaternion);
    this.renderer.render(this.scene, this.camera);
    this.onDraw();
  };
  dispose() {
    cancelAnimationFrame(this.frame);
    this.invalidate = () => {};
    dispose(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
