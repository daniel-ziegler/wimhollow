// The hiding places out in the wild: a huge bud between the giant flowers, a hollow log in the woods and a toppled cap in the Hollow. Those of one area each are in hideaway-shapes.ts. Each looks different once somebody has looked inside. See rules/features/finds.ts.
import * as THREE from 'three';
import { noise } from '../../../rules/forest';
import { clamp } from '../../../rules/numbers';
import type { HideawayLook } from '../../../rules/hideaways';
import { join, put } from '../shapes';
import { petal, rings, soft, toward, tube, turned, type Tones } from '../soft';
import { OWN_LOOKS, settled } from './hideaway-shapes';
import type { FeatureView } from './scene';

type Shape = THREE.BufferGeometry;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Toward the camera. */
const FRONT = 0.733, BIG = 1.35;
const LEAF: Tones = [0x2f7446, 0x4a9a54, 0x7cba62], PINK: Tones = [0xb0416f, 0xe0709a, 0xf6aebf], ROSE: Tones = [0x9c3563, 0xd05c8c, 0xee9bb4], GOLD: Tones = [0xb87a28, 0xe8ae48, 0xfadb8c];
const BARK: Tones = [0x5a3a2c, 0x8a5d42, 0xb08562], WOOD: Tones = [0xa87a50, 0xd6aa76, 0xecd0a0], DARK: Tones = [0x2a1c24, 0x3a2830, 0x46323a], MOSS = new THREE.Color(0x6f9a4e), CAP: Tones = [0x6a3f86, 0x9a66b4, 0xc79ad6], GILLS: Tones = [0xa58aa8, 0xd2bcd0, 0xeadde6], DOT = new THREE.Color(0xf0dcea);

