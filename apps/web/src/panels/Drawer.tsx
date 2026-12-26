import { useState } from 'react';
import { ButtonThumb, LedThumb, PotThumb, ResistorThumb, ServoThumb, SonarThumb } from '../art/art';
import { Icon } from '../art/icons';
import type { Tool } from '../bench/points';

const PARTS: { name: string; tool?: Tool; Art: () => React.JSX.Element }[] = [
  { name: 'LED', tool: 'led', Art: LedThumb },
  { name: 'Resistencia', tool: 'resistor', Art: ResistorThumb },
  { name: 'Botón', Art: ButtonThumb },
  { name: 'Potenciómetro', Art: PotThumb },
  { name: 'HC-SR04', Art: SonarThumb },
  { name: 'Servo SG90', Art: ServoThumb },
];

type Props = { /** En esta lección el LED va con la pata larga a la izquierda. */ longLegLeft: boolean; tool: Tool | null; setTool: (t: Tool | null) => void; setCarrying: (c: boolean) => void };

export function Drawer({ longLegLeft, tool, setTool, setCarrying }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <section className="drawer" data-open={open || undefined} aria-label="Cajón de partes">
      <button className="drawer-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name={open ? 'minus' : 'plus'} />{open ? 'Cerrar cajón de partes' : 'Abrir cajón de partes'}
      </button>
      <div className="drawer-body">
        <div className="drawer-title"><h2>Cajón</h2><p>Arrastra al tapete</p></div>
        <div className="parts">
          {PARTS.map(({ name, tool: kind, Art }) => (
            <button
              key={name} className="part" aria-pressed={kind ? tool === kind : undefined} disabled={!kind}
              title={kind ? (kind === 'resistor' ? 'Resistencia de 220 Ω' : 'LED rojo') : 'No se usa en esta lección'}
              onPointerDown={(e) => {
                if (!kind || e.button !== 0) return;
                if (tool === kind) { setTool(null); return; }
                e.currentTarget.releasePointerCapture?.(e.pointerId);
                setTool(kind); setCarrying(true);
              }}
              onClick={(e) => {
                // Con teclado no hay gesto: se toma la pieza y se pasa al tapete.
                if (e.detail !== 0 || !kind) return;
                setTool(kind);
                document.querySelector<SVGSVGElement | HTMLElement>('[data-bench]')?.focus();
              }}
            >
              <svg width={56} height={45} viewBox="0 0 56 44.8" aria-hidden="true"><g transform={kind === 'led' && !longLegLeft ? 'translate(56 0) scale(-1 1)' : undefined}><Art /></g></svg>
              {name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
