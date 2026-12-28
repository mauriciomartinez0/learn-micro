import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Vector3 } from 'three';
import type { CarPose } from '@learn-micro/core-circuit';
import { Icon } from '../art/icons';
import type { Theme } from '../panels/Settings';
import { Stage } from '../space/Stage';
import { buildBox, buildCar, buildMark, buildTrack, buildTrail, CM, FLOOR } from './scene';
import { boxKey, boxName, spoken, type TrackProps } from './TrackFlat';

/** El carro llega 30 veces por segundo: entre una y otra se acerca poco a poco, para que no avance a saltos. */
const SMOOTH_MS = 45;
const toward = (a: number, b: number, k: number) => a + (b - a) * k;
const near = (a: CarPose, b: CarPose) => Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.angle - b.angle) < 0.02;
const between = (a: CarPose, b: CarPose, k: number): CarPose => ({
  ...b, x: toward(a.x, b.x, k), y: toward(a.y, b.y, k), angle: toward(a.angle, b.angle, k), roll: [toward(a.roll[0], b.roll[0], k), toward(a.roll[1], b.roll[1], k)],
});

/** La pista en 3D. */
export default function TrackSpace({ theme, onFail, ...props }: TrackProps & { theme: Theme; onFail: () => void }) {
  const { track, car, trail, running, passed, boxes, onBox } = props;
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  /** La caja que se lleva, y dónde se agarró. */
  const held = useRef<{ i: number; id: number; dx: number; dy: number } | null>(null);
  const [over, setOver] = useState(false);
  const shown = useRef(car);
  const goal = useRef(car);
  goal.current = car;
  /** El cuadro pedido, y cuándo se dibujó el último. */
  const frame = useRef(0);
  const last = useRef(0);

  useEffect(() => {
    const el = host.current!;
    let s: Stage;
    try { s = new Stage(el, 'uno', { build: buildTrack(track), home: { az: -0.16, pol: 0.74 } }); } catch { onFail(); return; }
    stage.current = s;
    let entered = false;
    const ro = new ResizeObserver(() => {
      if (!el.clientWidth || !el.clientHeight) return;
      s.resize(el.clientWidth, el.clientHeight);
      if (!entered) { entered = true; s.enter(); }
    });
    ro.observe(el);
    const wheel = (e: WheelEvent) => { e.preventDefault(); s.zoomAt(Math.exp(-e.deltaY * 0.0015), e); };
    el.addEventListener('wheel', wheel, { passive: false });
    // Para las pruebas: dónde se está dibujando el carro, dónde cae en pantalla un punto de la pista y si la cámara se mueve.
    Object.assign(el, {
      car: () => shown.current, moving: () => s.moving,
      track: (x: number, y: number) => { const p = s.project(new Vector3(x * CM, FLOOR, y * CM)); const r = el.getBoundingClientRect(); return { x: p.x + r.left, y: p.y + r.top }; },
    });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); s.dispose(); stage.current = null; };
  }, [track]);
  useEffect(() => { stage.current?.paint(); }, [theme]);
  useEffect(() => {
    stage.current?.show((slot) => {
      track.marks.forEach((m, i) => slot(`marca${i}`, i < passed, () => buildMark(m, i + 1, i < passed)));
      if (trail.length > 1) slot('huella', trail.length, () => buildTrail(trail));
      boxes.forEach((p, i) => slot(`caja${i}`, p, () => buildBox(p, i)));
      slot('carro', 0, () => buildCar(!!track.boxes));
    });
    stage.current?.setPart('carro', shown.current);
  }, [track, trail, passed, boxes]);
  useEffect(() => {
    // Con el programa detenido, el carro va directo a su sitio.
    if (!running) { shown.current = car; stage.current?.setPart('carro', car); return; }
    if (frame.current) return;
    const step = (now: number) => {
      const there = near(shown.current, goal.current);
      shown.current = there ? goal.current : between(shown.current, goal.current, 1 - Math.exp(-Math.min(100, Math.max(0, now - last.current)) / SMOOTH_MS));
      last.current = now;
      stage.current?.setPart('carro', shown.current);
      frame.current = there ? 0 : requestAnimationFrame(step);
    };
    last.current = performance.now();
    frame.current = requestAnimationFrame(step);
  }, [car, running]);
  useEffect(() => () => { cancelAnimationFrame(frame.current); frame.current = 0; }, []);

  /** Punto de la pista bajo el puntero, en centímetros. */
  const floor = (e: PointerEvent) => { const p = stage.current!.plane(e, FLOOR); return { x: p.x / CM, y: p.y / CM }; };
  const boxAt = (e: PointerEvent) => { const name = track.boxes && stage.current?.hit(e)?.item; return name?.startsWith('caja') ? Number(name.slice(4)) : null; };
  const point = (i: number | null) => { stage.current?.tint(i === null ? null : `caja${i}`); setOver(i !== null); };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!(e.target instanceof HTMLCanvasElement)) return;
    e.target.setPointerCapture(e.pointerId);
    const i = e.buttons === 1 && !fingers.current.size ? boxAt(e) : null;
    if (i !== null) { const q = floor(e); held.current = { i, id: e.pointerId, dx: boxes[i].x - q.x, dy: boxes[i].y - q.y }; point(i); return; }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const carry = (e: PointerEvent) => { const k = held.current!; const q = floor(e); onBox(k.i, { x: q.x + k.dx, y: q.y + k.dy }); };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = stage.current;
    const box = held.current;
    if (box?.id === e.pointerId) { carry(e); return; }
    if (track.boxes && !fingers.current.size && !box && e.pointerType === 'mouse') { const i = e.target instanceof HTMLCanvasElement ? boxAt(e) : null; if (i !== null || over) point(i); }
    const old = fingers.current.get(e.pointerId);
    if (!s || !old) return;
    const [dx, dy] = [e.clientX - old.x, e.clientY - old.y];
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const gap = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y);
      s.zoomAt(gap({ x: e.clientX, y: e.clientY }) / Math.max(1, gap(old)), { clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 });
      s.pan(dx / 2, dy / 2);
    } else if (e.buttons & 6 || e.shiftKey) s.pan(dx, dy); else s.orbit(dx, dy);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const key = (e: KeyboardEvent) => {
    const s = stage.current;
    if (!s || e.target !== host.current || e.ctrlKey || e.metaKey || e.altKey) return;
    const act = { q: () => s.rotate(-Math.PI / 4), e: () => s.rotate(Math.PI / 4), '+': () => s.zoom(1.25, true), '=': () => s.zoom(1.25, true), '-': () => s.zoom(0.8, true) }[e.key.toLowerCase()];
    if (act) { act(); e.preventDefault(); }
  };
  const lift = (e: PointerEvent) => { fingers.current.delete(e.pointerId); if (held.current?.id === e.pointerId) { if (e.type === 'pointerup') carry(e); held.current = null; if (e.pointerType !== 'mouse') point(null); } };
  return (
    <div
      className="space" ref={host} tabIndex={0} role="application" style={{ cursor: over ? 'move' : 'grab' }}
      aria-label={`${spoken(props)} Q y E para girar la vista, más y menos para acercarla.`}
      onPointerDown={down}
      onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()} onKeyDown={key}
    >
      {boxes.map((p, i) => <button key={i} className="sr-only" aria-label={boxName(p, i)} onFocus={() => point(i)} onBlur={() => point(null)} onKeyDown={(e) => boxKey(e, p, (to) => onBox(i, to))} />)}
      <div className="zoom" role="group" aria-label="Cámara">
        <button aria-label="Girar a la izquierda" title="Girar a la izquierda (Q)" onClick={() => stage.current?.rotate(-Math.PI / 4)}><Icon name="reset" /></button>
        <button aria-label="Girar a la derecha" title="Girar a la derecha (E)" onClick={() => stage.current?.rotate(Math.PI / 4)}><span className="mirror"><Icon name="reset" /></span></button>
        <button aria-label="Acercar" onClick={() => stage.current?.zoom(1.25, true)}><Icon name="plus" /></button>
        <button aria-label="Alejar" onClick={() => stage.current?.zoom(0.8, true)}><Icon name="minus" /></button>
        <button aria-label="Restablecer la vista" title="Restablecer la vista" onClick={() => stage.current?.home()}><Icon name="fit" /></button>
      </div>
    </div>
  );
}
