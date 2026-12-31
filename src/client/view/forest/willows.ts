// Concept only, behind ?opt=veil (parasol, crooked, leaning): trees for the Mushroom Hollow with brown trunks and hanging purple leaves.
import * as THREE from 'three';
import { seeded } from '../../../rules/map';
import type { Scenery } from '../../../rules/map';
import { Builder, LEAF, type Blob } from './shapes';
import { growHollowWood, limb, type Limb } from './hollow-wood';

export let OPT = typeof location === 'undefined' ? '' : /[?&]opt=(\w+)/.exec(location.search)?.[1] ?? '';
export const isWillow = (s: Scenery) => s.kind === 'hollowtree' && !!KINDS[OPT] && (s.look ?? 0) >= FIRST && (s.look ?? 0) < 16;
export let SINGLE = false;
export const choose = (name: string, single: boolean) => { OPT = name; SINGLE = single; };
/** The looks that show the new trees in place of today's. */
export const FIRST = 12;

type Point = readonly [right: number, up: number, near: number];
/** A mop of hanging strands: its middle, how wide and how high its top is, how many locks, strands in each, and how far they hang. */
interface Mop { at: Point; wide: number; dome: number; locks: number; each: number; long: readonly [number, number] }
interface Kind {
  thick: number; root: number; trunk: readonly Point[]; boughs: readonly (readonly Point[])[]; mops: readonly Mop[];
  /** Strands that hang from the boughs themselves: how many locks on each tile, strands in each, how long. */
  from?: { locks: number; each: number; long: readonly [number, number] };
  /** Tufts of whole long leaves: rings from the lowest and darkest to the top. */
  tufts?: readonly { at: Point; rings: readonly { many: number; reach: number; long: number; wide: number; light: number; from?: number; lift?: number }[] }[];
  /** Rounded tops over which twigs with single leaves hang down, few enough to tell apart. */
  domes?: readonly { at: Point; wide: number; dome: number; strands: number; long: readonly [number, number]; light: number }[];
  /** Thin twigs that hang from the boughs, with single leaves on both sides. */
  strings?: { apart: number; long: readonly [number, number]; leaf: number; wide: number; step: number };
  tones: readonly (readonly number[])[]; leaf: number; high: number; /** How much shorter the strands in front of the trunk are. */ part: number;
}
export const KINDS: Record<string, Kind> = {
  veil: {
    thick: 0.5, root: 1.35, high: 1, leaf: 0.62, part: 0.36,
    trunk: [[0, -0.15, 0], [0.04, 0.5, 0], [-0.16, 1.3, 0], [-0.1, 2.1, 0], [0.12, 2.9, 0], [0.05, 4.2, 0]],
    boughs: [[[-0.1, 1.9, 0], [-0.7, 2.9, 0.1], [-1.75, 3.75, 0.2]], [[0.02, 2.2, 0], [0.8, 3.2, 0], [1.75, 3.9, 0]], [[0.1, 2.7, 0], [0.3, 3.3, 0.5], [0.3, 3.7, 1]]],
    mops: [{ at: [0.05, 4.6, -0.2], wide: 1.65, dome: 0.95, locks: 22, each: 9, long: [1.9, 2.9] }, { at: [-1.75, 3.9, 0.15], wide: 1.15, dome: 0.65, locks: 17, each: 8, long: [2, 2.9] }, { at: [1.8, 4.05, 0], wide: 1.2, dome: 0.7, locks: 17, each: 8, long: [2.1, 3] }, { at: [0.3, 3.8, 1.05], wide: 1, dome: 0.55, locks: 13, each: 7, long: [0.8, 1.5] }],
    tones: [[0xb79ae0, 0x9470c6, 0x7450a8, 0x573a88, 0x3d2869, 0x281a4c], [0xc29ade, 0x9f70c2, 0x7f50a4, 0x603a84, 0x452866, 0x2d1a4a]],
  },
  parasol: {
    thick: 0.33, root: 1.05, high: 1.02, leaf: 0.55, part: 0.8,
    trunk: [[0, -0.15, 0], [0.02, 0.5, 0], [0.22, 1.4, 0], [0.12, 2.5, 0], [-0.16, 3.6, 0], [-0.05, 4.7, 0], [0.05, 5.7, 0]],
    boughs: [[[-0.12, 3.9, 0], [-0.8, 4.9, 0.1], [-1.8, 5.35, 0.1]], [[-0.08, 4.1, 0], [0.7, 5, 0.1], [1.8, 5.4, 0.1]], [[-0.08, 4.3, 0], [0.4, 4.9, 0.7], [0.8, 5.2, 1.5]], [[-0.1, 4.2, 0], [-0.4, 4.8, 0.7], [-0.9, 5.2, 1.4]], [[0.15, 2.1, 0], [0.7, 2.85, 0.1], [1.35, 3.2, 0.15]]],
    mops: [{ at: [0.1, 6.05, 0], wide: 1.25, dome: 0.8, locks: 18, each: 8, long: [0.6, 1.3] }, { at: [-1.5, 5.35, 0], wide: 1.1, dome: 0.65, locks: 16, each: 8, long: [0.9, 1.9] }, { at: [1.55, 5.45, 0], wide: 1.12, dome: 0.65, locks: 16, each: 8, long: [0.9, 2] }, { at: [-0.6, 5, 1.15], wide: 1.02, dome: 0.55, locks: 14, each: 8, long: [0.6, 1.3] }, { at: [0.85, 5.05, 1.1], wide: 0.95, dome: 0.55, locks: 14, each: 8, long: [0.6, 1.4] }, { at: [1.4, 3.2, 0.15], wide: 0.72, dome: 0.42, locks: 11, each: 7, long: [0.5, 1] }],
    tones: [[0xd2b2e6, 0xb48fd4, 0x9470bc, 0x72529c, 0x523878, 0x362454], [0xd8b0dc, 0xbb8cc9, 0x9b6db0, 0x785092, 0x573770, 0x39234e]],
  },
  crooked: {
    thick: 0.36, root: 1.1, high: 1, leaf: 0.52, part: 0.85,
    trunk: [[0, -0.15, 0], [0.03, 0.55, 0], [0.32, 1.3, 0], [-0.24, 2.3, 0.05], [0.34, 3.3, 0], [-0.14, 4.2, 0], [0.16, 5.2, 0]],
    boughs: [[[0.28, 1.3, 0], [0.8, 1.75, 0.1], [1.45, 2.3, 0.2]], [[-0.2, 2.2, 0], [-0.8, 2.65, 0], [-1.45, 3.2, 0]], [[0.3, 3.2, 0], [0.8, 3.7, 0], [1.35, 4.15, -0.1]], [[-0.12, 4.1, 0], [-0.5, 4.5, 0.1], [-1, 4.85, 0.1]]],
    mops: [{ at: [1.5, 2.35, 0.2], wide: 0.86, dome: 0.5, locks: 14, each: 8, long: [0.55, 1.05] }, { at: [-1.5, 3.25, 0], wide: 1, dome: 0.55, locks: 16, each: 8, long: [0.7, 1.3] }, { at: [1.4, 4.2, -0.1], wide: 0.95, dome: 0.55, locks: 15, each: 8, long: [0.6, 1.2] }, { at: [-0.95, 4.95, 0.1], wide: 0.8, dome: 0.45, locks: 13, each: 8, long: [0.5, 1] }, { at: [0.2, 5.6, 0], wide: 0.95, dome: 0.6, locks: 15, each: 8, long: [0.45, 0.85] }],
    tones: [[0xd394cc, 0xb468b0, 0x924a96, 0x70337c, 0x522262, 0x361648], [0xca96d6, 0xa96cba, 0x874ea0, 0x673684, 0x4a2468, 0x30174b]],
  },
  leaning: {
    thick: 0.34, root: 1.1, high: 1, leaf: 0.5, part: 1,
    trunk: [[0, -0.15, 0], [-0.1, 0.5, 0], [-0.5, 1.4, 0], [-0.62, 2.5, 0], [-0.1, 3.6, 0], [0.9, 4.35, 0], [2, 4.5, 0], [2.7, 4.25, 0]],
    boughs: [[[-0.62, 2.3, 0], [-1, 3.2, 0.05], [-1.8, 3.9, 0.1], [-2.5, 3.9, 0.15]], [[-0.2, 3.4, 0], [-0.3, 4.3, 0], [-0.9, 5, -0.1], [-1.5, 5.1, -0.1]], [[0.3, 4, 0], [0.7, 4.8, 0], [1.3, 5.2, 0]], [[0.2, 3.85, 0], [0.8, 4, 0.6], [1.4, 3.95, 1.1]]],
    mops: [], from: { locks: 5.4, each: 7, long: [0.9, 2.6] },
    tones: [[0xcca2d6, 0xa97cba, 0x865c9c, 0x64427c, 0x462c5e, 0x2d1b42], [0xc49cdc, 0xa076c0, 0x7d57a2, 0x5d3e80, 0x412962, 0x2a1945]],
  },
  fountain: {
    thick: 0.37, root: 1.15, high: 1, leaf: 0.5, part: 1,
    trunk: [[0, -0.15, 0], [0.03, 0.55, 0], [0.26, 1.3, 0], [-0.2, 2.3, 0.05], [0.24, 3.3, 0], [-0.05, 4.3, 0], [0.1, 5.2, 0]],
    boughs: [[[0.22, 1.5, 0], [0.8, 2.2, 0.1], [1.55, 2.75, 0.2]], [[-0.2, 2.2, 0], [-0.9, 2.9, 0], [-1.65, 3.45, 0]], [[0.22, 3.2, 0], [0.9, 3.9, 0], [1.6, 4.45, -0.1]], [[-0.05, 4.1, 0], [-0.5, 4.6, 0], [-1.05, 4.95, 0.1]]],
    mops: [], tufts: ([[1.55, 2.8, 0.25, 0.88], [-1.6, 3.5, 0.05, 1], [1.6, 4.5, -0.1, 0.94], [-1.05, 5, 0.1, 0.8], [0.25, 5.75, 0, 1]] as const).map(([r, u, n, k]) => ({ at: [r, u, n] as Point, rings: [
      { many: 10, reach: 0.95 * k, long: 1.2 * k, wide: 0.5 * k, light: 0.24 }, { many: 8, reach: 0.78 * k, long: 0.78 * k, wide: 0.47 * k, light: 0.54 }, { many: 6, reach: 0.46 * k, long: 0.36 * k, wide: 0.4 * k, light: 0.84 }] })),
    tones: [[0xc9aeea, 0xa583d4, 0x8160b8, 0x5f4297, 0x432d74, 0x2c1c53], [0xd6a8dc, 0xb67dc4, 0x935aa8, 0x703e88, 0x502a68, 0x341a49]],
  },
  strings: {
    thick: 0.36, root: 1.15, high: 1, leaf: 0.5, part: 1,
    trunk: [[0, -0.15, 0], [-0.04, 0.5, 0], [-0.24, 1.4, 0], [-0.12, 2.5, 0], [0.14, 3.5, 0], [0.1, 4.4, 0]],
    boughs: [[[-0.14, 2.6, 0], [-0.7, 3.9, 0.1], [-1.6, 4.55, 0.15], [-2.5, 4.2, 0.2]], [[0.12, 3.2, 0], [0.7, 4.4, 0.05], [1.6, 4.9, 0.1], [2.5, 4.45, 0.1]], [[0.1, 4.1, 0], [-0.1, 5.1, 0], [-0.8, 5.7, 0], [-1.5, 5.5, 0]], [[0.1, 4.2, 0], [0.3, 5.2, 0], [0.8, 5.7, 0], [1.4, 5.55, 0]], [[0.08, 3, 0], [0.35, 3.7, 0.6], [0.7, 3.9, 1.3]]],
    mops: [], strings: { apart: 0.36, long: [1.2, 2.6], leaf: 0.56, wide: 0.24, step: 0.3 },
    tones: [[0xe6b4e4, 0xc583ce, 0x9c5ab0, 0x74408e, 0x532c6e, 0x361c4e], [0xcdb0ee, 0xab88da, 0x8765be, 0x65479c, 0x483179, 0x2f1e56]],
  },
  garlands: {
    thick: 0.5, root: 1.4, high: 1, leaf: 0.5, part: 1,
    trunk: [[0, -0.15, 0], [0.04, 0.5, 0], [-0.16, 1.3, 0], [-0.08, 2.2, 0], [0.12, 3.1, 0], [0.05, 4.3, 0]],
    boughs: [[[-0.1, 1.9, 0], [-0.7, 2.9, 0.1], [-1.5, 3.7, 0.2]], [[0.04, 2.2, 0], [0.8, 3.2, 0], [1.6, 3.9, 0]]],
    mops: [], domes: [{ at: [-1.55, 3.85, 0], wide: 0.95, dome: 0.6, strands: 15, long: [1.5, 2.2], light: 0.42 }, { at: [1.65, 4, -0.05], wide: 1, dome: 0.62, strands: 15, long: [1.5, 2.3], light: 0.42 }, { at: [0.05, 4.7, 0.1], wide: 1.4, dome: 0.85, strands: 21, long: [0.9, 1.7], light: 0.62 }],
    strings: { apart: 0, long: [0, 0], leaf: 0.56, wide: 0.25, step: 0.27 },
    tones: [[0xc9a6f0, 0xa57cd8, 0x7f57ba, 0x5c3b95, 0x412872, 0x291853], [0xc8a6ea, 0xa37cd0, 0x7e59b0, 0x5d3e8e, 0x42296b, 0x2a1a4c]],
  },
};
const shadeOf = (tones: readonly THREE.Color[], at: number) => { const k = Math.min(4.999, Math.max(0, at)), i = Math.floor(k); return tones[i]!.clone().lerp(tones[i + 1]!, k - i); };

