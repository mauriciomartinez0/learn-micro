import { atStart, CAR, type CarPose, type Track } from '@learn-micro/core-circuit';

/** Lo que tarda un motor en tomar velocidad o en parar. Lo que deja de avanzar al arrancar lo recupera al frenar. */
const LAG_MS = 60;
/** El carro no pasa de las paredes de la pista. */
const REACH = CAR.l / 2;
const STOPPED = 0.001;

/** El carro de dos ruedas: se mueve según la fuerza que recibe cada motor. */
export class Rover {
  pose: CarPose;
  private track: Track;
  constructor(track: Track) { this.track = track; this.pose = atStart(track); }

  /** Avanza `ms` con cada rueda a esa fuerza, de -1 a 1. Si una rueda va más rápido, el carro gira hacia el otro lado. */
  move(left: number, right: number, ms: number) {
    const { w, h } = this.track;
    const { x, y, angle, speed, roll } = this.pose;
    const keep = Math.exp(-ms / LAG_MS);
    const wheel = (now: number, goal: number) => {
      const next = goal + (now - goal) * keep;
      return { speed: Math.abs(next) < STOPPED && !goal ? 0 : next, cm: ((goal * ms + (now - goal) * LAG_MS * (1 - keep)) / 1000) * CAR.speed };
    };
    const [l, r] = [wheel(speed[0], left), wheel(speed[1], right)];
    const turn = (l.cm - r.cm) / CAR.axle;
    const ahead = (l.cm + r.cm) / 2;
    const facing = (angle * Math.PI) / 180 + turn / 2;
    const inside = (v: number, size: number) => Math.min(size - REACH, Math.max(REACH, v));
    this.pose = {
      x: inside(x + ahead * Math.sin(facing), w), y: inside(y - ahead * Math.cos(facing), h), angle: angle + (turn * 180) / Math.PI,
      speed: [l.speed, r.speed], roll: [roll[0] + l.cm, roll[1] + r.cm],
    };
  }
}
