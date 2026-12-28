import { useState } from 'react';
import { BOARDS, LED_COLORS, ohmsText, type BoardId, type LedColor } from '@learn-micro/core-circuit';
import { ButtonThumb, BuzzerThumb, DhtThumb, LedThumb, LineThumb, PotThumb, ResistorThumb, ServoThumb, SonarThumb } from '../art/art';
import { Icon } from '../art/icons';
import { LED_ART } from '../art/led';
import { MORE_OHMS, toolKind, type Tool } from '../bench/points';

const PARTS: { name: string; what: string; tool: Tool; Art: () => React.JSX.Element }[] = [
  { name: 'LED', what: 'LED rojo', tool: 'led', Art: () => <LedThumb /> },
  { name: 'Resistencia', what: 'Resistencia de 220 Ω', tool: 'resistor', Art: () => <ResistorThumb /> },
  { name: 'Botón', what: 'Botón pulsador', tool: 'button', Art: ButtonThumb },
  { name: 'Potenciómetro', what: 'Potenciómetro de 10 kΩ', tool: 'pot', Art: PotThumb },
  { name: 'HC-SR04', what: 'Sensor de distancia por ultrasonido', tool: 'sonar', Art: SonarThumb },
  { name: 'Servo SG90', what: 'Motor que gira de 0 a 180 grados', tool: 'servo', Art: ServoThumb },
  { name: 'DHT11', what: 'Sensor de temperatura y humedad', tool: 'dht', Art: DhtThumb },
  { name: 'Sensor de línea', what: 'Sensor de línea TCRT5000: distingue el negro del blanco', tool: 'line', Art: LineThumb },
  { name: 'Zumbador', what: 'Zumbador activo de 5 V', tool: 'buzzer', Art: BuzzerThumb },
];
const LEDS = (Object.keys(LED_COLORS) as LedColor[]).map((c): (typeof PARTS)[number] => ({ name: `LED ${LED_COLORS[c]}`, what: `LED ${LED_COLORS[c]}`, tool: `led-${c}`, Art: () => <LedThumb fill={LED_ART[c].thumb} /> }));

const RESISTORS = MORE_OHMS.map((ohms): (typeof PARTS)[number] => ({ name: `Resist. ${ohmsText(ohms)}`, what: `Resistencia de ${ohmsText(ohms)}`, tool: `resistor-${ohms}`, Art: () => <ResistorThumb ohms={ohms} /> }));

type Props = { board: BoardId; /** En esta lección el LED va con la pata larga a la izquierda. */ longLegLeft: boolean; /** Las piezas de la lección van primero: en el móvil no caben todas. */ first: Tool[]; tool: Tool | null; setTool: (t: Tool | null) => void; setCarrying: (c: boolean) => void };

export function Drawer({ board, longLegLeft, first, tool, setTool, setCarrying }: Props) {
  const [open, setOpen] = useState(false);
  // Si la lección usa varios colores, cada LED sale aparte.
  const low = BOARDS[board].volts < 5;
  // El zumbador es de 5 V: con 3,3 V apenas suena.
  const all = PARTS.filter((p) => !low || p.tool !== 'buzzer').flatMap((p) => (p.tool === 'led' && !first.includes('led') ? LEDS.filter((l) => first.includes(l.tool)).concat(first.some((t) => toolKind(t) === 'led') ? [] : p) : p))
    // Con 3,3 V hacen falta para bajar los 5 V de un sensor.
    .concat(low ? RESISTORS : []);
  const parts = all.sort((a, b) => Number(first.includes(b.tool)) - Number(first.includes(a.tool)));
  return (
    <section className="drawer" data-open={open || undefined} aria-label="Cajón de partes">
      <button className="drawer-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name={open ? 'minus' : 'plus'} />{open ? 'Cerrar cajón de partes' : 'Abrir cajón de partes'}
      </button>
      <div className="drawer-body">
        <div className="drawer-title"><h2>Cajón</h2><p>Arrastra al tapete</p></div>
        <div className="parts">
          {parts.map(({ name, what, tool: kind, Art }) => (
            <button
              key={name} className="part" aria-pressed={tool === kind} title={what}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                if (tool === kind) { setTool(null); return; }
                e.currentTarget.releasePointerCapture?.(e.pointerId);
                setTool(kind); setCarrying(true);
              }}
              onClick={(e) => {
                // Con teclado no hay gesto: se toma la pieza y se pasa al tapete.
                if (e.detail !== 0) return;
                setTool(kind);
                document.querySelector<SVGSVGElement | HTMLElement>('[data-bench]')?.focus();
              }}
            >
              <svg width={56} height={45} viewBox="0 0 56 44.8" aria-hidden="true"><g transform={toolKind(kind) === 'led' && !longLegLeft ? 'translate(56 0) scale(-1 1)' : undefined}><Art /></g></svg>
              {name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
