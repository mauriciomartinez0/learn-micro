import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { isGiven, parsePin, terminals, type BoardId, type Part, type Point } from '@learn-micro/core-circuit';
import { Icon } from '../art/icons';
import type { Bench, BenchWire, XY } from '../lib/progress';
import { InfoCard } from './InfoCard';
import { placeAt, placeOf, type Place } from './places';
import { DRIVER, ESP32, PICO, spot } from './points';
import { BoardView, PartView, PinTags, Protoboard, WireTag, WireView, partBox, stands, tagShifts, pendingPath, plugBox, wirePoints, wireRole, type Now } from './pieces';
import type { Drag, Zone } from './useBench';
import { ItemMenu, menuRoom, menuSpot, NARROW, type ViewProps } from './Canvas';

type View = { k: number; x: number; y: number };
/** Lo que debe caber en pantalla: el protoboard y la placa. */
const FRAMES: Record<BoardId, { x: number; y: number; w: number; h: number }> = {
  uno: { x: 352, y: 340, w: 444, h: 620 },
  esp32: { x: 176, y: 172, w: 616, h: 350 },
  pico: { x: 462, y: 215, w: 520, h: 350 },
};

/** Al explorar no hay protoboard: la placa se ve más grande. */
const ALONE: typeof FRAMES = { uno: { x: 352, y: 494, w: 444, h: 304 }, esp32: { x: ESP32.x + ESP32.w / 2, y: 165, w: 222, h: 300 }, pico: { x: PICO.x + PICO.w / 2 + 12, y: 212, w: 236, h: 300 } };
/** Lo que se deja libre al explorar: arriba los botones de la vista, abajo lo que pide el paso. */
const CLEAR = { top: 60, bottom: 72 };

/** Hace sitio a lo que sobresale: el sensor por arriba, el servo por un lado y los cables que rodean la placa. */
export function frameFor(board: BoardId, { parts, wires }: Bench) {
  const f = FRAMES[board];
  const edges = { l: f.x - f.w / 2, r: f.x + f.w / 2, t: f.y - f.h / 2, b: f.y + f.h / 2 };
  const around = wires.filter((w) => !w.bends?.length).flatMap(wirePoints).map((p) => ({ ...p, w: 0, h: 0 }));
  for (const q of [...parts.filter((p) => p.kind !== 'resistor' && p.kind !== 'button' && p.kind !== 'pot').map(partBox), ...around]) {
    Object.assign(edges, { l: Math.min(edges.l, q.x - 12), r: Math.max(edges.r, q.x + q.w + 12), t: Math.min(edges.t, q.y - 12), b: Math.max(edges.b, q.y + q.h + 12) });
  }
  return { x: (edges.l + edges.r) / 2, y: (edges.t + edges.b) / 2, w: edges.r - edges.l, h: edges.b - edges.t };
}

