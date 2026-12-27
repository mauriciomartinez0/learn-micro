import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { CarPose } from '@learn-micro/core-circuit';
import { Icon } from '../art/icons';
import type { Theme } from '../panels/Settings';
import { Stage } from '../space/Stage';
import { buildCar, buildMark, buildTrack, buildTrail } from './scene';
import { spoken, type TrackProps } from './TrackFlat';

/** El carro llega 30 veces por segundo: entre una y otra se acerca poco a poco, para que no avance a saltos. */
const SMOOTH_MS = 45;
const toward = (a: number, b: number, k: number) => a + (b - a) * k;
const near = (a: CarPose, b: CarPose) => Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.angle - b.angle) < 0.02;
const between = (a: CarPose, b: CarPose, k: number): CarPose => ({
  ...b, x: toward(a.x, b.x, k), y: toward(a.y, b.y, k), angle: toward(a.angle, b.angle, k), roll: [toward(a.roll[0], b.roll[0], k), toward(a.roll[1], b.roll[1], k)],
});

/** La pista en 3D. */
export default function TrackSpace({ theme, onFail, ...props }: TrackProps & { theme: Theme; onFail: () => void }) {
  const { track, car, trail, running, passed } = props;
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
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
    // Para las pruebas: dónde se está dibujando el carro.
    Object.assign(el, { car: () => shown.current });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); s.dispose(); stage.current = null; };
  }, [track]);
  useEffect(() => { stage.current?.paint(); }, [theme]);
  useEffect(() => {
    stage.current?.show((slot) => {
      track.marks.forEach((m, i) => slot(`marca${i}`, i < passed, () => buildMark(m, i + 1, i < passed)));
      if (trail.length > 1) slot('huella', trail.length, () => buildTrail(trail));
      slot('carro', 0, buildCar);
    });
    stage.current?.setPart('carro', shown.current);
  }, [track, trail, passed]);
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

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = stage.current;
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
  const lift = (e: PointerEvent) => { fingers.current.delete(e.pointerId); };
  return (
    <div
      className="space" ref={host} tabIndex={0} role="application" style={{ cursor: 'grab' }}
      aria-label={`${spoken(props)} Q y E para girar la vista, más y menos para acercarla.`}
      onPointerDown={(e) => { if (!(e.target instanceof HTMLCanvasElement)) return; e.target.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
      onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()} onKeyDown={key}
    >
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
