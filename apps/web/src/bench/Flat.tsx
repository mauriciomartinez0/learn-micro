import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { terminals, type BoardId, type Part, type Point } from '@learn-micro/core-circuit';
import { Icon } from '../art/icons';
import type { BenchWire, XY } from '../lib/progress';
import { spot } from './points';
import { BoardView, PartView, PinTags, Protoboard, WireView, partBox, pendingPath, wirePoints, wireRole } from './pieces';
import type { Drag } from './useBench';
import { ItemMenu, type ViewProps } from './Canvas';

type View = { k: number; x: number; y: number };
/** Lo que debe caber en pantalla: el protoboard y la placa. */
const FRAMES: Record<BoardId, { x: number; y: number; w: number; h: number }> = {
  uno: { x: 352, y: 340, w: 444, h: 620 },
  esp32: { x: 176, y: 172, w: 616, h: 350 },
  pico: { x: 462, y: 215, w: 520, h: 350 },
};

export function Flat({ b, lit, lamps, danger, guide }: ViewProps) {
  const { bench, drag, selected, sel, selWire, tool, wireFrom } = b;
  const frame = FRAMES[b.board];
  const Board = BoardView[b.board];
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const auto = useRef(true);
  const [pan, setPan] = useState<{ x: number; y: number; view: View; moved: boolean } | null>(null);

  const fit = useCallback((w: number, h: number) => {
    const k = Math.min(1, w / frame.w, h / frame.h);
    setView({ k, x: w / 2 - frame.x * k, y: h / 2 - frame.y * k });
  }, [frame]);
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
    const took = b.press({
      at, grab: at, reach: (e.pointerType === 'touch' ? 14 : 9) / Math.min(1, view.k),
      item: el.closest('[data-item]')?.getAttribute('data-item') ?? null, handle: el.closest('[data-handle]')?.getAttribute('data-handle') ?? null,
    });
    if (!took) setPan({ x: e.clientX, y: e.clientY, view, moved: false });
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    b.dragTo(world(e));
    if (!pan) return;
    const moved = pan.moved || Math.hypot(e.clientX - pan.x, e.clientY - pan.y) >= 4;
    setPan({ ...pan, moved });
    if (moved) {
      auto.current = false;
      setView({ ...pan.view, x: pan.view.x + e.clientX - pan.x, y: pan.view.y + e.clientY - pan.y });
    }
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    if (pan) { if (!pan.moved) b.deselect(); setPan(null); } else b.release(world(e));
  };

  const dangerPart = bench.parts.find((p) => p.id === danger);
  const anchor = sel && partBox(sel);
  const at = spot(b.cursor);
  let tagged = false;

  return (
    <div className="flat" ref={box}>
      <svg
        ref={svg} data-bench width={size.w} height={size.h} tabIndex={0} role="application"
        aria-label="Tapete de trabajo. Flechas para moverte entre agujeros y pines, Enter para poner una pieza o un cable, Suprimir para quitar, G para girar el LED, Mayúsculas y flechas para mover la pieza elegida."
        aria-describedby="cursor-tapete"
        data-tool={tool ?? (wireFrom ? 'wire' : undefined)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { b.setDrag(null); setPan(null); }}
        onPointerLeave={() => !b.carrying && b.setHover(null)} onKeyDown={(e) => b.key(e)} onBlur={() => b.setKeys(false)}
        onFocus={(e) => b.setKeys(e.currentTarget.matches(':focus-visible'))}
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
          <Board on={lamps.on} tx={lamps.tx} />
          {bench.parts.filter((p) => p.kind === 'resistor').map((p) => <Item key={p.id} part={p} drag={drag} selected={selected} lit={false} />)}
          {bench.wires.map((w) => {
            const role = wireRole(w);
            const tag = w.id === selected || role !== 'signal' || !tagged;
            if (role === 'signal') tagged = true;
            return <g key={w.id} data-item={w.id} className="item" opacity={drag?.kind === 'end' && drag.moved && drag.id === w.id ? 0.3 : 1}><WireView wire={b.live(w)} tagged={tag} selected={w.id === selected} /></g>;
          })}
          <PinTags wires={bench.wires} />
          {bench.parts.filter((p) => p.kind === 'led').map((p) => <Item key={p.id} part={p} drag={drag} selected={selected} lit={lit(p.id)} />)}
          {selWire && !tool && !wireFrom && <WireHandles wire={b.live(selWire)} />}
          {sel?.kind === 'resistor' && !tool && !(drag?.moved) && (['a', 'b'] as const).map((leg) => <Handle key={leg} id={`leg:${leg}`} x={spot(sel[leg]).x} y={spot(sel[leg]).y} />)}
          {guide && <Guide {...guide} />}
          {dangerPart && (() => { const p = partBox(dangerPart); return <circle className="danger-ring" cx={p.x + p.w / 2} cy={p.y + 47} r={44} />; })()}
          {b.ghost && <g opacity={b.free(b.ghost, b.ghost.id) ? 0.65 : 0.25} pointerEvents="none"><PartView part={b.ghost} />{terminals(b.ghost).map((t) => <Ring key={t} at={t} />)}</g>}
          {[b.pending, b.moving].map((w, i) => w && <path key={i} className="pending" d={pendingPath(b.board, spot(w.from), w)} />)}
          {wireFrom && <Ring at={wireFrom} />}
          {b.keys && <rect className="cursor" x={at.x - 7} y={at.y - 7} width={14} height={14} rx={3} />}
        </g>
      </svg>
      {anchor && !drag?.moved && (
        <ItemMenu b={b} style={{
          left: Math.min(size.w - 100, Math.max(100, (anchor.x + anchor.w / 2) * view.k + view.x)),
          top: Math.max(52, anchor.y * view.k + view.y),
        }} />
      )}
      <div className="zoom" role="group" aria-label="Zoom del tapete">
        <button aria-label="Acercar" onClick={() => zoom(1.25)}><Icon name="plus" /></button>
        <button aria-label="Alejar" onClick={() => zoom(0.8)}><Icon name="minus" /></button>
        <button aria-label="Ajustar a la pantalla" onClick={() => { auto.current = true; fit(size.w, size.h); }}><Icon name="fit" /></button>
      </div>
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
