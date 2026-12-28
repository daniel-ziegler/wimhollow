// The Tollstorm's lightning where it runs over the ground: the same bolts that weapons and pendants throw (pack/bolt.ts), a different shape every time.
// GroundLightning fills the area of a slam before it lands, and RingLightning is the ring that travels out from its bell.
import * as THREE from 'three';
import { Bolt, type End } from '../../pack/bolt';
import { LOOK } from '../../pack/look';
import { ahead } from '../../../rules/features/bosses/marks';
import { BLUE, TOWARD } from './boss-lightning';

const EYE = TOWARD.clone().negate(), HIGH = 0.1, TAU = Math.PI * 2;
const between = (a: number, b: number) => a + (b - a) * Math.random();
const lerp = (a: End, b: End, t: number): End => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
/** As the arcs in pack/fx.ts are made. */
function bolt(size: number) {
  const l = LOOK.lightning, made = new Bolt(BLUE, Array.from({ length: 146 }, Math.random), 0.068 * l.thick * l.size * size, 0.24 * l.rough * (0.7 + 0.3 * size) * 1.5, 2.6 * l.grain / 1.5 ** 0.7, false);
  made.mesh.visible = false; made.mesh.renderOrder = 1;
  return made;
}

/** One bolt on its way over the ground, or a branch of one. Times are in seconds. */
interface Run { bolt: Bolt; a: End; b: End; wait: number; age: number; lasts: number; out: number; shape: number; fat: number }
/** The most bolts and branches at once in one area, and in one strip. */
const MOST = 34, IN_LANE = 7;
/** A strip that it runs along. */
export interface Lane { way: number; long: number; wide: number }

export class GroundLightning {
  readonly group = new THREE.Group();
  private readonly runs: Run[] = []; private readonly free: Bolt[] = [];
  private next = 0; private way = Math.random() * TAU;
  /** reach: how far the area goes each way. */
  constructor(readonly x: number, readonly z: number, private readonly reach: (way: number) => number, private readonly calm: () => boolean, private readonly lane: Lane | null = null) {}

