import { Icon } from '../art/icons';

export type NoticeData = { tone: 'error' | 'hint' | 'ok'; title: string; body: string; fix?: string; showStep?: number; /** Dirección de la lección que sigue. */ next?: string };

export function Notice({ data, onShow, className = '' }: { data: NoticeData; onShow?: (step: number) => void; className?: string }) {
  return (
    <section className={`notice ${data.tone} ${className}`}>
      <Icon name={data.tone === 'error' ? 'alert' : data.tone === 'ok' ? 'check' : 'bulb'} size={22} />
      <div>
        <h3>{data.title}</h3>
        <p>{data.body}</p>
        {data.fix && <p>{data.fix}</p>}
        {data.showStep !== undefined && onShow && <button className="btn primary small" onClick={() => onShow(data.showStep!)}>Muéstrame cómo</button>}
        {data.next && <a className="btn primary small" href={data.next}>Siguiente lección</a>}
      </div>
    </section>
  );
}
