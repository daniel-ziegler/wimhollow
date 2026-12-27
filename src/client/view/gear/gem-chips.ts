// The small pieces of rare gems and minerals that rocks hold now and then: a chip for a rare one, and a long sliver for an extremely rare one.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import type { ItemId } from '../../../rules/items';
import { seeded } from '../../../rules/map';
import { join, put } from '../shapes';
import { faceted, soft, toward, type Corner, type Tones } from '../soft';

interface Look { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }
const NIGHT: Tones = [0x2b2f5c, 0x4d5596, 0x8d9ad6], SKY: Tones = [0x6fb8f2, 0xa9dcff, 0xf0fbff], WHITE: Tones = [0xdfeaff, 0xffffff, 0xffffff];
/** A broken piece with flat sides: points around a line that leans, drawn in towards both ends. Each seed breaks differently. */
function piece(seed: number, tall: number, wide: number, deep: number, low: number, high: number) {
  const random = seeded(seed), points: THREE.Vector3[] = [new THREE.Vector3(-0.02, 0.02, 0), new THREE.Vector3(0.05 * tall / 0.4, 0.02 + tall, 0)];
  for (const [t, r] of [[0.14, low], [0.42, 1], [0.72, high]] as const) for (let i = 0; i < 5; i++) { const a = (i + random() * 0.55 + t) / 5 * Math.PI * 2, k = r * (0.82 + random() * 0.3); points.push(new THREE.Vector3(Math.sin(a) * wide * k + 0.05 * (t - 0.4), 0.02 + tall * (t + (random() - 0.5) * 0.12), Math.cos(a) * deep * k)); }
  return new ConvexGeometry(points);
}
/** Gives every flat side one of these colors, or a share of the way there. */
const sides = (colors: readonly number[], share: number) => { const list = colors.map(c => new THREE.Color(c)); return (c: Corner) => toward(c, list[Math.floor(Math.abs(Math.sin(c.n.x * 31.7 + c.n.y * 17.3 + c.n.z * 47.1) * 997)) % list.length]!, share); };
/** Another color that comes in from below to above these heights. */
const rising = (color: number, from: number, to: number) => { const other = new THREE.Color(color); return (c: Corner) => toward(c, other, THREE.MathUtils.smoothstep(c.p.y, from, to)); };
/** Small bright flecks on its front. */
const flecks = (at: readonly (readonly [number, number, number, number])[], tones: Tones) => at.map(([x, y, z, size], i) => soft(put(new THREE.OctahedronGeometry(size), [x, y, z], [0, 0, i]), tones));
function star(points: number, wide: number, narrow: number, deep: number) {
  const s = new THREE.Shape(); for (let i = 0; i < points * 2; i++) { const a = i / points * Math.PI, r = i % 2 ? narrow : wide; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false });
}
export const GEM_CHIPS = {
  blue_amber: () => ({ glow: soft(faceted(piece(4, 0.33, 0.17, 0.11, 0.85, 0.75)), [0x2f7fd0, 0x5cb8f5, 0xd4f4ff], rising(0xf5a63c, 0.2, 0.02)) }),
  sunstone: () => ({ glow: join([soft(faceted(piece(11, 0.5, 0.115, 0.085, 0.6, 0.62)), [0xe0561f, 0xff9a3c, 0xffe2a0], rising(0xffd76a, 0.22, 0.5)), ...flecks([[0.03, 0.2, 0.095, 0.016], [-0.035, 0.27, 0.09, 0.012], [0.035, 0.34, 0.075, 0.014]], [0xfff0b0, 0xfffbe0, 0xffffff])]) }),
  star_iron: () => ({
    solid: soft(faceted(piece(23, 0.32, 0.2, 0.15, 0.95, 0.8)), NIGHT, sides([0x4d5596, 0x6a76b8, 0x3b4180, 0x8d9ad6], 0.45)),
    glow: join(flecks([[0.06, 0.2, 0.15, 0.022], [-0.08, 0.15, 0.145, 0.017], [-0.01, 0.27, 0.115, 0.015], [0.11, 0.12, 0.12, 0.013]], SKY)),
  }),
  black_opal: () => ({ glow: soft(faceted(piece(31, 0.5, 0.125, 0.09, 0.62, 0.66)), [0x1c1a44, 0x2c2a66, 0x5c6cc0], sides([0x1f1d4a, 0x18b8a6, 0x2a2760, 0xf0549a, 0x3d7df0, 0xffa03c, 0x57d46a], 0.8)) }),
  moonstone: () => ({ glow: soft(faceted(piece(42, 0.31, 0.17, 0.12, 0.88, 0.72)), [0xa9b4e4, 0xe6eaff, 0xffffff], rising(0x9cc4ff, 0.14, 0.34)) }),
  star_sapphire: () => ({ glow: join([soft(faceted(piece(57, 0.5, 0.125, 0.095, 0.62, 0.64)), [0x1f3aa8, 0x3f6bea, 0x9cc4ff], sides([0x2a4cc8, 0x5a8cff, 0x3558d8], 0.5)), soft(put(star(6, 0.085, 0.011, 0.004), [0, 0.25, 0.12]), WHITE)]) }),
} satisfies { readonly [I in ItemId]?: () => Look };
