// Draws the power shard of the Tollstorm: the light that is left of it runs together into a splinter of blue crystal with lightning in it, which floats until Wim takes it in. When is in client/shard.ts, and what Wim does in ui/features/shard.ts.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { between as smooth } from '../../../rules/numbers';
import { companionOf } from '../../companion';
import type { Game } from '../../game';
import { FORMS, HIGH, shardOf, TAKES } from '../../shard';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { LOOK_FROM } from '../ruin/picture';
import { bare, join, put } from '../shapes';
import type { Lamp } from '../sky';
import { faceted, soft, toward, tube, type Three, type Tones } from '../soft';
import { Lights } from './goals';

/** The blue of spirit magic, as in the waystones, and the light of the Tollstorm's cracks. */
const BLUE: Tones = [0x2f74d0, 0x6db4f7, 0xe4f6ff], GLOW: Tones = [0xffd75e, 0xffe27a, 0xfff6cf], PALE = new THREE.Color(0xe4f6ff);
const V = (p: Three) => new THREE.Vector3(...p);
/** A long splinter with uneven sides: a point above and below, and two rings of corners. */
function splinter(wide: number, up: number, down: number, seed: number) {
  const r = (i: number) => 0.72 + 0.5 * Math.abs(Math.sin(i * 12.9 + seed * 7.7)), points: Three[] = [[wide * 0.3, up, 0], [-wide * 0.15, -down, wide * 0.1]];
  for (const [y, k] of [[up * 0.42, 1], [-down * 0.38, 0.82]] as const) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + seed + y; points.push([Math.cos(a) * wide * r(i + y * 9) * k, y + 0.07 * Math.sin(i * 3 + seed), Math.sin(a) * wide * r(i + y * 9) * k]); }
  return soft(faceted(new ConvexGeometry(points.map(V))), BLUE, c => { if (c.n.y > 0.1) toward(c, PALE, 0.35); });
}
const crystal = () => join([splinter(0.27, 0.72, 0.6, 1), put(splinter(0.14, 0.34, 0.3, 2.4), [0.24, -0.16, 0.08], [0, 0, -0.5]), put(splinter(0.11, 0.26, 0.24, 4), [-0.22, 0.02, 0.1], [0.2, 0, 0.55])]);
/** A bolt that runs down its front, a little out of it. */
const bolt = () => join([[[0.08, 0.5, 0.17], [-0.07, 0.24, 0.27], [0.09, 0.1, 0.31], [-0.06, -0.12, 0.31], [0.05, -0.3, 0.22]], [[0.08, 0.5, -0.17], [-0.09, 0.2, -0.27], [0.08, 0.02, -0.31], [-0.04, -0.28, -0.22]]].map(points => bare(soft(tube(points as unknown as Three[], t => 0.028 * Math.sin(Math.PI * (0.1 + 0.85 * t)) ** 0.6, 26, 6), GLOW))));
const chip = () => splinter(0.07, 0.17, 0.14, 3);

