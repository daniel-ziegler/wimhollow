// Rings that spread over the water when someone wades in it. Only for looks.
import type * as THREE from 'three';
import type { Spot } from '../../../rules/hollow';
import { MOST_PEOPLE } from './plants';

export const MOST_RIPPLES = 14;
export const RIPPLE_SECONDS = 1.7;
/** How far a ring runs out, in tiles, around someone who wades. */
const WADED = 1.15;
/** How far past its edge, in tiles, someone has to be to count as in the water: just beyond the white line along the shore. */
export const IN_WATER = 0.25;
const EVERY = 0.9; // tiles walked for each ring
const RESTING = 1.3; // seconds between rings around someone who stands in the water
const SAME = 0.75; // tiles between two blows on the same spot
const RIDING = 7; // tiles a second from which nobody walks any more: they sit in a canoe, which has a wake of its own

interface Walker extends Spot { walked: number; rested: number }

export class Ripples {
  private readonly rings: { x: number; z: number; age: number; struck?: boolean; size: number }[] = [];
  private walkers: Walker[] = [];

  constructor(private readonly inWater: (x: number, z: number) => boolean) {}

  /** Something strikes the water here. One blow after the other on about the same spot shares one middle, so that their rings run out inside each other instead of crossing. size: how far they run out, in tiles. */
  strike(x: number, z: number, size = WADED) {
    const last = size < WADED ? undefined : this.rings.findLast(r => r.struck && Math.hypot(r.x - x, r.z - z) < SAME);
    if (last) ({ x, z } = last);
    if (this.rings.length === MOST_RIPPLES) this.rings.shift();
    this.rings.push({ x, z, age: 0, struck: size >= WADED, size });
  }

  /** Fills `out` with the place, age and size of each ring. An age below 0 is no ring. */
  frame(people: readonly Spot[], elapsed: number, out: readonly THREE.Vector4[]) {
    for (const ring of this.rings) ring.age += elapsed;
    while (this.rings[0] && this.rings[0].age > RIPPLE_SECONDS) this.rings.shift();
    this.walkers = people.slice(0, MOST_PEOPLE).map(({ x, z }) => {
      // The list has no names in it, but nobody walks a whole tile between two pictures.
      const before = this.walkers.find(w => Math.hypot(w.x - x, w.z - z) < 1), walker: Walker = { x, z, walked: before?.walked ?? 0, rested: before?.rested ?? 0 };
      if (!before || !this.inWater(x, z) || Math.hypot(before.x - x, before.z - z) > RIDING * elapsed) return { ...walker, walked: EVERY, rested: 0 };
      walker.walked += Math.hypot(before.x - x, before.z - z);
      walker.rested += elapsed;
      if (walker.walked >= EVERY || walker.rested >= RESTING) {
        walker.walked = walker.rested = 0;
        if (this.rings.length === MOST_RIPPLES) this.rings.shift();
        this.rings.push({ x, z, age: 0, size: WADED });
      }
      return walker;
    });
    out.forEach((spot, i) => { const ring = this.rings[i]; if (ring) spot.set(ring.x, ring.z, ring.age, ring.size); else spot.z = -1; });
  }
}
