import { useEffect, useRef, useState } from 'react';
import { PART_PAGES, ROUTES, type PartPage } from '@learn-micro/lessons';
import boton from '@learn-micro/lessons/partes/boton.ino?raw';
import motores from '@learn-micro/lessons/partes/motores.ino?raw';
import perilla from '@learn-micro/lessons/partes/perilla.ino?raw';
import piso from '@learn-micro/lessons/partes/piso.ino?raw';
import zumbador from '@learn-micro/lessons/partes/zumbador.ino?raw';
import { Icon } from './art/icons';
import { PART_ART, PartPlate } from './art/PartPlate';
import { LESSONS } from './lib/lessons';
import { ReadOnly } from './panels/CodePanel';
import { Notice } from './panels/Notice';
import type { SettingsProps } from './panels/Settings';
import { Site } from './Site';

const SKETCHES: Record<string, string> = { 'boton.ino': boton, 'motores.ino': motores, 'perilla.ino': perilla, 'piso.ino': piso, 'zumbador.ino': zumbador };
const sketchOf = ({ sketch }: PartPage) => (!sketch ? null : 'file' in sketch ? { file: sketch.file, code: SKETCHES[sketch.file] } : { file: LESSONS[sketch.lesson].lesson.file, code: LESSONS[sketch.lesson].original });
/** La primera lección de cada ruta que usa la pieza. */
const practice = (page: PartPage) => ROUTES.flatMap((route) => {
  const id = Object.keys(LESSONS).find((k) => k.startsWith(`${route.id}-`) && LESSONS[k].lesson.solution.parts.some((p) => p.kind === page.kind));
  return id ? [{ id, route, lesson: LESSONS[id].lesson }] : [];
});
/** Sin tildes ni mayúsculas: «boton» encuentra «Botón». */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const matches = (page: PartPage, query: string) => { const all = plain(`${page.name} ${page.short} ${page.words}`); return plain(query).split(/\s+/).every((w) => all.includes(w)); };

function Copy({ code }: { code: string }) {
  const [state, setState] = useState<'' | 'Copiado' | 'No se pudo copiar'>('');
  useEffect(() => { if (!state) return; const t = setTimeout(() => setState(''), 2500); return () => clearTimeout(t); }, [state]);
  return <button aria-live="polite" onClick={() => { navigator.clipboard ? navigator.clipboard.writeText(code).then(() => setState('Copiado'), () => setState('No se pudo copiar')) : setState('No se pudo copiar'); }}>{state || 'Copiar'}</button>;
}

/** Biblioteca de piezas. Con poco ancho se ve la lista o la ficha, según la dirección. */
export function LibraryView({ slug, ...settings }: { slug: string } & SettingsProps) {
  const chosen = PART_PAGES.find((p) => p.slug === slug);
  const page = chosen ?? PART_PAGES[0];
  const [query, setQuery] = useState('');
  const found = PART_PAGES.filter((p) => matches(p, query));
  const sketch = sketchOf(page);
  const lessons = practice(page);
  const list = useRef<HTMLHeadingElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(slug);
  useEffect(() => {
    if (shown.current === slug) return;
    shown.current = slug;
    // En el celular, la lista y la ficha se turnan: el foco va al título de la que se ve.
    const only = !list.current?.offsetParent ? title.current : !title.current?.offsetParent ? list.current : null;
    if (only) { scrollTo(0, 0); only.focus({ preventScroll: true }); }
  }, [slug]);
  const [pin, board, use] = page.columns ?? ['Pin', 'Arduino Uno', 'Para qué sirve'];
  return (
    <Site here="componentes" {...settings}>
      <div className="library" data-chosen={!!chosen || undefined}>
        <section className="part-list">
          <h1 ref={list} tabIndex={-1}>Componentes</h1>
          <label className="search"><Icon name="search" /><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar una parte" aria-label="Buscar una parte" /></label>
          <p className="sr-only" role="status">{query && `${found.length} ${found.length === 1 ? 'parte' : 'partes'}`}</p>
          {found.length ? (
            <ul>
              {found.map((p) => { const Art = PART_ART[p.kind]; return (
                <li key={p.slug}><a className="part-card" href={`#/componentes/${p.slug}`} aria-current={p === page ? 'true' : undefined}><span className="part-art"><svg viewBox="0 0 56 44.8" aria-hidden="true"><Art /></svg></span><strong>{p.name}</strong><span className="mono">{p.short}</span></a></li>
              ); })}
            </ul>
          ) : <p className="none">Ninguna parte se llama así. Prueba con «sensor», «luz» o «motor».</p>}
        </section>
        <article className="part-page" aria-labelledby="parte">
          <a className="to-list" href="#/componentes"><Icon name="back" />Todos los componentes</a>
          <h2 id="parte" ref={title} tabIndex={-1}>{page.name}</h2>
          <p className="about">{page.about}</p>
          <PartPlate page={page} />
          <table>
            <thead><tr><th scope="col">{pin}</th><th scope="col">{board}</th><th scope="col">{use}</th></tr></thead>
            <tbody>{page.legs.map((l) => <tr key={l.name}><th scope="row">{l.name}</th><td className="mono">{l.pin ?? '—'}</td><td>{l.use}</td></tr>)}</tbody>
          </table>
        </article>
        <aside className="part-more" aria-label={`Más sobre ${page.name}`}>
          <dl className="specs">{page.specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {sketch && (
            <section className="editor sample" aria-label={`Ejemplo: ${sketch.file}`}>
              <header className="bar"><Icon name="code" /><h3 className="mono">{sketch.file}</h3><Copy key={sketch.file} code={sketch.code} /></header>
              <ReadOnly code={sketch.code} file={sketch.file} />
            </section>
          )}
          <Notice data={{ tone: 'hint', ...page.tip }} />
          {lessons.length > 0 && (
            <section className="practice"><h3>Practica en una lección</h3>
              <ul>{lessons.map(({ id, route, lesson }) => <li key={id}><a href={`#/${id}`}><span className="chip" data-channel={route.channel}>{route.channel}</span><span>{lesson.title}</span><Icon name="arrow" /></a></li>)}</ul>
            </section>
          )}
        </aside>
      </div>
    </Site>
  );
}
