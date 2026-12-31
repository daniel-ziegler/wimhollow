// Things to pick up that have no file of their own: the branch, the thistle tuft, the glowcaps and the chest's key.
import * as THREE from 'three';
import { join, put } from './shapes';
import { blend, cut, mark, petal, rings, slice, soft, surface, times, TONES, toward, tube, turned, veined, type Three, type Tones } from './soft';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Each limb goes through these points, and gets thinner from its first width to its second. */
const LIMBS: readonly { points: readonly Three[]; from: number; to: number }[] = [
  { points: [[-0.56, -0.27, 0], [-0.3, -0.12, 0.02], [-0.06, -0.02, 0.03], [0.16, 0.16, 0.01], [0.33, 0.3, -0.02], [0.55, 0.4, -0.03]], from: 0.1, to: 0.05 },
  { points: [[-0.02, 0, 0.03], [0.02, 0.17, 0.05], [0, 0.32, 0.06], [0.07, 0.47, 0.05]], from: 0.066, to: 0.034 },
  { points: [[-0.22, -0.09, 0.03], [-0.13, -0.19, 0.09], [-0.05, -0.215, 0.13]], from: 0.056, to: 0.043 },
  { points: [[0.3, 0.27, 0], [0.41, 0.22, 0.06], [0.52, 0.235, 0.1]], from: 0.046, to: 0.028 },
];
/** A crooked branch with a clean cut at its thick end and a few leaves. */
export function branch(): THREE.BufferGeometry {
  const limbs = LIMBS.map(({ points, from, to }) => ({ path: new THREE.CatmullRomCurve3(points.map(p => V(...p))).getPoints(points.length * 2), from, to })), way = V(0, 0, 0), to = V(0, 0, 0);
  const whole = (p: THREE.Vector3) => {
    let all = 9;
    for (const limb of limbs) {
      let near = 9, along = 0;
      for (let i = 1; i < limb.path.length; i++) {
        const a = limb.path[i - 1]!, t = Math.min(1, Math.max(0, to.copy(p).sub(a).dot(way.copy(limb.path[i]!).sub(a)) / way.lengthSq())), far = to.addScaledVector(way, -t).length();
        if (far < near) { near = far; along = (i - 1 + t) / (limb.path.length - 1); }
      }
      all = blend(all, near - limb.from + (limb.from - limb.to) * along, 0.1);
    }
    return all + 0.008 * Math.sin(p.x * 17 + p.y * 9) * Math.sin(p.y * 21 - p.z * 13);
  };
  const end = V(-0.74, -0.36, 0.57).normalize(), middle = V(-0.525, -0.245, 0.005);
  middle.addScaledVector(end, 0.47 - middle.dot(end));
  const wood = soft(surface(p => cut(whole(p), end.dot(p) - 0.47, 0.012), [-0.7, -0.42, -0.16], [0.68, 0.56, 0.26], 0.03), TONES.bark, c => {
    // Long streaks along the bark.
    const along = c.p.x * 0.83 + c.p.y * 0.55, across = c.p.y * 0.83 - c.p.x * 0.55;
    times(c, 1 + 0.13 * Math.sin(across * 60 + c.p.z * 50 + 2 * Math.sin(along * 7)) * Math.sin(along * 9 + 1));
  });
  const face = soft(slice(whole, middle, end, 7, 16), [0xa9774f, 0xecc796, 0xf8deb0], c => { if (c.l.y > 0.95) times(c, 0.7, 0.62, 0.55); else if (Math.round(c.l.y * 7) % 2 === 1) times(c, 0.9, 0.84, 0.78); });
  const leaves = ([[[0.075, 0.47, 0.05], [0.25, 0.2, -0.55], 0.29], [[0.06, 0.45, 0.06], [0.3, -0.1, 0.75], 0.24], [[0.545, 0.395, -0.02], [0.3, 0.2, -1.25], 0.27], [[0.52, 0.235, 0.1], [0.35, 0, -1.75], 0.19]] as const)
    .map(([at, turn, long]) => soft(put(petal({ long, wide: long * 0.56, thick: 0.017, bend: -0.35, cup: 0.18, belly: 0.42, tip: 1.7, sides: 8 }), at, turn), TONES.leaf, veined));
  return put(join([wood, face, ...leaves]), [0, 0.21, 0], [0, 0, 0], 0.62);
}

