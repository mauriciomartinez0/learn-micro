import { DhtLine, dhtReply } from './dht.ts';
import type { Dht, Machine, SerialLine, Sonar } from './machine.ts';

/** Lo que se descarga una vez y sirve para todos los programas. */
export type Esp32Files = { engine: WebAssembly.Module; rom: Uint8Array; bootloader: Uint8Array; partitions: Uint8Array };

type Wasm = Record<string, (...a: number[]) => number> & { memory: WebAssembly.Memory; __indirect_function_table: WebAssembly.Table };
/**
 * Cuántas veces más lenta va la CPU que en la placa real. El reloj sigue en hora: `delay`, PWM y los pulsos duran lo
 * mismo. Sin esto, un programa sin pausas no alcanza el tiempo real (ADR 0003).
 */
const SLOW = 12;
const QUANTUM = 256;
const FOUR_MB = 4;
/** Lo que tarda el arranque en llegar a `setup`. */
const BOOT_MS = 570;
/** Pines que el arranque ya usa: Serial y la memoria flash. No indican que el programa haya empezado. */
const BUSY = [1, 3, 6, 7, 8, 9, 10, 11];
/** Los que pueden ser salida. Del 34 al 39 solo son entradas. */
const OUTPUTS = [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33];
/** Los que miden voltajes. */
const ANALOG = [0, 2, 4, 12, 13, 14, 15, 25, 26, 27, 32, 33, 34, 35, 36, 39];
const NO_PIN = 255;
const STEP_MS = 10;
/** Con un DHT11 se avanza así para ver cuándo le piden una medida; con la línea ya en bajo, más fino: contesta a los 30 µs. */
const DHT_STEP_MS = 1;
const DHT_FINE_MS = 0.01;
/** Más tiempo en bajo no es una petición: no vale la pena ir despacio. */
const DHT_LONG_MS = 60;
/** Un texto sin salto de línea se muestra tras esta pausa. */
const PROMPT_MS = 300;
const MAX_LINE = 240;
/** `Serial.begin` vacía lo recibido: lo escrito justo al empezar espera un poco. */
const LISTEN_MS = 60;

const CRASHES: [RegExp, string][] = [
  [/IntegerDivideByZero/, 'El programa dividió entre cero.'],
  [/stack overflow|Stack canary|Double exception/i, 'El programa se quedó sin memoria para sus funciones. ¿Una función se llama a sí misma sin parar?'],
  [/LoadProhibited|StoreProhibited|InstrFetchProhibited|LoadStoreAlignment/, 'El programa usó una parte de la memoria que no es suya. Revisa los índices de tus arreglos.'],
  [/wdt timeout/i, 'El programa dejó a la placa sin responder.'],
  [/Guru Meditation Error|abort\(\) was called|assert failed/, 'El programa tuvo un error grave.'],
];

/** ESP32 clásico sobre esp32sim. Arranca desde la ROM del chip con el programa ya compilado, sin modificar. */
export class Esp32 implements Machine {
  onSerial: (line: SerialLine) => void = () => {};
  onPin: (pin: number, high: boolean, ms: number) => void = () => {};
  private wasm!: Wasm;
  private emu = 0;
  private hz = 1;
  private log: string[] = [];
  private mode: 'boot' | 'run' | 'crash' = 'boot';
  private text = '';
  private lineStart = 0;
  private lastText = 0;
  private entry = 0;
  private t0 = 0;
  private rx = '';
  private echo: number | null = null;
  private dht: Dht | null = null;
  private dhtLine = new DhtLine();
  /** Lo que queda de la respuesta del DHT11: en qué momento cambia la línea, y a qué nivel. */
  private dhtNext: [at: number, high: boolean][] = [];
  /** Avisos por entregar. Lo primero que hace el programa ocurre antes de que alguien escuche. */
  private news: (() => void)[] = [];

  /** Con `trace`, `onPin` avisa de cada cambio con su momento exacto. */
  constructor(files: Esp32Files, app: Uint8Array, { trace = false } = {}) {
    // Todo programa del ESP32 empieza por este byte. Sin él, la placa arrancaría una y otra vez sin decir nada.
    if (app[0] !== 0xe9) throw new Error('el programa no es válido para el ESP32');
    const env = { ...this.jit(), host_profile_now: () => performance.now(), host_log: (p: number, n: number) => { this.log.push(this.read(p, n)); if (this.log.length > 20) this.log.shift(); } };
    this.wasm = new WebAssembly.Instance(files.engine, { env }).exports as Wasm;
    const { wasm } = this;
    this.emu = this.lend(new TextEncoder().encode('learn'), (p, n) => wasm.esp32sim_new(p, n, FOUR_MB, 0));
    const check = (failed: number, what: string) => { if (failed) throw new Error(`${what}: ${this.log.join(' | ')}`); };
    check(this.emu ? 0 : 1, 'no se pudo crear la placa');
    wasm.esp32sim_set_jit(this.emu, 1);
    check(wasm.esp32sim_set_approximate_jit_timing(this.emu, SLOW, QUANTUM), 'no se pudo ajustar la velocidad');
    this.hz = wasm.esp32sim_cpu_hz(this.emu);
    [files.rom, files.bootloader, files.partitions, app].forEach((data, kind) =>
      check(this.lend(data, (p, n) => wasm.esp32sim_load(this.emu, kind, p, n)), 'no se pudo cargar el programa'));
    check(wasm.esp32sim_boot(this.emu, 0), 'no arrancó');
    if (trace) this.tell({ t: 'gpio_trace', cmd: 'start', cap: 65536 });
    // El arranque va lo más rápido posible; el reloj de la página empieza con el programa.
    while (!this.t0) { this.step(2); if (this.clock > 5000) throw new Error('la placa no arrancó'); }
  }

