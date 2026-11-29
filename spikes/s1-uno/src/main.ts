export {};
const $ = (id: string) => document.getElementById(id)!;
const w = new Worker('worker.js');
const hex = async (n: string) => (await fetch(`hex/${n}.hex`)).text();
const sel = $('sk') as HTMLSelectElement;
let frames = 0, f0 = performance.now(), worst = 0, last = f0;
(function raf(t: number) { frames++; if (t > last) worst = Math.max(worst, t - last); last = t; requestAnimationFrame(raf); })(f0);
const out = (window as any).result = {} as any;
w.onmessage = ({ data }) => {
  if (data.type === 'bench') { $('bench').textContent = `Velocidad máxima: ${data.x.toFixed(1)}× tiempo real`; out.bench = data.x; return; }
  Object.assign(out, { ...data, lines: undefined }); out.log = (out.log ?? []).concat(data.lines).slice(-100);
  out.fps = frames / ((performance.now() - f0) / 1000); out.worstFrame = worst;
  $('led').style.background = data.led ? '#ff3b30' : '#52120e';
  $('st').textContent = `simulado ${(data.simMs / 1000).toFixed(1)} s · real ${(data.wallMs / 1000).toFixed(1)} s · CPU ${(100 * data.busyMs / data.wallMs).toFixed(0)} % · ${out.fps.toFixed(0)} fps · servo ${data.servo?.toFixed(0) ?? '-'}° · PWM ${data.duty?.toFixed(2) ?? '-'}`;
  $('ser').textContent = out.log.slice(-10).join('\n');
};
async function start() { out.log = []; frames = 0; f0 = performance.now(); worst = 0; w.postMessage({ type: 'start', hex: await hex(sel.value) }); }
$('go').onclick = start; $('no').onclick = () => w.postMessage({ type: 'stop' });
$('be').onclick = async () => w.postMessage({ type: 'bench', hex: await hex(sel.value) });
$('cm').oninput = (e) => w.postMessage({ type: 'cm', value: +(e.target as HTMLInputElement).value });
$('v').oninput = (e) => w.postMessage({ type: 'volts', value: +(e.target as HTMLInputElement).value });
(window as any).api = { start, sel, w, hex };
