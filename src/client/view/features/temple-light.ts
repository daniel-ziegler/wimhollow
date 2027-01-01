// The light in the temple of the ruined market, which clears the mist before the mountain (veil.ts). It floats there for whoever hasn't taken it, and then flies to them and stays beside them (veil.ts).
import * as THREE from 'three';
import { hasMender } from '../../../rules/mender';
import { LIGHT_AT } from '../../market-place';
import { between as smooth } from '../../../rules/numbers';
import type { Game } from '../../game';
import type { MistAround } from '../../mist';
import { heightAt } from '../mountain/ground';
import { LAMPLIGHT, type Lamp } from '../sky';
import { Lights } from './goals';
import { BESIDE, GOLD } from './veil';

/** From how far it is drawn, in tiles, how high it floats, how big it is, and how long it takes to fly to whoever takes it, in milliseconds. */
const SEEN = 34, HIGH = 1.55, SIZE = 0.85, FLIES = BESIDE.whole;
/** Sparks that rise around it. */
const SPARKS = 9;

export class TempleLight {
  private readonly lights = new Lights();
  readonly mesh = this.lights.mesh;
  private waited = false;
  private taken = -Infinity;

  constructor() {
    const { uniforms } = this.mesh.material;
    for (const [name, color] of Object.entries(GOLD)) uniforms[name] = { value: new THREE.Color(color) };
  }

  frame(game: Game, mist: MistAround, now: number, lamps: Lamp[]) {
    const me = game.me?.shown, waits = mist.waits && !hasMender(game.land.map);
    if (this.waited && mist.carries && !hasMender(game.land.map)) this.taken = now;
    this.waited = waits;
    const way = (now - this.taken) / FLIES, flies = way < 1;
    if (!me || !(waits || flies) || Math.hypot(me.x - LIGHT_AT.x, me.z - LIGHT_AT.z) > SEEN) { this.lights.done(0); return; }
    // Lights are drawn where they are, but lamps are lifted to where you stand, as the whole scene is.
    const own = heightAt(me.x, me.z), k = flies ? smooth(0, 1, way) : 0, up = heightAt(LIGHT_AT.x, LIGHT_AT.z), t = now / 1000, left = flies ? 1 - smooth(0.7, 1, way) : 1;
    const x = LIGHT_AT.x + (me.x - LIGHT_AT.x) * k, z = LIGHT_AT.z + (me.z - LIGHT_AT.z) * k, y = (up + HIGH + 0.12 * Math.sin(t * 1.6)) * (1 - k) + (own + BESIDE.high) * k + 0.5 * Math.sin(k * Math.PI);
    let n = 0;
    this.lights.put(n++, x, y, z, SIZE * (1 + 0.06 * Math.sin(t * 4.1)) * (1 - (1 - BESIDE.size / SIZE) * k), left);
    for (let i = 0; i < SPARKS; i++) {
      const s = (t / 2.6 + i / SPARKS) % 1, a = i * 2.4 + t * 0.5, far = 0.3 + (i % 3) * 0.22;
      this.lights.put(n++, x + Math.cos(a) * far, y - 0.6 + s * 1.7, z + Math.sin(a) * far, 0.13, left * Math.min(1, s * 5, (1 - s) * 2.5));
    }
    this.lights.done(n);
    lamps.push({ x, y: y - own, z, wide: 5.5 * left, color: LAMPLIGHT.gold });
  }
}
