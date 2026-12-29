// The silk that every patch is sewn with (rules/features/silk.ts): a loose strand of fine threads that floats and shines a little. Each of the four has its own color and looks more magical than the one before.
import type { Shape } from '../items';
import { put } from '../shapes';
import { soft, toward, tube, type Tones } from '../soft';
import { ball, bare, join, TAU } from './pieces';
import * as THREE from 'three';

/** `full`: how thick the strand is. `lit`: threads of light in it. `around`: bands of light that wind around it. `tips`: how far its ends turn into light. */
interface Silk { threads: number; full: number; tones: readonly [Tones, Tones, Tones]; light: Tones; lit: number; around: number; tips: number; stars: readonly Star[]; motes: number }
type Star = readonly [x: number, y: number, size: number];

/** One long, soft wave from below to the top. */
const WAY = new THREE.CatmullRomCurve3(([[-0.43, 0.27, 0], [-0.33, 0.14, 0.01], [-0.18, 0.12, 0.02], [0, 0.3, 0.03], [0.18, 0.48, 0.02], [0.33, 0.46, 0.01], [0.43, 0.33, 0]] as const).map(p => new THREE.Vector3(...p)), false, 'centripetal');
const TURNS = 0.9, THICK = 0.032, wide = (t: number) => 0.026 + 0.044 * Math.sin(Math.PI * t);
/** Small round lights around it. */
const MOTES: readonly Star[] = [[0.06, 0.13, 0.016], [-0.31, 0.55, 0.014], [0.31, 0.05, 0.014], [-0.02, 0.47, 0.013], [0.12, 0.6, 0.012], [-0.12, 0.0, 0.013]];

/** Threads along one way, which wind around each other and end in thin tips. */
function strand({ threads, full, tones, light, lit, around, tips, stars, motes }: Silk): Shape {
  const solid: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = [], bright = new THREE.Color(light[1]);
  /** start: where around the strand it begins. out: how far from its middle it lies, of the strand's width. */
  const thread = (start: number, turns: number, thick: number, out: number, from: number, to: number) => tube(Array.from({ length: 33 }, (_, k) => {
    const t = from + (to - from) * k / 32, p = WAY.getPoint(t), along = WAY.getTangent(t), a = (start + t * turns) * TAU, w = wide(t) * full * out;
    return [p.x - along.y * Math.cos(a) * w, p.y + along.x * Math.cos(a) * w, p.z + Math.sin(a) * w * 0.8] as const;
  }), t => 0.003 + thick * Math.min(1, 2.7 * Math.min(t, 1 - t)) ** 0.8, 52, 6);
  for (let i = 0; i < threads; i++) solid.push(soft(thread(i / threads, TURNS, THICK * full, 1, (i * 0.37 % 1) * 0.16, 1 - (i * 0.61 % 1) * 0.16), tones[i % 3]!, c => toward(c, bright, tips * Math.max(0, Math.abs(2 * c.l.y - 1) - 0.35) / 0.65)));
  for (let i = 0; i < lit; i++) glow.push(bare(soft(thread((i + 0.5) / lit, TURNS, 0.014, 1.5, 0.03, 0.97), light)));
  for (let i = 0; i < around; i++) glow.push(soft(thread(0.32 + i / around, 1.9, 0.0135, 1.72, 0.04, 0.96), light));
  for (const [x, y, size] of stars) glow.push(soft(star(size).translate(x, y, 0.06), light));
  for (const [x, y, size] of MOTES.slice(0, motes)) glow.push(bare(soft(put(ball(8, 6), [x, y, 0.05], [0, 0, 0], size), light)));
  return { solid: join(solid), ...(glow.length && { glow: join(glow) }) };
}
/** Four long points, seen from the front. */
const star = (size: number) => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? size * 0.34 : size; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return put(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false })); };

/** Each is a clear step up from the one before: a plain strand, one with light in it, one with light around it, and one that is wound in light from end to end. */
const SILK = {
  pale: { threads: 4, full: 0.8, tones: [[0xa9a0b8, 0xe4deea, 0xffffff], [0x9890ac, 0xd2cade, 0xf6f2fa], [0xb8aec8, 0xf2eef6, 0xffffff]], light: [0xc9b8f0, 0xf0e8ff, 0xffffff], lit: 0, around: 0, tips: 0, stars: [[-0.14, 0.4, 0.07]], motes: 0 },
  blue: { threads: 6, full: 0.92, tones: [[0x2f6ebc, 0x68b6f4, 0xc4eaff], [0x2a5ea6, 0x4c98e2, 0x9ad2fa], [0x4688cc, 0x98d6fb, 0xe2f6ff]], light: [0x5cc0f0, 0xc0f2ff, 0xffffff], lit: 2, around: 0, tips: 0.45, stars: [[-0.15, 0.42, 0.095], [0.17, 0.2, 0.08]], motes: 2 },
  violet: { threads: 7, full: 1, tones: [[0x643a9c, 0xae78e8, 0xe6caff], [0x543086, 0x9058d0, 0xd0acf6], [0x7c4cb4, 0xcc9cf8, 0xf4e4ff]], light: [0xe070d0, 0xffc0f2, 0xffffff], lit: 1, around: 1, tips: 0.7, stars: [[-0.18, 0.45, 0.105], [0.2, 0.16, 0.095], [-0.36, 0.4, 0.055]], motes: 3 },
  golden: { threads: 8, full: 1.1, tones: [[0xb06a14, 0xf6b832, 0xfff0a8], [0x94540e, 0xdc9420, 0xffd66e], [0xc88420, 0xffd45c, 0xfff8cc]], light: [0xf0a030, 0xfff2a8, 0xffffff], lit: 1, around: 2, tips: 0.9, stars: [[-0.17, 0.48, 0.125], [0.2, 0.12, 0.11], [-0.38, 0.41, 0.065], [0.4, 0.18, 0.065], [0.03, 0.62, 0.05]], motes: 6 },
} as const satisfies Record<string, Silk>;
export const paleSilk = () => strand(SILK.pale);
export const blueSilk = () => strand(SILK.blue);
export const violetSilk = () => strand(SILK.violet);
export const goldenSilk = () => strand(SILK.golden);
