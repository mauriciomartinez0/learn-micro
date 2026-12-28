import { lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { humidityKey, type Dht, type Part, type Sonar } from '@learn-micro/core-circuit';
import type { BenchWire } from '../lib/progress';
import { Icon } from '../art/icons';
import type { Theme } from '../panels/Settings';
import { DODGES, TrackFlat, type TrackProps } from '../track/TrackFlat';
import { Flat } from './Flat';
import { useBench, type BenchApi, type BenchProps } from './useBench';
import { useTour, type Tour, type TourProps } from './useTour';

export type ViewProps = {
  b: BenchApi;
  /** Brillo de un LED, de 0 a 1. */
  lit: (id: string) => number;
  /** Luces de la placa. */
  lamps: { on: boolean; tx: boolean };
  danger: string | null;
  /** Lo que falta poner en el paso que se está mostrando. */
  guide: { parts: Part[]; wires: BenchWire[]; places: string[] } | null;
  /** Con él no se arma nada: se exploran las partes de la placa. */
  tour: Tour | null;
};
export type SpaceProps = ViewProps & {
  theme: Theme;
  isHigh: (pin: string) => boolean;
  /** Botón RESET de la placa. */
  onReset: () => void;
  onFail: () => void;
};
type Props = BenchProps & Omit<ViewProps, 'b' | 'tour'> & { tour?: TourProps } & Omit<SpaceProps, keyof ViewProps | 'onFail'> & { /** El sonido de los zumbadores. */ sound: { muted: boolean; toggle: () => void }; /** En las lecciones con carro. */ track?: TrackProps; scene: Scene; setScene: (s: Scene) => void; children?: ReactNode };
/** Lo que se mira: el circuito, o la pista por donde va el carro. */
export type Scene = 'circuito' | 'pista';

// three.js pesa: solo se descarga al pasar a 3D.
const Space = lazy(() => import('../space/Space').catch(() => ({ default: Unavailable })));
const TrackSpace = lazy(() => import('../track/TrackSpace').catch(() => ({ default: Unavailable })));
const Unavailable = ({ onFail }: { onFail: () => void }) => <div className="space-wait"><p>No se pudo cargar la vista 3D.</p><button className="btn outline" onClick={onFail}>Volver a 2D</button></div>;

const KEY = 'learn-micro:vista';
type Mode = '2D' | '3D';
const readMode = (): Mode => { try { return localStorage.getItem(KEY) === '3D' ? '3D' : '2D'; } catch { return '2D'; } };

export function Canvas({ lit, lamps, danger, guide, tour: explore, theme, isHigh, onReset, sound, track, scene, setScene, children, ...bench }: Props) {
  const b = useBench(bench);
  const tour = useTour(explore, bench.board, isHigh, onReset, bench.running);
  const [mode, setMode] = useState<Mode>(readMode);
  const [failed, setFailed] = useState(false);
  const show = (m: Mode) => {
    b.cancel(); setMode(m); setFailed(false);
    try { localStorage.setItem(KEY, m); } catch { /* sin almacenamiento */ }
  };
  const view = { b, lit, lamps, danger, guide, tour };
  const onTrack = !!track && scene === 'pista';
  const flat = () => { show('2D'); setFailed(true); };
  const hint = tour ? tour.ask : onTrack ? trackHint(track) : b.hint;
  const pointed = tour?.keys && tour.at ? tour.info(tour.at) : undefined;
  return (
    <div className="canvas" data-view={mode} data-board={b.board}>
      {mode === '2D' ? (onTrack ? <TrackFlat {...track} /> : <Flat {...view} />) : (
        <Suspense fallback={<div className="space-wait"><p>Preparando la vista 3D…</p></div>}>
          {onTrack ? <TrackSpace {...track} theme={theme} onFail={flat} /> : <Space {...view} theme={theme} isHigh={isHigh} onReset={onReset} onFail={flat} />}
        </Suspense>
      )}
      <p id="cursor-tapete" className="sr-only" aria-live="polite">{tour ? pointed && `${pointed.title}. ${pointed.body}` : b.cursorText}</p>
      {b.selWire && !b.drag?.moved && !onTrack && (
        <div className="item-menu for-wire">
          {b.selWire.bends && <button onClick={() => b.straighten(b.selWire!.id)}>Enderezar</button>}
          <button onClick={() => b.remove(b.selWire!.id)}>Quitar</button>
        </div>
      )}
      <div className="switches">
        {track && (
          <div className="view-switch" role="group" aria-label="Qué se ve">
            {(['circuito', 'pista'] as const).map((s) => <button key={s} aria-pressed={scene === s} onClick={() => { b.cancel(); setScene(s); }}>{s === 'pista' ? 'Pista' : 'Circuito'}</button>)}
          </div>
        )}
        <div className="view-switch" role="group" aria-label="Vista en 2D o 3D">
          {(['2D', '3D'] as const).map((m) => <button key={m} aria-pressed={mode === m} onClick={() => show(m)}>{m}</button>)}
        </div>
        {isLoud(b) && <button className="sound" aria-label="Silenciar" title={sound.muted ? 'Activar el sonido' : 'Silenciar'} aria-pressed={sound.muted} onClick={sound.toggle}><Icon name={sound.muted ? 'mute' : 'sound'} /></button>}
      </div>
      <p className="toast" role="status" data-empty={!(hint || failed) || undefined}>{failed ? 'Este navegador no puede mostrar la vista 3D' : hint}</p>
      {children}
    </div>
  );
}

/** Lo que mide el HC-SR04. La barra avanza despacio al principio, donde un centímetro importa más. */
const CM = { min: 2, max: 400 };
const cmAt = (v: number) => Math.round(CM.min + (CM.max - CM.min) * (v / 100) ** 2);
const barAt = (cm: number) => Math.sqrt((cm - CM.min) / (CM.max - CM.min)) * 100;
function Distance({ b, part }: { b: BenchApi; part: Sonar }) {
  const cm = b.value(part);
  const step = (by: number) => b.setControl(part.id, Math.min(CM.max, Math.max(CM.min, cm + by)));
  return (
    <label>
      Objeto a
      <input
        type="range" min={0} max={100} step="any" value={barAt(cm)} aria-valuetext={`${cm} centímetros`} onChange={(e) => b.setControl(part.id, cmAt(Number(e.target.value)))}
        onKeyDown={(e) => { const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (by) { e.preventDefault(); step(by); } }}
      />
      <output>{cm} cm</output>
    </label>
  );
}
/** El aire alrededor del DHT11, dentro de lo que puede medir. */
function Air({ b, part }: { b: BenchApi; part: Dht }) {
  return (
    <div className="sliders">
      {([['Temperatura', part.id, b.value(part), 0, 50, '°C', 'grados'], ['Humedad', humidityKey(part.id), b.humidity(part), 20, 90, '%', 'por ciento']] as const).map(([name, id, value, min, max, unit, spoken]) => (
        <label key={name}>
          {name}
          <input type="range" min={min} max={max} value={value} aria-valuetext={`${value} ${spoken}`} onChange={(e) => b.setControl(id, Number(e.target.value))} />
          <output>{value} {unit}</output>
        </label>
      ))}
    </div>
  );
}
/** Mientras se mantiene, el botón está pulsado: con el ratón, el dedo o el teclado. */
function Push({ b, id }: { b: BenchApi; id: string }) {
  const set = (on: boolean) => b.setControl(id, on ? 1 : 0);
  // Si el programa se detiene con el botón abajo, se suelta.
  useEffect(() => () => set(false), [id]);
  return (
    <button
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); set(true); }} onPointerUp={() => set(false)} onPointerCancel={() => set(false)}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); set(true); } }} onKeyUp={() => set(false)} onBlur={() => set(false)}
    >Pulsar</button>
  );
}

