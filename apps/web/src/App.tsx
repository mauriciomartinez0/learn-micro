import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { analyze, isDangerous } from '@learn-micro/core-circuit';
import { doneSteps, helpFor, isWired, uno02 as lesson } from '@learn-micro/lessons';
import original from '@learn-micro/lessons/uno-02/parpadeo.ino?raw';
import hex from '@learn-micro/lessons/uno-02/parpadeo.hex?raw';
import { Icon, type IconName } from './art/icons';
import { Canvas } from './bench/Canvas';
import type { Tool } from './bench/points';
import { compile, type CodeError } from './lib/compile';
import { empty, emptyBench, loadProgress, saveProgress, type Bench, type Progress } from './lib/progress';
import { clock, pinIsHigh, useSim } from './lib/useSim';
import { Editor, SerialMonitor } from './panels/CodePanel';
import { Drawer } from './panels/Drawer';
import { Header, type Theme } from './panels/Header';
import { LessonPanel } from './panels/LessonPanel';
import { Notice, type NoticeData } from './panels/Notice';

const PANES: { id: string; name: string; icon: IconName }[] = [
  { id: 'pasos', name: 'Pasos', icon: 'list' },
  { id: 'circuito', name: 'Circuito', icon: 'chip' },
  { id: 'codigo', name: 'Código', icon: 'code' },
  { id: 'serial', name: 'Serial', icon: 'term' },
];
const RUN_STEP = lesson.steps.length - 1;
const readTheme = (): Theme => { try { return localStorage.getItem('learn-micro:tema') === 'oscuro' ? 'oscuro' : 'claro'; } catch { return 'claro'; } };