const PETALS: Tones = [0x7656b0, 0xb08ade, 0xd2b2f0], SCALES: Tones = [0x357478, 0x6db9a2, 0x9ddabf];
/** A soft thistle head: a few broad petals on a plump bud. */
export function thistleTuft(): THREE.BufferGeometry {
  const bud = soft(rings(8, 14, (t, a) => { const e = t * Math.PI, w = Math.sin(e) * 0.235; return V(-Math.cos(a) * w, 0.29 - Math.cos(e) * 0.225, Math.sin(a) * w); }), TONES.teal);
  const scales = [0, 1, 2].flatMap(row => Array.from({ length: 8 }, (_, i) => {
    const e = -0.85 + row * 0.6;
    return soft(petal({ long: 0.2, wide: 0.2 * Math.max(0.72, Math.cos(e)), bend: 0.12, cup: -0.32, belly: 0.42, tip: 1.05, rows: 5 }).rotateX(-e * 0.95 - 0.1).translate(0, 0.275 + Math.sin(e) * 0.212, Math.cos(e) * 0.228).rotateY((i + (row % 2) / 2) / 8 * 6.2832), SCALES, c => times(c, 0.9 + 0.14 * c.l.y));
  }));
  const pink = new THREE.Color(0xe8b4e4), petals = ([[11, 1.08, 0.4, 0.165, 0, 0], [10, 0.74, 0.46, 0.155, 0.01, 0.35], [7, 0.38, 0.48, 0.14, 0.02, 0.7], [3, 0.12, 0.46, 0.12, 0.02, 0.9]] as const).flatMap(([n, lean, long, wide, lift, tone]) => Array.from({ length: n }, (_, i) =>
    soft(petal({ long: long * (0.97 + 0.07 * (i * 3 % 4) / 3), wide, thick: 0.024, bend: -0.4, cup: 0.3, belly: 0.6, tip: 1 }).translate(0, 0, 0.05).rotateX(lean).translate(0, 0.42 + lift, 0).rotateY((i + tone) / n * 6.2832 + 0.2), PETALS, c => {
      times(c, (0.84 + 0.18 * Math.min(1, c.l.y / 0.7)) * (1 + 0.1 * tone)); toward(c, pink, 0.3 * Math.max(0, c.l.y - 0.55) / 0.45);
    })));
  return put(join([bud, ...scales, ...petals, soft(tube([[0, 0.13, 0], [0, 0.06, 0], [-0.02, -0.04, 0], [-0.07, -0.13, 0.01]], () => 0.042, 5), TONES.teal)]), [0.02, 0.07, 0], [0.1, 0.1, -0.12], 0.56);
}

/** Up the inside of a cap, around its rim and over the top: how far out and how high at t, for a cap that is 1 wide. */
function capAt(t: number): [out: number, up: number] {
  if (t < 0.2) { const u = t / 0.2; return [0.9 * u, 0.05 - 0.07 * u - 0.1 * u * u]; }
  if (t < 0.4) { const u = (t - 0.2) / 0.2 * Math.PI; return [0.9 + 0.05 * Math.sin(u), -0.12 + (1 - Math.cos(u)) * 0.055 - 0.05 * Math.sin(u)]; }
  const u = (t - 0.4) / 0.6 * Math.PI / 2;
  return [0.9 * Math.max(0, Math.cos(u)) ** 0.72 + 0.05 * Math.sin(Math.min(Math.PI, u * 5)), -0.01 + 0.82 * Math.sin(u)];
}
/** One mushroom of a clump: where its foot is, how tall, how wide its cap, how it leans, the way to each spot from the middle of the cap and how wide that is, and how thick its stem is. */
type Cap = readonly [x: number, z: number, tall: number, wide: number, lean: number, turn: number, spots: readonly (readonly [number, number, number, number])[], thick?: number];
const BIG_SPOTS = [[0, 1, 0.25, 0.2], [-0.62, 0.62, 0.5, 0.17], [0.45, 0.62, 0.62, 0.22], [-0.15, 0.3, 0.95, 0.16], [0.92, 0.35, 0.2, 0.16], [-0.95, 0.25, 0.12, 0.12], [0.62, 0.14, 0.82, 0.1], [-0.68, 0.14, 0.8, 0.1], [0.6, 0.8, -0.4, 0.15], [-0.5, 0.8, -0.5, 0.14]] as const;
const FEW_SPOTS = [[0.1, 1, 0.3, 0.24], [-0.6, 0.5, 0.65, 0.2], [0.55, 0.45, 0.7, 0.23], [0, 0.14, 1, 0.14], [0.95, 0.5, 0, 0.17]] as const, SMALL_SPOTS = [[0, 1, 0.35, 0.25], [-0.6, 0.45, 0.7, 0.2], [0.5, 0.3, 0.85, 0.22], [-0.95, 0.5, 0, 0.17]] as const;
/** As people pick them up. */
const CLUMP: readonly Cap[] = [[-0.02, -0.06, 0.42, 0.37, 0.05, 0.1, BIG_SPOTS], [0.36, 0.14, 0.22, 0.2, -0.26, 0.16, FEW_SPOTS], [-0.36, 0.2, 0.15, 0.16, 0.3, 0.2, SMALL_SPOTS]];
/** As they grow: on long, thin stems, one above the other. */
export const TALL_CLUMP: readonly Cap[] = [[-0.03, -0.16, 1.32, 0.38, 0.06, 0, BIG_SPOTS, 0.6], [0.24, 0, 0.92, 0.27, -0.16, 0.06, FEW_SPOTS, 0.7], [-0.27, 0.04, 0.66, 0.29, 0.17, 0.08, FEW_SPOTS, 0.7], [0.1, 0.24, 0.36, 0.2, -0.12, 0.2, SMALL_SPOTS, 0.8], [-0.2, 0.36, 0.17, 0.13, 0.15, 0.2, SMALL_SPOTS, 0.9]];
/** Blue mushrooms with pale spots. The caps shine and the stems don't. */
export function glowcaps(clump = CLUMP) {
  const mint = new THREE.Color(0x9beff2), gill = new THREE.Color(0xc4f5e6), stems: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [];
  for (const [x, z, tall, wide, lean, turn, spots, thick = 1] of clump) {
    const pose = (g: THREE.BufferGeometry) => put(g, [x, 0, z], [turn, 0, lean]), sides = wide > 0.3 ? 28 : 18;
    caps.push(pose(put(soft(rings(18, sides, (t, a) => { const [out, up] = capAt(t); return V(-Math.cos(a) * out, up, Math.sin(a) * out); }, (t, a) => V(a, t, 0)), [0x3565ae, 0x72bdea, 0xa9e2f6], c => {
      if (c.l.y < 0.2) { toward(c, gill, 0.85); times(c, Math.round(c.l.x / 6.2832 * sides) % 2 ? 0.88 : 1); } else toward(c, mint, 0.6 * Math.max(0, Math.min(1, (0.3 - c.p.y) / 0.36)) ** 2);
    }), [0, tall, 0], [0, 0, 0], wide)));
    for (const [sx, sy, sz, r] of spots) {
      const way = V(sx, sy, sz).normalize(), across = V(-way.z, 0, way.x + 1e-4).normalize(), up = way.clone().cross(across);
      const onto = (d: THREE.Vector3) => {
        const steep = d.y / Math.hypot(d.x, d.z);
        let low = 0.42, high = 1;
        for (let i = 0; i < 14; i++) { const t = (low + high) / 2, [out, h] = capAt(t); if (h / Math.max(1e-6, out) < steep) low = t; else high = t; }
        const [out, h] = capAt(low), flat = Math.hypot(d.x, d.z) || 1;
        return V(d.x / flat * out, h, d.z / flat * out).multiplyScalar(1.012);
      };
      caps.push(pose(put(mark(onto(way), Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.2832; return onto(way.clone().addScaledVector(across, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize()); }), way, [0xcdeef2, 0xfffdf0, 0xffffff]), [0, tall, 0], [0, 0, 0], wide)));
    }
    stems.push(pose(soft(tube([[lean * 0.25, 0, 0], [lean * 0.08, tall * 0.35, 0], [0, tall * 0.7, 0], [0, tall + wide * 0.04, 0]], t => thick * wide * (0.27 - 0.1 * Math.min(1, t * 1.7) + 0.02 * t), 6, 12), [0xa39bbb, 0xebe0d6, 0xfff8e8], c => toward(c, mint, 0.4 * Math.max(0, c.l.y - 0.45)))));
  }
  return { solid: put(join(stems), [0, 0, 0], [0, 0, 0], 0.66), glow: put(join(caps), [0, 0, 0], [0, 0, 0], 0.66) };
}

