// The waystones: two bent old stones on a round foot, which hold a gem between them. It shines in gold for whoever has been there or fights the boss beside it, and is gray for everyone else.
import * as THREE from 'three';
import { noise } from '../../../rules/forest';
import { clamp } from '../../../rules/numbers';
import { bare, join, put } from '../shapes';
import { petal, rings, soft, toward, turned, type Tones } from '../soft';
import type { FeatureView } from './scene';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** The colors of the old people's stones, warmer than rocks and than the stones that warn. */
const STONE: Tones = [0x7d748f, 0xb7aaa4, 0xe6d9ba], MOSS = new THREE.Color(0x6f9a4e), GOLD: Tones = [0xb8743c, 0xf2b63d, 0xfff3c0], GRAY: Tones = [0x5a547a, 0x8a8398, 0xb4adb8], LEAF: Tones = [0x2f7446, 0x4a9a54, 0x7cba62];
/** It faces the camera. */
const FACES = 0.733;

/** One of the two stones, from its foot up and around the gem. side: -1 or 1. The right one has lost its tip. */
function horn(side: number) {
  const tall = side > 0 ? 1.5 : 1.78, own = (a: number, b: number) => noise(a * 3 + 40 + side * 9, b * 3 + 20, 961) - 0.5;
  return soft(rings(30, 28, (t, a) => {
    const bend = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)), out = side * (0.2 + 0.4 * bend), end = side > 0 ? (t > 0.985 ? 0 : 1) : Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.8) / 0.2) ** 2.2));
    const thick = (0.27 - 0.13 * t) * end * (1 + 0.24 * own(Math.cos(a) + t * 2, Math.sin(a) + t * 3)), square = 1 / (Math.abs(Math.cos(a)) ** 3 + Math.abs(Math.sin(a)) ** 3) ** (1 / 3);
    return V(out - Math.cos(a) * thick * square, 0.1 + t * (tall - 0.1) + (side > 0 ? t * t * 0.1 * Math.cos(a) : 0), Math.sin(a) * thick * square * 1.15);
  }), STONE, c => {
    const green = clamp(1.4 * (0.42 - c.p.y) + 1.2 * (c.n.y - 0.5) + 1.5 * own(c.p.x * 2, c.p.y * 2 + c.p.z));
    if (green > 0.25) toward(c, MOSS, Math.min(0.8, green * 1.2));
    // Three rings cut into each stone.
    else if ([0.62, 0.8, 0.98].some(y => Math.abs(c.p.y - y) < 0.028)) toward(c, new THREE.Color(0x5a547a), 0.55);
  });
}
const foot = () => soft(turned([[0, 0.24], [0.5, 0.24], [0.6, 0.19], [0.62, 0.02], [0.66, -0.06]].reverse() as [number, number][], 16, 26), STONE, c => { const green = clamp(1.6 * (noise(c.p.x * 4 + 30, c.p.z * 4 + 30, 963) - 0.42)); if (green > 0.2) toward(c, MOSS, Math.min(0.8, green * 1.4)); });
const tufts = () => [[-0.72, 0.3, -0.5], [0.7, 0.36, 0.5], [0.12, 0.72, 0.1], [-0.4, 0.62, -0.2]].map(([x, z, lean], i) => soft(petal({ long: 0.26 + 0.05 * (i % 2), wide: 0.08, thick: 0.012 }).rotateZ(-lean!).translate(x!, 0, z!), LEAF));
/** Eight flat sides. Out of the light it lies in the cup, and in it it floats. */
function gem(lit: boolean) {
  const shape = new THREE.OctahedronGeometry(0.2).scale(1, 1.6, 1).rotateY(0.5);
  return put(soft(shape, lit ? GOLD : GRAY, c => { if (lit && c.n.y > 0) toward(c, new THREE.Color(0xfff3c0), 0.35); }), [0, lit ? 1.12 : 0.52, 0.02], lit ? [0, 0, 0] : [0.25, 0, 0.5]);
}
const standing = (parts: THREE.BufferGeometry[]) => join(parts.map(s => put(s, [0, 0, 0], [0, FACES, 0])));

export const waystones = {
  shapes: {
    waystone: {
      look: ({ lit }) => (lit ? 'lit' : 'dark'),
      draw: look => (look === 'lit' ? { solid: standing([foot(), horn(-1), horn(1), ...tufts()]), glow: standing([bare(gem(true))]) } : { solid: standing([foot(), horn(-1), horn(1), gem(false), ...tufts()]) }),
    },
  },
} satisfies FeatureView;
