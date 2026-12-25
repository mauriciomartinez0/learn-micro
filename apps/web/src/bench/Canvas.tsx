import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { terminals, type Part, type Point } from '@learn-micro/core-circuit';
import { Icon } from '../art/icons';
import type { Bench, BenchWire } from '../lib/progress';
import { HOLES, firstLeg, isFlipped, nearest, neighbor, place, spot, type Tool } from './points';
import { PartView, Protoboard, Uno, WireView, partBox, wirePath, wireRole } from './pieces';

type View = { k: number; x: number; y: number };
type Drag =
  | { kind: 'wire'; from: Point; x: number; y: number; moved: boolean }
  | { kind: 'part'; id: string; dx: number; dy: number; preview: Part | null; moved: boolean }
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
    const id = (e.target as Element).closest('[data-item]')?.getAttribute('data-item') ?? null;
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
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const at = world(e);
    if (tool || wireFrom) setHover(at);
    if (!drag) return;
    if (drag.kind === 'pan') {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      auto.current = false;
      if (!drag.moved) setDrag({ ...drag, moved: true });
      setView({ ...drag.view, x: drag.view.x + dx, y: drag.view.y + dy });
    } else if (drag.kind === 'wire') {
      const s = spot(drag.from);
      setDrag({ ...drag, x: at.x, y: at.y, moved: drag.moved || Math.hypot(at.x - s.x, at.y - s.y) > 9 });
    } else {
      const part = bench.parts.find((p) => p.id === drag.id);
      if (!part) return;
      const h = nearest(at.x + drag.dx, at.y + drag.dy, 24, HOLES);
      const p = h && place(part.kind, h.id, part.id, isFlipped(part));
      setDrag({ ...drag, preview: p, moved: drag.moved || !p || firstLeg(p) !== firstLeg(part) });
    }
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    setDrag(null);
    if (drag.kind === 'wire') {
      if (!drag.moved) { tap(drag.from); setHover(null); return; }
      const at = world(e);
      const end = nearest(at.x, at.y, 14);
      if (end) addWire(drag.from, end.id); else say('Suelta el cable sobre un agujero o un pin.');
    } else if (drag.kind === 'part' && drag.moved) {
      const p = drag.preview;
      if (!p) say('Las piezas van en los agujeros del protoboard.');
      else if (!free(p, drag.id)) say('Ese agujero ya está ocupado.');
      else onChange({ ...bench, parts: bench.parts.map((x) => (x.id === drag.id ? p : x)) });
    } else if (drag.kind === 'pan' && !drag.moved) setSelected(null);
  };

  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) { setKeys(true); setCursor((c) => neighbor(c, step[0], step[1])); }
    else if (e.key === 'Enter' || e.key === ' ') { setKeys(true); tap(cursor); }
    else if (e.key === 'Escape') { setTool(null); setWireFrom(null); setSelected(null); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { const id = selected ?? (keys ? itemAt(cursor) : null); if (id) remove(id); }
    else if (e.key.toLowerCase() === 'g' && selected) flip(selected);
    else if (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) onUndo();
    else return;
    e.preventDefault();
  };

  const ghost = tool && hover ? preview(tool, hover.x, hover.y, carrying ? 24 : 18) : drag?.kind === 'part' && drag.moved ? drag.preview : null;
  const pending = drag?.kind === 'wire' && drag.moved ? { from: drag.from, x: drag.x, y: drag.y } : wireFrom && hover ? { from: wireFrom, ...hover } : null;
  const sel = bench.parts.find((p) => p.id === selected);
  const selWire = bench.wires.find((w) => w.id === selected);
  const dangerPart = bench.parts.find((p) => p.id === danger);
  const anchor = sel ? partBox(sel) : selWire ? (() => {
    const [a, b] = [spot(selWire.from), spot(selWire.to)];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 8, w: 0, h: 0 };
  })() : null;
  const hint = message
    || (tool === 'led' ? 'Toca el agujero donde va la pata larga (+)'
      : tool === 'resistor' ? 'Toca el agujero donde empieza la resistencia'
        : wireFrom ? 'Toca el otro extremo del cable'
          : !bench.parts.length && !bench.wires.length ? 'Toca una pieza del cajón, o arrástrala hasta aquí'
            : bench.parts.length >= 2 && !bench.wires.length ? 'Para un cable, arrastra de un punto a otro' : '');
  const at = spot(cursor);
  const state = used.has(cursor) ? 'ocupado' : 'libre';
  let tagged = false;

  return (
    <div className="canvas" ref={box}>
      <svg
        ref={svg} width={size.w} height={size.h} tabIndex={0} role="application"
        aria-label="Tapete de trabajo. Flechas para moverte entre agujeros y pines, Enter para poner una pieza o un cable, Suprimir para quitar, G para girar el LED."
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
            return <g key={w.id} data-item={w.id} className="item"><WireView wire={w} tagged={tag} selected={w.id === selected} /></g>;
          })}
          {bench.parts.filter((p) => p.kind === 'led').map((p) => <Item key={p.id} part={p} drag={drag} selected={selected} lit={lit(p.id)} />)}
          {guide && <Guide {...guide} />}
          {dangerPart && (() => { const b = partBox(dangerPart); return <circle className="danger-ring" cx={b.x + b.w / 2} cy={b.y + 47} r={44} />; })()}
          {ghost && <g opacity={free(ghost, ghost.id) ? 0.65 : 0.25} pointerEvents="none"><PartView part={ghost} />{terminals(ghost).map((t) => <Ring key={t} at={t} />)}</g>}
          {pending && <path className="pending" d={wirePath(spot(pending.from), pending, 309)} />}
          {wireFrom && <Ring at={wireFrom} />}
          {keys && <rect className="cursor" x={at.x - 7} y={at.y - 7} width={14} height={14} rx={3} />}
        </g>
      </svg>
      <p id="cursor-tapete" className="sr-only" aria-live="polite">{keys ? `${at.name}, ${state}` : ''}</p>
      {anchor && !drag && (
        <div className="item-menu" style={{
          left: Math.min(size.w - 100, Math.max(100, (anchor.x + anchor.w / 2) * view.k + view.x)),
          top: Math.max(52, anchor.y * view.k + view.y),
        }}>
          {sel?.kind === 'led' && <button onClick={() => flip(sel.id)}>Girar</button>}
          <button onClick={() => remove(selected!)}>Quitar</button>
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

function Item({ part, drag, selected, lit }: { part: Part; drag: Drag | null; selected: string | null; lit: boolean }) {
  const b = partBox(part);
  const moving = drag?.kind === 'part' && drag.id === part.id && drag.moved;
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