export function Flat({ b, lit, lamps, danger, guide, tour }: ViewProps) {
  const { bench, wires, drag, selected, sel, selWire, tool, wireFrom } = b;
  const alone = !!tour;
  const frame = useMemo(() => (alone ? ALONE[b.board] : frameFor(b.board, { parts: bench.parts, wires })), [b.board, bench, wires, alone]);
  const tall = Math.max(0, ...bench.parts.filter(stands).map((p) => menuRoom(p) + 4));
  const driver = bench.parts.some(isGiven);
  const peeks = bench.parts.some((p) => p.kind === 'led' && partBox(p).y < 60);
  const Board = BoardView[b.board];
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const auto = useRef(true);
  const [pan, setPan] = useState<{ x: number; y: number; view: View; moved: boolean } | null>(null);

  const fit = useCallback((w: number, h: number) => {
    if (alone) {
      const room = h - CLEAR.top - CLEAR.bottom;
      const k = Math.min(1.5, w / frame.w, room / frame.h);
      // En el móvil, el ESP32 se corre a la izquierda: el zoom taparía los primeros pines de la derecha.
      const left = w < NARROW && b.board === 'esp32' ? Math.min((w - frame.w * k) / 2, 40) : 0;
      setView({ k, x: w / 2 - left - frame.x * k, y: CLEAR.top + room / 2 - frame.y * k });
      return;
    }
    // El sensor llega hasta el borde: se deja una franja arriba para su menú y el interruptor 2D/3D.
    // Un LED alto solo la necesita en el móvil, donde el interruptor queda encima del protoboard.
    const band = w < NARROW ? (tall || peeks ? 68 : 0) : tall;
    // El controlador llega hasta la esquina del zoom: se le deja su sitio.
    const side = driver && w >= NARROW ? 48 : 0;
    const k = Math.min(1, w / (frame.w + side), (h - band) / frame.h);
    const spare = h - frame.h * k;
    // En el móvil, el zoom cae sobre los pines de arriba de la Pico, o sobre el controlador: si hay sitio, todo baja un poco.
    const corner = b.board === 'pico' ? PICO.y : driver ? DRIVER.y : null;
    const clear = w < NARROW && corner !== null ? Math.min(spare, 146 - (corner - frame.y + frame.h / 2) * k) : 0;
    setView({ k, x: w / 2 - (frame.x + side / 2) * k, y: Math.max(band, spare / 2, clear) - (frame.y - frame.h / 2) * k });
  }, [frame, alone, tall, peeks, driver, b.board]);
  useLayoutEffect(() => {
    const el = box.current!;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      setSize({ w, h });
      if (auto.current) fit(w, h);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);
  const zoom = useCallback((factor: number, cx?: number, cy?: number) => {
    auto.current = false;
    setView((v) => {
      const k = Math.min(3, Math.max(0.5, v.k * factor));
      const x = cx ?? size.w / 2;
      const y = cy ?? size.h / 2;
      return { k, x: x - ((x - v.x) * k) / v.k, y: y - ((y - v.y) * k) / v.k };
    });
  }, [size]);
  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoom]);

  const world = useCallback((e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k };
  }, [view]);

  useEffect(() => {
    b.surface.current = {
      world, contains: (e) => { const r = box.current!.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; },
    };
  }, [b.surface, world]);

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || drag || pan) return;
    svg.current!.setPointerCapture(e.pointerId);
    const at = world(e);
    const el = e.target as Element;
    const took = !tour && b.press({
      at, grab: at, reach: (e.pointerType === 'touch' ? 14 : 9) / Math.min(1, view.k),
      item: el.closest('[data-item]')?.getAttribute('data-item') ?? null, handle: el.closest('[data-handle]')?.getAttribute('data-handle') ?? null,
      zone: (el.closest('[data-zone]')?.getAttribute('data-zone') ?? null) as Zone | null,
    });
    if (!took) setPan({ x: e.clientX, y: e.clientY, view, moved: false });
  };
  const sense = (e: PointerEvent) => placeAt(b.board, world(e), (e.pointerType === 'touch' ? 9 : 5) / Math.min(1, view.k));
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (tour) { if (!pan && e.pointerType !== 'touch') tour.point(sense(e)); } else b.dragTo(world(e));
    if (!pan) return;
    const moved = pan.moved || Math.hypot(e.clientX - pan.x, e.clientY - pan.y) >= 4;
    setPan({ ...pan, moved });
    if (moved) {
      auto.current = false;
      setView({ ...pan.view, x: pan.view.x + e.clientX - pan.x, y: pan.view.y + e.clientY - pan.y });
    }
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (pan) {
      if (!pan.moved) { b.deselect(); const id = tour && sense(e); if (id) tour.pick(id); else tour?.point(null); }
      setPan(null);
    } else b.release(world(e));
  };

  // La ficha va al lado de lo que explica, sin taparlo.
  const card = useRef<HTMLDivElement>(null);
  const place = tour?.place;
  const about = tour?.at ? tour.info(tour.at) : undefined;
  useLayoutEffect(() => {
    const el = card.current;
    if (!el || !place) return;
    const [l, t, r, d] = [place.x * view.k + view.x, place.y * view.k + view.y, (place.x + place.w) * view.k + view.x, (place.y + place.h) * view.k + view.y];
    const [w, h] = [el.offsetWidth, el.offsetHeight];
    const side = r + 12 + w <= size.w - 8 ? r + 12 : l - 12 - w >= 8 ? l - 12 - w : null;
    const x = side ?? Math.min(size.w - w - 8, Math.max(8, (l + r - w) / 2));
    const y = side !== null ? (t + d - h) / 2 : t - 12 - h >= 8 ? t - 12 - h : d + 12;
    el.style.transform = `translate(${x}px, ${Math.min(size.h - h - 56, Math.max(8, y))}px)`;
  });

  const dangerPart = bench.parts.find((p) => p.id === danger);
  const anchor = sel && partBox(sel);
  const item = (p: Part) => (
    <Item key={p.id} part={b.livePart(p)} drag={drag} selected={selected} now={{ value: p.kind === 'led' ? lit(p.id) : p.kind === 'servo' ? b.angle(p.id) : b.value(p), running: b.running, humidity: p.kind === 'dht' ? b.humidity(p) : undefined, side: b.side(p), wheels: p.kind === 'driver' && b.running ? b.wheels : undefined }} />
  );
  const at = spot(b.cursor);
  const away = (w: BenchWire) => (drag?.kind === 'end' && drag.moved && drag.id === w.id ? 0.3 : 1);
  // Se nombra una señal, un GND y cada salida de corriente, además del cable elegido: con todos no se vería el circuito.
  const label = (w: BenchWire) => { const pin = [w.from, w.to].find((p) => parsePin(p)); const role = wireRole(w); return pin && (role === 'vcc' ? pin : role); };
  const named = (w: BenchWire) => w.id === selected || (!!label(w) && wires.find((x) => label(x) === label(w)) === w);
  const names = wires.filter(named).map(b.live);
  const shifts = tagShifts([...names, ...(guide?.wires ?? [])]);

  return (
    <div className="flat" ref={box}>
      <svg
        ref={svg} data-bench width={size.w} height={size.h} tabIndex={0} role="application"
        aria-label={tour ? 'Placa para explorar. Flechas para pasar de una parte a otra, Enter para elegirla.' : "Tapete de trabajo. Flechas para moverte entre agujeros y pines, Enter para poner una pieza o un cable, Suprimir para quitar, G para girar el LED o la resistencia, Mayúsculas y flechas para mover la pieza elegida."}
        aria-describedby="cursor-tapete"
        data-running={b.running || undefined} data-tool={tool ?? (wireFrom ? 'wire' : undefined)} data-tour={!!tour || undefined}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { b.cancel(); setPan(null); }}
        onPointerLeave={(e) => { if (tour) { if (e.pointerType !== 'touch') tour.point(null); } else if (!b.carrying) b.setHover(null); }}
        onKeyDown={(e) => { if (tour) tour.key(e); else b.key(e); }} onBlur={() => { if (tour) tour.focus(false); else b.setKeys(false); }}
        onFocus={(e) => (tour ?? { focus: b.setKeys }).focus(e.currentTarget.matches(':focus-visible'))}
      >
        <defs>
          <pattern id="cuadricula" width={28} height={28} patternUnits="userSpaceOnUse" patternTransform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            <path d="M28 0V28M0 28H28" fill="none" stroke="var(--tapete-linea)" strokeWidth={0.8} />
          </pattern>
          <pattern id="regla-x" width={140} height={12} patternUnits="userSpaceOnUse"><path d="M28 0V6M56 0V6M84 0V6M112 0V6M139.500 0V12" stroke="var(--sobre-tapete-2)" /></pattern>
          <pattern id="regla-y" width={12} height={140} patternUnits="userSpaceOnUse"><path d="M0 28H6M0 56H6M0 84H6M0 112H6M0 139.500H12" stroke="var(--sobre-tapete-2)" /></pattern>
        </defs>
        <rect width="100%" height="100%" fill="var(--tapete)" />
        <rect width="100%" height="100%" fill="url(#cuadricula)" />
        <rect width="100%" height={12} fill="url(#regla-x)" />
        <rect width={12} height="100%" fill="url(#regla-y)" />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          {!tour && <Protoboard />}
          <Board on={lamps.on} tx={lamps.tx} />
          {bench.parts.filter(isFlat).map(item)}
          {wires.map((w) => <g key={w.id} data-item={w.id} className="item" opacity={away(w)}><WireView wire={b.live(w)} selected={w.id === selected} /></g>)}
          {names.map((w) => <g key={w.id} data-item={w.id} className="item" opacity={away(w)}><WireTag wire={w} shift={shifts.get(w.id)} /></g>)}
          <PinTags wires={bench.wires} />
          {bench.parts.filter((p) => !isFlat(p)).sort((p, q) => partBox(p).y - partBox(q).y).map(item)}
          {selWire && !tool && !wireFrom && <WireHandles wire={b.live(selWire)} />}
          {sel?.kind === 'resistor' && !tool && !(drag?.moved) && (['a', 'b'] as const).map((leg) => <Handle key={leg} id={`leg:${leg}`} x={spot(sel[leg]).x} y={spot(sel[leg]).y} />)}
          {place && place.id !== 'pcb' && <rect className="place" {...framed(place)} />}
          {guide?.places.map((id) => placeOf(b.board, id)).map((p) => p && <g key={p.id} className="guide" pointerEvents="none"><rect className="place ring" {...framed(p)} /></g>)}
          {guide && <Guide {...guide} shifts={shifts} />}
          {dangerPart && (() => { const p = partBox(dangerPart); return <circle className="danger-ring" cx={p.x + p.w / 2} cy={p.y + Math.min(47, p.h / 2)} r={dangerPart.kind === 'sonar' ? 84 : dangerPart.kind === 'dht' || dangerPart.kind === 'line' ? 62 : 44} />; })()}
          {b.ghost && <g opacity={b.free(b.ghost, b.ghost.id) ? 0.65 : 0.25} pointerEvents="none"><PartView part={b.ghost} />{terminals(b.ghost).map((t) => <Ring key={t} at={t} />)}</g>}
          {[b.pending, b.moving].map((w, i) => w && <path key={i} className="pending" d={pendingPath(b.board, spot(w.from), w)} />)}
          {wireFrom && <Ring at={wireFrom} />}
          {b.keys && <rect className="cursor" x={at.x - 7} y={at.y - 7} width={14} height={14} rx={3} />}
        </g>
      </svg>
      {anchor && !drag?.moved && (
        <ItemMenu b={b} style={menuSpot(b, sel, (anchor.x + anchor.w / 2) * view.k + view.x, anchor.y * view.k + view.y, size.w)} />
      )}
      {about && place && <InfoCard info={about} solved={tour!.solved(place.id)} ref={card} />}
      <div className="zoom" role="group" aria-label="Zoom del tapete">
        <button aria-label="Acercar" onClick={() => zoom(1.25)}><Icon name="plus" /></button>
        <button aria-label="Alejar" onClick={() => zoom(0.8)}><Icon name="minus" /></button>
        <button aria-label="Ajustar a la pantalla" onClick={() => { auto.current = true; fit(size.w, size.h); }}><Icon name="fit" /></button>
      </div>
    </div>
  );
}

