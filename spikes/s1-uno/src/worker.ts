import { Uno, FREQ } from './uno';
let uno: Uno | null = null, gen = 0, busy = 0;
let c0 = 0, t0 = 0, lines: string[] = [];
const SLICE = 8, MAX_LAG = 100; // ms

function loop(g: number) {
  if (g !== gen || !uno) return;
  const now = performance.now();
  let target = c0 + ((now - t0) / 1000) * FREQ;
  const lag = ((target - uno.cpu.cycles) / FREQ) * 1000;
  if (lag > MAX_LAG) { c0 -= ((lag - MAX_LAG) / 1000) * FREQ; target = uno.cpu.cycles + (MAX_LAG / 1000) * FREQ; }
  uno.runTo(target);
  busy += performance.now() - now;
  setTimeout(() => loop(g), SLICE);
}
setInterval(() => {
  if (!uno) return;
  postMessage({ type: 'state', simMs: uno.ms, wallMs: performance.now() - t0, busyMs: busy, led: uno.isHigh(13),
    servo: uno.servoDeg[6], duty: uno.duty[9], lines });
  lines = [];
}, 33);
onmessage = ({ data }) => {
  if (data.type === 'start') {
    gen++; uno = new Uno(data.hex);
    uno.onSerial = (l) => { if (lines.length < 200) lines.push(l); };
    uno.setAnalog(0, 2.5); uno.sonar = { trig: 8, echo: 7, cm: 50 };
    c0 = 0; t0 = performance.now(); busy = 0; loop(gen);
  } else if (data.type === 'stop') { gen++; uno = null; }
  else if (uno && data.type === 'cm') uno.sonar!.cm = data.value;
  else if (uno && data.type === 'volts') uno.setAnalog(0, data.value);
  else if (data.type === 'bench') {
    const u = new Uno(data.hex); u.setAnalog(0, 2.5); u.sonar = { trig: 8, echo: 7, cm: 50 };
    const t = performance.now(); u.runMs(3000);
    postMessage({ type: 'bench', x: 3000 / (performance.now() - t) });
  }
};
