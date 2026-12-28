import { memo } from 'react';
import { isGround, ledColor, Nets, parsePin, supplyVolts, terminals, type BoardId, type Button, type Buzzer, type Dht, type LineSensor, type Part, type Point, type Pot, type Servo, type Sonar } from '@learn-micro/core-circuit';
import { ButtonArt, DriverArt, Esp32BoardArt, PicoArt, ProtoArt, UnoArt } from '../art/art';
import { LED_ART } from '../art/led';
import type { Bench, BenchWire, XY } from '../lib/progress';
import { bands } from '../art/resistor';
import { DRIVER, DRIVER_AT, ESP32, HEADER_BOTTOM, HEADER_TOP, HOLES, PICO, PINS, PITCH, POT, SIDE, SWEEP, isFlipped, knobAt, onDriver, pinLabel, sideOf, spot, type Spot } from './points';

export const Protoboard = memo(() => (
  <g>
    <ProtoArt />
    <g className="proto-label">
      {[1, 5, 10, 15].map((c) => <text key={c} x={spot(`bb.a${c}`).x} y={85} textAnchor="middle">{c}</text>)}
      {HOLES.filter((h) => /[a-j]1$/.test(h.id) && !/11$/.test(h.id)).map((h) => <text key={h.id} x={220} y={h.y + 3} textAnchor="middle">{h.id[3]}</text>)}
    </g>
  </g>
));

type BoardProps = { on: boolean; tx: boolean };
const Uno = memo(({ on, tx }: BoardProps) => (
  <g>
    <UnoArt />
    <g>
      <rect x={205} y={516} width={18} height={9} fill="#c3cbce" />
      {[199, 211, 223].map((x) => <rect key={x} x={x} y={542} width={5} height={9} fill="#c3cbce" />)}
      <rect x={196} y={524} width={36} height={19} rx={1} fill="#1c2225" />
    </g>
    <g className="pin-label">
      {PINS.uno.map((p) => (p.y === HEADER_TOP
        ? <text key={p.id} transform={`translate(${p.x + 3} 368) rotate(-90)`} textAnchor="end">{pinLabel(p.id)}</text>
        : <text key={p.id} transform={`translate(${p.x + 3} ${HEADER_BOTTOM - 10}) rotate(-90)`}>{pinLabel(p.id)}</text>))}
    </g>
    <text x={401} y={451} className="board-name">UNO</text>
    <g className="led-label">
      {on && <circle cx={340.5} cy={401.4} r={10} fill="#ffc928" opacity={0.4} />}
      <rect x={336} y={398.4} width={9} height={6} fill={on ? '#ffc928' : '#e7ecee'} /><text x={347.6} y={404}>L</text>
      <rect x={336.6} y={425.5} width={8} height={5} fill={tx ? '#ffc928' : '#e7ecee'} /><text x={347.6} y={431}>TX</text>
      <rect x={336.6} y={439.5} width={8} height={5} fill="#e7ecee" /><text x={347.6} y={445}>RX</text>
      <rect x={506} y={428.3} width={8} height={5} fill="#9adb6a" /><text x={517} y={434}>ON</text>
    </g>
  </g>
));

/** Los nombres van a los lados de la placa: a la izquierda terminan junto a ella y a la derecha empiezan. */
const beside = (s: Spot) => { const b = sideOf(s.id)!; return s.x === b.left ? { x: b.x - 6, end: true } : { x: b.x + b.w + 6, end: false }; };
const SideLabels = ({ board }: { board: keyof typeof SIDE }) => (
  <g className="pin-label side">
    {PINS[board].map((p) => { const { x, end } = beside(p); return <text key={p.id} x={x} y={p.y + 3.8} textAnchor={end ? 'end' : undefined}>{pinLabel(p.id)}</text>; })}
  </g>
);
const Pico = memo(({ on }: BoardProps) => (
  <g>
    <PicoArt />
    <rect x={576.5} y={87.4} width={7.7} height={5.6} fill={on ? '#c8ff7a' : '#5d8a43'} />
    {on && <circle cx={580.4} cy={90.2} r={10} fill="#c8ff7a" opacity={0.35} />}
    <SideLabels board="pico" />
  </g>
));
/** El LED rojo indica que hay corriente; el azul está unido a D2. */
const Esp32 = memo(({ on }: BoardProps) => (
  <g>
    <Esp32BoardArt />
    <rect x={-31.6} y={190} width={9.8} height={7} fill="#ff6b5e" />
    <rect x={38.4} y={190} width={9.8} height={7} fill={on ? '#8fd0ff' : '#2d5f86'} />
    {on && <circle cx={43.3} cy={193.5} r={12} fill="#4fb3ff" opacity={0.4} />}
    <SideLabels board="esp32" />
  </g>
));
export const BoardView: Record<BoardId, React.ComponentType<BoardProps>> = { uno: Uno, esp32: Esp32, pico: Pico };

