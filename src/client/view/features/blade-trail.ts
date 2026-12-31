// Torn air that a boss's own blades leave behind them: exactly along the way that their tips went, in the picture that shows them. Generic arcs (`Wind.sweep`) are for claws and horns, whose tips nobody can follow.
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
}
interface Stand { x: number; y: number; z: number; facing: number; act: string; age: number }

/** Into how many moments a picture is cut while blades move, so that a cut that is over in six pictures is still round. */
const MOMENTS = 6;
/** From how fast on a tip leaves a trail, and below what it ends again, seen from the body, in tiles a second. Drawing back for a cut is slower. */
const CUTS = 17, ENDS = 9;

export class BladeTrail {
  private was: Stand | null = null; private ends: BladeEnd[] = []; private trails: (Traced | null)[] = [];
  constructor(private readonly of: Bladed, private readonly cuts: ReadonlySet<string>) {}
  /** Poses the body for this picture in place of its own `pose`, and leaves a trail on the way there. Put its group where it stands first. */
  pose(wind: Wind, tint: Tint, act: string, age: number, moved: number, seconds: number, more: Record<string, unknown>, now: number, hard = 1.3) {
    const { of } = this, { position: p, rotation } = of.group, to: Stand = { x: p.x, y: p.y, z: p.z, facing: rotation.y, act, age }, from = this.was;
    this.was = to;
    if (!this.cuts.has(act) || !from || seconds <= 0 || Math.hypot(to.x - from.x, to.z - from.z) > 3) { this.stop(); of.pose(act, age, moved, seconds, more); return; }
    const begins = from.act === act && age >= from.age && age - from.age < 0.2 ? from.age : age - Math.min(age, seconds), turn = Math.atan2(Math.sin(to.facing - from.facing), Math.cos(to.facing - from.facing)), step = seconds / MOMENTS;
    for (let i = 1; i <= MOMENTS; i++) {
      const k = i / MOMENTS;
      p.set(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k); rotation.y = from.facing + turn * k;
      of.pose(act, begins + (age - begins) * k, moved / MOMENTS, step, more);
      const ends = of.blades(), had = this.ends; this.ends = ends;
      if (had.length !== ends.length) { this.trails = ends.map(() => null); continue; }
      // Two open blades cut only as they close. Opening, or carried forward, they would drag wide pieces of air along.
      const closes = ends.length < 2 || (had[0]!.tip.distanceTo(had[1]!.tip) - ends[0]!.tip.distanceTo(ends[1]!.tip)) / step > ENDS;
      const goes = [(to.x - from.x) / MOMENTS, (to.y - from.y) / MOMENTS, (to.z - from.z) / MOMENTS] as const;
      ends.forEach((end, n) => {
        const old = had[n]!, fast = Math.hypot(end.tip.x - old.tip.x - goes[0], end.tip.y - old.tip.y - goes[1], end.tip.z - old.tip.z - goes[2]) / step, then = now - (1 - k) * seconds * 1000;
        const trail = this.trails[n];
        if (trail && (fast < ENDS || !closes)) { trail.over = true; this.trails[n] = null; }
        else if (trail || closes && fast > CUTS) { const goesOn = trail && !trail.over ? trail : (this.trails[n] = wind.trace(tint, hard)); if (goesOn !== trail) wind.along(goesOn, old.tip, old.inner, then - step * 1000); wind.along(goesOn, end.tip, end.inner, then); }
      });
    }
    if (this.trails.some(t => t)) wind.catchUp(now);
  }
  private stop() { for (const t of this.trails) if (t) t.over = true; this.trails = []; this.ends = []; }
}
