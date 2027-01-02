import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { analyze, atStart, gapAhead, glow, isDangerous, isGiven, isUnfinished, LINE, moveBox, onLine, type Controls, type TrackPoint } from '@learn-micro/core-circuit';
import { doneSteps, floatingHelp, goalText, handsOn, helpFor, isWired, itemsOf, missing, observe, reached, ROUTES, UNSEEN, watch, withGiven } from '@learn-micro/lessons';
import { Icon, type IconName } from './art/icons';
import { Canvas, type Scene } from './bench/Canvas';
import { dressed, wireRole } from './bench/pieces';
import { firstLeg, poseOf, toolOf, type Loose, type Tool } from './bench/points';
import { compile, wake, type CodeError } from './lib/compile';
import { BOARD_UI, nextLesson, type Entry } from './lib/lessons';
import { addTry, empty, emptyBench, type Bench, type Progress } from './lib/progress';
import { useSound } from './lib/sound';
import { clock, pinIsHigh, powerOf, useSim } from './lib/useSim';
import { Editor, SerialMonitor } from './panels/CodePanel';
import { Drawer } from './panels/Drawer';
import { Header } from './panels/Header';
import { LessonPanel } from './panels/LessonPanel';
import { Notice, type NoticeData } from './panels/Notice';
import type { SettingsProps } from './panels/Settings';

const PANES: { id: string; name: string; icon: IconName }[] = [
  { id: 'pasos', name: 'Pasos', icon: 'list' },
  { id: 'circuito', name: 'Circuito', icon: 'chip' },
  { id: 'codigo', name: 'Código', icon: 'code' },
  { id: 'serial', name: '', icon: 'term' },
];

type Props = Pick<SettingsProps, 'progress' | 'theme' | 'setTheme'> & { entry: Entry; setProgress: Dispatch<SetStateAction<Progress>> };

