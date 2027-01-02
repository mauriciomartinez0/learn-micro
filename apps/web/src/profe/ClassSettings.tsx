import { useState, type ReactNode } from 'react';
import { Icon } from '../art/icons';
import { Ask, MARKS, Select } from './bits';
import { byNick, LESSON_INFO, useCall, type ClassDetail } from './data';
import { markOf } from './Summary';

/** Una hoja de cálculo toma como fórmula lo que empieza así: un apodo no debe poder hacerlo. */
const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t]/, "'$&").replaceAll('"', '""')}"`;
function exportCsv(c: ClassDetail) {
  const lessons = Object.keys(LESSON_INFO).filter((id) => c.students.some((s) => s.work.some((w) => w.lesson === id)));
  const name = (id: string) => `${LESSON_INFO[id].route.name} ${LESSON_INFO[id].number}`;
  const rows = [['Estudiante', 'Última vez', ...lessons.flatMap((id) => [name(id), `${name(id)}: intentos`])],
    ...[...c.students].sort(byNick).map((s) => [s.nick, new Date(s.seenAt).toLocaleDateString('es'), ...lessons.flatMap((id) => { const w = s.work.find((w) => w.lesson === id); return [MARKS[markOf(w)], w?.tries?.n ?? 0]; })])];
  // Con la marca del principio y punto y coma, Excel en español lo abre bien.
  const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(';')).join('\r\n')}`], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url; a.download = `avance-${c.name.replace(/[^\p{L}\d-]+/gu, '-')}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ClassSettings({ c, onChange }: { c: ClassDetail; onChange: () => void }) {
  const call = useCall();
  const [asking, setAsking] = useState<'quitar' | 'archivar' | 'borrar' | null>(null);
  const [who, setWho] = useState('');
  const [typed, setTyped] = useState('');
  const close = () => { setAsking(null); setWho(''); setTyped(''); };
  const row = (title: string, body: string, button: ReactNode) => <section className="card setting"><div><h2>{title}</h2><p>{body}</p></div>{button}</section>;
  const student = c.students.find((s) => s.id === Number(who));
  const match = typed.trim() === c.name;
  return (
    <div className="two wide-side">
      <div className="settings-list">
        {row('Nombre, cupos y código', 'Cambia los datos de la clase o muestra su código.', <a className="btn outline" href={`#/profe/clase/${c.id}/codigo`}>Ver código</a>)}
        {row('Exportar avance', 'Descarga una hoja de cálculo (CSV) con apodos, lecciones e intentos.', <button className="btn outline" disabled={!c.students.length} onClick={() => exportCsv(c)}>Exportar CSV</button>)}
        {row('Quitar a un estudiante', 'Sale de la clase y se borra su avance en ella.', <button className="btn outline" disabled={!c.students.length} onClick={() => setAsking('quitar')}>Elegir estudiante</button>)}
        {c.open ? row('Archivar la clase', 'Nadie más puede unirse. Quien ya está sigue entrando. Puedes reabrirla después.', <button className="btn outline" onClick={() => setAsking('archivar')}>Archivar</button>)
          : row('Reabrir la clase', 'Está archivada: nadie más puede unirse hasta que la reabras.', <button className="btn outline" onClick={async () => { await call('PATCH', `clases/${c.id}`, { open: true }); onChange(); }}>Reabrir</button>)}
        {row('Borrar los datos de la clase', 'Borra apodos, avance, circuitos y comentarios. No se puede deshacer.', <button className="btn danger" onClick={() => setAsking('borrar')}>Borrar datos</button>)}
      </div>
      <section className="card kept" aria-labelledby="guardamos">
        <h2 id="guardamos">Qué guardamos</h2>
        <ul>{['Apodo o número de lista. Sin correo, nombre completo ni foto.', 'Un PIN de 4 dígitos, cifrado. Nadie lo ve, ni el profe.', 'Lecciones, intentos, errores, circuitos y código.', 'Solo lo ve el profe de la clase. No hay tablas de posiciones.', 'Los datos quedan guardados hasta que el profe los borre.'].map((t) => <li key={t}><Icon name="check" />{t}</li>)}</ul>
        <p className="soft">Quien quiera puede pedir que se borre su avance.</p>
      </section>
      {asking === 'quitar' && <Ask danger title="¿A quién quitas?" yes="Quitar y borrar" ready={!!student} onClose={close} onYes={async () => { const r = await call('DELETE', `estudiantes/${who}`); if (r.fail) return r.fail; close(); onChange(); }}>
        <Select label="Estudiante" value={who} onChange={setWho}><option value="">Elige uno</option>{[...c.students].sort(byNick).map((s) => <option key={s.id} value={s.id}>{s.nick}</option>)}</Select>
        <p>{student ? `Se borran el apodo, el avance y las entregas de ${student.nick}. No se puede deshacer.` : 'Se borra todo su avance en esta clase. No se puede deshacer.'}</p>
      </Ask>}
      {asking === 'archivar' && <Ask title={`¿Archivar ${c.name}?`} yes="Archivar" onClose={close} onYes={async () => { const r = await call('PATCH', `clases/${c.id}`, { open: false }); if (r.fail) return r.fail; close(); onChange(); }}><p>Nadie más podrá unirse con el código. No se borra nada y puedes reabrirla cuando quieras.</p></Ask>}
      {asking === 'borrar' && <Ask danger title={`¿Borrar los datos de ${c.name}?`} yes="Borrar datos" ready={match} onClose={close} onYes={async () => { const r = await call('DELETE', `clases/${c.id}`, { name: typed }); if (r.fail) return r.fail; location.hash = '#/profe'; }}>
        <p>{c.students.length === 1 ? 'Se borran 1 apodo' : `Se borran ${c.students.length} apodos`}, su avance, circuitos y comentarios. No se puede deshacer.</p>
        {c.students.length > 0 && <p className="soft">Antes puedes <button className="inline" onClick={() => exportCsv(c)}>exportar un CSV</button>.</p>}
        <div className="field"><label htmlFor="f-typed">Escribe {c.name} para confirmar</label><input id="f-typed" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} /><p className="help">{match ? 'Coincide. Ya puedes borrar los datos.' : `El botón se activa cuando escribas ${c.name}.`}</p></div>
      </Ask>}
    </div>
  );
}