export function growWillows(sun: THREE.Vector3, away: THREE.Vector3): { shapes: THREE.BufferGeometry[]; crowns: Blob[][] } {
  const kind = KINDS[OPT]!, UP = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(away, UP).normalize(), up = new THREE.Vector3().crossVectors(right, away).normalize(), near = new THREE.Vector3(-away.x, 0, -away.z).normalize(), crowns: Blob[][] = [];
  const shapes = Array.from({ length: 4 }, (_, look) => {
    const random = seeded(3300 + look), between = (a: number, b: number) => a + (b - a) * random(), side = look % 2 ? -1 : 1, high = kind.high * [1, 0.93, 1.06, 0.97][look]!, b = new Builder();
    const spot = ([r, u, n]: Point) => new THREE.Vector3(0, u < 0.6 ? u : 0.6 + (u - 0.6) * high, 0).addScaledVector(right, r * side).addScaledVector(near, n);
    /** The same, a little moved for each tree. */
    const loose = (p: Point, much = 0.12): Point => [p[0] + between(-much, much) * 1.4, p[1] + between(-much, much), p[2] + between(-much, much)];
    const tones = kind.tones[look % 2]!.map(c => new THREE.Color(c)), wideAt = (t: number) => kind.thick * (1 - 0.66 * t) * (1 + 0.05 * Math.sin(t * 34 + look));
    const main = new THREE.CatmullRomCurve3(kind.trunk.map(spot)), limbs: Limb[] = [limb(main, 28, t => wideAt(t) * (1.02 + 0.55 * Math.max(0, 1 - t * 7) ** 2) + 0.014 * Math.sin(t * 21 + look), 'trunk', 0.2)], start = between(0, 6.28);
    for (let i = 0; i < 6; i++) {
      const turn = start + i * 1.047 + between(-0.25, 0.25), x = Math.cos(turn), z = Math.sin(turn), l = kind.root * between(0.8, 1.2), bent = 0.24 * Math.sin(i * 2.3 + look), w = kind.thick;
      limbs.push(limb(new THREE.CatmullRomCurve3([main.getPointAt(0.085).add(new THREE.Vector3(x * 0.05, 0, z * 0.05)), new THREE.Vector3(x * w * 0.97, 0.22, z * w * 0.97), new THREE.Vector3(x * l * 0.68 - z * bent * 0.4, 0.07, z * l * 0.68 + x * bent * 0.4), new THREE.Vector3(x * l - z * bent, -0.13, z * l + x * bent)]), 9, t => (0.16 - 0.1 * t) * (0.6 + w * 1.3), 'root', 0.24));
    }
    const hangs = kind.boughs.map((points, i) => { const curve = new THREE.CatmullRomCurve3(points.map((p, k) => spot(k ? loose(p) : p))); limbs.push(limb(curve, 12, t => kind.thick * (0.5 - 0.36 * t), 'branch', 0.3)); return { curve, i }; });

    const cards: { at: THREE.Vector3; dir: readonly [number, number]; long: number; size: number; color: THREE.Color; far: number; tip: boolean }[] = [], crown: Blob[] = [];
    /** Leaves along a way through the air. light: 0 dark to 1 light, for this strand. */
    const strand = (path: readonly THREE.Vector3[], light: number, size: number, under = 0) => {
      const curve = new THREE.CatmullRomCurve3([...path]), all = curve.getLength(), step = size * 0.62, many = Math.max(2, Math.round(all / step));
      for (let k = 0; k < many; k++) {
        const t = k / many, at = curve.getPointAt(t), way = curve.getTangentAt(Math.min(1, t + 0.4 / many)), dx = way.dot(right), dy = way.dot(up), flat = Math.hypot(dx, dy);
        // Darkest where it goes over the edge, lighter again toward its end.
        const along = light - under * THREE.MathUtils.smoothstep(t, 0.18, 0.5) + 0.2 * Math.max(0, (t - 0.5) / 0.5) - 0.1 * Math.sin(Math.min(1, t * 1.7) * Math.PI) + between(-0.05, 0.05), tip = k === many - 1;
        cards.push({ at, dir: [dx / (flat || 1), dy / (flat || 1)], long: size * Math.max(0.55, flat) * (tip ? 1.12 : 1), size: size * between(0.92, 1.08), color: shadeOf(tones, (1 - along) * 5.6 - 0.4), far: at.dot(away), tip });
      }
    };
    const fall = (from: THREE.Vector3, long: number, out: THREE.Vector3): THREE.Vector3[] => {
      const end = Math.max(0.32, from.y - long), sway = between(-0.12, 0.12);
      return [0.33, 0.66, 1].map(t => new THREE.Vector3(from.x, from.y + (end - from.y) * t, from.z).addScaledVector(out, 0.1 * Math.sin(t * 2.6)).addScaledVector(right, sway * t * t));
    };
    kind.mops.forEach((mop, m) => {
      const middle = spot(m ? loose(mop.at, 0.14) : mop.at), wide = mop.wide * between(0.94, 1.06), first = random();
      crown.push([middle.x, middle.y + mop.dome * 0.3, middle.z, wide * 1.08]);
      for (let l = 0; l < mop.locks; l++) {
        const a0 = ((l * 0.61803 + first) % 1) * 6.283, reach = l % 3 === 2 ? between(0.55, 0.8) : between(0.86, 1.06), long0 = between(mop.long[0] * 0.62, mop.long[1] * 1.06), tint = between(-0.17, 0.17), slip = between(-0.22, 0.22);
        for (let i = 0; i < mop.each; i++) {
          const off = (i - (mop.each - 1) / 2) / mop.each, a = a0 + off * (1.05 / Math.max(0.7, wide)) + slip + between(-0.05, 0.05), out = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(near, Math.sin(a));
          const start0 = between(0.02, 0.5) * reach, rim = wide * reach * between(0.95, 1.04), front = Math.sin(a), dome = (q: number) => new THREE.Vector3(middle.x, middle.y + mop.dome * (1 - q * q), middle.z).addScaledVector(out, q * rim);
          let long = long0 * (1 - 1.1 * Math.abs(off)) * between(0.85, 1.05);
          const across = middle.dot(right) + Math.cos(a) * rim; if (front > 0 && Math.abs(across) < 0.62) long *= kind.part + (1 - kind.part) * (Math.abs(across) / 0.62) ** 2;
          const edge = dome(1), sunny = out.clone().multiplyScalar(0.8).setY(0.55).normalize().dot(sun), light = 0.58 + 0.3 * sunny + tint - 0.22 * Math.abs(off) * 2 * (off > 0 ? 1 : 0.35);
          strand([dome(start0), dome((start0 + 1) / 2), dome(0.86), edge, ...fall(edge, long, out)], light, kind.leaf * between(0.92, 1.08), front < -0.1 ? 0.4 : reach < 0.82 ? -0.04 : 0);
        }
      }
    });
    if (kind.from) for (const { curve } of [{ curve: main }, ...hangs]) {
      const own = curve === main, from0 = own ? 0.52 : 0.38, all = curve.getLength() * (1 - from0), many = Math.round(all * kind.from.locks);
      for (let l = 0; l <= many; l++) {
        const t = from0 + (1 - from0) * (l / many) ** 0.85, joint = curve.getPointAt(Math.min(1, t)), face = random() < 0.62 ? 1 : -1, long0 = between(kind.from.long[0], kind.from.long[1]) * (0.75 + 0.35 * t), tint = between(-0.15, 0.15);
        if (l % 3 === 0) crown.push([joint.x, joint.y - 0.5, joint.z, 0.62]);
        for (let i = 0; i < kind.from.each; i++) {
          const off = (i - (kind.from.each - 1) / 2) / kind.from.each, out = new THREE.Vector3().addScaledVector(right, off * 1.6 + between(-0.1, 0.1)).addScaledVector(near, face * between(0.4, 1)).normalize(), throwing = between(0.18, 0.42);
          const top = joint.clone().addScaledVector(right, off * 0.22), over = top.clone().addScaledVector(out, throwing * 0.55); over.y += 0.16; const edge = top.clone().addScaledVector(out, throwing);
          strand([top, over, edge, ...fall(edge, long0 * (1 - Math.abs(off)) * between(0.8, 1.05), out)], 0.62 + 0.18 * out.dot(sun) + tint + (face < 0 ? -0.24 : 0) + 0.05 * (joint.y - 4), kind.leaf * between(0.92, 1.08));
        }
      }
    }
    /** Whole leaves, each a strip along its own way: darker ones behind, and never two alike side by side. */
    const leaves: { points: THREE.Vector3[]; wide: number; color: THREE.Color; far: number; stamp: 'lance' | 'ribbon' | 'solid'; back: boolean }[] = [];
    const whole = (path: readonly THREE.Vector3[], wide: number, light: number, stamp: 'lance' | 'ribbon' | 'solid', parts = 9, color = shadeOf(tones, (1 - light) * 4.6), back = false) => { const points = new THREE.CatmullRomCurve3([...path]).getSpacedPoints(parts), mid = points[Math.floor(parts / 2)]!; leaves.push({ points, wide, color, far: mid.dot(away), stamp, back }); };
    for (const { at, rings } of kind.tufts ?? []) {
      const middle = spot(loose(at, 0.08)), first = random() * 6.283; crown.push([middle.x, middle.y - 0.2, middle.z, rings[0]!.reach * 1.1]);
      rings.forEach((ring, k) => { for (let i = 0; i < ring.many; i++) {
        const a = first + k * 0.37 + ((i + between(-0.16, 0.16)) / ring.many) * 6.283, out = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(near, Math.sin(a)), r = ring.reach * between(0.92, 1.08), long = ring.long * between(0.82, 1.14), from = ring.from ?? 0.08, base = middle.clone(); base.y += k * 0.09;
        const p = (q: number, y: number) => { const v = base.clone().addScaledVector(out, r * q); v.y = Math.max(0.35, v.y + y); return v; }, lift = 0.3 * ring.reach, sunny = out.clone().multiplyScalar(0.8).setY(0.5).normalize().dot(sun);
        whole([p(from, lift * 0.35), p(0.5, lift), p(0.88, lift * 0.3), p(1.04, -long * 0.42), p(1.0, -long)], ring.wide * between(0.92, 1.08), ring.light + 0.13 * sunny + (i % 2 ? 0.07 : -0.07) - (Math.sin(a) < -0.25 ? 0.16 : 0), 'lance', 9, undefined, Math.sin(a) < -0.2);
      } });
    }
    /** A twig with single leaves on both sides, from the first of its way to the last. */
    const garland = (way: readonly THREE.Vector3[], tint: number, c: number, bare = -1) => {
      const { leaf, wide, step } = kind.strings!, line = new THREE.CatmullRomCurve3([...way]), n = Math.max(3, Math.round(line.getLength() / step));
      for (let i = 0; i <= n; i++) {
        const t = Math.min(1, (i + 0.2) / (n + 0.2)), at = line.getPointAt(t), go = line.getTangentAt(t), end = i === n, side = end ? 0 : (i + c) % 2 ? 1 : -1, size = leaf * (1 - 0.3 * (i / n)) * between(0.92, 1.08);
        if (!end && t > bare) { const down = (k: number) => line.getPointAt(Math.min(1, (i + 0.2 + k) / (n + 0.2))).addScaledVector(away, 0.02); whole([down(0), down(0.5), down(1.05)], 0.036, 0, 'solid', 2, new THREE.Color(0x4a2d48)); }
        const gx = go.dot(right), gy = go.dot(up), l = Math.hypot(gx, gy) || 1, leafAt = (q: number, y: number) => at.clone().addScaledVector(right, (gx / l * y - gy / l * side * q) * size).addScaledVector(up, (gy / l * y + gx / l * side * q) * size);
        whole([at, leafAt(0.27, 0.2), leafAt(0.42, 0.58), leafAt(0.44, 0.98)], wide * (1 - 0.2 * (i / n)), tint + (side < 0 ? 0.09 : -0.07) + 0.16 * (i / n), 'lance', 5); leaves[leaves.length - 1]!.far -= 0.03;
      }
    };
    if (kind.strings?.apart) for (const [c, { curve }] of hangs.entries()) {
      const { apart, long } = kind.strings, many = Math.round(curve.getLength() * 0.7 / apart);
      for (let l = 0; l <= many; l++) {
        const top = curve.getPointAt(0.3 + 0.7 * l / many), face = l % 2 ? 1 : -1, hang = Math.min(top.y - 0.5, between(long[0], long[1])), out = face * 0.2, sway = between(-0.1, 0.1);
        if (l % 2 === 0) crown.push([top.x, top.y - hang * 0.4, top.z, 0.6]);
        garland([0, 0.1, 0.5, 1].map(t => { const v = top.clone().addScaledVector(near, out * Math.min(1, t * 6)).addScaledVector(right, sway * t * t * 2); v.y += t === 0 ? 0.08 : -hang * t; return v; }), (face > 0 ? 0.66 : 0.26) + between(-0.07, 0.07), c + l);
      }
    }
    for (const [d, dome] of (kind.domes ?? []).entries()) {
      const middle = spot(loose(dome.at, 0.08)), first = random() * 6.283; crown.push([middle.x, middle.y, middle.z, dome.wide * 1.1]);
      for (let i = 0; i < dome.strands; i++) {
        const a = first + (i + between(-0.12, 0.12)) / dome.strands * 6.283, front = Math.sin(a), out = new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(near, front), r = dome.wide * (i % 2 ? 0.76 : 1.04), across = middle.dot(right) + Math.cos(a) * r;
        const long = between(dome.long[0], dome.long[1]) * (front > 0 && Math.abs(across) < 0.55 ? 0.5 : 1), over = (q: number, y: number) => { const v = middle.clone().addScaledVector(out, r * q); v.y = Math.max(0.4, v.y + y); return v; };
        garland([over(0.06, dome.dome), over(0.5, dome.dome * 0.86), over(0.86, dome.dome * 0.3), over(1, -long * 0.4), over(1.03, -long)], dome.light + 0.16 * out.clone().setY(0.5).normalize().dot(sun) + (i % 2 ? 0.17 : -0.17) - (front < -0.15 ? 0.3 : 0), d + i, 0.3);
      }
    }
    const wood = growHollowWood(limbs, crown.map(([x, y, z, r]) => [new THREE.Vector3(x, y, z), r] as const));
    for (let i = 1; i < wood.color.length; i += 3) wood.color[i] = 2; // brown, see uBrown in paint.ts
    b.dusk(wood); crowns.push(crown);
    cards.sort((p, q) => p.far - q.far);
    for (const { at, dir: [dx, dy], long, size, color, tip } of cards) {
      const w = size / 2, corner = (x: number, y: number) => b.corner(at, LEAF, color, dx * long * y - dy * w * x, dy * long * y + dx * w * x, (x + 1) / 2, y * 0.992 + 0.004, 0, tip ? 'withytip' : 'withy');
      const a = corner(-1, 0), c = corner(1, 0), d = corner(1, 1), e = corner(-1, 1); b.index.push(a, c, d, a, d, e, a, d, c, a, e, d);
    }
    leaves.sort((p, q) => p.far - q.far);
    for (const { points, wide, color, stamp, back } of leaves) {
      const ways = points.map((p, i) => { const q = points[Math.min(points.length - 1, i + 1)]!.clone().sub(points[Math.max(0, i - 1)]!), x = q.dot(right), y = q.dot(up), l = Math.hypot(x, y) || 1; if (!back) return [x / l, y / l] as const; const m = Math.hypot(x / l * 0.4, Math.abs(y / l) + 0.5); return [x / l * 0.4 / m, -(Math.abs(y / l) + 0.5) / m] as const; });
      const at = points[Math.floor(points.length * 0.4)]!, rows = points.map((p, i) => { const off = p.clone().sub(at), ox = off.dot(right), oy = off.dot(up), [dx, dy] = ways[i]!, w = wide / 2, v = (i / (points.length - 1)) * 0.992 + 0.004; return [-1, 1].map(x => b.corner(at, LEAF, color, ox - dy * w * x, oy + dx * w * x, (x + 1) / 2, v, 0, stamp)) as [number, number]; });
      for (let i = 1; i < rows.length; i++) { const [a, c] = rows[i - 1]!, [e, d] = rows[i]!; b.index.push(a, c, d, a, d, e, a, d, c, a, e, d); }
    }
    return b.build();
  });
  return { shapes, crowns };
}

