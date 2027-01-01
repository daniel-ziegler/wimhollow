// Torn air that a boss's own blades leave behind them: exactly along the way that their tips went, in the picture that shows them. Only the fast stroke leaves any, in one smooth arc: nothing while a blade is drawn back, held or brought home again. Generic arcs (`Wind.sweep`) are for claws and horns, whose tips nobody can follow.
import * as THREE from 'three';
import type { Tint } from '../wind/looks';
import type { Traced, Wind } from '../wind/wind';

/** The end of a blade, and how far in its wind reaches, in the world. */
export interface BladeEnd { tip: THREE.Vector3; inner: THREE.Vector3 }
/** What leaves one: how a body stands at a moment, and its blades then. */
export interface Bladed {
  readonly group: THREE.Group;
  pose(act: string, age: number, moved: number, seconds: number, more: Record<string, unknown>): void;
  /** One if its blades are closed, otherwise one for each. */
  blades(): BladeEnd[];
  /** Which fast stroke the blades are in, as it was posed last, or null while they are drawn back, held or brought home. */
  readonly stroke: string | null;
}
interface Stand { x: number; y: number; z: number; facing: number; act: string; age: number }

/** Into how many moments a picture is cut while blades move, so that a cut that is over in six pictures is still round. */
const MOMENTS = 6;

export class BladeTrail {
  private was: Stand | null = null; private ends: BladeEnd[] = []; private trails: Traced[] = []; private stroke: string | null = null;
  constructor(private readonly of: Bladed, private readonly cuts: ReadonlySet<string>) {}
  /** Poses the body for this picture in place of its own `pose`, and leaves a trail on the way there. Put its group where it stands first. */
  pose(wind: Pick<Wind, 'trace' | 'along' | 'catchUp'>, tint: Tint, act: string, age: number, moved: number, seconds: number, more: Record<string, unknown>, now: number, hard = 1.3) {
    const { of } = this, { position: p, rotation } = of.group, to: Stand = { x: p.x, y: p.y, z: p.z, facing: rotation.y, act, age }, from = this.was;
    this.was = to;
    if (!this.cuts.has(act) || !from || seconds <= 0 || Math.hypot(to.x - from.x, to.z - from.z) > 3) { this.stop(); of.pose(act, age, moved, seconds, more); return; }
    const begins = from.act === act && age >= from.age && age - from.age < 0.2 ? from.age : age - Math.min(age, seconds), turn = Math.atan2(Math.sin(to.facing - from.facing), Math.cos(to.facing - from.facing)), step = seconds / MOMENTS;
    for (let i = 1; i <= MOMENTS; i++) {
      const k = i / MOMENTS;
      p.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k); rotation.y = from.facing + turn * k;
      of.pose(act, begins + (age - begins) * k, moved / MOMENTS, step, more);
      const ends = of.blades(), had = this.ends; this.ends = ends;
      // Each stroke leaves its air once. Blades that meet have cut, and what they do as one after that is no cut of its own.
      if (of.stroke !== this.stroke || had.length !== ends.length) { this.lift(); if (of.stroke === this.stroke || had.length !== ends.length) { this.stroke = of.stroke; continue; } this.stroke = of.stroke; if (this.stroke !== null) this.trails = ends.map(() => wind.trace(tint, hard)); }
      const then = now - (1 - k) * seconds * 1000;
      this.trails.forEach((trail, n) => { if (!trail.over) wind.along(trail, ends[n]!.tip, ends[n]!.inner, then); });
    }
    if (this.trails.length) wind.catchUp(now);
  }
  private lift() { for (const t of this.trails) t.over = true; this.trails = []; }
  private stop() { this.lift(); this.ends = []; this.stroke = null; }
}
