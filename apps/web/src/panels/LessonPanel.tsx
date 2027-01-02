import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Lesson } from '@learn-micro/lessons';
import { Icon } from '../art/icons';
import { HandIn } from '../clase/session';
import { Notice, type NoticeData } from './Notice';

const TABS = ['Pasos', 'Teoría', 'Pines'] as const;

type Props = {
  lesson: Lesson; done: boolean[]; current: number; notice: NoticeData | null; showWhy: boolean;
  onShow: (step: number) => void; onCheck: () => void; onPrevious: () => void;
};

export function LessonPanel({ lesson, done, current, notice, showWhy, onShow, onCheck, onPrevious }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Pasos');
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    const next = (TABS.indexOf(tab) + d + TABS.length) % TABS.length;
    setTab(TABS[next]);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };
  const why = lesson.theory.find((t) => t.ohm);
  // Con muchos pasos, el aviso queda más abajo de lo que se ve.
  const shown = useRef<HTMLDivElement>(null);
  useEffect(() => { if (notice) shown.current?.scrollIntoView({ block: 'nearest' }); }, [notice?.title]);
  return (
    <aside className="lesson" data-pane="pasos">
      <div className="lesson-scroll">
        <div className="tabs" role="tablist" aria-label="Contenido de la lección" onKeyDown={arrows}>
          {TABS.map((t) => (
            <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="panel-leccion" tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
        <div role="tabpanel" id="panel-leccion" aria-labelledby={`tab-${tab}`}>
          {tab === 'Pasos' && (
            <>
              <h1>{lesson.title}</h1>
              <p className="intro">{lesson.intro}</p>
              <ol className="steps">
                {lesson.steps.map((s, i) => (
                  <li key={s.text} data-current={i === current || undefined} aria-current={i === current ? 'step' : undefined}>
                    <span className="mark" data-done={done[i] || undefined}>{done[i] ? <Icon name="check" size={18} /> : i + 1}</span>
                    <span>{s.text}{done[i] && <span className="sr-only"> (hecho)</span>}</span>
                  </li>
                ))}
              </ol>
              <div aria-live="polite" ref={shown}>{notice && <Notice data={notice} onShow={onShow} />}</div>
              <HandIn lesson={lesson.id} />
              {!notice && lesson.tip && <Notice data={{ tone: 'hint', ...lesson.tip }} />}
              {showWhy && why && <Card {...why} />}
            </>
          )}
          {tab === 'Teoría' && <div className="cards">{lesson.theory.map((t) => <Card key={t.title} {...t} />)}</div>}
          {tab === 'Pines' && (
            <dl className="pins">{lesson.pins.map((p) => <div key={p.pin}><dt>{p.pin}</dt><dd>{p.use}</dd></div>)}</dl>
          )}
        </div>
      </div>
      <div className="lesson-nav">
        <button className="btn outline" onClick={onPrevious} disabled={current === 0}>Anterior</button>
        <button className="btn primary" onClick={onCheck}>Comprobar</button>
      </div>
    </aside>
  );
}

const Card = ({ title, body, formula }: Lesson['theory'][number]) => (
  <section className="card">
    <h3>{title}</h3>
    {formula?.map((f) => <p key={f} className="formula">{f}</p>)}
    <p>{body}</p>
  </section>
);
