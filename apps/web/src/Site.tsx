import type { ReactNode } from 'react';
import { Icon } from './art/icons';
import { Logo } from './art/Logo';
import { Settings, type SettingsProps } from './panels/Settings';

const PAGES = [
  { id: 'inicio', name: 'Inicio', href: '#/', icon: 'home' },
  { id: 'rutas', name: 'Rutas', href: '#/rutas', icon: 'list' },
  { id: 'componentes', name: 'Componentes', href: '#/componentes', icon: 'search' },
] as const;

/** Lo que rodea a las páginas que no son una lección. En el celular, los enlaces van abajo. `banner`: ocupa todo el ancho, sobre el contenido. */
export function Site({ here, banner, children, ...settings }: { here: (typeof PAGES)[number]['id']; banner?: ReactNode; children: ReactNode } & SettingsProps) {
  return (
    <div className="site">
      <header className="site-top">
        <a className="brand" href="#/" aria-label="Learn Micro, ir al inicio"><Logo size={36} /><span className="wordmark">Learn <b>Micro</b></span></a>
        <nav className="site-nav" aria-label="Páginas">
          {PAGES.map((p) => <a key={p.id} href={p.href} aria-current={p.id === here ? 'page' : undefined}><Icon name={p.icon} size={20} />{p.name}</a>)}
        </nav>
        <Settings {...settings} wide />
      </header>
      <main>{banner}<div className="page">{children}</div></main>
    </div>
  );
}