const framed = ({ x, y, w, h }: Place) => ({ x: x - 2, y: y - 2, width: w + 4, height: h + 4, rx: 4 });

/** Van pegadas al protoboard: los cables les pasan por encima. */
const isFlat = (p: Part) => p.kind === 'resistor' || p.kind === 'button' || p.kind === 'driver';

const Ring = ({ at }: { at: Point }) => { const s = spot(at); return <circle className="ring" cx={s.x} cy={s.y} r={7} />; };

/** Punto que se puede arrastrar. El círculo invisible lo hace fácil de tocar. */
const Handle = ({ id, x, y }: { id: string } & XY) => (
  <g data-handle={id} className="handle" transform={`translate(${x} ${y})`}><circle r={12} fill="transparent" /><circle className="dot" r={5} /></g>
);
function WireHandles({ wire }: { wire: BenchWire }) {
  const p = wirePoints(wire);
  return (
    <g>
      {p.slice(1).map((b, i) => {
        const a = p[i];
        return Math.hypot(b.x - a.x, b.y - a.y) > 30 && <circle key={i} className="split" cx={(a.x + b.x) / 2} cy={(a.y + b.y) / 2} r={3.5} />;
      })}
      {p.slice(1, -1).map((b, i) => <Handle key={i} id={`bend:${i + 1}`} {...b} />)}
      <Handle id="end:from" {...p[0]} />
      <Handle id="end:to" {...p[p.length - 1]} />
    </g>
  );
}

