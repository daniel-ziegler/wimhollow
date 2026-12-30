// The trail of light that shows where a rare tree went: leaves of light that flow along a way which people can walk, for as long as they need to get there.
import * as THREE from 'three';
import type { RareWood } from '../../rules/chopping';
import type { Land } from '../../rules/land';
import { between, Route } from '../route';
import { heightAt } from '../view/mountain/ground';
import type { Mote } from './spirit';

interface Spot { x: number; z: number }
/** In milliseconds and tiles. lasts: at most so long. there: whoever is this close needs no trail. sees: only so far around you. apart: from one leaf to the next. pace: tiles in a second. high: over the ground. */
const TRAIL = { lasts: 60_000, there: 6, sees: 16, apart: 1.7, pace: 2.6, high: 0.75 } as const;

export class Trail {
  private readonly route: Route; private steps: readonly Spot[] = [];
  constructor(land: Land, private readonly from: Spot, readonly to: Spot, readonly wood: RareWood, private readonly begins: number) { this.route = new Route(land, from, to); }
  isOver(me: Spot, now: number) { return now > this.begins + TRAIL.lasts || Math.hypot(me.x - this.to.x, me.z - this.to.z) < TRAIL.there; }
  /** The leaves in this picture. */
  motes(me: Spot, now: number): Mote[] {
    const { route } = this;
    if (!this.steps.length) { if (!route.found) route.search(2); if (!route.found) return []; this.steps = route.arrives ? route.steps : between(this.from, this.to); }
    const { steps } = this, flow = (now - this.begins) / 1000 * TRAIL.pace, all: Mote[] = [];
    // Only from where people are on the way, and further on.
    let own = 0, best = Infinity; steps.forEach((s, i) => { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < best) { best = d; own = i; } });
    for (let at = Math.max(0, own - 1) + TRAIL.apart - ((Math.max(0, own - 1) - flow) % TRAIL.apart + TRAIL.apart) % TRAIL.apart; at < Math.min(steps.length - 1.01, own + TRAIL.sees); at += TRAIL.apart) {
      const i = Math.floor(at), a = steps[i]!, b = steps[i + 1]!, k = at - i, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, grows = Math.min(1, (at - own + 1) / 1.5, (own + TRAIL.sees - at) / 4, (now - this.begins) / 900);
      if (grows <= 0) continue;
      all.push({ wood: this.wood, at: new THREE.Vector3(x, heightAt(x, z) + TRAIL.high + 0.16 * Math.sin(at * 1.3 + now / 600), z), dir: new THREE.Vector3(b.x - a.x, 0.12 * Math.cos(at * 1.3 + now / 600), b.z - a.z).normalize(), size: 0.75 * grows });
    }
    return all;
  }
}