/** Lo que se puede hacer con la pieza elegida, junto a ella. */
export function ItemMenu({ b, style }: { b: BenchApi; style?: CSSProperties }) {
  const { sel } = b;
  return (
    <div className="item-menu" data-wide={(sel?.kind === 'sonar' && b.gap === null) || sel?.kind === 'dht' || undefined} style={style}>
      {(sel?.kind === 'led' || sel?.kind === 'resistor') && <button onClick={() => b.rotate(sel.id)}>Girar</button>}
      {sel?.kind === 'button' && b.running && <Push b={b} id={sel.id} />}
      {sel?.kind === 'pot' && (
        <label>
          Perilla
          <input type="range" min={0} max={100} value={Math.round(b.value(sel) * 100)} onChange={(e) => b.setControl(sel.id, Number(e.target.value) / 100)} />
          <output>{Math.round(b.value(sel) * 100)} %</output>
        </label>
      )}
      {sel?.kind === 'sonar' && b.gap === null && <Distance b={b} part={sel} />}
      {sel?.kind === 'dht' && <Air b={b} part={sel} />}
      {sel?.kind === 'line' && !b.side(sel) && <button onClick={() => b.setControl(sel.id, b.value(sel) ? 0 : 1)}>{b.value(sel) ? 'Ponerlo en blanco' : 'Ponerlo en negro'}</button>}
      <button onClick={() => b.remove(b.selected!)}>Quitar</button>
    </div>
  );
}
/** Lo que cambia muchas veces por segundo se ve, pero no se lee en voz alta. */
const trackHint = ({ track, car, running, passed, lost }: TrackProps) => (track.line ? (!running ? 'El carro sigue la línea negra, de la salida a la meta'
  : lost ? 'El carro perdió la línea'
    : <><span className="sr-only">{`Lleva el ${Math.floor(passed / 25) * 25} por ciento de la línea.`}</span><span aria-hidden="true" className="track-read">{`Recorrió ${passed} % · Izquierdo `}<i data-dark={car.dark?.[0] || undefined} />{' Derecho '}<i data-dark={car.dark?.[1] || undefined} /></span></>)
  : !track.boxes ? 'Cada cuadro mide 20 cm: un segundo de avance'
  : !running ? 'Arrastra las cajas para cambiar el recorrido'
    : <>{`Esquivó ${passed} de ${DODGES}`}<span aria-hidden="true" className="track-read">{` · El sensor mide ${Math.round(car.gap ?? 0)} cm`}</span></>);
