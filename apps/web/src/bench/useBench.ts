import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { terminals, type BoardId, type Part, type Point } from '@learn-micro/core-circuit';
import { MAX_BENDS, type Bench, type BenchWire, type XY } from '../lib/progress';
import { HOLES, SPOTS, firstLeg, fitsResistor, isFlipped, movePart, nearest, neighbor, nudge, place, spot, type Tool } from './points';
import { segmentAt, snapBend, tidyBends, wirePoints, wireRole } from './pieces';

export type Drag =
  | { kind: 'wire'; from: Point; x: number; y: number; moved: boolean }
  | { kind: 'part'; id: string; dx: number; dy: number; preview: Part | null; moved: boolean }
  /** Un doblez del cable. `points` incluye los extremos; `at` es el que se mueve. */
  | { kind: 'bend'; id: string; points: XY[]; at: number; start: XY; moved: boolean }
  | { kind: 'end'; id: string; end: 'from' | 'to'; x: number; y: number; moved: boolean }
  | { kind: 'leg'; id: string; leg: 'a' | 'b'; preview: Part | null; moved: boolean };

export type BenchProps = {
  board: BoardId;
  /** El LED tal como lo pide la lección: dónde empieza el cursor y hacia qué lado va la pata corta. */
  model: Extract<Part, { kind: 'led' }>;
  bench: Bench;
  onChange: (b: Bench) => void;
  onUndo: () => void;
  tool: Tool | null;
  setTool: (t: Tool | null) => void;
  /** La pieza viene arrastrada desde el cajón. */
  carrying: boolean;
  setCarrying: (c: boolean) => void;
};
type Mouse = { clientX: number; clientY: number };
/** Lo que cada vista sabe hacer: decir qué punto del tapete hay bajo el puntero. */
export type Surface = { world: (e: Mouse) => XY; contains: (e: Mouse) => boolean };
/** Qué se ha tocado. `at` está sobre los agujeros; `grab`, a la altura de la pieza (en 2D son iguales). */
export type Press = { at: XY; grab: XY; reach: number; item: string | null; handle: string | null; /** Recorrido del cable tocado, si la vista no usa el de 2D. */ path?: XY[] };

const uid = () => Math.random().toString(36).slice(2, 9);
const usedPoints = (b: Bench, except?: string) => new Set([
  ...b.parts.filter((p) => p.id !== except).flatMap(terminals),
  ...b.wires.filter((w) => w.id !== except).flatMap((w) => [w.from, w.to]),
]);

