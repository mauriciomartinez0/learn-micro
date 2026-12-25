import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { terminals, type Part, type Point } from '@learn-micro/core-circuit';
import { Icon } from '../art/icons';
import { MAX_BENDS, type Bench, type BenchWire, type XY } from '../lib/progress';
import { HOLES, firstLeg, fitsResistor, movePart, nearest, neighbor, nudge, place, spot, type Tool } from './points';
import { PartView, Protoboard, Uno, WireView, partBox, segmentAt, snapBend, tidyBends, wirePath, wirePoints, wireRole } from './pieces';

type View = { k: number; x: number; y: number };
type Drag =
  | { kind: 'wire'; from: Point; x: number; y: number; moved: boolean }
  | { kind: 'part'; id: string; dx: number; dy: number; preview: Part | null; moved: boolean }
  /** Un doblez del cable. `points` incluye los extremos; `at` es el que se mueve. */
  | { kind: 'bend'; id: string; points: XY[]; at: number; start: XY; moved: boolean }
  | { kind: 'end'; id: string; end: 'from' | 'to'; x: number; y: number; moved: boolean }
  | { kind: 'leg'; id: string; leg: 'a' | 'b'; preview: Part | null; moved: boolean }
  | { kind: 'pan'; x: number; y: number; view: View; moved: boolean };

type Props = {
  bench: Bench;
  onChange: (b: Bench) => void;
  onUndo: () => void;
  tool: Tool | null;
  setTool: (t: Tool | null) => void;
  /** La pieza viene arrastrada desde el cajón. */
  carrying: boolean;
  setCarrying: (c: boolean) => void;
  lit: (id: string) => boolean;
  board: { on: boolean; tx: boolean };
  danger: string | null;
  guide: { part?: Part; wire?: BenchWire } | null;
  children?: ReactNode;
};

const CENTER = { x: 352, y: 340 };
const uid = () => Math.random().toString(36).slice(2, 9);
const usedPoints = (b: Bench, except?: string) => new Set([
  ...b.parts.filter((p) => p.id !== except).flatMap(terminals),
  ...b.wires.filter((w) => w.id !== except).flatMap((w) => [w.from, w.to]),
]);