  get clock() { return (this.wasm.esp32sim_cycles(this.emu) / this.hz) * 1000; }
  get ms() { return this.t0 ? this.clock - this.t0 : 0; }
  isHigh(pin: number) { return (this.wasm.lm_pin(this.emu, pin) & 3) === 3; }
  /** Un bit por GPIO. Llega al 33, así que se lee con `bitOf` y no con `&`. */
  levels() { return OUTPUTS.reduce((mask, p) => (this.isHigh(p) ? mask + 2 ** p : mask), 0); }
  output(pin: number) { const s = this.wasm.lm_pin(this.emu, pin); return s & 2 ? !!(s & 1) : null; }
  pulled(pin: number) { return (this.wasm.lm_pin(this.emu, pin) & 12) !== 0; }
  setPin(pin: number, volts: number, high: boolean) {
    this.wasm.lm_input(this.emu, pin, high ? 1 : 0);
    if (ANALOG.includes(pin)) this.setAnalog(pin, volts);
  }
  /** Aquí el ruido solo se nota en las lecturas analógicas: el motor aplica por su cuenta las resistencias internas. */
  release(pin: number, noise: number) {
    this.wasm.lm_release(this.emu, pin);
    if (ANALOG.includes(pin)) this.setAnalog(pin, noise);
  }
  setSonar(sonar: Sonar | null) {
    // ECHO espera en bajo. Sin esto, el pin se lee en alto al arrancar y el programa pierde el primer eco.
    if (sonar && sonar.echo !== this.echo) this.setPin(sonar.echo, 0, false);
    this.echo = sonar?.echo ?? null;
    if (sonar) this.wasm.lm_hcsr04(sonar.trig, sonar.echo, sonar.us); else this.wasm.lm_hcsr04(NO_PIN, NO_PIN, 0);
  }
  setDht(dht: Dht | null) {
    if (dht?.pin !== this.dht?.pin) { this.dhtNext = []; this.dhtLine = new DhtLine(); if (dht) this.setPin(dht.pin, 3.3, true); }
    this.dht = dht;
  }
  /** Atiende al DHT11 y dice cuánto se puede avanzar sin perderse nada. */
  private dhtStep(): number {
    const { dht, clock } = this;
    if (!dht) return STEP_MS;
    const low = this.output(dht.pin) === false;
    if (low && this.dhtNext.length) { this.dhtNext = []; this.wasm.lm_input(this.emu, dht.pin, 1); }
    if (this.dhtLine.asked(low, clock)) {
      let at = clock;
      this.dhtNext = dhtReply(dht).map(([high, us]) => { const now = at; at += us / 1000; return [now, high]; });
    }
    while (this.dhtNext.length && this.dhtNext[0][0] <= clock + 0.0005) this.wasm.lm_input(this.emu, dht.pin, this.dhtNext.shift()![1] ? 1 : 0);
    return this.dhtNext.length ? this.dhtNext[0][0] - clock : low && this.dhtLine.held(clock) < DHT_LONG_MS ? DHT_FINE_MS : DHT_STEP_MS;
  }
  pulse(pin: number) {
    const hz = this.wasm.lm_pwm_hz(this.emu, pin);
    return hz > 0 ? (this.wasm.lm_pwm_duty(this.emu, pin) / hz) * 1e6 : null;
  }
  duties() { return OUTPUTS.filter((p) => this.wasm.lm_pwm_hz(this.emu, p) > 0).map((p): [number, number] => [p, this.wasm.lm_pwm_duty(this.emu, p)]); }
  /**
   * Voltaje en un pin analógico, con la atenuación que usa Arduino. Hasta 2,5 V es la recta de calibración de ESP-IDF;
   * arriba el chip se curva y llega a su máximo cerca de 3,2 V: esa parte es aproximada.
   */
  private setAnalog(pin: number, volts: number) {
    const line = (v: number) => (v * 1000 - 142) / 0.8057;
    const raw = volts <= 2.5 ? line(volts) : line(2.5) + ((volts - 2.5) / 0.7) * (4095 - line(2.5));
    this.wasm.lm_adc(this.emu, pin, Math.max(0, Math.min(4095, Math.round(raw))));
  }
  send(text: string) { this.rx += text; }

