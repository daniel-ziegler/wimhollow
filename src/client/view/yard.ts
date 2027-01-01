// What a yard is made of: low walls of rough stones with a little moss, the pillars where they meet, a gate, and a lantern of stones and wood.
import * as THREE from 'three';
import { CURVE, fromCircle, isAslant, roundOf, type Form } from '../../rules/wall-forms';
import { bare, join, put } from './shapes';
import { board, calm, petal, rings, soft, times, TONES, toward, tube, turned, veined, type Three, type Tones } from './soft';

/** The boulders by the water have these. */
const STONES: readonly Tones[] = [[0x7f7368, 0xb0a290, 0xd6c9b0], [0x8f8272, 0xc9bda6, 0xe6d9ba], [0x6f655e, 0x9a8f82, 0xc0b4a0]];
const MOSS = new THREE.Color(0x74b257);
/** From 0 to 1, always the same for the same numbers. */
const roll = (a: number, b: number) => { const k = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return k - Math.floor(k); };

/** One rough stone, with moss on top if `moss`. The larger `round` is, the less its corners stand out. */
function stone([x, y, z]: Three, [wide, tall, deep]: Three, seed: number, moss = false, round = 0.5): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 12, 8), at = g.getAttribute('position'), v = new THREE.Vector3(), flat = (n: number) => Math.sign(n) * Math.abs(n) ** round;
  g.deleteAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i);
    // Between a ball and a box, with dents.
    const a = Math.atan2(v.z, v.x), dent = 1 + 0.07 * Math.sin(a * 2 + seed * 5) + 0.05 * Math.sin(a * 3 - seed * 3 + v.y * 2);
    at.setXYZ(i, flat(v.x) * wide / 2 * dent, flat(v.y) * tall / 2 * (1 + 0.06 * Math.sin(v.x * 3 + seed)), flat(v.z) * deep / 2 * dent);
  }
  g.computeVertexNormals();
  const tone = 0.93 + 0.13 * roll(seed, 2), leans = (roll(seed, 3) - 0.5) * 0.16;
  return put(soft(g, STONES[Math.floor(roll(seed, 1) * STONES.length)]!, c => {
    times(c, tone * (0.9 + 0.1 * Math.min(1, (c.p.y / tall + 0.5) * 2)));
    if (moss && c.n.y > 0.55 && c.p.x * Math.sin(seed) > -wide * 0.12) toward(c, MOSS, 0.85);
  }), [x, y, z], [0, (roll(seed, 4) - 0.5) * 0.25, leans]);
}

/** The way along a wall of this form with turn 0: how long it is, a point on it with how far a piece there is turned, and how round it is. */
export function runOf(form: Form): { long: number; at(along: number): Three; bend: number } {
  if (form < CURVE) { const long = form ? Math.SQRT2 : 1, share = form ? Math.SQRT1_2 : 1; return { long, at: s => [(s - long / 2) * share, form ? (long / 2 - s) * share : 0, form ? Math.PI / 4 : 0], bend: 0 }; }
  const bend = roundOf(form);
  return { long: bend * Math.PI / 2, at: s => [...fromCircle(form, bend * Math.sin(s / bend), bend * Math.cos(s / bend)), s / bend - (isAslant(form) ? Math.PI / 4 : 0)], bend };
}

