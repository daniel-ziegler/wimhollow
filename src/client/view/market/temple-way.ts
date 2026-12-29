// Small warm lights along the way into the round temple of the ruined market, while its light waits for someone.
// People walked around the temple for minutes without finding the way in. Its slabs and steps are painted into the pictures (concept/market/village/spirit-ruins.ts).
import * as THREE from 'three';
import { fromMarket, onMarket } from '../../../rules/market';
import { Lights } from '../features/goals';
import { GOLD } from '../features/veil';
import { heightAt } from '../mountain/ground';
import { MEND } from './mend';

/** Where the lights are, on both sides of the way: right and down on the screen from the middle of the market. */
const LIT: readonly (readonly [r: number, u: number])[] = [[-1.6, 9.6], [1.6, 9.6], [1.1, 0.4], [4.1, 0.8], [-0.5, -5], [2.3, -5.6], [-1.4, -8.6], [1.2, -8.6]];
/** From how far all of it shows, in tiles. */
const SEEN = 62;

export class TempleWay {
  readonly group = new THREE.Group();
  private readonly lights = new Lights();
  constructor() {
    const { uniforms } = this.lights.mesh.material;
    for (const [name, color] of Object.entries(GOLD)) uniforms[name] = { value: new THREE.Color(color) };
    this.group.add(this.lights.mesh);
  }
  /** `ready`: whether the heights of the ground are there. `waits`: whether the light in the temple still waits for someone. */
  frame(now: number, me: { x: number; z: number } | undefined, ready: boolean, waits: boolean) {
    const at = me && onMarket(me.x, me.z), shows = !!at && ready && !MEND.done && Math.hypot(at.r, at.u) < SEEN;
    this.group.visible = shows;
    if (!shows) return;
    if (waits) LIT.forEach(([r, u], i) => { const { x, z } = fromMarket(r, u); this.lights.put(i, x, heightAt(x, z) + 0.55 + 0.05 * Math.sin(now / 900 + i * 2), z, 0.36 + 0.03 * Math.sin(now / 700 + i), 0.95); });
    this.lights.done(waits ? LIT.length : 0);
  }
}
