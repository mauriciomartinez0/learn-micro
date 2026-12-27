import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'learn-micro:sonido';
const readMuted = () => { try { return localStorage.getItem(KEY) === 'no'; } catch { return false; } };
/** Tono y volumen de un zumbador activo pequeño, más suave que el real. */
const HZ = 2300;
const LOUD = 0.08;
/** Los pitidos suenan un poco después, todos lo mismo: así no se pierde el ritmo aunque los avisos lleguen a saltos. En segundos. */
const WAIT = 0.09;
const MAX_WAIT = 0.25;

/** Hace oír los zumbadores. `beeps` trae cuándo empieza y termina cada pitido, con el reloj del programa. */
export class Beeper {
  private ctx: AudioContext | null = null;
  private beep!: GainNode;
  private volume!: GainNode;
  /** Diferencia entre el reloj del programa y el del sonido. */
  private shift = 0;
  private last = 0;
  private muted = false;

  /** El navegador solo deja sonar después de que la persona toque algo: se llama al tocar Ejecutar. */
  wake() {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return;
      const ctx = new AudioContext();
      const tone = new OscillatorNode(ctx, { type: 'triangle', frequency: HZ });
      this.beep = new GainNode(ctx, { gain: 0 });
      this.volume = new GainNode(ctx, { gain: this.muted ? 0 : LOUD });
      tone.connect(this.beep).connect(this.volume).connect(ctx.destination);
      tone.start();
      this.ctx = ctx;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
  }
  play(beeps: [ms: number, on: boolean][]) {
    if (!beeps.length) return;
    this.wake();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const [ms, on] of beeps) {
      let at = ms / 1000 + this.shift;
      if (at < now || at > now + MAX_WAIT) { this.shift = now + WAIT - ms / 1000; at = now + WAIT; }
      this.last = Math.max(at, this.last);
      this.beep.gain.setTargetAtTime(on ? 1 : 0, this.last, 0.002);
    }
  }
  silence() {
    if (!this.ctx) return;
    this.last = 0;
    this.beep.gain.cancelScheduledValues(0);
    this.beep.gain.setTargetAtTime(0, this.ctx.currentTime, 0.005);
  }
  mute(muted: boolean) {
    this.muted = muted;
    if (this.ctx) this.volume.gain.setTargetAtTime(muted ? 0 : LOUD, this.ctx.currentTime, 0.005);
  }
  close() { void this.ctx?.close().catch(() => {}); this.ctx = null; this.last = 0; }
}

/** El sonido de la lección y si está silenciado, que se recuerda para la próxima vez. */
export function useSound() {
  const [beeper] = useState(() => new Beeper());
  const [muted, setMuted] = useState(readMuted);
  const now = useRef(muted);
  now.current = muted;
  useEffect(() => { beeper.mute(muted); }, [beeper, muted]);
  useEffect(() => () => beeper.close(), [beeper]);
  const toggle = useCallback(() => {
    setMuted(!now.current);
    try { localStorage.setItem(KEY, now.current ? 'si' : 'no'); } catch { /* sin almacenamiento */ }
  }, []);
  return { beeper, muted, toggle };
}