  runTo(clock: number) {
    for (let left = clock - this.clock; left > 0.01; left = clock - this.clock) this.step(Math.min(this.dhtStep(), left));
    if (this.mode === 'run' && this.text && this.clock - this.lastText > PROMPT_MS) this.flush();
    for (const tell of this.news.splice(0)) tell();
  }
  runMs(ms: number) { this.runTo(this.clock + ms); }

  private step(ms: number) {
    const { wasm, emu } = this;
    if (this.rx && this.ms > LISTEN_MS) {
      const now = [...this.rx].slice(0, 60).join('');
      this.rx = this.rx.slice(now.length);
      this.tell({ t: 'key', src: 'uart0', data: now });
    }
    if (wasm.esp32sim_run(emu, Math.max(1, Math.round((ms / 1000) * this.hz)), Date.now())) throw new Error(`el ESP32 se detuvo: ${this.log.slice(-3).join(' | ')}`);
    const n = wasm.esp32sim_out_take(emu);
    for (let i = 0; i < n; i++) {
      if (wasm.esp32sim_out_kind(emu, i) !== 1) continue;
      const m = JSON.parse(this.read(wasm.esp32sim_out_ptr(emu, i), wasm.esp32sim_out_len(emu, i)));
      if (m.t === 'serial') this.receive(m.data);
      else if (m.t === 'gpio_trace') for (const [ns, pin, level] of m.edges) this.news.push(() => this.onPin(pin, !!level, ns / 1e6 - this.t0));
    }
    if (!this.t0 && this.entry && (this.clock >= this.entry + BOOT_MS || this.text || OUTPUTS.some((p) => !BUSY.includes(p) && wasm.lm_pin(emu, p) & 2))) this.t0 = this.clock;
  }

  private receive(text: string) {
    for (const c of text) {
      if (c === '\n') { this.line(); continue; }
      if (!this.text) this.lineStart = this.ms;
      this.text += c;
      this.lastText = this.clock;
      if (this.text.length >= MAX_LINE) { if (this.mode === 'run') this.flush(); else this.text = ''; }
    }
  }
  /** Llegó una línea completa. Lo que dice la ROM al arrancar no es del programa: no se muestra. */
  private line() {
    const text = this.text.replace(/\r$/, '');
    if (this.mode !== 'run') {
      this.text = '';
      if (/^entry 0x/.test(text)) { this.mode = 'run'; this.entry ||= this.clock; } else if (/^ets [A-Z]/.test(text)) this.mode = 'boot';
      return;
    }
    const crash = CRASHES.find(([what]) => what.test(text));
    if (!crash && !/^ets [A-Z][a-z]{2} +\d+ \d{4}/.test(text)) { this.flush(); return; }
    this.text = '';
    this.mode = crash ? 'crash' : 'boot';
    this.say({ ms: this.ms, note: true, text: crash ? `${crash[1]} La placa se reinicia.` : 'La placa se reinició: el programa empieza de nuevo.' });
  }
  private flush() {
    const text = this.text.replace(/\r$/, '');
    this.text = '';
    this.say({ ms: this.lineStart, text });
  }
  private say(line: SerialLine) { this.news.push(() => this.onSerial(line)); }

  private read(p: number, n: number) { return new TextDecoder().decode(new Uint8Array(this.wasm.memory.buffer).slice(p, p + n)); }
  /** Presta unos bytes al motor mientras dura la llamada. */
  private lend(bytes: Uint8Array, use: (p: number, n: number) => number) {
    const p = this.wasm.esp32sim_alloc(bytes.length);
    new Uint8Array(this.wasm.memory.buffer).set(bytes, p);
    try { return use(p, bytes.length); } finally { this.wasm.esp32sim_free(p, bytes.length); }
  }
  private tell(message: object) { this.lend(new TextEncoder().encode(JSON.stringify(message)), (p, n) => this.wasm.esp32sim_in_text(this.emu, p, n)); }

  /** El motor traduce a WebAssembly lo que más se repite, y pide aquí que se compile. Sale de `web/wasm/jit.mjs` de esp32sim (MIT). */
  private jit() {
    const free: number[] = [];
    return {
      host_jit_compile: (p: number, n: number) => {
        const { memory, __indirect_function_table: table } = this.wasm;
        try {
          const code = new WebAssembly.Module(new Uint8Array(memory.buffer).slice(p, p + n));
          const { run } = new WebAssembly.Instance(code, { env: { memory, table } }).exports;
          const slot = free.pop() ?? table.grow(1);
          table.set(slot, run);
          return slot;
        } catch { return 0; } // se interpreta, más despacio
      },
      host_jit_release: (slot: number) => { this.wasm.__indirect_function_table.set(slot, null); free.push(slot); },
    };
  }
}