/** How many lights run together, how many run into Wim, and how many fly off him when he has it all. */
const COMES = 44, GOES = 46, FLIES = 18;
const own = (i: number, k: number) => { const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return n - Math.floor(n); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Everything is at its real height. */
export function shardScene(game: Game) {
  const group = new THREE.Group(), lights = new Lights(), behind = new Lights(), lamps: Lamp[] = [];
  group.add(behind.mesh, lights.mesh); lights.mesh.renderOrder = 8;
  let whole: { crystal: Batch; bolt: Batch; chip: Batch } | null = null;
  const matrix = (x: number, y: number, z: number, turn: number, size: number, lean = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, turn, 0, 'YXZ')), new THREE.Vector3().setScalar(size));
  return {
    group, lamps,
    frame(now: number) {
      const shard = shardOf(game); lamps.length = 0;
      group.visible = shard !== null;
      if (!shard) return;
      if (!whole) { whole = { crystal: new Batch(crystal(), false), bolt: new Batch(bolt(), true), chip: new Batch(chip(), false) }; group.add(whole.crystal.group, whole.bolt.group, whole.chip.group); }
      const floor = heightAt(shard.x, shard.z), age = now - shard.fell, takes = shard.takes ?? 0, wim = companionOf(game).at, wimUp = heightAt(game.position.x, game.position.z) + wim.y;
      const grown = smooth(FORMS.from + 700, FORMS.to, age), left = 1 - smooth(TAKES.up + 300, TAKES.all - 100, takes), size = grown * (0.25 + 0.75 * left) * (left > 0.01 ? 1 : 0), trembles = takes > TAKES.up ? 0.035 * Math.sin(now * 0.06) : 0;
      const x = shard.x + trembles, y = floor + HIGH + 0.09 * Math.sin(now * 0.0021), { z } = shard, turn = now * 0.0007 + smooth(TAKES.up, TAKES.all, takes) * 7;
      const solid = size > 0.02 ? [matrix(x, y, z, turn, size * 1.5, 0.12)] : [];
      whole.crystal.place(solid); whole.bolt.place(Math.sin(now * 0.017) + Math.sin(now * 0.0061) > -1.1 ? solid : []);
      whole.chip.place(solid.length ? [0, 1, 2].map(i => { const a = now * 0.0011 + i * 2.1, r = 0.78 * (0.3 + 0.7 * left); return matrix(x + Math.cos(a) * r, y - 0.1 + 0.22 * Math.sin(a * 1.7 + i), z + Math.sin(a) * r, a * 2, size * (0.8 + 0.25 * i), 0.5); }) : []);
      // Its glow lies behind it.
      const glows = size * (0.9 + 0.1 * Math.sin(now * 0.005));
      behind.put(0, x - LOOK_FROM.x * 0.8, y - LOOK_FROM.y * 0.8, z - LOOK_FROM.z * 0.8, 1.6 * glows, 0.9 * glows); behind.done(glows > 0.02 ? 1 : 0);
      let n = 0;
      for (let i = 0; i < COMES; i++) {
        const t = (age - FORMS.from + 500 - own(i, 1) * 1500) / 1100;
        if (t <= 0 || t >= 1) continue;
        const a = own(i, 2) * 6.283 + t * 3.5, r = (0.5 + own(i, 3) * 1.5) * (1 - t * t), from = 0.3 + own(i, 4) * 1.7;
        lights.put(n++, shard.x + Math.cos(a) * r, floor + mix(from, HIGH, t * t) + 0.5 * Math.sin(t * Math.PI), shard.z + Math.sin(a) * r, 0.1 + 0.1 * own(i, 5), Math.min(1, t * 6));
      }
      if (shard.takes !== null) {
        for (let i = 0; i < GOES; i++) {
          const t = (takes - TAKES.up - own(i, 6) * (TAKES.all - TAKES.up - 700)) / 700;
          if (t <= 0 || t >= 1) continue;
          const a = own(i, 7) * 6.283 + t * 5, r = 0.55 * Math.sin(Math.PI * (0.15 + 0.85 * t));
          lights.put(n++, mix(x, wim.x, t) + Math.cos(a) * r, mix(y + (own(i, 8) - 0.5) * 0.9, wimUp, t) + 0.3 * Math.sin(a), mix(z, wim.z, t) + Math.sin(a) * r, 0.17 * (1 - 0.4 * t), Math.min(1, t * 6));
        }
        const off = (takes - TAKES.all) / 900;
        if (off > 0 && off < 1) for (let i = 0; i < FLIES; i++) { const a = i / FLIES * 6.283, r = 1.7 * (1 - (1 - off) ** 3) * (0.75 + 0.5 * own(i, 9)); lights.put(n++, wim.x + Math.cos(a) * r, wimUp + 0.5 * Math.sin(a * 2) * off, wim.z + Math.sin(a) * r, 0.16 * (1 - off * 0.5), 1 - off); }
        // A few of them stay around him.
        if (takes > TAKES.all) for (let i = 0; i < 4; i++) { const a = now * 0.0032 + i * 1.571; lights.put(n++, wim.x + Math.cos(a) * 0.5, wimUp + 0.12 * Math.sin(a * 2 + i), wim.z + Math.sin(a) * 0.5, 0.11, smooth(TAKES.all, TAKES.all + 500, takes)); }
      }
      lights.done(n);
      if (glows > 0.02) lamps.push({ x: shard.x, y, z: shard.z, wide: 3.4 * glows, color: [0.35 * glows, 0.75 * glows, 1.15 * glows] });
    },
  };
}
