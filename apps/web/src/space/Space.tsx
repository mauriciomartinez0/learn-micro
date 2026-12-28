import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Vector3 } from 'three';
import { isGpio, ledColor, parsePin, terminals, type BoardId, type Part, type Point } from '@learn-micro/core-circuit';
import { Icon } from '../art/icons';
import { LED_ART } from '../art/led';
import { HOLES, nearest, pinAt, spot } from '../bench/points';
import { ItemMenu, menuSpot, type SpaceProps } from '../bench/Canvas';
import { InfoCard } from '../bench/InfoCard';
import { isPin, placeAt, placeOf } from '../bench/places';
import { boardPart, PARTS, partInfo, partName, spotInfo, wireInfo, type Info } from './info';
import { at, buildCursor, buildDanger, buildFrame, buildHandle, buildPart, buildPending, buildRing, buildStrip, buildWire, fade, GRIP, partCorners, partTop, surfaceY, topOf, wirePath3, Y } from './models';
import { Stage, type Hit } from './Stage';

/** Nombres fijos: qué se señala y dónde se cuelga la etiqueta. */
const NAMES: Record<BoardId, [string, number, number, number][]> = {
  uno: [
    ['USB', 190, 84, 426], ['Corriente', 215, 78, 596], ['Cerebro (ATmega328P)', 440, 54, 540], ['RESET', 213, 48, 366],
    ['Pines digitales', 470, Y.header, 358], ['Energía', 384, Y.header, 624], ['Pines analógicos', 496, Y.header, 624], ['Protoboard', 440, Y.proto, 100],
  ],
  esp32: [
    ['Antena WiFi', 9, 14, 40], ['Cerebro (ESP32)', 9, 27, 110], ['Chip USB', 9, 17, 196], ['EN (reinicia)', -27, 24, 273], ['BOOT', 45, 24, 273], ['USB', 9, 25, 300],
    ['Energía', 79, Y.socket, 262], ['Pines', 79, Y.socket, 100], ['Protoboard', 440, Y.proto, 100],
  ],
  pico: [
    ['USB', 610, 24, 80], ['BOOTSEL', 606, 22, 138], ['Cerebro (RP2040)', 610, 16, 204], ['Memoria', 609, 17, 255],
    ['Pines GP0 a GP15', 561, Y.socket, 300], ['Energía', 659, Y.socket, 108], ['Protoboard', 440, Y.proto, 100],
  ],
};
type Tip = { key: string; info: Info; spot?: Point };
type Move = { mode: 'orbit' | 'pan'; x: number; y: number; moved: boolean; tip: Tip | null; reset: boolean };

