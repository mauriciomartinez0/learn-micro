/** DHT11 con su pata DATA en ese pin, y lo que mide. */
export type Dht = { pin: number; celsius: number; humidity: number };
/** Para pedir una medida, el programa deja la línea en bajo 18 ms. Se perdona uno. */
const ASK_MS = 17;

/** Lo que responde el sensor desde que el programa suelta la línea: cada nivel, y cuántos µs dura. */
export function dhtReply({ celsius, humidity }: Dht): [high: boolean, us: number][] {
  const bytes = [Math.round(humidity), 0, Math.round(celsius), 0];
  bytes.push(bytes.reduce((a, b) => a + b) & 255);
  const bits = bytes.flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));
  return [[true, 30], [false, 80], [true, 80], ...bits.flatMap((b): [boolean, number][] => [[false, 50], [true, b ? 70 : 27]]), [false, 50], [true, 0]];
}

/** Vigila la línea y reconoce cuándo el programa pide una medida. */
export class DhtLine {
  private lowAt: number | null = null;
  /** Cuánto lleva la línea en bajo, en ms. */
  held(ms: number) { return this.lowAt === null ? 0 : ms - this.lowAt; }
  /** `low`: el programa tiene la línea en bajo. Es cierto justo al soltarla, si pidió una medida. */
  asked(low: boolean, ms: number): boolean {
    if (low) { this.lowAt ??= ms; return false; }
    const since = this.lowAt;
    this.lowAt = null;
    return since !== null && ms - since >= ASK_MS;
  }
}
