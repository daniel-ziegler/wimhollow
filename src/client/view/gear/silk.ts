// The silk that every patch is sewn with (rules/features/silk.ts): a loose strand of fine threads that floats and shines a little. Each of the four has its own color, and the better ones hold more threads, some of pure light, and more stars.
import type { Shape } from '../items';
import { put } from '../shapes';
import { soft, tube, type Three, type Tones } from '../soft';
import { bare, join, TAU } from './pieces';
import * as THREE from 'three';

interface Silk { threads: number; tones: readonly [Tones, Tones, Tones]; /** The threads of light in it, and its stars. */ light: Tones; lit: number; stars: number }
/** The way a strand takes, how wide its threads lie apart along it, how often they wind around each other, and where its stars are. */
interface Way { points: readonly Three[]; wide: (t: number) => number; turns: number; thick: number; stars: readonly (readonly [x: number, y: number, z: number, size: number])[] }

/** Threads along one way, which wind around each other, come close together in the middle and part at the ends. */
function strand({ threads, tones, light, lit, stars }: Silk, way: Way): Shape {
  const curve = new THREE.CatmullRomCurve3(way.points.map(p => new THREE.Vector3(...p)), false, 'centripetal'), solid: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [];
  const thread = (i: number, all: number, thick: number, out: number, from: number, to: number) => tube(Array.from({ length: 25 }, (_, k) => {
    const t = from + (to - from) * k / 24, p = curve.getPoint(t), along = curve.getTangent(t), a = i / all * TAU + t * way.turns * TAU, w = way.wide(t) * out;
    return [p.x - along.y * Math.cos(a) * w, p.y + along.x * Math.cos(a) * w, p.z + Math.sin(a) * w * 0.7] as const;
  }), t => 0.003 + thick * Math.min(1, 2.7 * Math.min(t, 1 - t)) ** 0.8, 52, 6);
  for (let i = 0; i < threads; i++) solid.push(soft(thread(i, threads, way.thick, 1, (i * 0.37 % 1) * 0.16, 1 - (i * 0.61 % 1) * 0.16), tones[i % 3]!));
  for (let i = 0; i < lit; i++) glow.push(bare(soft(thread(i + 0.5, lit, way.thick * 0.42, 1.5, 0.03, 0.97), light)));
  for (const [x, y, z, size] of way.stars.slice(0, stars)) glow.push(soft(star(size).translate(x, y, z), light));
  return { solid: join(solid), glow: join(glow) };
}
/** Four long points, seen from the front. */
const star = (size: number) => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? size * 0.34 : size; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return put(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false })); };

/** One long wave from below to the top. */
const WAVE: Way = { points: [[-0.4, 0.33, 0], [-0.34, 0.14, 0.01], [-0.2, 0.05, 0.02], [-0.06, 0.14, 0.03], [0, 0.3, 0.03], [0.07, 0.47, 0.02], [0.21, 0.55, 0.01], [0.34, 0.46, 0], [0.4, 0.27, 0]], wide: t => 0.028 + 0.044 * Math.sin(Math.PI * t), turns: 0.9, thick: 0.032, stars: [[-0.14, 0.4, 0.05, 0.1], [0.19, 0.17, 0.05, 0.085], [-0.29, 0.5, 0.05, 0.055], [0.32, 0.05, 0.05, 0.055]] };
/** One open loop in a line that goes on, from below to the top. */
const LOOP: Way = { points: [[-0.46, 0.1, -0.05], [-0.3, 0.03, -0.05], [-0.1, 0.06, -0.05], [0.1, 0.16, -0.04], [0.19, 0.35, 0], [0.06, 0.5, 0.03], [-0.11, 0.43, 0.06], [-0.1, 0.24, 0.09], [0.1, 0.13, 0.08], [0.3, 0.17, 0.05], [0.43, 0.32, 0.03], [0.47, 0.5, 0.02]], wide: t => 0.024 + 0.024 * Math.sin(Math.PI * t), turns: 1.6, thick: 0.024, stars: [[0.04, 0.33, 0.0, 0.085], [-0.28, 0.27, 0.05, 0.08], [0.3, 0.55, 0.05, 0.06], [-0.24, 0.54, 0.05, 0.05]] };
/** It rolls up around a light, with a long tail behind it. */
const SWIRL: Way = { points: [[0.12, 0.25, 0.03], [0.19, 0.3, 0.04], [0.14, 0.4, 0.04], [0, 0.39, 0.03], [-0.03, 0.22, 0.02], [0.1, 0.09, 0], [0.29, 0.15, 0], [0.34, 0.36, 0], [0.18, 0.54, -0.01], [-0.06, 0.53, -0.02], [-0.21, 0.34, -0.02], [-0.3, 0.14, -0.02], [-0.44, 0.05, -0.02]], wide: t => 0.014 + 0.045 * t, turns: 1.4, thick: 0.023, stars: [[0.09, 0.28, 0.06, 0.075], [-0.34, 0.42, 0.05, 0.085], [-0.13, 0.13, 0.05, 0.06], [-0.24, 0.57, 0.05, 0.05]] };
export const WAYS = { wave: WAVE, loop: LOOP, swirl: SWIRL };

export const SILK = {
  pale: { threads: 5, tones: [[0xa9a0b8, 0xe4deea, 0xffffff], [0x9890ac, 0xd2cade, 0xf6f2fa], [0xb8aec8, 0xf2eef6, 0xffffff]], light: [0xc9b8f0, 0xf0e8ff, 0xffffff], lit: 0, stars: 1 },
  blue: { threads: 6, tones: [[0x2f6ebc, 0x68b6f4, 0xc4eaff], [0x2a5ea6, 0x4c98e2, 0x9ad2fa], [0x4688cc, 0x98d6fb, 0xe2f6ff]], light: [0x5cc0f0, 0xc0f2ff, 0xffffff], lit: 1, stars: 2 },
  violet: { threads: 7, tones: [[0x643a9c, 0xae78e8, 0xe6caff], [0x543086, 0x9058d0, 0xd0acf6], [0x7c4cb4, 0xcc9cf8, 0xf4e4ff]], light: [0xe070d0, 0xffc0f2, 0xffffff], lit: 2, stars: 3 },
  golden: { threads: 8, tones: [[0xb06a14, 0xf6b832, 0xfff0a8], [0x94540e, 0xdc9420, 0xffd66e], [0xc88420, 0xffd45c, 0xfff8cc]], light: [0xf0a030, 0xfff2a8, 0xffffff], lit: 3, stars: 4 },
} as const satisfies Record<string, Silk>;
export const silkOf = (kind: keyof typeof SILK, way: keyof typeof WAYS) => strand(SILK[kind], WAYS[way]);
export const paleSilk = () => silkOf('pale', 'wave');
export const blueSilk = () => silkOf('blue', 'wave');
export const violetSilk = () => silkOf('violet', 'wave');
export const goldenSilk = () => silkOf('golden', 'wave');