/** Una lección: pasos, tapete, código y consola. Se monta de nuevo al cambiar de lección. */
export function LessonView({ entry: { lesson, original, ready }, progress, setProgress, theme, setTheme }: Props) {
  const ui = BOARD_UI[lesson.board];
  const RUN_STEP = lesson.steps.length - 1;
  const route = ROUTES.find((r) => lesson.id.startsWith(`${r.id}-`))!;
  const goal = goalText(lesson.goal, lesson.board);
  /** Las piezas nuevas salen orientadas como en la lección. */
  const pose = useMemo(() => poseOf(lesson.solution.parts), []);
  const [past, setPast] = useState<Bench[]>([]);
  const [tool, setTool] = useState<Tool | null>(null);
  const [carrying, setCarrying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const [guide, setGuide] = useState<number | null>(null);
  const [back, setBack] = useState<number | null>(null);
  const [pane, setPane] = useState('pasos');
  const [scene, setScene] = useState<Scene>('circuito');
  const [seen, setSeen] = useState(UNSEEN);
  /** Esta lección no arma nada: pide encontrar partes de la placa. */
  const tour = lesson.steps.some((s) => s.finds);
  const found = progress.found[lesson.id] ?? NOTHING;
  const [compiling, setCompiling] = useState(false);
  const [codeErrors, setCodeErrors] = useState<CodeError[]>(NO_ERRORS);
  const [codeFail, setCodeFail] = useState<string | null>(null);
  const [ran, setRan] = useState<string | null>(null);
  const attempt = useRef(0);
  const { beeper, ...sound } = useSound();
  const sim = useSim(lesson.board, beeper);
  const [moved, setMoved] = useState<Controls>({});
  const [boxes, setBoxes] = useState(lesson.track?.boxes ?? NO_BOXES);
  /** La pista, con las cajas donde están ahora. */
  const track = useMemo(() => lesson.track && (lesson.track.boxes ? { ...lesson.track, boxes } : lesson.track), [boxes]);
  const rest = track && (sim.car ?? atStart(track));
  // Al mover una caja, la distancia cambia enseguida, también con el programa detenido.
  const car = track && rest && { ...rest, gap: gapAhead(track, rest) };
  /** Por dónde de la línea va. */
  const spot = track && car ? onLine(track, car) : null;
  const moveTo = (i: number, to: TrackPoint) => {
    const next = track && car ? moveBox(track, i, to, car) : boxes;
    if (next !== boxes) { setBoxes(next); sim.place(next); }
  };
  const code = progress.code[lesson.id] ?? original;
  /** Lo último escrito, aunque la pantalla aún no se haya puesto al día. */
  const latest = useRef(code);
  latest.current = code;

  const saved = (!tour && progress.benches[lesson.id]) || EMPTY;
  const bench = useMemo(() => withGiven(lesson, saved), [saved]);
  const controls = useMemo(() => handsOn(lesson, bench, moved), [bench, moved]);
  const circuit = useMemo(() => analyze(bench, lesson.uses, lesson.board), [bench]);
  const { issues, paths } = circuit;
  const placed = useMemo(() => doneSteps(lesson, bench), [bench]);
  const steps = useMemo(() => lesson.steps.map((s, i) => (s.finds ? s.finds.some((f) => found.includes(f)) : placed[i])), [placed, found]);
  const works = useMemo(() => isWired(lesson, bench), [bench]);
  /** Está todo listo para ejecutar. */
  const wired = works && steps.slice(0, RUN_STEP).every(Boolean);
  const danger = issues.find(isDangerous);
  const achieved = reached(lesson.goal, seen);

  const setBench = useCallback((next: Bench) => {
    setProgress((p) => ({ ...p, benches: { ...p.benches, [lesson.id]: next } }));
    setChecked(false); setFinished(false); setBack(null); setSeen(UNSEEN);
  }, []);
  const change = useCallback((next: Bench) => { setPast((p) => [...p.slice(-49), bench]); setBench(next); }, [bench, setBench]);
  const undo = () => { const last = past.at(-1); if (last) { setPast(past.slice(0, -1)); setBench(last); } };

  // Si el circuito se vuelve peligroso con el programa corriendo, se corta la corriente.
  const { running, stop, start, clear, wire, control } = sim;
  const hands = useRef(controls);
  hands.current = controls;
  useEffect(() => { wire(bench, hands.current); }, [bench, wire]);
  const setControl = useCallback((id: string, value: number) => {
    setMoved((c) => (c[id] === value ? c : { ...c, [id]: value }));
    control(id, value);
  }, [control]);
  useEffect(() => {
    if (danger && running) { stop(); setBlocked(true); }
    if (!danger) setBlocked(false);
  }, [danger, running, stop]);
  // MicroPython encuentra los errores al ejecutar: se muestran igual que los del compilador.
  useEffect(() => {
    if (!sim.fault) return;
    setCodeErrors([{ ...sim.fault, column: 1 }]);
    setPane('codigo');
  }, [sim.fault]);
  // Se pide al abrir la lección, para que la primera ejecución no espere.
  useEffect(() => { ready?.().catch(() => {}); }, []);
  useEffect(() => { wake(lesson.board); }, [code]);
  // La guía desaparece cuando su paso queda hecho.
  useEffect(() => { if (guide !== null && steps[guide]) setGuide(null); }, [guide, steps]);

  const power = (source: string) => powerOf(sim, source);
  const lit = (id: string) => (running ? glow(paths, id, controls, power) : 0);
  // Un pin al aire lee cualquier cosa: lo que se vea entonces no cuenta.
  const floating = running ? sim.floating[0] : undefined;
  const recent = sim.lines.slice(-20).filter((l) => !l.mine && !l.note).slice(-2).map((l) => l.text);
  useEffect(() => {
    if (running && wired && !floating) setSeen((s) => watch(lesson.goal, s, observe(circuit, { controls, angles: sim.angles, beats: sim.beats, lines: recent, lamp: pinIsHigh(sim.levels, ui.lamp), power, car: sim.car, track })));
  });

  const setCode = useCallback((next: string) => {
    latest.current = next;
    setProgress((p) => {
      const { [lesson.id]: _, ...rest } = p.code;
      return { ...p, code: next === original ? rest : { ...rest, [lesson.id]: next } };
    });
  }, []);
  const restore = useCallback(() => { setCode(original); setCodeErrors(NO_ERRORS); setCodeFail(null); }, [setCode]);
  /** Cambia todo el progreso (borrar o importar). Lo importado nunca se ejecuta solo. */
  const replaceAll = (next: Progress) => {
    attempt.current++; setCompiling(false); clear(); setRan(null);
    setProgress(next); setPast([]); setCodeErrors(NO_ERRORS); setCodeFail(null);
    setChecked(false); setFinished(false); setBack(null); setGuide(null); setTool(null); setSeen(UNSEEN);
  };

  /** Las cajas se pueden mover mientras se compila. */
  const placedNow = useRef(track);
  placedNow.current = track;
  const run = async () => {
    setChecked(false); setFinished(false); setTool(null); setBack(null);
    if (danger) { clear(); setBlocked(true); return; }
    if (bench.parts.some((p) => p.kind === 'buzzer')) beeper.wake();
    // El recorrido solo se hace una vez: que no se pierda.
    if (lesson.track && works) { setScene('pista'); setPane('circuito'); }
    setSeen(UNSEEN);
    setCodeErrors(NO_ERRORS); setCodeFail(null);
    const mine = ++attempt.current;
    const code = latest.current;
    // La Pico ejecuta el código tal cual: no se compila.
    if (lesson.board === 'pico') { setRan(code); start(code, track); return; }
    clear(); setCompiling(true);
    // El programa de la lección ya viene compilado: funciona aunque no haya compilador.
    const r = code === original
      ? await ready!().then((program) => ({ program }), () => ({ fail: 'No se pudo descargar el programa. Revisa tu conexión y vuelve a ejecutar.' }))
      : await compile(code, lesson.board);
    if (mine !== attempt.current) return;
    setCompiling(false);
    if ('program' in r) { setRan(code); start(r.program, placedNow.current); return; }
    if ('errors' in r) setCodeErrors(r.errors); else setCodeFail(r.fail);
    setPane('codigo');
  };
  /** Cada vez que toca «Ejecutar», hasta terminar la lección: así se ve dónde se traba. */
  const countTry = () => setProgress((p) => (p.done.includes(lesson.id) ? p : { ...p, tries: { ...p.tries, [lesson.id]: addTry(p.tries?.[lesson.id], issues.filter((i) => !isUnfinished(i)).map((i) => i.code)) } }));
  const wiringLeft = steps.findIndex((d, i) => i < RUN_STEP && !d);
  const auto = finished ? RUN_STEP : wiringLeft === -1 ? RUN_STEP : wiringLeft;
  const current = back ?? (blocked && danger ? helpFor(lesson, danger, bench).step ?? auto : auto);
  const done = steps.map((d, i) => (i === RUN_STEP ? finished : d));

  const check = () => {
    setBack(null); setTool(null);
    if (danger) { setBlocked(true); return; }
    if (wired && achieved) {
      setFinished(true);
      setProgress((p) => (p.done.includes(lesson.id) ? p : { ...p, done: [...p.done, lesson.id] }));
    }
    setChecked(true);
  };

  let notice: NoticeData | null = null;
  const asNotice = (tone: NoticeData['tone'], i: (typeof issues)[number]): NoticeData => {
    const h = helpFor(lesson, i, bench);
    return { tone, title: h.title, body: h.body, fix: h.fix, showStep: h.step !== undefined && !steps[h.step] ? h.step : undefined };
  };
  if (blocked && danger) notice = asNotice('error', danger);
  else if (finished) notice = { tone: 'ok', title: `¡Lección ${lesson.number} completada!`, body: lesson.success.done, next: nextLesson(lesson.id) };
  else if (floating && wired) notice = { tone: 'hint', ...floatingHelp(lesson.board, floating) };
  else if (running && wired && achieved) notice = { tone: 'ok', title: tour ? '¡Tu programa funciona!' : '¡Circuito correcto!', body: lesson.success.running };
  else if (running && wired && seen.hit && lesson.track?.line) notice = { tone: 'hint', title: 'El carro perdió la línea', body: 'Cuando un sensor ve negro, el carro debe girar hacia ese lado. Revisa el código y vuelve a ejecutar.' };
  else if (running && wired && seen.hit) notice = { tone: 'hint', title: 'El carro chocó', body: 'El sensor solo ve lo que tiene delante, no lo que roza por los lados. La cuenta vuelve a empezar.' };
  else if (running && wired && sim.ended && (checked || goal.hands)) notice = { tone: 'hint', title: 'El programa ya terminó', body: 'Hizo sus órdenes una vez y paró. Revisa que lo que debe repetirse esté dentro de «while True:».' };
  else if (checked && wired) {
    notice = running
      ? { tone: 'hint', title: goal.title, body: goal.body }
      : { tone: 'hint', title: tour ? 'Ya conoces la placa' : 'El circuito está bien', body: goal.ready };
  } else if (running && !sim.loading && wired && goal.hands) notice = { tone: 'hint', title: goal.title, body: goal.body };
  else if (checked && wiringLeft !== -1 && (issues.every(isUnfinished) || bench.wires.length < lesson.solution.wires.length || bench.parts.length < lesson.solution.parts.length)) {
    notice = { tone: 'hint', title: `Te falta el paso ${wiringLeft + 1}`, body: lesson.steps[wiringLeft].text, showStep: wiringLeft };
  } else if ((checked || running) && issues.length) notice = asNotice('hint', issues[0]);
  else if (floating) notice = { tone: 'hint', ...floatingHelp(lesson.board, floating) };
  else if (checked) notice = { tone: 'hint', title: 'Todavía falta algo', body: 'Compara tu circuito con los pasos de la lección.' };

  const stepOf = (id: string) => lesson.steps.findIndex((s) => s.finds?.includes(id));
  const pick = (id: string) => {
    if (stepOf(id) === -1 || found.includes(id)) return;
    setProgress((p) => ({ ...p, found: { ...p.found, [lesson.id]: [...(p.found[lesson.id] ?? []), id] } }));
    setChecked(false); setBack(null);
  };
  const show = (i: number) => { setGuide(i); setPane('circuito'); setScene('circuito'); };
  const shownGuide = guide ?? (back !== null && back < RUN_STEP ? back : null);
  const guideItem = useMemo(() => {
    if (shownGuide === null) return null;
    const { finds } = lesson.steps[shownGuide];
    if (finds) return { parts: [], wires: [], places: finds };
    const left = missing(lesson, bench, shownGuide);
    const ids = left.length ? left : itemsOf(lesson.steps[shownGuide]);
    const wires = dressed({ parts: lesson.solution.parts, wires: lesson.solution.wires.map((w) => ({ ...w, tone: 0 })) });
    const signals = wires.filter((w) => wireRole(w) === 'signal');
    const mine = <T extends { id: string }>(xs: T[]) => xs.filter((x) => ids.includes(x.id)).map((x) => ({ ...x, id: `guia-${x.id}` }));
    return { parts: mine(lesson.solution.parts), wires: mine(wires.map((w) => ({ ...w, tone: Math.max(0, signals.indexOf(w)) }))), places: [] };
  }, [shownGuide, bench]);

  const broken = codeErrors.length > 0 || codeFail !== null;
  const status = compiling ? { tone: '', icon: 'code' as const, text: 'Compilando…' }
    : blocked && danger ? { tone: 'error', icon: 'alert' as const, text: 'Detenido por seguridad' }
    : running && sim.loading ? { tone: '', icon: 'chip' as const, text: 'Preparando la placa…' }
    : running && sim.ended ? { tone: '', icon: 'check' as const, text: 'El programa terminó' }
    : running ? { tone: 'ok', icon: 'play' as const, text: `Corriendo · ${clock(sim.tenths * 100)}` }
      : broken ? { tone: 'error', icon: 'alert' as const, text: codeFail ? 'No se pudo compilar' : 'Error en el código' }
      : wired ? { tone: '', icon: 'check' as const, text: 'Listo para ejecutar' }
        : { tone: '', icon: 'chip' as const, text: tour ? 'Explora la placa' : 'Arma el circuito' };
  const paneName = (p: (typeof PANES)[number]) => (p.id === 'serial' ? ui.pane : p.name);
  const last = sim.lines.at(-1);

  // Si el programa ya terminó no hay nada que detener, aunque la placa siga con corriente.
  const busy = running && !sim.ended;
  const runButton = busy
    ? <button className="btn stop" onClick={stop}><Icon name="stop" />Detener</button>
    : <button className="btn action" aria-disabled={compiling} onClick={() => { if (!compiling) { countTry(); run(); } }}><Icon name="play" />{compiling ? 'Compilando…' : 'Ejecutar'}</button>;
  const reset = () => { if (busy) run(); else { attempt.current++; setCompiling(false); setCodeErrors(NO_ERRORS); setCodeFail(null); clear(); setBoxes(lesson.track?.boxes ?? NO_BOXES); setSeen(UNSEEN); setBlocked(false); setChecked(false); setFinished(false); } };

  return (
    <div className="app" data-pane={pane}>
      <Header
        lesson={lesson} route={route} progress={progress} step={current + 1} theme={theme} setTheme={setTheme}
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
          board={lesson.board} start={lesson.solution.parts[0] ? firstLeg(lesson.solution.parts[0]) : `${lesson.board}.${ui.lamp}`} pose={pose} bench={bench} onChange={change} onUndo={undo} tool={tool} setTool={setTool} carrying={carrying} setCarrying={setCarrying}
          running={running} controls={controls} setControl={setControl} angles={sim.angles} sounding={sim.sounding} sound={sound} wheels={sim.car?.speed ?? STILL} car={car ?? null}
          track={lesson.track && car && { track: lesson.track, car, trail: sim.trail, running, lost: !!spot && spot.off > LINE.lost, passed: !sim.car ? 0 : spot ? Math.round(spot.along * 100) : lesson.track.boxes ? Math.floor(seen.stage / 2) : seen.stage, boxes, onBox: moveTo }} scene={scene} setScene={setScene}
          lit={lit} lamps={{ on: pinIsHigh(sim.levels, ui.lamp), tx: sim.tx }}
          theme={theme} isHigh={(pin) => running && pinIsHigh(sim.levels, pin)} onReset={() => { if (running) run(); }}
          danger={blocked ? danger?.part ?? null : null} guide={guideItem}
          tour={tour ? { ask: finished || achieved ? null : lesson.steps[current].text, onPick: pick, solved: (id) => (found.includes(id) ? stepOf(id) : null) } : undefined}
        >
          {notice && <Notice data={notice} onShow={show} className={`floating${blocked ? ' always' : ''}`} />}
        </Canvas>
        <button className="serial-strip" onClick={() => setPane('serial')}>
          <span>{ui.console}</span>
          <span className="mono">{last ? <><time>{clock(last.ms)}</time> {last.text}</> : 'Sin datos todavía'}</span>
          {busy && <em><Icon name="play" size={16} />Corriendo</em>}
        </button>
        {!tour && <Drawer board={lesson.board} longLegLeft={pose.flipped} first={lesson.solution.parts.filter((p): p is Loose => !isGiven(p)).map(toolOf)} tool={tool} setTool={(t) => { setTool(t); setScene('circuito'); }} setCarrying={setCarrying} />}
      </main>
      <div className="right">
        <Editor
          file={lesson.file} code={code} onChange={setCode} errors={codeErrors} fail={codeFail}
          changed={code !== original} stale={running && ran !== code} onRestore={restore}
        />
        <SerialMonitor title={ui.console} link={ui.link} ended={sim.ended} lines={sim.lines} running={running} blocked={blocked} compiling={compiling} broken={broken} error={sim.error} onSend={sim.send} />
      </div>
      <div className="mobile-run">{runButton}<button className="btn outline icon-only" aria-label="Reiniciar" onClick={reset}><Icon name="reset" /></button></div>
      <nav className="mobile-nav" aria-label="Partes de la lección">
        {PANES.map((p) => <button key={p.id} aria-current={pane === p.id ? 'page' : undefined} onClick={() => setPane(p.id)}><Icon name={p.icon} size={20} />{paneName(p)}</button>)}
      </nav>
    </div>
  );
}
const EMPTY = emptyBench();
const NOTHING: string[] = [];
const NO_BOXES: TrackPoint[] = [];
const STILL: [number, number] = [0, 0];
const NO_ERRORS: CodeError[] = [];
