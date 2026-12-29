// The way through the ruined market into the round temple: old paving stones from the open square to the light, and small warm lights where the wall opens.
// The ruins themselves are painted ahead. This is drawn on top of them, because people walked around the temple for minutes without finding the way in.
import * as THREE from 'three';
import { fromMarket, marketOf, onMarket, type MarketShape } from '../../../rules/market';
import { MOSS, STONE, tint } from '../features/cave-shapes';
import { Lights } from '../features/goals';
import { GOLD } from '../features/veil';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { rings, soft } from '../soft';
import { MEND } from './mend';

/** The middle of the way, right and down on the screen from the middle of the market. It goes only where people can walk, see market-room-divided.json. */
const WAY: readonly (readonly [r: number, u: number])[] = [[1.2, 37], [1.2, 30], [1.2, 23], [2.3, 18.5], [3.5, 15], [3.6, 11], [4.2, 7], [4.9, 4], [4.8, 0.8], [3.9, -2], [2.4, -4], [1.4, -6], [1.2, -8], [0.7, -10], [0.3, -12], [-0.2, -14.2]];
/** Tiles from one row of stones to the next, how far each lies beside the middle, and the room that one needs. */
const APART = 0.92, BESIDE = 0.46, ROOM = 0.32;
/** Where the lights are, along the wall on both sides of the way in. */
const LIT: readonly (readonly [r: number, u: number])[] = [[0.1, -4.6], [2.9, -5.2], [-0.1, -7.6], [2.1, -8], [-0.6, -10.6], [1.4, -10.9]];
/** From how far all of it shows, in tiles. */
const SEEN = 62;

const by = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5; return v - Math.floor(v); };
/** A flat stone with worn corners. */
const paver = (seed: number) => {
  const wide = 0.41 + 0.05 * by(seed), deep = 0.4 + 0.05 * by(seed + 5);
  return soft(rings(10, 20, (t, a) => {
    const f = Math.sin(t * Math.PI), q = new THREE.Vector3(-Math.cos(a) * f, -Math.cos(t * Math.PI), Math.sin(a) * f), k = (Math.abs(q.x) ** 5 + Math.abs(q.y) ** 5 + Math.abs(q.z) ** 5) ** (-1 / 5), worn = 1 - 0.13 * by(Math.round(a * 1.3) + seed * 7);
    return q.multiplyScalar(k).multiply(new THREE.Vector3(wide * worn, 0.07, deep * worn));
  }), STONE, c => { if (c.n.y > 0.3 && Math.sin(c.p.x * 7 + seed * 2) + Math.cos(c.p.z * 6 + seed) > 1.05) tint(c, MOSS, 0.85); });
};

export class TempleWay {
  readonly group = new THREE.Group();
  private readonly lights = new Lights();
  private stones: Batch[] | null = null;
  constructor(private readonly shape: MarketShape) {
    const { uniforms } = this.lights.mesh.material;
    for (const [name, color] of Object.entries(GOLD)) uniforms[name] = { value: new THREE.Color(color) };
    this.group.add(this.lights.mesh);
  }
  private lay() {
    const ground = marketOf(this.shape), lists: THREE.Matrix4[][] = [[], [], []];
    let n = 0, left = 0;
    for (let i = 1; i < WAY.length; i++) {
      const [r0, u0] = WAY[i - 1]!, [r1, u1] = WAY[i]!, long = Math.hypot(r1 - r0, u1 - u0), dr = (r1 - r0) / long, du = (u1 - u0) / long;
      for (; left < long; left += APART) for (const side of [-1, 1]) {
        const seed = n++, off = side * BESIDE + (by(seed) - 0.5) * 0.14, on = left + (side > 0 ? APART * 0.42 : 0) + (by(seed + 50) - 0.5) * 0.12, { x, z } = fromMarket(r0 + dr * on - du * off, u0 + du * on + dr * off);
        // Here and there one is missing.
        if (by(seed + 90) < 0.07 || ground.room(x, z) < ROOM) continue;
        lists[seed % 3]!.push(new THREE.Matrix4().compose(new THREE.Vector3(x, heightAt(x, z) + 0.02, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(du, -dr) + 0.733 + (by(seed + 20) - 0.5) * 0.35), new THREE.Vector3().setScalar(0.92 + 0.16 * by(seed + 30))));
      }
      left -= long;
    }
    this.stones = lists.map((places, i) => { const batch = new Batch(paver(i + 1)); batch.place(places); this.group.add(batch.group); return batch; });
  }
  /** `ready`: whether the heights of the ground are there. `waits`: whether the light in the temple still waits for someone. */
  frame(now: number, me: { x: number; z: number } | undefined, ready: boolean, waits: boolean) {
    const at = me && onMarket(me.x, me.z), shows = !!at && ready && !MEND.done && Math.hypot(at.r, at.u) < SEEN;
    this.group.visible = shows;
    if (!shows) return;
    if (!this.stones) this.lay();
    if (waits) LIT.forEach(([r, u], i) => { const { x, z } = fromMarket(r, u); this.lights.put(i, x, heightAt(x, z) + 0.55 + 0.05 * Math.sin(now / 900 + i * 2), z, 0.36 + 0.03 * Math.sin(now / 700 + i), 0.95); });
    this.lights.done(waits ? LIT.length : 0);
  }
}