/** One piece of wall: a tile along x, or slanting or curved. Each `shape` lies differently. */
export function stoneWall(shape: number, form: Form = 0): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], { long, at } = runOf(form);
  if (form) {
    [[0.13, 0.29, 0.34], [0.39, 0.28, 0.3], [0.63, 0.24, 0.27]].forEach(([y, tall, deep], row) => {
      const count = Math.round(long * (row % 2 ? 2 : 3)), cuts = Array.from({ length: count + 1 }, (_, i) => (i === 0 ? 0 : i === count ? long : long / count * (i + (roll(shape + 1, row * 3 + i * 7) - 0.5) * 0.4)));
      for (let i = 1; i <= count; i++) {
        const wide = cuts[i]! - cuts[i - 1]!, seed = shape * 17 + row * 5 + i, [x, z, turn] = at((cuts[i]! + cuts[i - 1]!) / 2);
        parts.push(put(stone([0, y! + (roll(seed, 6) - 0.5) * 0.04, (roll(seed, 7) - 0.5) * 0.04], [wide + 0.04, tall!, deep!], seed, row === 2 && (shape + i) % 4 === 1), [x, 0, z], [0, turn, 0]));
      }
    });
    return join(parts);
  }
  [[0.13, 0.29, 0.34], [0.39, 0.28, 0.3], [0.63, 0.24, 0.27]].forEach(([y, tall, deep], row) => {
    const cuts = [-0.5, ...(row % 2 ? [0.5] : [0.36, 0.69]).map(cut => cut - 0.5 + (roll(shape + 1, row * 3 + cut * 7) - 0.5) * 0.2), 0.5];
    for (let i = 1; i < cuts.length; i++) {
      const from = cuts[i - 1]!, to = cuts[i]!, seed = shape * 17 + row * 5 + i;
      parts.push(stone([(from + to) / 2, y! + (roll(seed, 6) - 0.5) * 0.04, (roll(seed, 7) - 0.5) * 0.04], [to - from + 0.03, tall!, deep!], seed, row === 2 && (shape + i) % 4 === 1));
    }
  });
  return join(parts);
}
/** Where walls meet or end. */
export const pillar = () => join([stone([0, 0.16, 0], [0.42, 0.36, 0.42], 71), stone([0.01, 0.47, 0], [0.36, 0.32, 0.37], 72), stone([0, 0.75, 0], [0.4, 0.28, 0.4], 75, true)]);

/** A low gate of boards between two thin pillars. */
export function yardGate(open: boolean): THREE.BufferGeometry {
  const { frame, leaf, hinge, turns } = gateParts();
  return join([...frame, ...leaf.map(p => put(p, [hinge, 0, 0], [0, open ? turns : 0, 0]))]);
}
/** What stands still of it and what turns, as `doorParts` in house.ts. */
export function gateParts(): { frame: THREE.BufferGeometry[]; leaf: THREE.BufferGeometry[]; hinge: number; turns: number } {
  const wood = (shape: THREE.BufferGeometry, at: Three, tones: Tones = TONES.wood, tone = 1) => soft(put(shape, at), tones, c => times(c, tone));
  // From its hinge on, so that it swings there.
  const boards = [0, 1, 2, 3].map(i => wood(board(0.135, 0.6 + 0.05 * Math.sin(i * 1.9 + 0.8), 0.05), [0.085 + i * 0.15, 0.42, 0], TONES.wood, i % 2 ? 0.92 : 1.02));
  const bars = [wood(board(0.6, 0.075, 0.05), [0.31, 0.27, 0.045], TONES.bark), wood(board(0.6, 0.075, 0.05), [0.31, 0.58, 0.045], TONES.bark)];
  const leaf = join([...boards, ...bars, soft(put(new THREE.TorusGeometry(0.05, 0.014, 6, 14), [0.54, 0.44, 0.08]), TONES.iron)]);
  return { frame: [...[-1, 1].flatMap(s => [stone([s * 0.41, 0.15, 0], [0.23, 0.33, 0.36], 31 + s), stone([s * 0.415, 0.45, 0], [0.21, 0.32, 0.32], 35 + s), stone([s * 0.41, 0.76, 0], [0.25, 0.3, 0.36], 41 + s, s > 0)])], leaf: [leaf], hinge: -0.31, turns: -Math.PI * 0.46 };
}