/** The staging: which trees stand where around ?at=, to the right and toward you, the same in every picture. today: with the looks they have now. */
const STAGE: readonly (readonly [right: number, near: number, size: number, look: number])[] = [[-4.3, 2.8, 1.12, 12], [5.6, -0.3, 1.05, 13], [9.4, 4.2, 1, 14], [-7.7, -3.6, 1.08, 15], [-0.4, -5.0, 1.1, 14]];
/** Today's trees among them. */
const BESIDE: readonly (readonly [number, number, number, number])[] = [[-9.2, 5.2, 1.05, 2], [8.8, -3.0, 1.1, 0], [-5.4, -6.0, 1.1, 4]];
export const staged = (scenery: (cx: number, cz: number) => Scenery[], chunk: number) => (cx0: number, cz0: number): Scenery[] => {
  const [x0, z0] = (/[?&]at=([\d.]+,[\d.]+)/.exec(location.search)?.[1] ?? '0,0').split(',').map(Number) as [number, number], c = Math.PI * 42 / 180, R = [Math.cos(c), -Math.sin(c)] as const, D = [Math.sin(c), Math.cos(c)] as const, alone = SINGLE;
  const put = (list: readonly (readonly [number, number, number, number])[], from: number) => list.map(([r, u, size, look], i): Scenery => ({ id: 880000 + from + i, kind: 'hollowtree', x: x0 + r * R[0] + u * D[0], z: z0 + r * R[1] + u * D[1], size, radius: 0.42 * size, look: OPT === 'today' && !alone ? [6, 3, 1, 7, 5][i] ?? look : look }));
  const mine = [...put(alone ? [[4, 3.2, 1.12, 12], [-3.9, 3, 1.1, 0]] : STAGE, 0), ...(alone ? [] : put(BESIDE, 20))].map((s, i) => (i >= (alone ? 2 : STAGE.length) ? { ...s, look: BESIDE[i - STAGE.length]![3] } : s));
  return !OPT ? scenery(cx0, cz0) : [...scenery(cx0, cz0).filter(s => {
    const dx = s.x - x0, dz = s.z - z0, r = dx * R[0] + dz * R[1], u = dx * D[0] + dz * D[1];
    if (s.kind === 'hollowtree' || s.kind === 'mushroom' && s.size > 1.5) { if (Math.abs(r) < 13 && u > -11 && u < 13) return false; }
    return !mine.some(t => Math.hypot(s.x - t.x, s.z - t.z) < 1.6 + s.radius);
  }).map(s => (s.kind === 'hollowtree' && (s.look ?? 0) >= FIRST && (s.look ?? 0) < 16 ? { ...s, look: s.look! - FIRST } : s)), ...mine.filter(s => Math.floor(s.x / chunk) === cx0 && Math.floor(s.z / chunk) === cz0)];
}
