// Rings that spread over the water when someone walks close to it or wades in it. Only for looks.
import type * as THREE from 'three';
import type { Spot } from '../../../rules/hollow';
import { MOST_PEOPLE } from './plants';

export const MOST_RIPPLES = 14;
export const RIPPLE_SECONDS = 1.7;
const NEAR = 0.8; // tiles from the edge where the water starts to feel your steps
const EVERY = 0.9; // tiles walked for each ring
const RESTING = 1.3; // seconds between rings around someone who stands in the water
const RIDING = 7; // tiles a second from which nobody walks any more: they sit in a canoe, which has a wake of its own
const OUT = 0.3; // rings from the shore begin this far out in the water

interface Walker extends Spot { walked: number; rested: number }

export class Ripples {
  private readonly rings: { x: number; z: number; age: number }[] = [];
  private walkers: Walker[] = [];

  /** above: whether someone here stands over the water, as on a bridge, and so doesn't touch it. */
  constructor(private readonly shore: (x: number, z: number) => number, private readonly above: (x: number, z: number) => boolean) {}

  /** Fills `out` with the place and age of each ring. An age below 0 is no ring. */
  frame(people: readonly Spot[], elapsed: number, out: readonly THREE.Vector3[]) {
    for (const ring of this.rings) ring.age += elapsed;
    while (this.rings[0] && this.rings[0].age > RIPPLE_SECONDS) this.rings.shift();
    this.walkers = people.slice(0, MOST_PEOPLE).map(({ x, z }) => {
      // The list has no names in it, but nobody walks a whole tile between two pictures.
      const before = this.walkers.find(w => Math.hypot(w.x - x, w.z - z) < 1), walker: Walker = { x, z, walked: before?.walked ?? 0, rested: before?.rested ?? 0 };
      const shore = this.above(x, z) ? Infinity : this.shore(x, z);
      if (!before || shore > NEAR || Math.hypot(before.x - x, before.z - z) > RIDING * elapsed) return { ...walker, walked: EVERY, rested: 0 };
      walker.walked += Math.hypot(before.x - x, before.z - z);
      walker.rested = shore < 0 ? walker.rested + elapsed : 0;
      if (walker.walked >= EVERY || walker.rested >= RESTING) { walker.walked = walker.rested = 0; this.ring(x, z, shore); }
      return walker;
    });
    out.forEach((spot, i) => { const ring = this.rings[i]; if (ring) spot.set(ring.x, ring.z, ring.age); else spot.z = -1; });
  }

  private ring(x: number, z: number, shore: number) {
    if (shore > -OUT) { // move to the nearest water
      const dx = (this.shore(x + 0.1, z) - this.shore(x - 0.1, z)) / 0.2, dz = (this.shore(x, z + 0.1) - this.shore(x, z - 0.1)) / 0.2, steep = Math.max(0.2, dx * dx + dz * dz);
      x -= dx * (shore + OUT) / steep; z -= dz * (shore + OUT) / steep;
    }
    if (this.rings.length === MOST_RIPPLES) this.rings.shift();
    this.rings.push({ x, z, age: 0 });
  }
}