/** ¿Hay algo que suene? Entonces se puede silenciar. */
const isLoud = (b: BenchApi) => b.bench.parts.some((p) => p.kind === 'buzzer');
/** Medio ancho del menú. */
const menuHalf = (b: BenchApi, p: Part) => (p.kind === 'dht' ? 188 : (p.kind === 'sonar' && b.gap === null) || p.kind === 'pot' ? 172 : p.kind === 'line' ? 130 : 100);
/** Lo que ocupa hacia arriba. */
export const menuRoom = (p: Part) => (p.kind === 'dht' ? 84 : 52);
/** Con menos ancho, los menús con barras van abajo (ver styles.css). */
export const NARROW = 600;
/** Dónde va el menú de una pieza cuya parte de arriba está en `x`, `y`: sin salirse ni tapar el interruptor 2D/3D, el del sonido o el zoom. */
export function menuSpot(b: BenchApi, p: Part, x: number, y: number, w: number) {
  const half = menuHalf(b, p);
  // Con pista hay otro interruptor al lado.
  const switches = (isLoud(b) ? 186 : 134) + (b.tracked ? 150 : 0);
  const top = Math.max(menuRoom(p) + 4, y);
  const wide = w >= NARROW;
  const beside = wide && top - menuRoom(p) < 72;
  // El zoom baja más que el interruptor, y en 3D todavía más: a su lado siempre se deja libre.
  return { left: Math.min(w - half - (wide ? 64 : 0), Math.max(half + (beside ? switches : 0), x)), top };
}