/** A slice of a trunk: bark around it, and pale wood with rings on top. A little moss at the left if `moss`. */
function slice(at: Three, r: number, h: number, seed: number, turn: Three, moss = false): THREE.BufferGeometry {
  const pale = new THREE.Color(0xe6bd88), k = (a: number) => 1 + 0.04 * Math.sin(a * 3 + seed) + 0.025 * Math.sin(a * 8 + seed * 2);
  return put(soft(rings(18, 32, (t, a) => {
    const side = Math.max(0, Math.min(1, (t - 0.12) / 0.28)), out = t < 0.12 ? t / 0.12 : t < 0.4 ? 1 : (1 - t) / 0.6, wide = (out * r + (t > 0.12 && t < 0.4 ? 0.025 * Math.sin(side * Math.PI) : 0)) * k(a);
    return new THREE.Vector3(Math.sin(a) * wide, (side - 0.5) * h, Math.cos(a) * wide);
  }), TONES.bark, c => {
    const d = Math.hypot(c.p.x, c.p.z) / r, a = Math.atan2(c.p.x, c.p.z);
    if (c.p.y > h * 0.45 && d < 0.93) { toward(c, pale, 0.88); times(c, 0.95 + 0.06 * Math.sin(d * 26 + 0.5 * Math.sin(a * 2 + seed))); } else times(c, 0.93 + 0.09 * Math.sin(a * 11 + seed));
    if (moss) toward(c, MOSS, 0.85 * Math.max(0, Math.min(1, (d * 0.7 - 1.05 + 0.75 * Math.sin(a + 3.6) + 0.12 * Math.sin(a * 5)) * 6)) * (c.n.y > 0.4 ? 1 : 0.35));
  }), at, turn);
}
const GLASS: Tones = [0xe08a2c, 0xffb84e, 0xffd67c], FLAME: readonly Tones[] = [[0xffe9a0, 0xfff0b0, 0xfff6cc], [0xffffee, 0xffffff, 0xffffff]], HOT = new THREE.Color(0xfff2b8);
/** One tongue of the flame. It has no outline. */
const flame = (wide: number, tall: number, at: Three, tones: Tones) => bare(put(soft(rings(10, 12, (t, a) => {
  const r = wide * Math.sin(Math.PI * t ** 0.62) ** 0.85;
  return new THREE.Vector3(Math.cos(a) * r + 0.03 * Math.sin(t * 5) * t, tall * t, Math.sin(a) * r);
}), tones), at));
/** How far it is turned, so that its open front faces whoever looks at the game. */
const FRONT = 0.73;

/** The lantern: two flat stones, four short branches around a flame, and slices of a trunk with a sprout as its roof. Where it stands in the world its flame moves (view/world-fires.ts), so it has none of its own there. */
export function logLantern(burns = true): { solid: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const post = (x: number, z: number) => soft(tube([[x, 0.28, z], [x * 1.04 + 0.008, 0.565, z], [x, 0.85, z]], t => 0.036 - 0.004 * t, 6, 7), TONES.bark);
  const leaf = (long: number, at: Three, lean: number) => soft(put(petal({ long, wide: long * 0.56, thick: 0.015, bend: -0.5, cup: 0.18, tip: 1.7, sides: 8 }), at, [0.4, 0.2, lean]), TONES.leaf, veined);
  const base = [stone([0, 0.09, 0], [0.6, 0.22, 0.55], 12, false, 0.68), stone([0.01, 0.25, 0], [0.49, 0.15, 0.45], 3, false, 0.6)];
  const heart = put(soft(turned(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return [Math.sin(a) * 0.175, -Math.cos(a) * 0.175] as const; }), 12, 18), GLASS, c => toward(c, HOT, 0.95 * Math.max(0, c.n.y * 0.55 + c.n.z * 0.83) ** 2.2)), [0, 0.505, -0.03]);
  const front = (parts: THREE.BufferGeometry[]) => put(join(parts), [0, 0, 0], [0, FRONT, 0]);
  return {
    solid: calm(front([...base, post(-0.19, 0.12), post(0.19, 0.12), post(-0.17, -0.15), post(0.17, -0.15), slice([0, 0.88, 0], 0.3, 0.12, 2, [0.05, 0, 0.03], true), slice([0.02, 0.99, -0.03], 0.18, 0.12, 5, [0.02, 0, -0.05]),
      soft(tube([[0.03, 1.03, -0.05], [0.04, 1.12, -0.05], [0.09, 1.19, -0.05]], t => 0.017 - 0.007 * t, 5, 6), TONES.bark), leaf(0.15, [0.08, 1.17, -0.05], -0.8), leaf(0.13, [0.07, 1.16, -0.05], 0.6)])),
    glow: front([heart, ...(burns ? [flame(0.106, 0.36, [0, 0.33, 0.11], FLAME[0]!), flame(0.056, 0.19, [0, 0.34, 0.17], FLAME[1]!)] : [])]),
  };
}