function Item({ part, drag, selected, now }: { part: Part; drag: Drag | null; selected: string | null; now: Now }) {
  const moving = (drag?.kind === 'part' || drag?.kind === 'leg') && drag.id === part.id && drag.moved;
  return (
    <g data-item={part.id} data-kind={part.kind} className="item" opacity={moving ? 0.3 : 1}>
      {(part.kind === 'servo' ? [partBox(part), plugBox(part)] : [partBox(part)]).map((b, i) => (
        <rect
          key={i} className="item-box" data-zone={part.kind === 'servo' && !i ? 'cuerpo' : undefined} data-selected={(selected === part.id && !moving) || undefined}
          x={b.x - 3} y={b.y - 3} width={b.w + 6} height={b.h + 6} rx={6}
        />
      ))}
      <PartView part={part} now={now} />
    </g>
  );
}

function Guide({ parts, wires, shifts }: { parts: Part[]; wires: BenchWire[]; shifts: Map<string, number> }) {
  const ends = [...parts.flatMap(terminals), ...wires.flatMap((w) => [w.from, w.to])];
  return (
    <g className="guide" pointerEvents="none">
      <g opacity={0.6}>
        {parts.map((p) => <PartView key={p.id} part={p} />)}
        {wires.map((w) => <g key={w.id}><WireView wire={w} selected={false} /><WireTag wire={w} shift={shifts.get(w.id)} /></g>)}
      </g>
      {ends.map((p) => <Ring key={p} at={p} />)}
    </g>
  );
}
