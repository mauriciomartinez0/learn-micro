import { atStart, CAR, gapAhead, settle, type CarPose, type Track, type TrackPoint } from '@learn-micro/core-circuit';

/** Lo que tarda un motor en tomar velocidad o en parar. Lo que deja de avanzar al arrancar lo recupera al frenar. */
const LAG_MS = 60;
const STOPPED = 0.001;

/** El carro de dos ruedas: se mueve según la fuerza que recibe cada motor. */
export class Rover {
  pose: CarPose;
  private track: Track;
  constructor(track: Track) { this.track = track; this.pose = atStart(track); }

  /** Mueve las cajas, también con el carro andando. */
  place(boxes: TrackPoint[]) { this.track = { ...this.track, boxes }; this.pose = { ...this.pose, gap: gapAhead(this.track, this.pose) }; }

  /** Avanza `ms` con cada rueda a esa fuerza, de -1 a 1. Si una rueda va más rápido, el carro gira hacia el otro lado. */
  move(left: number, right: number, ms: number) {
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
    // Si algo lo frena, las ruedas patinan.
    const at = settle(this.track, this.pose, { x: x + ahead * Math.sin(facing), y: y - ahead * Math.cos(facing), angle: angle + (turn * 180) / Math.PI });
    this.pose = { ...at, gap: gapAhead(this.track, at), speed: [l.speed, r.speed], roll: [roll[0] + l.cm, roll[1] + r.cm] };
  }
}