  /** fill: how close the hit is, from 0 to 1. on: false once it has landed, and what is there goes out. */
  frame(seconds: number, fill: number, on: boolean) {
    // Few and far between at first, and all over the place just before it lands.
    if (on) for (this.next -= seconds; this.next <= 0; this.next += between(0.3, 1.8) * (0.085 - 0.055 * fill) * (this.lane ? 2.2 : 1) * (this.calm() ? 3 : 1)) this.sendOut(fill);
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i]!; r.age += seconds;
      const t = r.age - r.wait, q = t / r.lasts;
      if (t < 0) { if (!on) this.end(i); continue; }
      if (q >= 1) { this.end(i); continue; }
      // It jumps to another shape while it lasts, as those of weapons do.
      const shape = this.calm() ? 0 : Math.floor(t / 0.055);
      if (shape !== r.shape) { r.shape = shape; if (shape < 3) r.bolt.roll(); }
      r.bolt.show(r.a, r.b, 0.01, Math.max(0, (q - 0.65) / 0.35) ** 1.5, Math.min(1, t / r.out + 0.1), EYE, r.fat * (1 + 0.9 * Math.max(0, 1 - t / 0.065)) * (1 - 0.75 * Math.max(0, (q - 0.4) / 0.6)));
    }
  }
  private end(i: number) { const [r] = this.runs.splice(i, 1); r!.bolt.mesh.visible = false; this.free.push(r!.bolt); }
  private add(a: End, b: End, wait: number, lasts: number, fat: number) {
    if (this.runs.length >= (this.lane ? IN_LANE : MOST)) return;
    let made = this.free.pop();
    if (!made) { made = bolt(1.8); this.group.add(made.mesh); }
    made.roll();
    this.runs.push({ bolt: made, a, b, wait, age: 0, lasts, out: 0.022 * (1 + Math.hypot(b.x - a.x, b.z - a.z) * 0.35), shape: 0, fat });
  }
  /** A place in the area. The bolts stray a little, so they keep away from its edge. */
  private at(way: number, far: number): End { const { x, z } = ahead(this, way, Math.max(0, Math.min(far, this.reach(way) - 0.35))); return { x, y: HIGH, z }; }
  private sendOut(fill: number) {
    if (this.lane) {
      const { way, long, wide } = this.lane, spot = (s: number, side: number): End => { const p = ahead(ahead(this, way, s), way + Math.PI / 2, side * wide * 0.6); return { x: p.x, y: HIGH, z: p.z }; };
      const most = long * Math.min(1, 0.25 + fill), s = between(0, Math.max(0.1, most - 1.2)), to = Math.min(long, s + between(1.2, 4.2)), lasts = between(0.16, 0.42), a = spot(s, between(-0.7, 0.7)), b = spot(to, between(-0.9, 0.9)), t = between(0.25, 0.7);
      this.add(a, b, 0, lasts, between(0.6, 1));
      if (Math.random() < 0.6) this.add(lerp(a, b, t), spot(Math.min(long, s + (to - s) * t + between(0.5, 1.3)), Math.random() < 0.5 ? -1 : 1), 0.03, lasts * 0.7, 0.45);
      return;
    }
    // Never the same way twice in a row, but no order in it either.
    const way = this.way += between(1.1, 4.6), whole = this.reach(way), lasts = between(0.18, 0.46);
    // Most start under it. Some only crackle between two places further out.
    const loose = Math.random() < 0.28, from = loose ? between(0.25, 0.7) * whole * fill : between(0, 0.45), far = loose ? from + between(0.8, 2.4) : whole * between(0.4, 1.08) * (0.35 + 0.65 * fill);
    const a = this.at(way, from), b = this.at(way + (loose ? between(-0.7, 0.7) : between(-0.16, 0.16)), far), long = Math.hypot(b.x - a.x, b.z - a.z);
    if (long < 0.4) return;
    this.add(a, b, 0, lasts, loose ? 0.6 : between(0.8, 1.25));
    for (let n = Math.floor(between(0, 1 + long * 0.45)); n > 0; n--) {
      const t = between(0.2, 0.85), root = lerp(a, b, t), side = (Math.random() < 0.5 ? -1 : 1) * between(0.35, 1.05), off = Math.atan2(b.x - a.x, b.z - a.z) + side, tip = ahead(root, off, between(0.5, 0.9 + long * 0.35));
      const turned = Math.atan2(tip.x - this.x, tip.z - this.z);
      this.add(root, this.at(turned, Math.hypot(tip.x - this.x, tip.z - this.z)), 0.02 + 0.03 * t, lasts * between(0.45, 0.9), between(0.35, 0.65));
    }
  }
  dispose() { for (const b of [...this.free, ...this.runs.map(r => r.bolt)]) { this.group.remove(b.mesh); b.dispose(); } this.runs.length = this.free.length = 0; }
}

/** How many pieces a ring has. */
const PIECES = 16;
export class RingLightning {
  readonly group = new THREE.Group();
  private readonly bolts = Array.from({ length: PIECES }, () => bolt(1.7)); private cuts: number[] = []; private beat = -1;
  constructor(readonly x: number, readonly z: number, private readonly reach: (way: number) => number, private readonly calm: () => boolean) { for (const b of this.bolts) this.group.add(b.mesh); }
  /** show: how clearly it can be seen, from 0 to 1. */
  frame(radius: number, show: number, age: number) {
    const beat = this.calm() ? 0 : Math.floor(age / 0.055);
    if (beat !== this.beat) {
      // Pieces of any length, each with a shape of its own.
      this.beat = beat;
      const shares = Array.from({ length: PIECES }, () => between(0.55, 1.45)), all = shares.reduce((a, b) => a + b, 0); let sum = Math.random();
      this.cuts = shares.map(s => (sum += s / all) * TAU); this.cuts.unshift(this.cuts[PIECES - 1]! - TAU);
      for (const b of this.bolts) b.roll();
    }
    this.bolts.forEach((b, i) => {
      const from = this.cuts[i]!, to = this.cuts[i + 1]!, free = radius < this.reach(from) && radius < this.reach(to) && radius < this.reach((from + to) / 2);
      b.mesh.visible = false;
      if (!free || show <= 0) return;
      const p = ahead(this, from, radius), q = ahead(this, to, radius);
      b.show({ x: p.x, y: HIGH, z: p.z }, { x: q.x, y: HIGH, z: q.z }, 0, 0, 1, EYE, show, [false, false]);
    });
  }
  dispose() { for (const b of this.bolts) b.dispose(); }
}
