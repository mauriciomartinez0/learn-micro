// Envoltura mínima de esp32sim para la prueba S3: cargar, correr, leer pines y Serial, y mover entradas.
import { createJitHost } from '../build/engine/jit.mjs';

const enc = new TextEncoder(), dec = new TextDecoder();
const KIND = { rom: 0, bootloader: 1, ptable: 2, app: 3 };

export class Esp32 {
  static async create(wasm, files, { board = 'learn', jit = true, cpi = 1, quantum = 256 } = {}) {
    const e = new Esp32();
    e.logs = [];
    e.host = createJitHost(() => e.w);
    const module = wasm instanceof WebAssembly.Module ? wasm : await WebAssembly.compile(wasm);
    const wants = WebAssembly.Module.imports(module).map((i) => i.name);
    const env = { ...e.host.imports, host_profile_now: () => performance.now(), host_log: (p, n) => e.logs.push(e.text(p, n)) };
    const missing = wants.filter((n) => !(n in env));
    if (missing.length) throw new Error(`el motor pide funciones desconocidas: ${missing}`);
    e.w = (await WebAssembly.instantiate(module, { env })).exports;
    e.emu = e.with(enc.encode(board), (p, n) => e.w.esp32sim_new(p, n, 4, 0));
    if (!e.emu) throw new Error(`placa desconocida: ${board}`);
    e.w.esp32sim_set_jit(e.emu, jit ? 1 : 0);
    if (cpi > 1 && e.w.esp32sim_set_approximate_jit_timing(e.emu, cpi, quantum)) throw new Error(`cpi ${cpi}: ${e.logs.join(' | ')}`);
    e.hz = e.w.esp32sim_cpu_hz(e.emu);
    for (const [name, data] of Object.entries(files))
      if (e.with(data, (p, n) => e.w.esp32sim_load(e.emu, KIND[name], p, n))) throw new Error(`no carga ${name}: ${e.logs.join(' | ')}`);
    e.serial = ''; e.edges = []; e.stat = null; e.other = {};
    return e;
  }
  mem() { return new Uint8Array(this.w.memory.buffer); }
  text(p, n) { return dec.decode(this.mem().slice(p, p + n)); }
  with(bytes, f) {
    const p = this.w.esp32sim_alloc(bytes.length);
    this.mem().set(bytes, p);
    try { return f(p, bytes.length); } finally { this.w.esp32sim_free(p, bytes.length); }
  }
  send(msg) { this.with(enc.encode(JSON.stringify(msg)), (p, n) => this.w.esp32sim_in_text(this.emu, p, n)); }
  boot({ trace = true, pins = '' } = {}) {
    if (this.w.esp32sim_boot(this.emu, 0)) throw new Error(`no arranca: ${this.logs.join(' | ')}`);
    if (trace) this.send({ t: 'gpio_trace', cmd: 'start', cap: 65536, pins });
  }
  /** Estado de un pin: { level, output, up, down }. */
  pin(n) { const b = this.w.lm_pin(this.emu, n); return { level: b & 1, output: !!(b & 2), up: !!(b & 4), down: !!(b & 8) }; }
  /** PWM que sale por un pin, o null. */
  pwm(n) { const hz = this.w.lm_pwm_hz(this.emu, n); return hz ? { hz, duty: this.w.lm_pwm_duty(this.emu, n) } : null; }
  setInput(pin, level) { this.w.lm_input(this.emu, pin, level ? 1 : 0); }
  /** Deja un pin sin nada conectado: queda en su pull. */
  release(pin) { this.w.lm_release(this.emu, pin); }
  /**
   * Voltaje en un pin analógico (atenuación de 11 dB, la de Arduino). Hasta 2,5 V, la recta de calibración nominal de
   * ESP-IDF: 142 mV + 0,8057 mV por unidad. Arriba el chip se curva y llega a 4095 cerca de 3,2 V: aproximado, falta
   * compararlo con una placa.
   */
  setVolts(pin, v) {
    const straight = (x) => (x * 1000 - 142) / 0.8057, bend = straight(2.5);
    this.w.lm_adc(this.emu, pin, Math.max(0, Math.min(4095, Math.round(v <= 2.5 ? straight(v) : bend + (v - 2.5) / 0.7 * (4095 - bend)))));
  }
  /** HC-SR04 a `cm`; sin objeto el módulo real deja el eco arriba unos 38 ms. */
  setDistance(trig, echo, cm) { this.w.lm_hcsr04(trig, echo, cm == null ? 38000 : Math.round(cm * 58)); }
  type(text) { this.send({ t: 'key', src: 'uart0', data: text }); }
  get seconds() { return this.w.esp32sim_cycles(this.emu) / this.hz; }
  /** Avanza `ms` de tiempo simulado; devuelve 0 mientras pueda seguir. */
  run(ms) {
    const rc = this.w.esp32sim_run(this.emu, Math.round(ms / 1000 * this.hz), Date.now());
    const n = this.w.esp32sim_out_take(this.emu);
    for (let i = 0; i < n; i++) {
      if (this.w.esp32sim_out_kind(this.emu, i) !== 1) continue;
      const m = JSON.parse(this.text(this.w.esp32sim_out_ptr(this.emu, i), this.w.esp32sim_out_len(this.emu, i)));
      if (m.t === 'gpio_trace') this.edges.push(...m.edges);
      else if (m.t === 'stat') this.stat = m;
      else if (m.t === 'serial') this.serial += m.data;
      else (this.other[m.t] ??= []).push(m);
    }
    return rc;
  }
}