/** Only the cap of a large one, around its middle, for the one that floats (features/glow-trail.ts). */
export const loneCap = () => glowcaps([[0, 0, -0.2, 0.6, 0, 0, BIG_SPOTS]]).glow;

/** A golden key whose handle has three rings, like a clover, around a red stone. */
export function chestKey(): THREE.BufferGeometry {
  const lobes = [0, 2.094, 4.189].map(a => [Math.sin(a) * 0.145, 0.3 + Math.cos(a) * 0.145] as const);
  const tooth = (p: THREE.Vector3, x: number, y: number, wide: number, tall: number) => { const a = Math.abs(p.x - x) - wide, b = Math.abs(p.y - y) - tall, c = Math.abs(p.z) - 0.022; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)) - 0.014; };
  const whole = (p: THREE.Vector3) => {
    let d = 9;
    for (const [x, y] of lobes) d = blend(d, Math.hypot(Math.hypot(p.x - x, p.y - y) - 0.115, p.z) - 0.046, 0.035);
    d = blend(d, Math.hypot(p.x, p.y - 0.3, p.z) - 0.075, 0.04);
    d = blend(d, Math.hypot(p.x, p.y - Math.min(0.13, Math.max(-0.58, p.y)), p.z) - 0.045, 0.05);
    for (const y of [0.085, 0.02]) d = blend(d, Math.hypot(Math.hypot(p.x, p.z) - 0.045, p.y - y) - 0.024, 0.02);
    return blend(blend(blend(d, tooth(p, 0.1, -0.5, 0.085, 0.034), 0.025), tooth(p, 0.085, -0.365, 0.065, 0.034), 0.025), tooth(p, 0.165, -0.462, 0.018, 0.045), 0.015);
  };
  const stone = turned([[0, -0.05], [0.05, -0.03], [0.066, 0], [0.05, 0.03], [0, 0.05]], 8, 12).rotateX(Math.PI / 2).translate(0, 0.3, 0.06);
  return put(join([soft(surface(whole, [-0.36, -0.68, -0.12], [0.36, 0.64, 0.12], 0.027), TONES.gold), soft(stone, TONES.coral)]), [0, 0.37, 0], [0, 0, 0], 0.5);
}