export function Canvas({ bench, onChange, onUndo, tool, setTool, carrying, setCarrying, lit, board, danger, guide, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 704, h: 680 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const auto = useRef(true);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [wireFrom, setWireFrom] = useState<Point | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [cursor, setCursor] = useState<Point>('bb.g6');
  const [keys, setKeys] = useState(false);
  const [message, setMessage] = useState('');
  const used = useMemo(() => usedPoints(bench), [bench]);

  const fit = useCallback((w: number, h: number) => {
    const k = Math.min(1, w / 444, h / 620);
    setView({ k, x: w / 2 - CENTER.x * k, y: h / 2 - CENTER.y * k });
  }, []);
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

  const say = (m: string) => setMessage(m);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 3500);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => { setWireFrom(null); if (tool) setSelected(null); }, [tool]);
  // Si deshacer o reiniciar quitan lo seleccionado, no queda una selección fantasma.
  useEffect(() => {
    if (selected && ![...bench.parts, ...bench.wires].some((i) => i.id === selected)) setSelected(null);
  }, [bench, selected]);

  const preview = useCallback((kind: Tool, x: number, y: number, within: number) => {
    const h = nearest(x, y, within, HOLES);
    return h && place(kind, h.id, 'fantasma');
  }, []);
  const free = (p: Part, except?: string) => {
    const u = usedPoints(bench, except);
    return terminals(p).every((t) => !u.has(t));
  };
  const putPart = (p: Part | null): boolean => {
    if (!p) { say('Las piezas van en los agujeros del protoboard.'); return false; }
    if (!free(p)) { say('Ese agujero ya está ocupado.'); return false; }
    const id = `${p.kind}-${uid()}`;
    onChange({ ...bench, parts: [...bench.parts, { ...p, id }] });
    setTool(null);
    setSelected(null);
    return true;
  };
  const addWire = (from: Point, to: Point) => {
    setWireFrom(null);
    if (from === to) return;
    if (used.has(to)) { say('Ese punto ya está ocupado.'); return; }
    const isSignal = wireRole({ from, to }) === 'signal';
    const taken = bench.wires.filter((w) => wireRole(w) === 'signal').map((w) => w.tone);
    let tone = 0;
    while (isSignal && taken.includes(tone)) tone++;
    onChange({ ...bench, wires: [...bench.wires, { id: `cable-${uid()}`, from, to, tone }] });
  };
  const itemAt = (p: Point) => bench.parts.find((x) => terminals(x).includes(p))?.id ?? bench.wires.find((w) => w.from === p || w.to === p)?.id ?? null;

  /** Tocar un punto: lo mismo con ratón, dedo o teclado. */
  const tap = (p: Point) => {
    if (tool) { putPart(place(tool, p, 'nueva')); return; }
    if (wireFrom) { addWire(wireFrom, p); return; }
    if (used.has(p)) { setSelected(itemAt(p)); return; }
    setSelected(null);
    setWireFrom(p);
  };
  const setWire = (id: string, change: Partial<BenchWire>) =>
    onChange({ ...bench, wires: bench.wires.map((w) => (w.id === id ? { ...w, ...change } : w)) });
  const remove = (id: string) => {
    onChange({ parts: bench.parts.filter((p) => p.id !== id), wires: bench.wires.filter((w) => w.id !== id) });
    setSelected(null);
  };
  const flip = (id: string) => onChange({
    ...bench, parts: bench.parts.map((p) => (p.id === id && p.kind === 'led' ? { ...p, anode: p.cathode, cathode: p.anode } : p)),
  });

  // Pieza arrastrada desde el cajón: el gesto empieza fuera del tapete.
  const drop = useRef<(e: globalThis.PointerEvent) => void>(() => {});
  drop.current = (e) => {
    setCarrying(false);
    const r = box.current!.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return; // un toque: queda en la mano
    const { x, y } = world(e);
    if (!putPart(preview(tool!, x, y, 24))) setTool(null);
  };
  useEffect(() => {
    if (!carrying) return;
    const move = (e: globalThis.PointerEvent) => setHover(world(e));
    const up = (e: globalThis.PointerEvent) => drop.current(e);
    const cancel = () => { setCarrying(false); setTool(null); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [carrying, world, setCarrying, setTool]);

  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 || drag) return;
    setKeys(false);
    svg.current!.setPointerCapture(e.pointerId);
    const at = world(e);
    const reach = (e.pointerType === 'touch' ? 14 : 9) / Math.min(1, view.k);
    const near = nearest(at.x, at.y, reach);
    if (tool || wireFrom) {
      if (near) { tap(near.id); setCursor(near.id); } else { setTool(null); setWireFrom(null); }
      return;
    }
    const handle = (e.target as Element).closest('[data-handle]')?.getAttribute('data-handle')?.split(':');
    if (handle && selected) {
      const wire = bench.wires.find((w) => w.id === selected);
      if (handle[0] === 'leg') setDrag({ kind: 'leg', id: selected, leg: handle[1] as 'a' | 'b', preview: null, moved: false });
      else if (handle[0] === 'end') setDrag({ kind: 'end', id: selected, end: handle[1] as 'from' | 'to', ...at, moved: false });
      else if (wire) setDrag({ kind: 'bend', id: selected, points: wirePoints(wire), at: Number(handle[1]), start: at, moved: false });
      return;
    }
    const id = (e.target as Element).closest('[data-item]')?.getAttribute('data-item') ?? null;
    const wire = bench.wires.find((w) => w.id === id);
    // Si un cable tapa un agujero libre, gana el agujero solo cuando se apunta a su centro.
    const onHole = near && !used.has(near.id) && Math.hypot(near.x - at.x, near.y - at.y) < 5;
    if (wire && (wire.id === selected || !onHole)) {
      const points = wirePoints(wire);
      const i = segmentAt(points, at) + 1;
      setSelected(wire.id);
      setDrag({ kind: 'bend', id: wire.id, points: [...points.slice(0, i), at, ...points.slice(i)], at: i, start: at, moved: false });
      return;
    }
    const part = bench.parts.find((p) => p.id === id);
    if (part) {
      const leg = spot(firstLeg(part));
      setSelected(part.id);
      setDrag({ kind: 'part', id: part.id, dx: leg.x - at.x, dy: leg.y - at.y, preview: null, moved: false });
    } else if (near && !used.has(near.id)) {
      setSelected(null); setCursor(near.id);
      setDrag({ kind: 'wire', from: near.id, x: at.x, y: at.y, moved: false });
    } else if (id || near) setSelected(id ?? itemAt(near!.id));
    else setDrag({ kind: 'pan', x: e.clientX, y: e.clientY, view, moved: false });
  };
  /** Estado del arrastre con el puntero en `at`. Al soltar se vuelve a calcular: el último movimiento puede no haberse pintado. */
  const advance = (d: Drag, at: XY, e: { clientX: number; clientY: number }): Drag => {
    if (d.kind === 'pan') return { ...d, moved: d.moved || Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 4 };
    if (d.kind === 'wire') {
      const s = spot(d.from);
      return { ...d, ...at, moved: d.moved || Math.hypot(at.x - s.x, at.y - s.y) > 9 };
    }
    if (d.kind === 'end') return { ...d, ...at, moved: d.moved || Math.hypot(at.x - d.x, at.y - d.y) > 1 };
    if (d.kind === 'bend') {
      if (!d.moved && Math.hypot(at.x - d.start.x, at.y - d.start.y) < 5) return d;
      const points = [...d.points];
      points[d.at] = snapBend(at, points[d.at - 1], points[d.at + 1]);
      return { ...d, points, moved: true };
    }
    const part = bench.parts.find((p) => p.id === d.id);
    if (!part) return d;
    if (d.kind === 'leg') {
      const h = nearest(at.x, at.y, 24, HOLES);
      const p = h && part.kind === 'resistor' ? { ...part, [d.leg]: h.id } : null;
      const moved = d.moved || !h || h.id !== (part.kind === 'resistor' ? part[d.leg] : null);
      return { ...d, preview: p && fitsResistor(p.a, p.b) ? p : null, moved };
    }
    const h = nearest(at.x + d.dx, at.y + d.dy, 24, HOLES);
    const p = h && movePart(part, h.id);
    return { ...d, preview: p, moved: d.moved || !p || firstLeg(p) !== firstLeg(part) };
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const at = world(e);
    if (tool || wireFrom) setHover(at);
    if (!drag) return;
    const d = advance(drag, at, e);
    setDrag(d);
    if (d.kind === 'pan' && d.moved) {
      auto.current = false;
      setView({ ...d.view, x: d.view.x + e.clientX - d.x, y: d.view.y + e.clientY - d.y });
    }
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const at = world(e);
    const d = advance(drag, at, e);
    setDrag(null);
    if (!d.moved) {
      if (d.kind === 'wire') { tap(d.from); setHover(null); } else if (d.kind === 'pan') setSelected(null);
      return;
    }
    if (d.kind === 'wire') {
      const end = nearest(at.x, at.y, 14);
      if (end) addWire(d.from, end.id); else say('Suelta el cable sobre un agujero o un pin.');
    } else if (d.kind === 'bend') {
      const bends = tidyBends(d.points);
      if (bends.length > MAX_BENDS) say(`Un cable admite hasta ${MAX_BENDS} dobleces.`);
      else setWire(d.id, { bends });
    } else if (d.kind === 'end') {
      const to = nearest(at.x, at.y, 14);
      const old = bench.wires.find((w) => w.id === d.id);
      if (!to) say('Suelta el cable sobre un agujero o un pin.');
      else if (!old || to.id === old[d.end]) return;
      else if (used.has(to.id)) say('Ese punto ya está ocupado.');
      else setWire(d.id, { [d.end]: to.id });
    } else if (d.kind === 'part' || d.kind === 'leg') {
      const p = d.preview;
      if (!p) say(d.kind === 'leg' ? 'La resistencia va entre agujeros separados de 3 a 9 espacios.' : 'Las piezas van en los agujeros del protoboard.');
      else if (!free(p, d.id)) say('Ese agujero ya está ocupado.');
      else onChange({ ...bench, parts: bench.parts.map((x) => (x.id === d.id ? p : x)) });
    }
  };

  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const held = bench.parts.find((p) => p.id === selected);
    if (step && e.shiftKey && held) {
      const p = nudge(held, step[0], step[1]);
      if (!free(p, held.id)) say('Ese agujero ya está ocupado.');
      else if (firstLeg(p) !== firstLeg(held)) { onChange({ ...bench, parts: bench.parts.map((x) => (x.id === held.id ? p : x)) }); setCursor(firstLeg(p)); }
    } else if (step) { setKeys(true); setCursor((c) => neighbor(c, step[0], step[1])); }
    else if (e.key === 'Enter' || e.key === ' ') { setKeys(true); tap(cursor); }
    else if (e.key === 'Escape') { setTool(null); setWireFrom(null); setSelected(null); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { const id = selected ?? (keys ? itemAt(cursor) : null); if (id) remove(id); }
    else if (e.key.toLowerCase() === 'g' && selected) flip(selected);
    else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) onUndo();
    else return;
    e.preventDefault();
  };

  const ghost = tool && hover ? preview(tool, hover.x, hover.y, carrying ? 24 : 18) : (drag?.kind === 'part' || drag?.kind === 'leg') && drag.moved ? drag.preview : null;
  const pending = drag?.kind === 'wire' && drag.moved ? { from: drag.from, x: drag.x, y: drag.y } : wireFrom && hover ? { from: wireFrom, ...hover } : null;
  const sel = bench.parts.find((p) => p.id === selected);
  const selWire = bench.wires.find((w) => w.id === selected);
  /** El cable tal como se ve mientras se arrastra. */
  const live = (w: BenchWire): BenchWire => (drag?.kind === 'bend' && drag.id === w.id && drag.moved ? { ...w, bends: drag.points.slice(1, -1) } : w);
  const dangerPart = bench.parts.find((p) => p.id === danger);
  const anchor = sel && partBox(sel);
  const hint = message
    || (tool === 'led' ? 'Toca el agujero donde va la pata larga (+)'
      : tool === 'resistor' ? 'Toca el agujero donde empieza la resistencia'
        : wireFrom ? 'Toca el otro extremo del cable'
          : selWire ? 'Arrastra el cable para doblarlo, o un extremo para cambiarlo de sitio'
          : sel ? (sel.kind === 'resistor' ? 'Arrastra la resistencia para moverla, o una pata para girarla' : 'Arrastra el LED para moverlo')
          : !bench.parts.length && !bench.wires.length ? 'Toca una pieza del cajón, o arrástrala hasta aquí'
            : bench.parts.length >= 2 && !bench.wires.length ? 'Para un cable, arrastra de un punto a otro' : '');
  const at = spot(cursor);
  const state = used.has(cursor) ? 'ocupado' : 'libre';
  let tagged = false;

  return (
    <div className="canvas" ref={box}>
      <svg
        ref={svg} width={size.w} height={size.h} tabIndex={0} role="application"
        aria-label="Tapete de trabajo. Flechas para moverte entre agujeros y pines, Enter para poner una pieza o un cable, Suprimir para quitar, G para girar el LED, Mayúsculas y flechas para mover la pieza elegida."
        aria-describedby="cursor-tapete"
        data-tool={tool ?? (wireFrom ? 'wire' : undefined)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(null)}
        onPointerLeave={() => !carrying && setHover(null)} onKeyDown={key} onBlur={() => setKeys(false)}
        onFocus={(e) => setKeys(e.currentTarget.matches(':focus-visible'))}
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
          <Protoboard />
          <Uno on={board.on} tx={board.tx} rx={false} />
          {bench.parts.filter((p) => p.kind === 'resistor').map((p) => <Item key={p.id} part={p} drag={drag} selected={selected} lit={false} />)}
          {bench.wires.map((w) => {
            const role = wireRole(w);
            const tag = w.id === selected || role !== 'signal' || !tagged;
            if (role === 'signal') tagged = true;
            return <g key={w.id} data-item={w.id} className="item" opacity={drag?.kind === 'end' && drag.moved && drag.id === w.id ? 0.3 : 1}><WireView wire={live(w)} tagged={tag} selected={w.id === selected} /></g>;
          })}
          {bench.parts.filter((p) => p.kind === 'led').map((p) => <Item key={p.id} part={p} drag={drag} selected={selected} lit={lit(p.id)} />)}
          {selWire && !tool && !wireFrom && <WireHandles wire={live(selWire)} />}
          {sel?.kind === 'resistor' && !tool && !(drag?.moved) && (['a', 'b'] as const).map((leg) => <Handle key={leg} id={`leg:${leg}`} x={spot(sel[leg]).x} y={spot(sel[leg]).y} />)}
          {guide && <Guide {...guide} />}
          {dangerPart && (() => { const b = partBox(dangerPart); return <circle className="danger-ring" cx={b.x + b.w / 2} cy={b.y + 47} r={44} />; })()}
          {ghost && <g opacity={free(ghost, ghost.id) ? 0.65 : 0.25} pointerEvents="none"><PartView part={ghost} />{terminals(ghost).map((t) => <Ring key={t} at={t} />)}</g>}
          {pending && <path className="pending" d={wirePath(spot(pending.from), pending, 309)} />}
          {drag?.kind === 'end' && drag.moved && selWire && <path className="pending" d={wirePath(spot(selWire[drag.end === 'from' ? 'to' : 'from']), drag, 309)} />}
          {wireFrom && <Ring at={wireFrom} />}
          {keys && <rect className="cursor" x={at.x - 7} y={at.y - 7} width={14} height={14} rx={3} />}
        </g>
      </svg>
      <p id="cursor-tapete" className="sr-only" aria-live="polite">{keys ? `${at.name}, ${state}` : ''}</p>
      {anchor && !drag?.moved && (
        <div className="item-menu" style={{
          left: Math.min(size.w - 100, Math.max(100, (anchor.x + anchor.w / 2) * view.k + view.x)),
          top: Math.max(52, anchor.y * view.k + view.y),
        }}>
          {sel?.kind === 'led' && <button onClick={() => flip(sel.id)}>Girar</button>}
          <button onClick={() => remove(selected!)}>Quitar</button>
        </div>
      )}
      {selWire && !drag?.moved && (
        <div className="item-menu for-wire">
          {selWire.bends && <button onClick={() => setWire(selWire.id, { bends: undefined })}>Enderezar</button>}
          <button onClick={() => remove(selWire.id)}>Quitar</button>
        </div>
      )}
      <div className="zoom" role="group" aria-label="Zoom del tapete">
        <button aria-label="Acercar" onClick={() => zoom(1.25)}><Icon name="plus" /></button>
        <button aria-label="Alejar" onClick={() => zoom(0.8)}><Icon name="minus" /></button>
        <button aria-label="Ajustar a la pantalla" onClick={() => { auto.current = true; fit(size.w, size.h); }}><Icon name="fit" /></button>
      </div>
      <p className="toast" role="status" data-empty={!hint || undefined}>{hint}</p>
      {children}
    </div>
  );
}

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

function Item({ part, drag, selected, lit }: { part: Part; drag: Drag | null; selected: string | null; lit: boolean }) {
  const b = partBox(part);
  const moving = (drag?.kind === 'part' || drag?.kind === 'leg') && drag.id === part.id && drag.moved;
  return (
    <g data-item={part.id} className="item" opacity={moving ? 0.3 : 1}>
      <rect className="item-box" data-selected={(selected === part.id && !moving) || undefined} x={b.x - 3} y={b.y - 3} width={b.w + 6} height={b.h + 6} rx={6} />
      <PartView part={part} lit={lit} />
    </g>
  );
}

function Guide({ part, wire }: { part?: Part; wire?: BenchWire }) {
  const ends = part ? terminals(part) : wire ? [wire.from, wire.to] : [];
  return (
    <g className="guide" pointerEvents="none">
      <g opacity={0.6}>{part ? <PartView part={part} /> : wire && <WireView wire={wire} tagged selected={false} />}</g>
      {ends.map((p) => <Ring key={p} at={p} />)}
    </g>
  );
}
