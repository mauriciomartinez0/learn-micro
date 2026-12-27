type Wave = { rise: number; fall: number; us: number; first: number; high: number; rises: number; /** Desde cuándo está en alto, o nulo. */ up: number | null; /** Milisegundos en alto de los pulsos ya terminados. */ sum: number };
/** Con menos que esto en cada mirada, no es PWM: es un programa que parpadea. */
const MIN_RISES = 3;
/** Un servo deja de recibir órdenes si los pulsos paran. */
const SILENCE_MS = 100;

/** Mide las señales que salen por los pines, como un osciloscopio. Los tiempos van en milisegundos. */
export class Scope {
  private pins = new Map<number, Wave>();
  edge(pin: number, high: boolean, ms: number) {
    let w = this.pins.get(pin);
    if (!w) { if (!high) return; w = { rise: ms, fall: -1, us: 0, first: ms, high: 0, rises: 0, up: null, sum: 0 }; this.pins.set(pin, w); }
    if (high) {
      if (w.rises && w.fall > w.rise) w.high += w.fall - w.rise;
      if (!w.rises) { w.first = ms; w.high = 0; }
      w.rise = ms; w.rises++; w.up ??= ms;
    } else { w.fall = ms; w.us = (ms - w.rise) * 1000; if (w.up !== null) w.sum += ms - w.up; w.up = null; }
  }
  /** Largo del último pulso en alto, en microsegundos. Nulo si ya no hay pulsos. */
  pulse(pin: number, now: number) {
    const w = this.pins.get(pin);
    return w && w.us && now - w.fall < SILENCE_MS ? w.us : null;
  }
  /** Milisegundos que ha estado en alto desde el principio, sumados. */
  highFor(pin: number, now: number) { const w = this.pins.get(pin); return w ? w.sum + (w.up === null ? 0 : now - w.up) : 0; }
  /** Los pines con PWM y qué parte del tiempo están en alto, desde la última vez que se preguntó. */
  duties(): [number, number][] {
    const out: [number, number][] = [];
    for (const [pin, w] of this.pins) {
      if (w.rises >= MIN_RISES) out.push([pin, w.high / (w.rise - w.first)]);
      w.rises = 0;
    }
    return out;
  }
}