/** Petals around a middle, `lean` out from upright. */
const whorl = (many: number, lean: number, from: number, out: number, shape: Parameters<typeof petal>[0], tones: Tones, tip?: number): Shape[] => Array.from({ length: many }, (_, i) => {
  const a = from + i / many * Math.PI * 2, own = noise(i * 3 + many, from * 5, 977) - 0.5;
  const one = soft(petal({ ...shape, long: shape.long * (1 + own * 0.14) }), tones, tip === undefined ? undefined : c => toward(c, new THREE.Color(tip), 0.75 * clamp((c.l.y - 0.62) * 2.6)));
  return put(put(one, [0, 0, out], [lean + own * 0.12, 0, 0]), [0, 0, 0], [0, a, 0]);
});
/** As big as a barrel, and heavy enough to rest on the ground on its leaves. */
function bud(open: boolean): Shape[] {
  const leaves = [...whorl(5, 1.32, 0.3, 0.16, { long: 0.95, wide: 0.46, bend: 0.35, cup: 0.12, tip: 2 }, LEAF), ...whorl(6, open ? 0.95 : 0.5, 0.8, 0.26, { long: 0.52, wide: 0.34, bend: open ? 0.4 : -0.5, cup: 0.1, tip: 2.2 }, LEAF)];
  if (open) return [
    ...leaves, ...whorl(7, 1.12, 0, 0.14, { long: 0.92, wide: 0.5, bend: 0.5, cup: 0.16 }, ROSE, 0xf9cdd2), ...whorl(6, 0.66, 0.5, 0.12, { long: 0.76, wide: 0.44, bend: 0.45, cup: 0.18 }, PINK, 0xfbd9d6),
    soft(turned([[0, 0.05], [0.22, 0.1], [0.27, 0.22], [0.16, 0.31], [0, 0.32]]), GOLD),
    ...Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, r = 0.06 + 0.15 * Math.sqrt(i / 9); return soft(put(new THREE.SphereGeometry(0.035, 8, 6), [Math.sin(a) * r, 0.33, Math.cos(a) * r]), GOLD); }),
  ].map(s => put(s, [0, 0.02, 0], [0.14, 0.4, 0]));
  // Closed, its petals wind around each other to a tip.
  const body = soft(rings(26, 40, (t, a) => {
    const fold = (a + t * 1.7) / (Math.PI * 2) * 5, edge = fold - Math.floor(fold), r = 0.5 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.72 * (1 - 0.32 * t) * (0.93 + 0.12 * edge);
    return V(-Math.cos(a) * r, 0.03 + t * 1.12, Math.sin(a) * r);
  }, (t, a) => { const fold = (a + t * 1.7) / (Math.PI * 2) * 5; return V(fold - Math.floor(fold), t, 0); }), PINK, c => {
    toward(c, new THREE.Color(0xfbd9d6), 0.7 * clamp((c.l.y - 0.55) * 2)); toward(c, new THREE.Color(ROSE[0]), 0.5 * clamp((0.2 - c.l.x) * 5) + 0.35 * clamp(0.3 - c.l.y));
  });
  return [...leaves, put(body, [0, 0, 0], [0.16, 0, -0.1])];
}
/** Lies across the view, with one end open to the camera. */
function log(open: boolean): Shape[] {
  const long = 1.5, wide = 0.42, rough = (x: number, a: number) => 1 + 0.16 * (noise(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + x * 1.5, 981) - 0.5) + 0.05 * Math.sin(a * 9 + x * 2);
  const paint = (c: Parameters<NonNullable<Parameters<typeof soft>[2]>>[0]) => { const m = clamp(1.6 * (c.n.y - 0.35) + 1.5 * (noise(c.p.x * 4 + 30, c.p.z * 4 + 30, 982) - 0.45)); if (m > 0.2) toward(c, MOSS, Math.min(0.85, m * 1.3)); };
  // Along z: out over the bark, around the worn rim, and back into the dark.
  const bark = soft(rings(24, 34, (t, a) => { const z = -long / 2 + t * long, end = Math.min(1, t * 9 + 0.35), r = wide * end * rough(z, a); return V(-Math.cos(a) * r, wide * 0.86 + Math.sin(a) * r, z + (t > 0.9 ? 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7) : 0)); }), BARK, paint);
  const ring = (from: number, to: number, z: number, tones: Tones) => soft(rings(3, 34, (t, a) => { const r = wide * (from + (to - from) * t) * rough(long / 2, a); return V(-Math.cos(a) * r, wide * 0.86 + Math.sin(a) * r, long / 2 + z + 0.09 * Math.sin(a * 3 + 1) * (r / wide) + 0.05 * Math.sin(a * 7) * (r / wide)); }), tones);
  const all = [bark, ring(1.0, 0.74, 0.02, WOOD), ring(0.76, 0, 0.025, DARK), soft(tube([[0.1, wide * 1.6, -0.25], [0.22, wide * 2.25, -0.3], [0.16, wide * 2.75, -0.42]], t => 0.085 * (1 - 0.5 * t)), BARK)];
  for (const [x, z, a, big] of [[0.4, 0.35, 0.8, 1], [-0.42, 0.1, -1.1, 0.9], [0.42, -0.4, 1.6, 1.1], [-0.36, 0.62, -0.5, 0.8]] as const) for (const bow of [-0.5, 0, 0.5]) all.push(put(soft(petal({ long: 0.34 * big, wide: 0.075, bend: 0.5 }), LEAF), [x, 0, z], [0.35, a + bow, 0]));
  // Something stuffed it with leaves, and an acorn and berries look out.
  if (!open) {
    const at = (x: number, y: number, z = 0.1) => [x, wide * 0.86 + y, long / 2 + z] as const;
    for (const [i, [x, y, turn]] of ([[-0.16, -0.12, 1.9], [0.15, -0.13, -1.7], [0, -0.02, 0.4], [-0.12, 0.12, 0.9], [0.14, 0.1, -0.8], [0.02, -0.2, 3]] as const).entries()) all.push(put(soft(petal({ long: 0.3, wide: 0.19, bend: 0.4, cup: 0.1 }), i % 2 ? LEAF : [0x8a5a24, 0xcf9140, 0xeec06c]), [...at(x, y, 0.05)], [0.5, 0, turn]));
    all.push(put(soft(turned([[0, -0.13], [0.09, -0.07], [0.1, 0.03], [0, 0.07]]), GOLD), [...at(0.03, -0.02, 0.17)], [0.5, 0, 0.5]), put(soft(turned([[0, 0.12], [0.1, 0.08], [0.125, 0.02], [0.02, 0.01]]), BARK), [...at(0.03, -0.02, 0.17)], [0.5, 0, 0.5]));
    for (const [x, y] of [[-0.13, -0.06], [-0.18, 0.02], [-0.09, 0.03]] as const) all.push(put(soft(new THREE.SphereGeometry(0.055, 12, 9), ROSE), [...at(x, y, 0.16)]));
  }
  return all.map(s => put(s, [0, -0.04, 0], [0, FRONT + 0.55, 0]));
}
/** A mushroom's cap that fell off, over something. Afterwards it lies on its back. */
function cap(open: boolean): Shape[] {
  const wide = 0.62, top = soft(turned([[0, 0.5], [0.3, 0.46], [0.54, 0.3], [wide, 0.1], [0.6, 0.02], [0.5, 0.04]], 20, 34), CAP, c => {
    const a = Math.atan2(c.p.x, c.p.z), row = c.p.y > 0.36 ? 0 : 1, many = row ? 9 : 5, at = a / (Math.PI * 2) * many + row * 0.4, own = noise(Math.round(at) + 40, row * 3, 984);
    if (Math.hypot((at - Math.round(at)) * (row ? 0.42 : 0.4), c.p.y - (row ? 0.2 : 0.42) - own * 0.06 + 0.03) < 0.05 + own * 0.05) toward(c, DOT, 0.85);
  });
  const under = [soft(turned([[0.14, 0.1], [0.36, 0.09], [0.58, 0.05]], 6, 34), GILLS, c => { if (Math.sin(Math.atan2(c.p.x, c.p.z) * 26) > 0.2) toward(c, new THREE.Color(GILLS[0]), 0.7); }), soft(turned([[0, -0.1], [0.13, -0.08], [0.15, 0.12], [0, 0.13]]), GILLS)];
  const tufts = ([[-0.6, 0.2, -1.2], [0.62, 0.1, 1.2], [0.1, 0.66, 0.1]] as const).flatMap(([x, z, a]) => [-0.5, 0.1, 0.6].map((bow, i) => put(soft(petal({ long: 0.24 + i * 0.05, wide: 0.07, bend: 0.5 }), [0x4d4a86, 0x7a6fb4, 0xa79ad4]), [x, 0, z], [0.4, a + bow, 0])));
  if (open) return [...[top, ...under].map(s => put(put(s, [0, -0.3, 0], [Math.PI - 0.5, 0, 0]), [0, 0.4, 0], [0, FRONT, 0])), ...tufts];
  // Propped up on a stone, so that it is dark below, with something round in there.
  return [...[top, ...under].map(s => put(put(s, [0, 0, 0], [-0.42, 0, 0.08]), [0, 0.24, 0], [0, FRONT, 0])), ...[
    put(soft(turned([[0, 0], [0.42, 0.01], [0.4, 0.12], [0, 0.14]]), DARK), [0, 0, -0.02]), put(soft(new THREE.SphereGeometry(0.13, 14, 10).scale(1.2, 0.8, 1), [0x545c74, 0x8a93a6, 0xbcc4cc]), [0.3, 0.09, 0.36]),
    ...([[-0.12, 0.09, 0.4, 0.085], [0.05, 0.08, 0.44, 0.07], [-0.02, 0.17, 0.36, 0.07]] as const).map(([x, y, z, r], i) => put(soft(new THREE.SphereGeometry(r, 14, 10), i === 1 ? GOLD : [0x2c6f86, 0x4fa9b8, 0x9adbd8]), [x, y, z])),
  ].map(s => put(s, [0, 0, 0], [0, FRONT, 0])), ...tufts];
}

const DRAWN = { bud, log, cap, ...Object.fromEntries(OWN_LOOKS.map(look => [look, (open: boolean) => settled(look, open).map(s => put(s, [0, 0, 0], [0, FRONT, 0]))])) } as Record<HideawayLook, (open: boolean) => Shape[]>;
export const finds = {
  shapes: {
    hideaway: { look: ({ look, open }) => (Object.hasOwn(DRAWN, String(look)) ? `${String(look)}${open ? ' open' : ''}` : null), draw: look => { const [kind, open] = look.split(' '); return { solid: join(DRAWN[kind as HideawayLook](open === 'open')).scale(BIG, BIG, BIG) }; } },
  },
} satisfies FeatureView;