/** Armar el circuito: poner, mover, cablear, doblar y quitar. Lo comparten las vistas 2D y 3D. */
export function useBench({ board, model, bench, onChange, onUndo, tool, setTool, carrying, setCarrying }: BenchProps) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [wireFrom, setWireFrom] = useState<Point | null>(null);
  const [hover, setHover] = useState<XY | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [cursor, setCursor] = useState<Point>(model.anode);
  const [keys, setKeys] = useState(false);
  const [message, setMessage] = useState('');
  const surface = useRef<Surface | null>(null);
  const spots = SPOTS[board];
  const flipped = isFlipped(model);
  const used = useMemo(() => usedPoints(bench), [bench]);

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
    return h && place(kind, h.id, 'fantasma', flipped);
  }, [flipped]);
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
    if (tool) { putPart(place(tool, p, 'nueva', flipped)); return; }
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
    if (!surface.current?.contains(e)) return; // un toque: queda en la mano
    const { x, y } = surface.current.world(e);
    if (!putPart(preview(tool!, x, y, 24))) setTool(null);
  };
  useEffect(() => {
    if (!carrying) return;
    const move = (e: globalThis.PointerEvent) => { if (surface.current) setHover(surface.current.world(e)); };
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
  }, [carrying, setCarrying, setTool]);

  /** Empieza un gesto. Devuelve falso si se tocó el fondo: entonces la vista se mueve. */
  const press = ({ at, grab, reach, item: id, handle: name, path }: Press): boolean => {
    setKeys(false);
    const near = nearest(at.x, at.y, reach, spots);
    if (tool || wireFrom) {
      if (near) { tap(near.id); setCursor(near.id); } else { setTool(null); setWireFrom(null); }
      return true;
    }
    const handle = name?.split(':');
    if (handle && selected) {
      const wire = bench.wires.find((w) => w.id === selected);
      if (handle[0] === 'leg') setDrag({ kind: 'leg', id: selected, leg: handle[1] as 'a' | 'b', preview: null, moved: false });
      else if (handle[0] === 'end') setDrag({ kind: 'end', id: selected, end: handle[1] as 'from' | 'to', ...at, moved: false });
      else if (wire) setDrag({ kind: 'bend', id: selected, points: path ?? wirePoints(wire), at: Number(handle[1]), start: grab, moved: false });
      return true;
    }
    const wire = bench.wires.find((w) => w.id === id);
    // Si un cable tapa un agujero libre, gana el agujero solo cuando se apunta a su centro.
    const onHole = near && !used.has(near.id) && Math.hypot(near.x - at.x, near.y - at.y) < 5;
    if (wire && (wire.id === selected || !onHole)) {
      const points = path ?? wirePoints(wire);
      const i = segmentAt(points, grab) + 1;
      setSelected(wire.id);
      setDrag({ kind: 'bend', id: wire.id, points: [...points.slice(0, i), grab, ...points.slice(i)], at: i, start: grab, moved: false });
      return true;
    }
    const part = bench.parts.find((p) => p.id === id);
    if (part) {
      const leg = spot(firstLeg(part));
      setSelected(part.id);
      setDrag({ kind: 'part', id: part.id, dx: leg.x - grab.x, dy: leg.y - grab.y, preview: null, moved: false });
    } else if (near && !used.has(near.id)) {
      setSelected(null); setCursor(near.id);
      setDrag({ kind: 'wire', from: near.id, x: at.x, y: at.y, moved: false });
    } else if (id || near) setSelected(id ?? itemAt(near!.id));
    else return false;
    return true;
  };
  /** Estado del arrastre con el puntero en `at`. Al soltar se vuelve a calcular: el último movimiento puede no haberse pintado. */
  const advance = (d: Drag, at: XY): Drag => {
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
  const dragTo = (at: XY) => {
    if (tool || wireFrom) setHover(at);
    if (drag) setDrag(advance(drag, at));
  };
  const release = (at: XY) => {
    if (!drag) return;
    const d = advance(drag, at);
    setDrag(null);
    if (!d.moved) {
      if (d.kind === 'wire') { tap(d.from); setHover(null); }
      return;
    }
    if (d.kind === 'wire') {
      const end = nearest(at.x, at.y, 14, spots);
      if (end) addWire(d.from, end.id); else say('Suelta el cable sobre un agujero o un pin.');
    } else if (d.kind === 'bend') {
      const bends = tidyBends(d.points);
      if (bends.length > MAX_BENDS) say(`Un cable admite hasta ${MAX_BENDS} dobleces.`);
      else setWire(d.id, { bends });
    } else if (d.kind === 'end') {
      const to = nearest(at.x, at.y, 14, spots);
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

  /** `turn`: cuartos de vuelta de la cámara, para que las flechas sigan lo que se ve. */
  const key = (e: KeyboardEvent, turn = 0) => {
    let step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    for (let i = 0; step && i < turn; i++) step = [step[1], -step[0]];
    const held = bench.parts.find((p) => p.id === selected);
    if (step && e.shiftKey && held) {
      const p = nudge(held, step[0], step[1]);
      if (!free(p, held.id)) say('Ese agujero ya está ocupado.');
      else if (firstLeg(p) !== firstLeg(held)) { onChange({ ...bench, parts: bench.parts.map((x) => (x.id === held.id ? p : x)) }); setCursor(firstLeg(p)); }
    } else if (step) { setKeys(true); setCursor((c) => neighbor(c, step[0], step[1], spots)); }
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
  /** El cable cuyo extremo se está llevando a otro sitio, desde el extremo que queda fijo. */
  const moving = drag?.kind === 'end' && drag.moved && selWire ? { from: selWire[drag.end === 'from' ? 'to' : 'from'], x: drag.x, y: drag.y } : null;
  /** El cable tal como se ve mientras se arrastra. */
  const live = (w: BenchWire): BenchWire => (drag?.kind === 'bend' && drag.id === w.id && drag.moved ? { ...w, bends: drag.points.slice(1, -1) } : w);
  const hint = message
    || (tool === 'led' ? 'Toca el agujero donde va la pata larga (+)'
      : tool === 'resistor' ? 'Toca el agujero donde empieza la resistencia'
        : wireFrom ? 'Toca el otro extremo del cable'
          : selWire ? 'Arrastra el cable para doblarlo, o un extremo para cambiarlo de sitio'
          : sel ? (sel.kind === 'resistor' ? 'Arrastra la resistencia para moverla, o una pata para girarla' : 'Arrastra el LED para moverlo')
          : !bench.parts.length && !bench.wires.length ? 'Toca una pieza del cajón, o arrástrala hasta aquí'
            : bench.parts.length >= 2 && !bench.wires.length ? 'Para un cable, arrastra de un punto a otro' : '');
  const cursorText = keys ? `${spot(cursor).name}, ${used.has(cursor) ? 'ocupado' : 'libre'}` : '';
  return {
    board, bench, tool, carrying, drag, wireFrom, selected, cursor, keys, ghost, pending, moving, sel, selWire, hint, cursorText, surface,
    setHover, setKeys, setDrag, deselect: () => setSelected(null),
    free, press, dragTo, release, key, live, remove, flip, straighten: (id: string) => setWire(id, { bends: undefined }),
  };
}
export type BenchApi = ReturnType<typeof useBench>;