export function App() {
  const [progress, setProgress] = useState(loadProgress);
  const [past, setPast] = useState<Bench[]>([]);
  const [tool, setTool] = useState<Tool | null>(null);
  const [carrying, setCarrying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const [guide, setGuide] = useState<number | null>(null);
  const [back, setBack] = useState<number | null>(null);
  const [pane, setPane] = useState('pasos');
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [blink, setBlink] = useState({ high: false, low: false });
  const [compiling, setCompiling] = useState(false);
  const [codeErrors, setCodeErrors] = useState<CodeError[]>(NO_ERRORS);
  const [codeFail, setCodeFail] = useState<string | null>(null);
  const [ran, setRan] = useState<string | null>(null);
  const attempt = useRef(0);
  const sim = useSim();
  const code = progress.code[lesson.id] ?? original;

  const bench = progress.benches[lesson.id] ?? EMPTY;
  const { issues, paths } = useMemo(() => analyze(bench, lesson.pin), [bench]);
  const steps = useMemo(() => doneSteps(lesson, bench), [bench]);
  const wired = useMemo(() => isWired(lesson, bench), [bench]);
  const danger = issues.find(isDangerous);
  const seen = blink.high && blink.low;

  useEffect(() => { saveProgress(progress); }, [progress]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('learn-micro:tema', theme); } catch { /* sin almacenamiento */ }
  }, [theme]);

  const setBench = useCallback((next: Bench) => {
    setProgress((p) => ({ ...p, benches: { ...p.benches, [lesson.id]: next } }));
    setChecked(false); setFinished(false); setBack(null); setBlink({ high: false, low: false });
  }, []);
  const change = useCallback((next: Bench) => { setPast((p) => [...p.slice(-49), bench]); setBench(next); }, [bench, setBench]);
  const undo = () => { const last = past.at(-1); if (last) { setPast(past.slice(0, -1)); setBench(last); } };

  // Si el circuito se vuelve peligroso con el programa corriendo, se corta la corriente.
  const { running, stop, start, clear } = sim;
  useEffect(() => {
    if (danger && running) { stop(); setBlocked(true); }
    if (!danger) setBlocked(false);
  }, [danger, running, stop]);
  // La guía desaparece cuando su paso queda hecho.
  useEffect(() => { if (guide !== null && steps[guide]) setGuide(null); }, [guide, steps]);

  const isLit = (id: string) => running && paths.some((p) => p.led === id && (/5V|3V3|IOREF/.test(p.source) || pinIsHigh(sim.levels, p.source.slice(4))));
  const ledOn = paths.some((p) => isLit(p.led));
  useEffect(() => {
    if (running && wired) setBlink((b) => (ledOn ? (b.high ? b : { ...b, high: true }) : b.high && !b.low ? { ...b, low: true } : b));
  }, [running, wired, ledOn]);

  const setCode = useCallback((next: string) => setProgress((p) => {
    const { [lesson.id]: _, ...rest } = p.code;
    return { ...p, code: next === original ? rest : { ...rest, [lesson.id]: next } };
  }), []);
  const restore = useCallback(() => { setCode(original); setCodeErrors(NO_ERRORS); setCodeFail(null); }, [setCode]);
  /** Cambia todo el progreso (borrar o importar). Lo importado nunca se ejecuta solo. */
  const replaceAll = (next: Progress) => {
    attempt.current++; setCompiling(false); clear(); setRan(null);
    setProgress(next); setPast([]); setCodeErrors(NO_ERRORS); setCodeFail(null);
    setChecked(false); setFinished(false); setBack(null); setGuide(null); setTool(null); setBlink({ high: false, low: false });
  };

  const run = async () => {
    setChecked(false); setFinished(false); setTool(null); setBack(null);
    if (danger) { clear(); setBlocked(true); return; }
    setBlink({ high: false, low: false });
    setCodeErrors(NO_ERRORS); setCodeFail(null);
    const mine = ++attempt.current;
    // El programa de la lección viene compilado: funciona sin servidor.
    if (code === original) { setCompiling(false); setRan(code); start(hex); return; }
    clear(); setCompiling(true);
    const r = await compile(code);
    if (mine !== attempt.current) return;
    setCompiling(false);
    if ('hex' in r) { setRan(code); start(r.hex); return; }
    if ('errors' in r) setCodeErrors(r.errors); else setCodeFail(r.fail);
    setPane('codigo');
  };
  const wiringLeft = steps.findIndex((d, i) => i < RUN_STEP && !d);
  const auto = finished ? RUN_STEP : wiringLeft === -1 ? RUN_STEP : wiringLeft;
  const current = back ?? (blocked && danger ? helpFor(lesson, danger).step ?? auto : auto);
  const done = steps.map((d, i) => (i === RUN_STEP ? finished : d));

  const check = () => {
    setBack(null); setTool(null);
    if (danger) { setBlocked(true); return; }
    if (wired && seen) {
      setFinished(true);
      setProgress((p) => (p.done.includes(lesson.id) ? p : { ...p, done: [...p.done, lesson.id] }));
    }
    setChecked(true);
  };

  let notice: NoticeData | null = null;
  const asNotice = (tone: NoticeData['tone'], i: (typeof issues)[number]): NoticeData => {
    const h = helpFor(lesson, i);
    return { tone, title: h.title, body: h.body, fix: h.fix, showStep: h.step !== undefined && !steps[h.step] ? h.step : undefined };
  };
  if (blocked && danger) notice = asNotice('error', danger);
  else if (finished) notice = { tone: 'ok', title: `¡Lección ${lesson.number} completada!`, body: lesson.success.done };
  else if (running && wired && seen) notice = { tone: 'ok', title: '¡Circuito correcto!', body: lesson.success.running };
  else if (checked && wired) {
    notice = running
      ? { tone: 'hint', title: 'Mira el LED un momento', body: 'Espera a que encienda y se apague, y vuelve a comprobar.' }
      : { tone: 'hint', title: 'El circuito está bien', body: 'Ahora toca Ejecutar y mira cómo parpadea el LED.' };
  } else if (checked && wiringLeft !== -1 && (!issues.length || bench.wires.length < 2 || bench.parts.length < 2)) {
    notice = { tone: 'hint', title: `Te falta el paso ${wiringLeft + 1}`, body: lesson.steps[wiringLeft].text, showStep: wiringLeft };
  } else if ((checked || running) && issues.length) notice = asNotice('hint', issues[0]);
  else if (checked) notice = { tone: 'hint', title: 'Falta el LED', body: lesson.steps[0].text, showStep: 0 };

  const show = (i: number) => { setGuide(i); setPane('circuito'); };
  const shownGuide = guide ?? (back !== null && back < RUN_STEP ? back : null);
  const adds = shownGuide === null ? undefined : lesson.steps[shownGuide].adds;
  const guideItem = useMemo(() => {
    if (!adds) return null;
    const wire = lesson.solution.wires.find((w) => w.id === adds);
    return { part: lesson.solution.parts.find((p) => p.id === adds), wire: wire && { ...wire, tone: 0 } };
  }, [adds]);

  const broken = codeErrors.length > 0 || codeFail !== null;
  const status = compiling ? { tone: '', icon: 'code' as const, text: 'Compilando…' }
    : blocked && danger ? { tone: 'error', icon: 'alert' as const, text: 'Detenido por seguridad' }
    : running ? { tone: 'ok', icon: 'play' as const, text: `Corriendo · ${clock(sim.tenths * 100)}` }
      : broken ? { tone: 'error', icon: 'alert' as const, text: codeFail ? 'No se pudo compilar' : 'Error en el código' }
      : wired ? { tone: '', icon: 'check' as const, text: 'Listo para ejecutar' }
        : { tone: '', icon: 'chip' as const, text: 'Arma el circuito' };
  const last = sim.lines.at(-1);

  const runButton = running
    ? <button className="btn stop" onClick={stop}><Icon name="stop" />Detener</button>
    : <button className="btn action" aria-disabled={compiling} onClick={() => { if (!compiling) run(); }}><Icon name="play" />{compiling ? 'Compilando…' : 'Ejecutar'}</button>;
  const reset = () => { if (running) run(); else { attempt.current++; setCompiling(false); setCodeErrors(NO_ERRORS); setCodeFail(null); clear(); setBlocked(false); setChecked(false); setFinished(false); } };

  return (
    <div className="app" data-pane={pane}>
      <Header
        lesson={lesson} progress={progress} step={current + 1} theme={theme} setTheme={setTheme}
        onErase={() => replaceAll(empty())} onImport={replaceAll}
      />
      <LessonPanel
        lesson={lesson} done={done} current={current} notice={notice} showWhy={blocked && danger?.code === 'led-no-resistor'}
        onShow={show} onCheck={check} onPrevious={() => setBack(Math.max(0, current - 1))}
      />
      <main className="center" data-pane="circuito">
        <div className="controls">
          {runButton}
          <button className="btn outline" onClick={reset}><Icon name="reset" />Reiniciar</button>
          <p className={`status ${status.tone}`}><Icon name={status.icon} size={16} />{status.text}</p>
        </div>
        <Canvas
          bench={bench} onChange={change} onUndo={undo} tool={tool} setTool={setTool} carrying={carrying} setCarrying={setCarrying}
          lit={isLit} board={{ on: pinIsHigh(sim.levels, '13'), tx: sim.tx }}
          theme={theme} isHigh={(pin) => running && pinIsHigh(sim.levels, pin)} onReset={() => { if (running) run(); }}
          danger={blocked ? danger?.part ?? null : null} guide={guideItem}
        >
          {notice && <Notice data={notice} onShow={show} className={`floating${blocked ? ' always' : ''}`} />}
        </Canvas>
        <button className="serial-strip" onClick={() => setPane('serial')}>
          <span>Monitor serial</span>
          <span className="mono">{last ? <><time>{clock(last.ms)}</time> {last.text}</> : 'Sin datos todavía'}</span>
          {running && <em><Icon name="play" size={16} />Corriendo</em>}
        </button>
        <Drawer tool={tool} setTool={setTool} setCarrying={setCarrying} />
      </main>
      <div className="right">
        <Editor
          file={lesson.file} code={code} onChange={setCode} errors={codeErrors} fail={codeFail}
          changed={code !== original} stale={running && ran !== code} onRestore={restore}
        />
        <SerialMonitor baud={lesson.baud} lines={sim.lines} running={running} blocked={blocked} compiling={compiling} broken={broken} error={sim.error} onSend={sim.send} />
      </div>
      <div className="mobile-run">{runButton}<button className="btn outline icon-only" aria-label="Reiniciar" onClick={reset}><Icon name="reset" /></button></div>
      <nav className="mobile-nav" aria-label="Partes de la lección">
        {PANES.map((p) => <button key={p.id} aria-current={pane === p.id ? 'page' : undefined} onClick={() => setPane(p.id)}><Icon name={p.icon} size={20} />{p.name}</button>)}
      </nav>
    </div>
  );
}
const EMPTY = emptyBench();
const NO_ERRORS: CodeError[] = [];