/** Con la placa al lado, los cables pasan sobre los nombres: el del pin conectado se repite encima, con fondo. */
export function PinTags({ wires }: { wires: BenchWire[] }) {
  const pins = [...new Set(wires.flatMap((w) => [w.from, w.to]))].filter(sideOf);
  return (
    <g className="pin-label side" pointerEvents="none">
      {pins.map((id) => {
        const s = spot(id);
        const { x, end } = beside(s);
        const w = pinLabel(id).length * 6.75 + 6;
        return <g key={id}><rect x={end ? x - w + 3 : x - 3} y={s.y - 7} width={w} height={14} rx={2} fill="#10201c" /><text x={x} y={s.y + 3.8} textAnchor={end ? 'end' : undefined}>{pinLabel(id)}</text></g>;
      })}
    </g>
  );
}

function Led({ part, lit }: { part: Extract<Part, { kind: 'led' }>; lit: number }) {
  const a = spot(part.anode);
  const k = spot(part.cathode);
  const x = (a.x + k.x) / 2;
  const plus = isFlipped(part) ? -1 : 1;
  // El ojo nota más los cambios cuando hay poca luz.
  const glow = Math.round(Math.sqrt(lit) * 100) / 100;
  const art = LED_ART[ledColor(part)];
  const color = `color-mix(in srgb, ${art.on} ${glow * 100}%, ${art.off})`;
  return (
    <g transform={`translate(${x} ${a.y})`}>
      {lit > 0 && <g opacity={glow}><circle cy={-63} r={52} fill={art.halo} opacity={0.22} /><circle cy={-63} r={34} fill={art.core} opacity={0.4} /></g>}
      <path d="M-7 -37V0M7 -37V0" stroke="#8d989c" strokeWidth={2.5} />
      <text x={plus * 15} y={-20} textAnchor="middle" className="led-plus">+</text>
      <path d="M-15 -64A15 15 0 0 1 15 -64V-38H-15Z" fill={color} />
      <rect x={-19} y={-41} width={38} height={8} rx={2} fill={color} />
      <rect x={-19} y={-36} width={38} height={4} rx={2} opacity={0.25} />
      <rect x={-9} y={-71} width={4} height={14} rx={2} fill="#fff" opacity={0.7} />
    </g>
  );
}
function Resistor({ part }: { part: Extract<Part, { kind: 'resistor' }> }) {
  const a = spot(part.a);
  const b = spot(part.b);
  const half = Math.hypot(b.x - a.x, b.y - a.y) / 2;
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  return (
    <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${angle})`}>
      <path d={`M${-half} 0H${half}`} stroke="#8d989c" strokeWidth={2.5} />
      <rect x={-20} y={-6} width={40} height={12} rx={5} fill="#e5cfa0" />
      {bands(part.ohms).tones.map((tone, i) => <rect key={i} x={-15 + i * 8} y={-6} width={4} height={12} fill={tone} />)}
      <rect x={10} y={-6} width={4} height={12} fill="#cfa53a" />
    </g>
  );
}
/** Dato que cambia mientras corre el programa, sobre la pieza. */
const Chip = ({ x, y, text }: { x: number; y: number; text: string }) => {
  const w = text.length * 7.4 + 12;
  return <g className="part-chip" transform={`translate(${x} ${y})`}><rect x={-w / 2} y={-10} width={w} height={20} rx={4} /><text y={4.3} textAnchor="middle">{text}</text></g>;
};
const legs = (part: Part) => terminals(part).map(spot);
const pushed = (part: Button) => { const [a, b, c] = legs(part); return { x: (a.x + b.x) / 2, y: (a.y + c.y) / 2 }; };
function PushButton({ part, on }: { part: Button; on: boolean }) {
  const { x, y } = pushed(part);
  return <g transform={`translate(${x} ${y}) scale(1.395) translate(-28 -22.87)`}><ButtonArt pressed={on} /></g>;
}
function Potentiometer({ part, turn }: { part: Pot; turn: number }) {
  const c = knobAt(part);
  const [first] = legs(part);
  const half = POT.size / 2;
  return (
    <g>
      {legs(part).map((s) => <rect key={s.id} x={s.x - 1.6} y={s.y - POT.gap} width={3.2} height={POT.gap + 1} fill="#aeb8bb" />)}
      <rect x={c.x - half} y={first.y - POT.gap - POT.size + 3} width={POT.size} height={POT.size} rx={7} fill="#174e80" />
      <rect x={c.x - half} y={first.y - POT.gap - POT.size} width={POT.size} height={POT.size} rx={7} fill="#2a73b5" />
      <g data-zone="perilla" transform={`rotate(${(turn - 0.5) * SWEEP} ${c.x} ${c.y})`}>
        <circle cx={c.x} cy={c.y} r={POT.knob} fill="#e7ecee" />
        <circle cx={c.x} cy={c.y} r={POT.knob - 5.3} fill="#c3cbce" />
        <rect x={c.x - 2.2} y={c.y - POT.knob + 1.5} width={4.4} height={17} rx={2.2} fill="#10201c" />
      </g>
    </g>
  );
}
/** El HC-SR04, de frente. Medidas del diseño, algo más pequeño que el real para que quepa. */
const SONAR = { w: 156.8, h: 78.4, gap: 25.2 };
function SonarView({ part, cm }: { part: Sonar; cm?: number }) {
  const l = legs(part);
  const x = (l[0].x + l[3].x) / 2;
  const top = l[0].y - SONAR.gap - SONAR.h;
  return (
    <g>
      {l.map((s) => <rect key={s.id} x={s.x - 2.8} y={s.y - SONAR.gap - 2} width={5.6} height={SONAR.gap + 3} fill="#aeb8bb" />)}
      <rect x={x - SONAR.w / 2} y={top + 5.6} width={SONAR.w} height={SONAR.h} rx={4} fill="#133f73" />
      <rect x={x - SONAR.w / 2} y={top} width={SONAR.w} height={SONAR.h} rx={4} fill="#1f5fa8" />
      {[-40.6, 40.6].map((d) => (
        <g key={d}>
          <circle cx={x + d} cy={top + 36.4} r={32.2} fill="#8d989c" /><circle cx={x + d} cy={top + 33.6} r={30.8} fill="#d5dbdd" /><circle cx={x + d} cy={top + 33.6} r={22.4} fill="#2a3033" />
        </g>
      ))}
      <rect x={x - 8.4} y={top + 5.6} width={16.8} height={11.2} rx={3} fill="#c3cbce" />
      <g className="sonar-label">{['VCC', 'TRIG', 'ECHO', 'GND'].map((n, i) => <text key={n} transform={`translate(${l[i].x + 2.6} ${top + SONAR.h - 3}) rotate(-90)`}>{n}</text>)}</g>
      {cm !== undefined && <Chip x={x} y={top + SONAR.h / 2 - 12} text={`${cm} cm`} />}
    </g>
  );
}
/** El DHT11, de frente, con las medidas del diseño. */
const DHT = { w: 72.8, h: 89.6, gap: 20 };
function DhtView({ part, now }: { part: Dht; now: Now }) {
  const l = legs(part);
  const x = (l[0].x + l[3].x) / 2;
  const left = x - DHT.w / 2;
  const top = l[0].y - DHT.gap - DHT.h;
  return (
    <g>
      {l.map((s) => <rect key={s.id} x={s.x - 2.8} y={s.y - DHT.gap - 2} width={5.6} height={DHT.gap + 3} fill="#aeb8bb" />)}
      <rect x={left} y={top + 5.6} width={DHT.w} height={DHT.h} rx={7.6} fill="#1c6fa3" />
      <rect x={left} y={top} width={DHT.w} height={DHT.h} rx={7.6} fill="#3ba0db" />
      {[0, 1, 2, 3, 4].map((row) => [0, 1, 2].map((col) => <rect key={`${row}-${col}`} x={left + 11.2 + col * 18.2} y={top + 9 + row * 12} width={12.6} height={6.6} fill="#14557e" />))}
      <g className="dht-label">{['VCC', 'DATA', '', 'GND'].map((n, i) => <text key={i} transform={`translate(${l[i].x + 2.8} ${top + DHT.h - 3}) rotate(-90)`}>{n}</text>)}</g>
      {now.humidity !== undefined && <><Chip x={x} y={top + 20} text={`${now.value} °C`} /><Chip x={x} y={top + 45} text={`${now.humidity} %`} /></>}
    </g>
  );
}
/** El sensor de línea, de frente: arriba, el ojo que alumbra y el que recibe la luz, y el tornillo que lo ajusta. */
const LINE_ART = { w: 66, h: 84, gap: 22 };
function LineView({ part, now }: { part: LineSensor; now: Now }) {
  const l = legs(part);
  const x = (l[0].x + l[3].x) / 2;
  const left = x - LINE_ART.w / 2;
  const top = l[0].y - LINE_ART.gap - LINE_ART.h;
  const dark = now.value > 0;
  return (
    <g>
      {l.map((s) => <rect key={s.id} x={s.x - 2.8} y={s.y - LINE_ART.gap - 2} width={5.6} height={LINE_ART.gap + 3} fill="#aeb8bb" />)}
      <rect x={left} y={top + 5} width={LINE_ART.w} height={LINE_ART.h} rx={4} fill="#101a38" />
      <rect x={left} y={top} width={LINE_ART.w} height={LINE_ART.h} rx={4} fill="#24387a" />
      <rect x={left + 5} y={top + 5} width={32} height={17} rx={3} fill="#0c1012" />
      <circle cx={left + 13} cy={top + 13.5} r={5.4} fill="#9fb4ff" /><circle cx={left + 29} cy={top + 13.5} r={5.4} fill="#3a4347" />
      <rect x={left + 42} y={top + 6} width={13} height={13} rx={1.5} fill="#3ba0db" /><path d={`M${left + 45} ${top + 12.5}h7m-3.500 -3.500v7`} stroke="#fff" strokeWidth={2} />
      <rect x={left + 58} y={top + 9} width={5} height={7} rx={1} fill={now.running && !dark ? '#7bf08a' : '#3f6b4a'} />
      <text x={x} y={top + 33} textAnchor="middle" className="line-side">{now.side ?? 'TCRT5000'}</text>
      <g className="sonar-label">{['VCC', 'GND', 'DO', 'AO'].map((n, i) => <text key={n} transform={`translate(${l[i].x + 2.6} ${top + LINE_ART.h - 3}) rotate(-90)`}>{n}</text>)}</g>
      {now !== STILL && <Chip x={x} y={top + 48} text={dark ? 'negro' : 'blanco'} />}
    </g>
  );
}
/** El zumbador, de pie sobre sus patas. Las medidas también las usa la vista 3D. */
const BUZZER = { r: 30, gap: 42 };
const WAVES = [0, 1].map((n) => { const r = BUZZER.r + 8 + n * 9; const [x, y] = [r * Math.cos(0.6), r * Math.sin(0.6)]; return `M${x} ${-y}A${r} ${r} 0 0 1 ${x} ${y}M${-x} ${-y}A${r} ${r} 0 0 0 ${-x} ${y}`; });
function BuzzerView({ part, on }: { part: Buzzer; on: boolean }) {
  const [a, b] = legs(part);
  return (
    <g transform={`translate(${(a.x + b.x) / 2} ${a.y})`}>
      {[a.x - b.x, b.x - a.x].map((d) => <rect key={d} x={d / 2 - 1.6} y={-BUZZER.gap + 16} width={3.2} height={BUZZER.gap - 15} fill="#aeb8bb" />)}
      <g transform={`translate(0 ${-BUZZER.gap})`}>
        {on && WAVES.map((d) => <path key={d} d={d} className="buzz" />)}
        <circle cy={4} r={BUZZER.r} fill="#05090b" />
        <circle r={BUZZER.r} fill="#262e32" />
        <circle r={BUZZER.r * 0.73} fill="#313b40" />
        <circle r={5} fill="#05090b" />
        <text x={-14} y={-9} textAnchor="middle" className="buzzer-plus">+</text>
      </g>
    </g>
  );
}
const STRANDS = ['#7a4a21', '#e5352b', '#ff9f45'];
/** El eje del servo, desde el centro del cuerpo. */
const HUB = { x: 0, y: -47 };
/** El cuerpo mira hacia su enchufe: los cables salen por ese lado. */
export const servoSide = (part: Servo) => (part.x >= spot(terminals(part)[1]).x ? 1 : -1);
function ServoView({ part, angle, busy }: { part: Servo; angle: number; busy: boolean }) {
  const l = legs(part);
  const side = servoSide(part);
  return (
    <g>
      {l.map((s, i) => {
        const end = { x: part.x - side * 58, y: part.y + 30 + (side > 0 ? i - 1 : 1 - i) * 7 };
        const d = `M${s.x} ${s.y}V${s.y - 14}C${s.x} ${s.y - 64} ${end.x - side * 56} ${end.y} ${end.x} ${end.y}H${part.x}`;
        return <g key={s.id} fill="none"><path d={d} stroke="#10201c" strokeWidth={6.4} /><path d={d} stroke={STRANDS[i]} strokeWidth={4.6} /></g>;
      })}
      <g data-zone="enchufe">
        <rect x={l[0].x - 7} y={l[0].y - 9} width={2 * PITCH + 14} height={18} rx={3} fill="#17191a" stroke="#4a5357" />
        {l.map((s, i) => <rect key={s.id} x={s.x - 3} y={s.y - 3} width={6} height={6} rx={1} fill={STRANDS[i]} />)}
      </g>
      <g data-zone="cuerpo" transform={`translate(${part.x} ${part.y})`}>
        <rect x={-59.5} y={2} width={119} height={12.8} rx={2} fill="#1e5e9c" />
        <rect x={-45.4} y={-12.2} width={90.7} height={68} rx={4} fill="#14487c" />
        <rect x={-45.4} y={-17.8} width={90.7} height={68} rx={4} fill="#2f86d6" />
        <rect x={-27} y={-32} width={54} height={17} rx={3} fill="#2f86d6" />
        <text className="servo-name" y={22} textAnchor="middle">SG90</text>
        <path d={`M-52 ${HUB.y}A52 52 0 0 1 52 ${HUB.y}`} className="servo-arc" />
        <circle cx={HUB.x} cy={HUB.y} r={15} fill="#e7ecee" />
        <g transform={`rotate(${-angle} ${HUB.x} ${HUB.y})`}>
          <path d={`M0 ${HUB.y - 9}L42 ${HUB.y - 5}A5 5 0 0 1 42 ${HUB.y + 5}L0 ${HUB.y + 9}A9 9 0 0 1 0 ${HUB.y - 9}Z`} fill="#f7f5ef" stroke="#8d989c" strokeWidth={1.2} />
          {[16, 26, 36].map((r) => <circle key={r} cx={r} cy={HUB.y} r={1.6} fill="#8d989c" />)}
        </g>
        <circle cx={HUB.x} cy={HUB.y} r={4} fill="#8d989c" />
        {busy && <Chip x={0} y={38} text={`${angle}°`} />}
      </g>
    </g>
  );
}

/** Hacia dónde gira cada motor, junto a sus bornes. */
const Spin = ({ x, power }: { x: number; power: number }) => (Math.abs(power) < 0.05 ? null : (
  <g className="spin" transform={`translate(${x} 62) scale(1 ${power > 0 ? 1 : -1})`}><circle r={13} /><path d="M0 -8L7.500 1.500H3V7.500H-3V1.500H-7.500Z" /></g>
));
const DriverView = ({ wheels = [0, 0] }: { wheels?: [number, number] }) => (
  <g transform={`translate(${DRIVER.x} ${DRIVER.y})`} className="driver">
    <DriverArt />
    <text x={12} y={90}>Motor izq.</text>
    <text x={DRIVER.w - 12} y={90} textAnchor="end">Motor der.</text>
    <text x={DRIVER_AT.gnd - 13.7} y={176} textAnchor="middle">Batería</text>
    {[['12V', DRIVER_AT.gnd - 27.5], ['GND', DRIVER_AT.gnd], ['5V', DRIVER_AT.gnd + 27.5]].map(([t, x]) => <text key={t} x={x} y={190} textAnchor="middle">{t}</text>)}
    {['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'].map((t, i) => <text key={t} transform={`translate(${DRIVER_AT.ena + i * PITCH + 3.500} 206) rotate(-90)`}>{t}</text>)}
    <Spin x={29} power={wheels[0]} /><Spin x={DRIVER.w - 29} power={wheels[1]} />
  </g>
);

/** Cómo está una pieza ahora: brillo del LED, botón pulsado, perilla, distancia, temperatura, ángulo, lo que ve un sensor de línea (1 negro), zumbador sonando o ruedas girando. */
export type Now = { value: number; running: boolean; /** De un DHT11. */ humidity?: number; /** De un sensor de línea: en qué lado del carro va. */ side?: string; /** Del controlador: fuerza de cada rueda. */ wheels?: [number, number] };
const STILL: Now = { value: 0, running: false };
export function PartView({ part, now = STILL }: { part: Part; now?: Now }) {
  switch (part.kind) {
    case 'led': return <Led part={part} lit={now.value} />;
    case 'resistor': return <Resistor part={part} />;
    case 'button': return <PushButton part={part} on={now.value > 0} />;
    case 'pot': return <Potentiometer part={part} turn={now === STILL ? 0.5 : now.value} />;
    case 'sonar': return <SonarView part={part} cm={now === STILL ? undefined : now.value} />;
    case 'servo': return <ServoView part={part} angle={now.value} busy={now.running} />;
    case 'dht': return <DhtView part={part} now={now} />;
    case 'line': return <LineView part={part} now={now} />;
    case 'buzzer': return <BuzzerView part={part} on={now.value > 0} />;
    case 'driver': return <DriverView wheels={now.wheels} />;
  }
}

/** Caja de la pieza en el tapete, para seleccionar y colocar avisos. */
export function partBox(part: Part) {
  if (part.kind === 'driver') return DRIVER;
  const [a, b] = legs(part);
  if (part.kind === 'button') { const c = pushed(part); return { x: c.x - 21, y: c.y - 26, w: 42, h: 52 }; }
  if (part.kind === 'pot') { const c = knobAt(part); return { x: c.x - 27, y: c.y - 27, w: 54, h: a.y - c.y + 33 }; }
  if (part.kind === 'sonar') return { x: a.x + 1.5 * PITCH - SONAR.w / 2, y: a.y - SONAR.gap - SONAR.h, w: SONAR.w, h: SONAR.gap + SONAR.h + 5 };
  if (part.kind === 'dht') return { x: a.x + 1.5 * PITCH - DHT.w / 2, y: a.y - DHT.gap - DHT.h, w: DHT.w, h: DHT.gap + DHT.h + 5 };
  if (part.kind === 'line') return { x: a.x + 1.5 * PITCH - LINE_ART.w / 2, y: a.y - LINE_ART.gap - LINE_ART.h, w: LINE_ART.w, h: LINE_ART.gap + LINE_ART.h + 5 };
  if (part.kind === 'buzzer') return { x: a.x + 1.5 * PITCH - BUZZER.r - 3, y: a.y - BUZZER.gap - BUZZER.r - 3, w: 2 * BUZZER.r + 6, h: BUZZER.gap + BUZZER.r + 8 };
  if (part.kind === 'servo') return { x: part.x - 62, y: part.y - 101, w: 124, h: 159 };
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const w = Math.abs(a.x - b.x);
  const h = Math.abs(a.y - b.y);
  return part.kind === 'led' ? { x: x - 13, y: a.y - 82, w: w + 26, h: 86 } : { x: x - 6, y: y - 9, w: w + 12, h: h + 18 };
}

/** Caja del enchufe del servo, que va aparte de su cuerpo. */
export const plugBox = (part: Servo) => { const [a] = legs(part); return { x: a.x - 7, y: a.y - 9, w: 2 * PITCH + 14, h: 18 }; };

/** De pie sobre sus patas: tapa lo que tiene detrás. */
export const stands = (p: Part) => p.kind === 'sonar' || p.kind === 'dht' || p.kind === 'line';

const SIGNALS = ['--cable-senal-1', '--cable-senal-2', '--cable-senal-3', '--cable-senal-4', '--cable-senal-5'];
type Role = 'gnd' | 'vcc' | 'signal';
export const wireRole = (w: { from: Point; to: Point; role?: Role }): Role => {
  if (w.role) return w.role;
  const ends = [w.from, w.to];
  return ends.some(isGround) ? 'gnd' : ends.some((p) => supplyVolts(p) !== null) ? 'vcc' : 'signal';
};
type Dressed = BenchWire & { role?: Role; /** Su agujero está justo debajo de un sensor. */ low?: boolean; /** Comparte el paso con los cables del controlador. */ packed?: boolean };
/**
 * Un cable entre dos agujeros toma el color de lo que lleva: negro si está unido a GND, rojo si está unido a la corriente.
 * El que llega a la pata de un sensor sale hacia abajo: por arriba quedaría escondido detrás de él.
 */
export function dressed(bench: Bench): Dressed[] {
  const nets = new Nets(bench);
  const sensors = bench.parts.filter(stands).map(partBox);
  const under = (p: Point) => { const { x, y } = spot(p); return !parsePin(p) && sensors.some((s) => x >= s.x && x <= s.x + s.w && y > s.y); };
  const joined = (p: Point, is: (q: Point) => boolean) => [...nets.points].some((q) => is(q) && nets.same(p, q));
  const car = bench.parts.some((p) => p.kind === 'driver');
  return bench.wires.map((wire) => {
    const w: Dressed = car && ![wire.from, wire.to].some(onDriver) ? { ...wire, packed: true } : wire;
    if (parsePin(w.from) || parsePin(w.to)) return under(w.from) || under(w.to) ? { ...w, low: true } : w;
    const role = joined(w.from, isGround) ? 'gnd' : joined(w.from, (q) => supplyVolts(q) !== null) ? 'vcc' : null;
    return role ? { ...w, role } : w;
  });
}
const LANES = [317, 309, 325, 293, 333];
/** Los cables del controlador van cada uno por su carril, sin cruzarse. */
const DRIVER_LANES: Record<string, number> = { GND: 291, IN1: 299, IN2: 307, IN3: 315, IN4: 323 };
/** Los demás, cuando hay controlador: las señales, entre GND y la corriente. */
const packedLane = (role: Role, tone: number) => (role === 'gnd' ? 301 : role === 'vcc' ? 327 : 310 + (tone % 2) * 7);

/** Por dónde pasan los cables de cada placa: entre ella y el protoboard, por fuera, por debajo de la placa y del protoboard. */
const PATHS = {
  esp32: { near: ESP32.right, gap: [180, 187, 194, 201, 173, 166], beyond: -108, out: -8, below: 330, under: 304, above: 12 },
  pico: { near: PICO.left, gap: [484, 491, 498, 505, 512, 519], beyond: 722, out: 8, below: PICO.y + PICO.h + 19, under: 282, above: 60 },
};
/** Con la placa al lado: un cable sale del agujero hacia arriba o abajo y entra al pin de costado, sin cruzar la placa. */
function sideBends(a: Spot, b: Spot, n: number, low = false): XY[] {
  const isPin = (s: Spot) => !!parsePin(s.id);
  const path = PATHS[parsePin((isPin(a) ? a : b).id)!.board as keyof typeof PATHS];
  const below = path.below + n * 7;
  const lane = (pin: Spot) => (pin.x === path.near ? path.gap[n] : path.beyond + n * path.out);
  if (isPin(a) && isPin(b)) {
    return a.x === b.x ? [{ x: lane(a), y: a.y }, { x: lane(a), y: b.y }]
      : [{ x: lane(a), y: a.y }, { x: lane(a), y: below }, { x: lane(b), y: below }, { x: lane(b), y: b.y }];
  }
  const [hole, pin] = isPin(a) ? [b, a] : [a, b];
  const up = hole.y < 160 && !low;
  const near = pin.x === path.near;
  const y = up ? (near ? 60 : path.above) - n * 7 : near ? path.under + n * 7 : below;
  // Si el pin queda por encima o por debajo del protoboard, basta con un doblez.
  const direct = near && (up || (hole.y < 200 && !low) ? pin.y < 72 : pin.y > 282);
  const bends = direct ? [{ x: hole.x, y: pin.y }] : [{ x: hole.x, y }, { x: lane(pin), y }, { x: lane(pin), y: pin.y }];
  return hole === a ? bends : bends.reverse();
}
/** Recorrido automático: baja, cruza por su carril y vuelve a bajar. */
function autoBends(a: XY, b: XY, lane: number): XY[] {
  if (Math.abs(a.x - b.x) < 1) return [];
  const [top, low] = a.y <= b.y ? [a, b] : [b, a];
  // Entre dos agujeros de la misma fila pasa justo por debajo de ella, sin tapar la siguiente.
  const mid = low.y === top.y && low.y < 280 ? low.y + PITCH / 2 : low.y - top.y < 30 ? low.y + 14 : top.y < 280 && low.y > 340 ? lane : (top.y + low.y) / 2;
  return [{ x: a.x, y: mid }, { x: b.x, y: mid }];
}
/** Línea por los puntos dados, con las esquinas redondeadas. */
export function roundPath(points: XY[]) {
  const p = points.filter((q, i) => i === 0 || Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y) > 0.5);
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 1; i < p.length - 1; i++) {
    const toward = (q: XY, r: number) => { const l = Math.hypot(q.x - p[i].x, q.y - p[i].y); return `${p[i].x + ((q.x - p[i].x) * r) / l} ${p[i].y + ((q.y - p[i].y) * r) / l}`; };
    const r = Math.min(10, ...[p[i - 1], p[i + 1]].map((q) => Math.hypot(q.x - p[i].x, q.y - p[i].y) / 2));
    d += `L${toward(p[i - 1], r)}Q${p[i].x} ${p[i].y} ${toward(p[i + 1], r)}`;
  }
  return `${d}L${p[p.length - 1].x} ${p[p.length - 1].y}`;
}
/** El cable que se está llevando, desde un punto fijo hasta el puntero. */
export const pendingPath = (board: BoardId, from: Spot, to: XY) => {
  if (board !== 'uno') return roundPath([from, parsePin(from.id) ? { x: to.x, y: from.y } : { x: from.x, y: to.y }, to]);
  return roundPath([from, ...autoBends(from, to, 309), to]);
};

/** Todos los puntos del cable, de `from` a `to`. */
export function wirePoints(w: Dressed): XY[] {
  const a = spot(w.from);
  const b = spot(w.to);
  const role = wireRole(w);
  const leg = [w.from, w.to].find(onDriver)?.slice(6);
  const auto = () => (leg ? autoBends(a, b, DRIVER_LANES[leg]) : [a, b].some((s) => sideOf(s.id))
    ? sideBends(a, b, role === 'gnd' ? 0 : role === 'vcc' ? 1 : 2 + (w.tone % 4), w.low)
    : autoBends(a, b, w.packed ? packedLane(role, w.tone) : role === 'gnd' ? 301 : LANES[w.tone % LANES.length]));
  return [a, ...(w.bends ?? auto()), b].map(({ x, y }) => ({ x, y }));
}
function toSegment(p: XY, a: XY, b: XY) {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  const t = l2 ? Math.min(1, Math.max(0, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2)) : 0;
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
}
/** Tramo del cable más cercano a un punto. */
export function segmentAt(points: XY[], p: XY) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < points.length - 1; i++) { const d = toSegment(p, points[i], points[i + 1]); if (d < bestD) { best = i; bestD = d; } }
  return best;
}
/** Un doblez se alinea con sus vecinos o con la cuadrícula, para que el cable quede recto. */
export function snapBend(p: XY, before: XY, after: XY): XY {
  const axis = (v: number, ...marks: number[]) => marks.find((m) => Math.abs(m - v) < 6) ?? Math.round(v / 7) * 7;
  return { x: axis(p.x, before.x, after.x), y: axis(p.y, before.y, after.y) };
}
/** Quita los dobleces que ya no doblan nada. */
export const tidyBends = (points: XY[]) => points.slice(1, -1).filter((p, i) => toSegment(p, points[i], points[i + 2]) > 3);

/** Centro del tramo horizontal más largo. */
function longestRun(points: XY[]): XY {
  let best = points[0];
  let length = -1;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const l = Math.abs(a.x - b.x) - 3 * Math.abs(a.y - b.y);
    if (l > length) { length = l; best = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  }
  return best;
}

const wireColor = (wire: BenchWire, role: ReturnType<typeof wireRole>) => (role === 'gnd' ? 'var(--cable-gnd)' : role === 'vcc' ? 'var(--cable-vcc)' : `var(${SIGNALS[wire.tone % SIGNALS.length]})`);
/** Texto y sitio del nombre de un cable. */
function tagBox(wire: Dressed) {
  const a = spot(wire.from);
  const b = spot(wire.to);
  const role = wireRole(wire);
  const points = wirePoints(wire);
  const pin = [a, b].find((s) => parsePin(s.id));
  const hole = pin === a ? b : a;
  const text = pin && (role === 'gnd' ? '− GND' : role === 'vcc' ? `+ ${pinLabel(pin.id)}` : `S${wire.tone + 1} · ${/^\d/.test(parsePin(pin.id)!.pin) ? 'D' : ''}${parsePin(pin.id)!.pin}`);
  const w = (text?.length ?? 0) * 7.7 + 13;
  // GND a la izquierda y las señales a la derecha, para que no se monten.
  // Si el cable está doblado, la etiqueta va junto a su punto más saliente.
  const far = points.reduce((m, p) => ((role === 'gnd' ? p.x < m.x : p.x > m.x) ? p : m));
  // Con la placa al lado, va junto al tramo horizontal más largo: GND encima y las señales debajo.
  const run = pin && sideOf(pin.id) ? longestRun(points) : null;
  const tagY = run ? run.y + (role === 'gnd' ? -33 : 11) : wire.bends?.length ? far.y - 11 : 292;
  // La del controlador, bajo sus cables: a la derecha del Uno hay sitio, también en el móvil.
  const free = role === 'signal' && [wire.from, wire.to].some(onDriver) && !wire.bends?.length;
  // Con controlador, el nombre de la corriente va sobre la placa, junto a su cable: entre los demás no cabe.
  const inside = role === 'vcc' && wire.packed && !wire.bends?.length && !!pin && pin.y > 400;
  const tagX = !pin ? 0 : free ? 572 : inside ? pin.x - 9 - w : run ? run.x - w / 2 : wire.bends?.length ? far.x + (role === 'gnd' ? -11 - w : 11) : role === 'gnd' ? Math.min(hole.x, pin.x) - 21 - w : Math.max(hole.x + 11, pin.x + 22);
  return { x: tagX, y: free ? 333 : inside ? 462 : tagY, w, text, role } as const;
}
/** Cuánto se corre cada nombre a la derecha para no quedar encima de otro. */
export function tagShifts(wires: BenchWire[]) {
  const placed: { x: number; y: number; w: number }[] = [];
  return new Map(wires.filter((w) => parsePin(w.from) || parsePin(w.to)).map((wire) => {
    const { x, y, w } = tagBox(wire);
    let at = x;
    for (const p of placed.filter((p) => Math.abs(p.y - y) < 24).sort((p, q) => p.x - q.x)) if (at < p.x + p.w + 5 && p.x < at + w + 5) at = p.x + p.w + 5;
    placed.push({ x: at, y, w });
    return [wire.id, at - x];
  }));
}
/** Nombre del cable. Va encima de todos los cables, para que ninguno lo tape. */
export function WireTag({ wire, shift = 0 }: { wire: BenchWire; shift?: number }) {
  const { x, y, w, text, role } = tagBox(wire);
  return text && (
    <g transform={`translate(${x + shift} ${y})`} className="wire-tag">
      <rect width={w} height={22} rx={4} fill={wireColor(wire, role)} stroke={role === 'gnd' ? '#fff' : '#10201c'} strokeWidth={1.5} />
      <text x={w / 2} y={15.5} textAnchor="middle" fill={role === 'signal' ? '#10201c' : '#fff'}>{text}</text>
    </g>
  );
}
export function WireView({ wire, selected }: { wire: BenchWire; selected: boolean }) {
  const a = spot(wire.from);
  const b = spot(wire.to);
  const role = wireRole(wire);
  const d = roundPath(wirePoints(wire));
  const color = wireColor(wire, role);
  return (
    <g>
      {selected && <path d={d} fill="none" stroke="var(--accion)" strokeWidth={14} strokeLinecap="round" opacity={0.55} />}
      <path d={d} fill="none" stroke={role === 'gnd' ? '#fff' : '#10201c'} strokeWidth={8} strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" />
      {role === 'gnd' && <path d={d} fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" strokeDasharray="6 6" />}
      {[a, b].map((s) => (
        <g key={s.id}><rect x={s.x - 4} y={s.y - 4} width={8} height={8} rx={1.5} fill="#10201c" /><rect x={s.x - 1.5} y={s.y - 1.5} width={3} height={3} fill="#e0b64a" /></g>
      ))}
      <path d={d} fill="none" stroke="transparent" strokeWidth={16} />
    </g>
  );
}