export default function Space({ b, lit, lamps, danger, guide, tour, theme, isHigh, onReset, onFail }: SpaceProps) {
  const { bench, drag, sel, selWire, selected } = b;
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const menu = useRef<HTMLDivElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const move = useRef<Move | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [tip, setTip] = useState<Tip | null>(null);
  const [showNames, setShowNames] = useState(false);
  const [cursor, setCursor] = useState('grab');

  useEffect(() => {
    const el = host.current!;
    let s: Stage;
    try { s = new Stage(el, b.board, { alone: !!tour }); } catch { onFail(); return; }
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
    b.surface.current = { world: (e) => s.surface(e, s.hit(e)), contains: (e) => s.contains(e) };
    // Para las pruebas: dónde queda en pantalla un punto del circuito, o unas coordenadas.
    Object.assign(el, { toScreen: (p: Point | [number, number, number]) => { const r = el.getBoundingClientRect(); const v = s.project(typeof p === 'string' ? at(spot(p), topOf(p)) : new Vector3(...p)); return !entered || s.moving ? null : { x: v.x + r.left, y: v.y + r.top }; } });
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel); s.dispose(); stage.current = null; };
  }, []);
  const colors = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const read = (v: string) => css.getPropertyValue(v).trim();
    return { signals: [1, 2, 3, 4, 5].map((n) => read(`--cable-senal-${n}`)), vcc: read('--cable-vcc') };
  }, []);
  useEffect(() => { stage.current?.paint(); }, [theme]);

  // Lleva el circuito a la escena. Solo se rehace lo que cambió.
  const dangerPart = bench.parts.find((p) => p.id === danger);
  const busy = !!drag?.moved || b.carrying || !!b.tool || !!b.wireFrom;
  const strip = b.keys ? (b.cursor.startsWith('bb.') ? b.cursor : null) : !busy && tip?.spot?.startsWith('bb.') ? tip.spot : null;
  useEffect(() => {
    const s = stage.current;
    if (!s) return;
    s.show((slot) => {
      for (const p of bench.parts.map(b.livePart)) {
        // El brillo va por escalones: así un LED que cambia poco a poco no se rehace en cada cuadro.
        const on = Math.ceil(lit(p.id) * 10) / 10;
        const away = (drag?.kind === 'part' || drag?.kind === 'leg') && drag.id === p.id && drag.moved;
        slot(p.id, [p, on, away], () => { const o = buildPart(p, on); if (away) return fade(o, 0.25); o.userData.item = p.id; return o; });
      }
      for (const w of b.wires.map(b.live)) {
        const away = drag?.kind === 'end' && drag.moved && drag.id === w.id;
        slot(w.id, [w, selected === w.id, away], () => { const o = buildWire(w, colors, selected === w.id); if (away) return fade(o, 0.25); o.userData.item = w.id; return o; });
      }
      if (sel && !drag?.moved) terminals(sel).forEach((t, i) => slot(`sel${i}`, t, () => buildRing(t)));
      if (selWire && !b.tool && !b.wireFrom && !(drag?.kind === 'end' && drag.moved)) {
        const p = wirePath3(b.live(selWire));
        p.slice(1, -1).forEach((q, i) => slot(`bend${i}`, q, () => buildHandle(`bend:${i + 1}`, at(q, Y.wire))));
        ([['from', selWire.from], ['to', selWire.to]] as const).forEach(([end, t]) => slot(end, t, () => buildHandle(`end:${end}`, at(spot(t), topOf(t) + 32))));
      }
      if (sel?.kind === 'resistor' && !b.tool && !drag?.moved) for (const leg of ['a', 'b'] as const) slot(leg, sel[leg], () => buildHandle(`leg:${leg}`, at(spot(sel[leg]), Y.proto + 9)));
      if (b.ghost) {
        const { ghost } = b;
        const ok = b.free(ghost, ghost.id);
        slot('fantasma', [ghost, ok], () => fade(buildPart(ghost), ok ? 0.7 : 0.25));
        terminals(ghost).forEach((t, i) => slot(`f${i}`, t, () => buildRing(t)));
      }
      [b.pending, b.moving].forEach((w, i) => w && slot(`nuevo${i}`, w, () => buildPending(at(spot(w.from), topOf(w.from)), at(w, surfaceY(b.board, w)))));
      if (b.wireFrom) slot('desde', b.wireFrom, () => buildRing(b.wireFrom!));
      for (const p of guide?.parts ?? []) slot(p.id, p, () => fade(buildPart(p), 0.6));
      for (const w of guide?.wires ?? []) slot(w.id, w, () => fade(buildWire(w, colors), 0.6));
      [...(guide?.parts ?? []).flatMap(terminals), ...(guide?.wires ?? []).flatMap((w) => [w.from, w.to])].forEach((t, i) => slot(`g${i}`, t, () => buildRing(t)));
      for (const id of guide?.places ?? []) { const p = placeOf(b.board, id); if (p) slot(`sitio-${id}`, id, () => (isPin(id) ? buildRing(id) : buildFrame(p))); }
      if (dangerPart) slot('peligro', dangerPart, () => buildDanger(partTop(dangerPart).add(new Vector3(0, -24, 0))));
      if (strip) slot('tira', strip, () => buildStrip(strip));
      if (b.keys) slot('cursor', b.cursor, () => buildCursor(b.cursor));
    });
    s.include(bench.parts.flatMap(partCorners));
    for (const p of bench.parts) s.setPart(p.id, p.kind === 'servo' ? b.angle(p.id) : p.kind === 'line' && !b.running ? 1 : b.value(p));
    if (b.ghost) s.setPart('fantasma', b.value(b.ghost));
  });
  const litLed = bench.parts.find((p) => p.kind === 'led' && lit(p.id) > 0);
  const level = litLed ? Math.ceil(lit(litLed.id) * 10) / 10 : 0;
  useEffect(() => { stage.current?.lights(lamps.on, lamps.tx, litLed ? partTop(litLed).add(new Vector3(0, -10, 14)) : null, level, litLed?.kind === 'led' ? LED_ART[ledColor(litLed)].on3 : undefined); }, [lamps.on, lamps.tx, litLed, level]);
  const walked = tour?.keys && tour.at ? { key: tour.at, info: tour.info(tour.at)! } : null;
  const shownTip: Tip | null = busy ? null : walked ?? (b.keys ? { key: b.cursor, spot: b.cursor, info: spotInfo(b.cursor, high(b.cursor)) } : tip);
  useEffect(() => { stage.current?.tint(busy || b.keys ? null : walked?.key ?? tip?.key ?? null); }, [walked?.key, tip?.key, busy, b.keys]);

  function high(p: Point) { return isGpio(p) && isHigh(parsePin(p)!.pin); }
  function about(part: Part) { return partInfo(part, part.kind === 'led' ? lit(part.id) : part.kind === 'servo' ? b.angle(part.id) : b.value(part), b.running, b.humidity(part), b.side(part)); }
  function describe(hit: Hit | null): Tip | null {
    if (!hit || hit.handle) return null;
    if (hit.item) {
      const part = bench.parts.find((p) => p.id === hit.item);
      const wire = b.wires.find((w) => w.id === hit.item);
      return part ? { key: part.id, info: about(part) } : wire ? { key: wire.id, info: wireInfo(wire) } : null;
    }
    const { x, z } = hit.point;
    if (hit.info === 'header') {
      const pin = pinAt(b.board, x, z);
      return pin ? { key: pin.id, spot: pin.id, info: spotInfo(pin.id, high(pin.id)) } : { key: 'libre', info: { title: 'Pin sin uso', body: 'Está reservado: no se conecta a nada.' } };
    }
    if (hit.info === 'proto') {
      const hole = hit.point.y > Y.proto - 2 && nearest(x, z, 9, HOLES);
      if (hole) return { key: hole.id, spot: hole.id, info: spotInfo(hole.id, false) };
      return z > 163 && z < 177 && x > 213 && x < 477 ? { key: 'canal', info: PARTS.canal } : { key: 'proto', info: PARTS.proto };
    }
    // Al explorar, las luces pequeñas se aciertan aunque se toque un poco al lado.
    const close = tour && hit.info === 'pcb' ? placeAt(b.board, { x, y: z }, 9) : null;
    if (close && close !== 'pcb' && !isPin(close)) return { key: close, info: boardPart(b.board, close)! };
    const info = hit.info && boardPart(b.board, hit.info);
    return info ? { key: hit.info!, info } : null;
  }
  // El texto puede cambiar sin mover el cursor (el LED se enciende, el pin sube a 5 V).
  const live = shownTip && (() => {
    const part = bench.parts.find((p) => p.id === shownTip.key);
    return part ? about(part) : shownTip.spot ? spotInfo(shownTip.spot, high(shownTip.spot)) : shownTip.info;
  })();

  /** Pone lo que flota (menú, nombres y ficha del teclado) sobre su punto de la escena. */
  const float = () => {
    const s = stage.current;
    const el = host.current;
    if (!s || !el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (menu.current && sel) {
      const p = s.project(partTop(sel));
      const { left, top } = menuSpot(b, sel, p.x, p.y, w);
      Object.assign(menu.current.style, { left: `${left}px`, top: `${Math.min(h - 8, top)}px` });
    }
    if (card.current && b.keys) { const p = s.project(at(spot(b.cursor), topOf(b.cursor))); putCard(p.x, p.y); }
    if (card.current && walked && tour?.place) { const { x, y, w, h, top } = tour.place; const p = s.project(new Vector3(x + w / 2, top, y + h / 2)); putCard(p.x, p.y); }
    if (names.current) {
      const tags = [...names.current.children] as HTMLElement[];
      const placed: { x: number; y: number; w: number; h: number }[] = [];
      tags.map((t, i) => { const [x, y, z] = t.dataset.at!.split(',').map(Number); return { t, i, p: s.project(new Vector3(x, y, z)) }; })
        .sort((m, n) => n.p.y - m.p.y).forEach(({ t, p }) => {
          const r = { w: t.offsetWidth, h: t.offsetHeight, x: 0, y: p.y - 18 - t.offsetHeight };
          r.x = Math.min(w - r.w - 4, Math.max(4, p.x - r.w / 2));
          // Si choca con otra etiqueta, sube hasta que quepa.
          for (let k = 0; k < tags.length; k++) {
            const over = placed.find((q) => r.x < q.x + q.w + 4 && q.x < r.x + r.w + 4 && r.y < q.y + q.h + 4 && q.y < r.y + r.h + 4);
            if (!over) break;
            r.y = over.y - r.h - 5;
          }
          t.style.zIndex = String(tags.length - placed.length);
          placed.push(r);
          t.style.transform = `translate(${r.x}px, ${r.y}px)`;
          t.style.setProperty('--hilo', `${Math.max(0, p.y - r.y - r.h)}px`);
          t.style.setProperty('--ancla', `${p.x - r.x}px`);
        });
    }
  };
  const putCard = (x: number, y: number) => {
    const el = card.current;
    const area = host.current;
    if (!el || !area) return;
    const left = x + 18 + el.offsetWidth > area.clientWidth - 8 ? x - 18 - el.offsetWidth : x + 18;
    const top = y + 18 + el.offsetHeight > area.clientHeight - 44 ? y - 18 - el.offsetHeight : y + 18;
    el.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
  };
  const mouse = useRef({ x: 0, y: 0 });
  useLayoutEffect(() => { if (stage.current) stage.current.onDraw = float; float(); if (!b.keys && !walked) putCard(mouse.current.x, mouse.current.y); });

  const track = (e: { clientX: number; clientY: number }) => { const r = host.current!.getBoundingClientRect(); mouse.current = { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const point = (e: PointerEvent) => {
    const s = stage.current!;
    const k = drag?.kind;
    return k === 'bend' ? s.plane(e, Y.wire) : k === 'turn' ? s.plane(e, GRIP.perilla) : k === 'body' ? s.plane(e, GRIP.cuerpo) : k === 'part' || k === 'leg' ? s.plane(e, Y.proto) : s.surface(e, k ? s.hit(e) : null);
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const s = stage.current;
    if (!s || !(e.target instanceof HTMLCanvasElement)) return;
    e.currentTarget.focus({ preventScroll: true });
    b.setKeys(false);
    s.canvas.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setTip(null);
    // Con dos dedos se acerca y se mueve la vista; lo que estuviera a medias se cancela.
    if (fingers.current.size > 1) { b.cancel(); move.current = null; return; }
    const start = { x: e.clientX, y: e.clientY, moved: false, tip: null, reset: false };
    if (e.button !== 0 || e.shiftKey) { move.current = { ...start, mode: 'pan' }; return; }
    const hit = s.hit(e);
    const wire = b.wires.find((w) => w.id === hit?.item) ?? (hit?.handle?.startsWith('bend') ? selWire : undefined);
    const took = !tour && b.press({
      at: s.surface(e, hit), grab: s.plane(e, wire ? Y.wire : hit?.zone ? GRIP[hit.zone] : Y.proto), zone: hit?.zone ?? null, reach: (e.pointerType === 'touch' ? 14 : 9) / Math.min(1, s.scale), item: hit?.item ?? null, handle: hit?.handle ?? null,
      path: wire && wirePath3(wire),
    });
    if (!took) move.current = { ...start, mode: 'orbit', tip: describe(hit), reset: hit?.info === 'reset' };
  };
  const queued = useRef(0);
  const moveTo = (e: PointerEvent<HTMLDivElement>) => {
    const s = stage.current;
    if (!s) return;
    track(e);
    const old = fingers.current.get(e.pointerId);
    if (old && fingers.current.size === 2) {
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)![1];
      const gap = (p: { x: number; y: number }) => Math.hypot(p.x - other.x, p.y - other.y);
      s.zoomAt(gap({ x: e.clientX, y: e.clientY }) / Math.max(1, gap(old)), { clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 });
      s.pan((e.clientX - old.x) / 2, (e.clientY - old.y) / 2);
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }
    const m = move.current;
    if (m) {
      const dx = e.clientX - m.x;
      const dy = e.clientY - m.y;
      if (!m.moved && Math.hypot(dx, dy) < 4) return;
      Object.assign(m, { x: e.clientX, y: e.clientY, moved: true });
      if (m.mode === 'orbit') s.orbit(dx, dy); else s.pan(dx, dy);
      return;
    }
    if (drag || b.tool || b.wireFrom) { b.dragTo(point(e)); return; }
    if (e.pointerType === 'touch') return;
    putCard(mouse.current.x, mouse.current.y);
    // Una búsqueda por cuadro es suficiente, y con el cursor donde esté entonces: en un equipo lento ya puede ir por otro lado.
    if (!(e.target instanceof HTMLCanvasElement)) { setTip(null); return; }
    queued.current ||= requestAnimationFrame(() => {
      queued.current = 0;
      if (!stage.current || fingers.current.size) return;
      const r = host.current!.getBoundingClientRect();
      const hit = stage.current.hit({ clientX: r.left + mouse.current.x, clientY: r.top + mouse.current.y });
      const next = describe(hit);
      setTip((t) => (t?.key === next?.key ? t : next));
      const pushes = b.running && bench.parts.some((p) => p.id === hit?.item && p.kind === 'button');
      setCursor(hit?.info === 'reset' || pushes || hit?.zone === 'perilla' ? 'pointer' : next?.spot ? 'crosshair' : 'grab');
    });
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (!fingers.current.delete(e.pointerId)) return;
    const m = move.current;
    move.current = null;
    if (!m) { b.release(point(e)); return; }
    if (m.moved || m.mode === 'pan') return;
    b.deselect();
    if (tour) { if (m.tip) tour.pick(m.tip.key); tour.focus(false); } else if (m.reset) onReset();
    // Al tocar no hay cursor que pasar por encima: la ficha sale con el toque.
    track(e);
    setTip(m.tip);
  };
  const key = (e: KeyboardEvent) => {
    const s = stage.current;
    if (!s || e.target !== host.current) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) { if (!tour) b.key(e); return; }
    if (k === 'q') s.rotate(-Math.PI / 4);
    else if (k === 'e') s.rotate(Math.PI / 4);
    else if (k === '+' || k === '=') s.zoom(1.25, true);
    else if (k === '-') s.zoom(0.8, true);
    else { if (tour) tour.key(e); else b.key(e, s.turn); return; }
    e.preventDefault();
  };

  return (
    <div
      className="space" ref={host} tabIndex={0} role="application" data-bench data-tool={b.tool ?? (b.wireFrom ? 'wire' : undefined)}
      aria-label={tour ? 'Placa en 3D para explorar. Flechas para pasar de una parte a otra, Enter para elegirla, Q y E para girar la vista, más y menos para acercarla.' : "Tapete de trabajo en 3D. Flechas para moverte entre agujeros y pines, Enter para poner una pieza o un cable, Suprimir para quitar, G para girar el LED, Mayúsculas y flechas para mover la pieza elegida, Q y E para girar la vista, más y menos para acercarla."}
      aria-describedby="cursor-tapete" style={{ cursor }}
      onPointerDown={down} onPointerMove={moveTo} onPointerUp={up}
      onPointerCancel={(e) => { fingers.current.delete(e.pointerId); move.current = null; b.cancel(); }}
      onPointerLeave={(e) => { if (e.pointerType !== 'touch' && !fingers.current.size) { setTip(null); if (!b.carrying) b.setHover(null); } }}
      onContextMenu={(e) => e.preventDefault()} onKeyDown={key} onBlur={() => { if (tour) tour.focus(false); else b.setKeys(false); }}
      onFocus={(e) => { if (e.target === e.currentTarget) (tour ?? { focus: b.setKeys }).focus(e.currentTarget.matches(':focus-visible')); }}
    >
      {showNames && !busy && (
        <div className="names" ref={names} aria-hidden="true">
          {NAMES[b.board].filter(([name]) => !tour || name !== 'Protoboard').map(([name, x, y, z]) => <span key={name} data-at={`${x},${y},${z}`}>{name}</span>)}
          {bench.parts.map((p) => { const v = partTop(p); return <span key={p.id} data-at={`${v.x},${v.y},${v.z}`}>{partName(p)}</span>; })}
        </div>
      )}
      {sel && !drag?.moved && <div className="menu-anchor" ref={menu}><ItemMenu b={b} /></div>}
      {live && !sel && !selWire && <InfoCard info={live} solved={tour?.solved(shownTip!.key)} live={b.keys} ref={card} />}
      <div className="zoom" role="group" aria-label="Cámara">
        <button aria-label="Girar a la izquierda" title="Girar a la izquierda (Q)" onClick={() => stage.current?.rotate(-Math.PI / 4)}><Icon name="reset" /></button>
        <button aria-label="Girar a la derecha" title="Girar a la derecha (E)" onClick={() => stage.current?.rotate(Math.PI / 4)}><span className="mirror"><Icon name="reset" /></span></button>
        <button aria-label="Acercar" onClick={() => stage.current?.zoom(1.25, true)}><Icon name="plus" /></button>
        <button aria-label="Alejar" onClick={() => stage.current?.zoom(0.8, true)}><Icon name="minus" /></button>
        <button aria-label="Restablecer la vista" title="Restablecer la vista" onClick={() => stage.current?.home()}><Icon name="fit" /></button>
        <button aria-label="Mostrar nombres" title="Mostrar nombres" aria-pressed={showNames} onClick={() => setShowNames(!showNames)}><Icon name="tag" /></button>
      </div>
    </div>
  );
}
