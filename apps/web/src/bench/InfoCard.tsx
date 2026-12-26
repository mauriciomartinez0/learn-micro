import type { Ref } from 'react';
import { Icon } from '../art/icons';
import type { Info } from '../space/info';

/** Qué es lo que se está señalando. `solved`: el paso que se acaba de hacer al elegirlo. */
export const InfoCard = ({ info, solved, live, ref }: { info: Info; solved?: number | null; live?: boolean; ref?: Ref<HTMLDivElement> }) => (
  <div className="info-card" ref={ref} role={live ? 'status' : undefined}>
    <strong>{info.title}</strong>
    <p>{info.body}</p>
    {solved != null && <p className="solved"><Icon name="check" size={18} />Paso {solved + 1} hecho</p>}
  </div>
);
