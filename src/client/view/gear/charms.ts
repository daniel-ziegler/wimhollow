// What goes on the patchwork board. Every charm hangs from a small gold ring, every connector has a teal band, and hearts are hearts.
// All face +z and stand on the ground.
import * as THREE from 'three';
import { eye, MARK, onEgg, softBrow, spot } from '../face';
import { COLORS } from '../palette';
import { put } from '../shapes';
import { faceted, petal, soft, times, TONES, toward, tube, turned, veined, type Three, type Tones } from '../soft';
import type { Shape } from '../items';
import { ball, bare, charmRing, glint, heartEdge, join, O, piece, pillow, round, scales, slab, stitch, TAU, TEAL, tealBand, V, vane } from './pieces';

const { woods } = COLORS, DARK: Tones = [0x33263f, 0x584866, 0x82708f], RED: Tones = [0xa62c3f, 0xe8504a, 0xff8f73], CREAM = TONES.cream, YELLOW: Tones = [0xcf8a2c, 0xf9c945, 0xffe78e];
const one = (...solid: THREE.BufferGeometry[]): Shape => ({ solid: join(solid) });
const color = (c: number) => new THREE.Color(c);

const THORN: Tones = [0x4b3078, 0x8b5cc0, 0xc79be6];
/** A piece of bramble with three big hooked thorns. */
export const brambleThorn = () => {
  const tip = color(0xf6d4f0), thorn = (x: number, y: number, turn: number, long: number) => round(tube([[0, -0.04, 0], [0, long * 0.35, 0], [long * 0.1, long * 0.7, 0], [long * 0.36, long, 0]], t => long * 0.29 * (1 - t) ** 0.8 + 0.003, 12, 12), THORN, [x, y, 0], [0, 0, turn], 1, c => toward(c, tip, 0.7 * Math.max(0, Math.hypot(c.p.x - x, c.p.y - y) / long - 0.55)));
  return one(round(tube([[-0.23, 0.02, 0], [-0.12, 0.12, 0], [0.04, 0.2, 0], [0.13, 0.33, 0], [0.24, 0.42, 0]], t => 0.052 - 0.016 * t, 14, 11), TONES.bark), thorn(-0.09, 0.15, 0.55, 0.23), thorn(0.1, 0.24, -2.0, 0.22), thorn(0.1, 0.33, 0.45, 0.19), charmRing(0.395, 0.27));
};

const FEATHER = [[0.13, 0.03], [0.07, 0.18], [-0.0, 0.34], [-0.13, 0.52]] as const;
/** A sleek feather, swept back. */
export const quickFeather = () => {
  const wide = (cuts: readonly number[]) => (t: number) => 0.1 * Math.min(1, Math.max(0, t - 0.12) * 5) ** 0.7 * Math.max(0, 1 - ((t - 0.12) / 0.88) ** 3) ** 0.8 * (cuts.some(c => t > c && t < c + 0.045) ? 0.45 : 1), tip = color(0xd9f6e6);
  return one(vane(FEATHER, wide([0.5]), 0.026, 1, [0x1f6a74, 0x3fb3a8, 0x93e0cb], 34, c => toward(c, tip, 0.75 * Math.max(0, (c.p.y - 0.34) / 0.18))), vane(FEATHER, wide([0.36, 0.68]), 0.026, -1, [0x2a7f86, 0x62cbb8, 0xb4efda], 34, c => toward(c, tip, 0.75 * Math.max(0, (c.p.y - 0.34) / 0.18))),
    round(tube([[0.155, -0.02, 0], ...FEATHER.map(([x, y]) => [x, y, 0.004] as const)], t => 0.018 * (1 - t * 0.75), 14, 7), CREAM), charmRing(-0.005, 0.215, 0, 0.045));
};

/** A fat pink puffball that lets out two puffs. */
export const puffcap = () => one(
  round(turned([[0, 0.12], [0.13, 0.115], [0.225, 0.15], [0.25, 0.25], [0.2, 0.36], [0.1, 0.41], [0, 0.42]], 14, 24), [0xb8407e, 0xee7fb0, 0xffb9d2]),
  round(turned([[0, 0], [0.1, 0], [0.115, 0.03], [0.09, 0.08], [0.1, 0.15], [0, 0.16]], 8, 16), CREAM),
  ...([[-0.1, 0.3, 0.048], [0.06, 0.34, 0.04], [0.13, 0.23, 0.045], [-0.02, 0.2, 0.034], [-0.17, 0.2, 0.03]] as const).map(([x, y, r]) => { const z = Math.sqrt(Math.max(0, 1 - (x / 0.25) ** 2 - ((y - 0.25) / 0.175) ** 2)) * 0.25; return bare(round(ball(12, 8), CREAM, [x, y, z - r * 0.25], O, [r, r, r * 0.55])); }),
  charmRing(0.4), ...([[-0.27, 0.4, 0.045], [0.27, 0.41, 0.052], [0.33, 0.31, 0.028]] as const).map(([x, y, r]) => round(ball(12, 9), [0xe0a0c0, 0xffd9e6, 0xffffff], [x, y, 0], O, r)),
);

/** Two cherries on one stem. */
export const twinCherry = () => one(
  ...[-1, 1].flatMap(s => { const x = s * 0.125, y = 0.135 - s * 0.012; return [
    round(turned([[0, -0.125], [0.07, -0.115], [0.13, -0.03], [0.12, 0.07], [0.055, 0.112], [0, 0.09]], 12, 20), RED, [x, y, 0]), glint([x - 0.05, y + 0.035, 0.108], [0.018, 0.032, 0.012], [0, 0, -0.45]),
    round(tube([[x, y + 0.09, 0], [x * 0.75, 0.34, 0], [0, 0.46, 0]], () => 0.014, 8, 7), TONES.bark)]; }),
  round(petal({ long: 0.26, wide: 0.14, thick: 0.016, bend: 0.3, cup: 0.15, tip: 1.6, sides: 8 }), TONES.leaf, [0.01, 0.45, 0], [0.25, 0.2, -1.95], 1, veined), charmRing(0.45),
);

/** A gray stone with a very cross face. */
export const grumpyStone = () => {
  const egg = { at: [0, 0.2, 0], size: [0.25, 0.2, 0.19] } as const, on = (x: number, y: number, out: number, parts: THREE.BufferGeometry[]) => onEgg(egg, x, y, out, parts);
  return one(round(ball(26, 18), [0x68617c, 0xa8a0ab, 0xd6cdca], egg.at, O, egg.size, c => times(c, 1 + 0.07 * Math.sin(c.p.x * 21 + 1) * Math.sin(c.p.y * 26))),
    round(ball(14, 10), [0x68617c, 0x9a92a0, 0xc8c0c0], [-0.2, 0.06, 0.08], O, [0.09, 0.065, 0.08]), round(ball(14, 10), [0x68617c, 0x9a92a0, 0xc8c0c0], [0.21, 0.05, 0.05], O, [0.075, 0.055, 0.07]),
    ...[-1, 1].flatMap(s => [...on(s * 0.09, 0.0, 0.002, eye(0.062, 0.066)), ...on(s * 0.09, 0.005, 0.004, [put(softBrow(0.075, 0.066, s, 0x57506a, true), O, O, 1.12)])]),
    ...on(0, -0.095, 0.002, [bare(piece(new THREE.TorusGeometry(0.045, 0.009, 6, 14, Math.PI), MARK, [0, -0.02, 0]))]),
    ...([[-0.06, 0.385, 0.05], [0.03, 0.395, 0.04], [0.1, 0.375, 0.04]] as const).map(([x, y, r]) => round(ball(10, 7), TONES.leaf, [x, y - 0.01, 0.01], O, [r * 1.3, r * 0.7, r * 1.2])), charmRing(0.4, 0.0));
};

/** A straw hive with a sleepy face over its door. */
export const beehive = () => {
  const egg = { at: [0, 0.16, 0], size: [0.24, 0.17, 0.24] } as const, on = (x: number, y: number, parts: THREE.BufferGeometry[]) => onEgg(egg, x, y, 0.006, parts);
  return one(...([[0.05, 0.215], [0.13, 0.225], [0.21, 0.2], [0.285, 0.155], [0.345, 0.095]] as const).map(([y, r], i) => round(ball(24, 12), i % 2 ? [0xb8762a, 0xf0ae3a, 0xffd980] : YELLOW, [0, y, 0], O, [r, 0.056, r])),
    bare(round(ball(14, 10), [0x4a2c28, 0x5f3a30, 0x7a4c3c], [0, 0.045, 0.2], O, [0.055, 0.06, 0.03])), ...[-1, 1].flatMap(s => on(s * 0.075, 0.02, eye(0.05, 0.056))), charmRing(0.39));
};
/** A lump of coal that glows from inside, and is happy about it. */
export const hotCoal = (): Shape => {
  const egg = { at: [0, 0.2, 0], size: [0.23, 0.195, 0.19] } as const, on = (x: number, y: number, parts: THREE.BufferGeometry[]) => onEgg(egg, x, y, 0.004, parts);
  const crack = (points: readonly (readonly [number, number])[]) => round(tube(points.map(([x, y]) => [x, 0.2 + y, Math.sqrt(Math.max(0, 1 - (x / 0.23) ** 2 - (y / 0.195) ** 2)) * 0.19 + 0.002] as Three), () => 0.011, 12, 6), [0xf0541c, 0xff8a2a, 0xffc24a]);
  return { solid: join([round(ball(16, 11), [0x33283f, 0x5e5368, 0x8a7d96], egg.at, O, egg.size, c => times(c, 1 + 0.12 * Math.sin(c.p.x * 24 + 1) * Math.sin(c.p.y * 29))), ...[-1, 1].flatMap(s => on(s * 0.08, 0, eye(0.055, 0.06))), charmRing(0.385)]),
    glow: join([crack([[-0.17, 0.05], [-0.1, 0.1], [-0.03, 0.075], [0.03, 0.13], [0.11, 0.1]]), crack([[-0.15, -0.07], [-0.09, -0.1], [-0.04, -0.14]]), crack([[0.06, -0.13], [0.12, -0.08], [0.17, -0.06]])]) };
};
/** A nest of twigs, full of treasures. */
export const magpieNest = () => one(
  round(turned([[0, 0.02], [0.17, 0.03], [0.27, 0.12], [0.3, 0.2], [0.24, 0.21], [0.16, 0.13], [0, 0.12]], 14, 28), [0x4a2f36, 0x7d5242, 0xa87454]),
  ...Array.from({ length: 30 }, (_, i) => { const a = i * 2.4, h = 0.06 + (i % 5) * 0.036, r = 0.2 + h * 0.52, at = (d: number, up: number) => [Math.sin(a + d) * r * 1.0, h + up, Math.cos(a + d) * r] as const, tip = (i * 7 % 5 - 2) * 0.014; return round(tube([at(-0.42, -tip), at(0, 0.012), at(0.42, tip)].map(([x, y, z], k) => (k === 1 ? [x * 1.05, y, z * 1.05] : [x * 1.1, y, z * 1.1]) as Three), () => 0.014, 5, 6), i % 3 ? TONES.bark : TONES.wood); }),
  round(ball(16, 12), [0x3b83a8, 0x7cc8e0, 0xc4eef5], [-0.11, 0.22, 0.05], [0, 0, 0.4], [0.075, 0.1, 0.075]), round(ball(16, 12), YELLOW, [0.03, 0.225, 0.08], O, 0.072), glint([0.005, 0.26, 0.14], [0.014, 0.018, 0.01]),
  soft(faceted(new THREE.OctahedronGeometry(1).applyMatrix4(new THREE.Matrix4().makeScale(0.075, 0.11, 0.075)).rotateZ(-0.35).translate(0.15, 0.24, 0.02)), [0xc04684, 0xf07fae, 0xfcc6d8]),
  charmRing(0.29, -0.0, -0.07, 0.06),
);

/** Petals all around a middle, as on a daisy. */
const rays = (n: number, y: number, from: number, long: number, wide: number, tones: Tones, z = 0, shift = 0) => Array.from({ length: n }, (_, i) => { const a = (i + shift) / n * TAU; return round(petal({ long, wide, thick: 0.02, bend: 0.12, tip: 1.6 }).translate(0, from, 0), tones, [0, y, z], [0, 0, a]); });
/** A sunflower's head. */
export const sunflower = () => one(
  ...rays(12, 0.26, 0.1, 0.15, 0.085, [0xc9782a, 0xf6b53a, 0xffdf86], -0.02, 0.5), ...rays(12, 0.26, 0.1, 0.13, 0.08, YELLOW),
  round(ball(20, 12), [0x5f3943, 0x8a5240, 0xb0714a], [0, 0.26, 0.01], O, [0.12, 0.12, 0.05]), charmRing(0.5, 0, 0, 0.045),
);
/** A round button with a sun's rays, sewn on with a cross of thread. */
export const sunButton = () => one(
  ...rays(8, 0.24, 0.12, 0.1, 0.09, [0xb8743c, 0xf2b63d, 0xffdf86], -0.01), round(new THREE.CylinderGeometry(0.155, 0.165, 0.05, 28).rotateX(Math.PI / 2), [0xc05a34, 0xff9a68, 0xffc59a], [0, 0.24, 0.01]),
  round(new THREE.TorusGeometry(0.135, 0.018, 8, 28), [0xb8743c, 0xf2b63d, 0xffdf86], [0, 0.24, 0.035]), ...[-1, 1].map(s => stitch(V(-0.04, 0.24 - s * 0.04, 0.045), V(0.04, 0.24 + s * 0.04, 0.045), CREAM, 0.016)), charmRing(0.45, 0, 0, 0.045),
);

/** A round red beetle, seen from its back. Its head points up. */
export const ladybird = () => {
  const y = 0.2, dome = (x: number, up: number) => Math.sqrt(Math.max(0, 1 - (x / 0.2) ** 2 - (up / 0.195) ** 2)) * 0.13;
  return one(round(ball(26, 18), RED, [0, y, 0], O, [0.2, 0.195, 0.13]), round(ball(18, 12), DARK, [0, y + 0.18, -0.01], O, [0.115, 0.08, 0.085]),
    ...[-1, 1].flatMap(s => [bare(round(ball(10, 8), CREAM, [s * 0.062, y + 0.195, 0.05], O, [0.028, 0.03, 0.02])), round(tube([[s * 0.04, y + 0.24, 0], [s * 0.075, y + 0.3, 0.01], [s * 0.125, y + 0.32, 0.02]], () => 0.011, 6, 6), DARK), round(ball(8, 6), DARK, [s * 0.128, y + 0.322, 0.02], O, 0.02),
      ...([[0.095, 0.075, 0.042], [0.115, -0.055, 0.04], [0.05, -0.135, 0.03]] as const).map(([x, up, r]) => bare(round(ball(14, 9), DARK, [s * x, y + up, dome(x, up) - 0.004], [-up * 3.4, s * x * 4.4, 0], [r, r, 0.012]))),
      ...[0.08, -0.03, -0.13].map((up, i) => round(tube([[s * 0.17, y + up, -0.05], [s * 0.225, y + up - 0.01 + (1 - i) * 0.02, -0.05], [s * 0.25, y + up - 0.03 + (1 - i) * 0.03, -0.06]], () => 0.014, 4, 6), DARK))]),
    bare(round(tube([[0, y + 0.13, 0.095], [0, y + 0.05, 0.128], [0, y - 0.08, 0.121], [0, y - 0.17, 0.066]], () => 0.007, 10, 5), DARK)), glint([-0.075, y + 0.13, 0.092], [0.02, 0.012, 0.008], [0, 0, 0.5]), charmRing(y + 0.25, 0, -0.03, 0.045));
};

/** A snail that hardly dares to look out of its shell. */
export const shySnail = () => {
  const swirl = Array.from({ length: 22 }, (_, i) => { const a = i / 21 * 11.2 + 0.5, r = 0.165 * (1 - i / 21) ** 0.85 + 0.004; return [-0.06 + Math.cos(a) * r, 0.225 + Math.sin(a) * r, 0.128 * Math.sqrt(1 - (r / 0.2) ** 2) + 0.006] as Three; }), SKIN: Tones = [0x9c7fae, 0xdcc3e2, 0xf6e6f6];
  return one(round(tube([[-0.24, 0.02, 0], [-0.08, 0.04, 0], [0.1, 0.045, 0], [0.2, 0.09, 0], [0.225, 0.17, 0.01]], t => 0.03 + 0.045 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) + 0.03 * t, 14, 12), SKIN), round(ball(18, 12), SKIN, [0.225, 0.175, 0.015], O, [0.082, 0.078, 0.078]),
    round(ball(24, 16), [0xa35f3e, 0xeba364, 0xffd096], [-0.06, 0.225, 0], O, [0.195, 0.19, 0.125]), bare(round(tube(swirl, t => 0.018 - 0.008 * t, 42, 6), [0x7f4433, 0xb8693f, 0xcf8450])),
    ...[-1, 1].flatMap(s => [round(tube([[0.23 + s * 0.035, 0.23, 0.01], [0.24 + s * 0.05, 0.3, 0.015]], () => 0.013, 4, 6), SKIN), round(ball(10, 8), SKIN, [0.24 + s * 0.052, 0.31, 0.015], O, 0.024), ...onEgg({ at: [0.225, 0.175, 0.015], size: [0.082, 0.078, 0.078] }, s * 0.034 + 0.008, 0.005, 0.001, [...eye(0.028, 0.034)]), ...onEgg({ at: [0.225, 0.175, 0.015], size: [0.082, 0.078, 0.078] }, s * 0.055 + 0.008, -0.03, 0, [spot(0xf08fb0, O, [0.015, 0.009, 0.004])])]),
    charmRing(0.405, -0.06));
};

/** Yellow with brown stripes across +z, from its face at the front. */
const beeBody = (at: Three, wide: number, long: number) => { const brown = color(0x5d3a35); return round(turned([[0, -1], [0.55, -0.82], [0.95, -0.25], [0.95, 0.3], [0.62, 0.8], [0, 0.98]], 40, 24).rotateX(Math.PI / 2), YELLOW, at, O, [wide, wide * 0.95, long], c => { const t = (c.p.z - at[2]) / long; if ((t > -0.75 && t < -0.42) || (t > -0.12 && t < 0.2)) toward(c, brown, 0.92); }); };
/** A round bee with a crown. She looks past you, so that her stripes show. */
export const queenBee = () => {
  const egg = { at: [0, 0.2, 0.02], size: [0.165, 0.158, 0.25] } as const, y = 0.355;
  return one(...[beeBody([0, 0.2, 0], 0.175, 0.27), round(new THREE.ConeGeometry(0.03, 0.08, 9), DARK, [0, 0.2, -0.28], [-Math.PI / 2, 0, 0]),
    ...[-1, 1].flatMap(s => [round(petal({ long: 0.32, wide: 0.2, thick: 0.016, belly: 0.65, tip: 0.8, sides: 8 }), [0x9cc4e0, 0xdff3fb, 0xffffff], [s * 0.07, 0.33, -0.07], [-0.5, 0, -s * 0.75]), ...onEgg(egg, s * 0.066, 0.005, 0.002, eye(0.044, 0.055)), ...onEgg(egg, s * 0.108, -0.048, 0, [spot(0xf08a70, O, [0.022, 0.014, 0.006])])]),
    ...onEgg(egg, 0, -0.04, 0.002, [bare(piece(new THREE.TorusGeometry(0.018, 0.005, 6, 12, Math.PI), MARK, O, [0, 0, Math.PI]))]),
    round(new THREE.CylinderGeometry(0.095, 0.08, 0.055, 20), TONES.gold, [0, y, 0.1], [0.25, 0, 0]), ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return round(new THREE.ConeGeometry(0.036, 0.1, 8), TONES.gold, [Math.sin(a) * 0.074, y + 0.065, 0.11 + Math.cos(a) * 0.074], [0.25, 0, 0]); }), round(ball(10, 8), RED, [0, y - 0.02, 0.19], O, 0.022),
  ].map(g => put(g, O, [0, 0.85, 0])), charmRing(0.345, -0.12, -0.1));
};

/** A small dark beetle whose tail shines. */
export const firefly = (): Shape => ({
  solid: join([
    round(ball(20, 14), DARK, [0, 0.27, 0], O, [0.11, 0.1, 0.1]), round(ball(18, 12), [0x8f3352, 0xd9584e, 0xff9a78], [0, 0.375, 0.0], O, [0.095, 0.08, 0.09]),
    ...[-1, 1].flatMap(s => [round(petal({ long: 0.31, wide: 0.17, thick: 0.014, belly: 0.62, tip: 0.8, sides: 8 }), [0x9cc4e0, 0xdff3fb, 0xffffff], [s * 0.05, 0.31, -0.06], [-0.2, 0, -s * 1.35]), round(petal({ long: 0.22, wide: 0.12, thick: 0.014, belly: 0.62, tip: 0.8, sides: 8 }), [0x9cc4e0, 0xdff3fb, 0xffffff], [s * 0.05, 0.27, -0.06], [-0.2, 0, -s * 1.95]),
      ...onEgg({ at: [0, 0.375, 0], size: [0.095, 0.08, 0.09] }, s * 0.038, 0, 0.001, eye(0.032, 0.04)), round(tube([[s * 0.03, 0.44, 0.01], [s * 0.06, 0.5, 0.02], [s * 0.11, 0.51, 0.03]], () => 0.009, 6, 6), DARK)]),
    charmRing(0.44, 0, -0.03, 0.045),
  ]),
  glow: join([round(turned([[0, -0.17], [0.07, -0.155], [0.125, -0.06], [0.12, 0.04], [0.07, 0.09], [0, 0.1]], 12, 22), [0xf0b02c, 0xffe45c, 0xfffbd0], [0, 0.165, 0])]),
});

/** A broad leaf that is stitched up with a cross. */
export const balmLeaf = () => {
  const tilt: Three = [0, 0, 0.2], leaf = put(join([soft(petal({ long: 0.44, wide: 0.34, thick: 0.045, belly: 0.42, tip: 1.5, cup: 0.05, rows: 14, sides: 14 }), [0x2f8a68, 0x79cf9a, 0xc0f0bd], veined), soft(tube([[0, -0.09, 0], [0, 0.02, 0.0], [0, 0.4, 0.01]], t => 0.02 - 0.012 * t, 8, 7), [0x2c6a4c, 0x4f9c6c, 0x9ad89a]),
    ...[0, Math.PI / 2].map(a => round(new THREE.CapsuleGeometry(0.03, 0.13, 5, 10), [0xe3b7ab, 0xfff3e6, 0xffffff], [0, 0.2, 0.05], [0, 0, a], [1, 1, 0.55]))]), [0.04, 0.09, 0], tilt);
  return one(leaf, charmRing(-0.035, 0.09, 0, 0.045));
};

/** An acorn on a handle, with a ribbon. */
export const acornRattle = () => one(put(join([
  round(turned([[0, -0.02], [0.034, -0.01], [0.038, 0.03], [0.028, 0.06], [0.028, 0.24], [0, 0.25]], 10, 12), TONES.wood),
  round(turned([[0, 0.55], [0.02, 0.53], [0.04, 0.49], [0.115, 0.44], [0.155, 0.35], [0.14, 0.27], [0, 0.26]], 16, 24), [0xa55f34, 0xe39a52, 0xffcb8a]),
  ...scales(0.17, 0.11, 0.17, [woods[1], 0x9a5d46], 3, 13).map(g => put(g, [0, 0.33, 0], [Math.PI, 0, 0])), round(ball(18, 10), TONES.bark, [0, 0.31, 0], O, [0.16, 0.08, 0.16]),
  ...[0.15, 0.118].map(y => round(new THREE.TorusGeometry(0.034, 0.018, 8, 20).rotateX(Math.PI / 2), TONES.coral, [0, y, 0])),
]), [0.08, 0.02, 0], [0, 0, 0.3]), charmRing(-0.075, 0.095, 0, 0.045));

const bell = (at: Three, turn: Three, size: number, tones: Tones) => {
  const lip = color(0xc9ccff);
  return [put(soft(turned([[0, 0.2], [0.05, 0.195], [0.092, 0.14], [0.1, 0.04], [0.112, -0.02], [0.155, -0.075], [0.135, -0.075], [0.09, -0.01], [0, 0.06]], 22, 24), tones, c => toward(c, lip, 0.6 * Math.max(0, (0.0 - c.p.y) / 0.07))), at, turn, size),
    ...Array.from({ length: 6 }, (_, i) => put(soft(petal({ long: 0.075, wide: 0.085, thick: 0.012, bend: -0.6, tip: 1.5 }).rotateX(2.15).translate(0, -0.05, 0.128).rotateY(i / 6 * TAU), tones, c => toward(c, lip, 0.5)), at, turn, size)),
    put(soft(ball(10, 8).scale(0.028, 0.035, 0.028).translate(0, -0.075, 0), YELLOW), at, turn, size), put(soft(ball(12, 8).scale(0.055, 0.03, 0.055).translate(0, 0.2, 0), TONES.leaf), at, turn, size)];
};
/** Two blue bells on a bent stem. */
export const bluebell = () => one(
  round(tube([[0.17, 0, 0], [0.18, 0.2, 0], [0.12, 0.41, 0], [-0.02, 0.47, 0], [-0.1, 0.4, 0]], t => 0.02 - 0.008 * t, 16, 7), TONES.leaf), round(tube([[0.165, 0.29, 0], [0.22, 0.33, 0.02], [0.25, 0.29, 0.03]], () => 0.011, 6, 6), TONES.leaf),
  ...bell([-0.1, 0.19, 0], [0.1, 0, -0.12], 1.12, [0x4348b0, 0x7480ec, 0xaab6ff]), ...bell([0.255, 0.155, 0.03], [0.1, 0, 0.15], 0.68, [0x4348b0, 0x7480ec, 0xaab6ff]), round(petal({ long: 0.25, wide: 0.075, thick: 0.014, bend: -0.6, tip: 1.6 }), TONES.leaf, [0.17, 0, 0.01], [0, 0, 0.6], 1, veined), charmRing(0.455, 0.05),
);

const SEAM: Tones = [0xe0c9b4, 0xfff6e4, 0xffffff];
/** Stitches along the edge, but none in its notch or at its point, where they would bump into each other. */
const seam = (front: (a: number, k: number) => THREE.Vector3, k: number, n: number) => [0, 1].flatMap(half => Array.from({ length: n }, (_, i) => { const at = (d: number) => front(half * Math.PI + 0.55 + (i + d) / n * (Math.PI - 0.95) + half * 0.4, k); return stitch(at(0.16), at(0.76), SEAM, 0.012); }));
/** A plain heart of coral cloth with a seam around it. */
export const clothHeart = () => { const { shape, front } = pillow(heartEdge(0.22), 0.09); return one(round(shape, [0xb03a4c, 0xf0685a, 0xff9c80], [0, 0.22, 0]), ...seam(front, 0.8, 7).map(g => g.translate(0, 0.22, 0))); };
/** A bigger one of four patches. */
export const quiltedHeart = () => {
  const { shape, front } = pillow(heartEdge(0.25), 0.105, 0.55, 64), patches = [[0x7c58b8, 0xb592e4, 0xdcc6fa], [0xc04a7c, 0xf28db4, 0xffc4d8], [0xc98a3a, 0xf8cf72, 0xffebb0], [0x2b7780, 0x66bdb0, 0xaae6d2]].map(t => t.map(color)), across = 0.02;
  const inner = (t: number, up: boolean) => { const p = t * 2 - 1, y = p > 0 ? p * 0.15 : p * 0.22; return up ? V(0, y, 0.106 * Math.sqrt(Math.max(0, 1 - Math.abs(p * 0.9) ** 3.6))) : V(p * 0.205, across, 0.105 * Math.sqrt(Math.max(0, 1 - Math.abs(p * 0.92) ** 3.6))); };
  return one(round(shape, CREAM, [0, 0.25, 0], O, 1, c => { const [d, m, p] = patches[(c.p.x > 0 ? 1 : 0) + (c.p.y - 0.25 > across ? 0 : 2)]!; c.deep.copy(d!); c.main.copy(m!); c.pale.copy(p!); }),
    ...[true, false].flatMap(up => Array.from({ length: 6 }, (_, i) => stitch(inner((i + 0.18) / 6, up), inner((i + 0.82) / 6, up), SEAM, 0.012))).map(g => g.translate(0, 0.25, 0)), ...seam(front, 0.86, 7).map(g => g.translate(0, 0.25, 0)));
};
/** A heart cut from a rose gem, set in gold. */
export const gemHeart = (): Shape => {
  const edge = heartEdge(0.235), n = 16, at: number[] = [], y = 0.26, ring = (k: number, z: number, shift: number) => Array.from({ length: n }, (_, i) => { const [x, h] = edge((i + shift) / n * TAU + 1e-4); return [x * k, h * k - (1 - k) * 0.01, z] as const; });
  const [rim, mid, top] = [ring(0.97, 0, 0), ring(0.78, 0.085, 0.5), ring(0.5, 0.115, 0)], tri = (...p: (readonly [number, number, number])[]) => at.push(...p.flat());
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(rim[i]!, mid[i]!, rim[j]!); tri(rim[j]!, mid[i]!, mid[j]!); tri(mid[i]!, top[j]!, mid[j]!); tri(mid[i]!, top[i]!, top[j]!); tri(top[i]!, [0, 0.03, 0.118], top[j]!); tri(rim[i]!, rim[j]!, [0, 0, -0.07]); }
  // Every side faces outward, whichever way round its corners came.
  const a = V(0, 0), b = V(0, 0), c = V(0, 0);
  for (let i = 0; i < at.length; i += 9) { a.fromArray(at, i); b.fromArray(at, i + 3); c.fromArray(at, i + 6); const out = a.clone().add(b).add(c), way = b.clone().sub(a).cross(c.clone().sub(a)); if (way.dot(out) < 0) { b.toArray(at, i + 6); c.toArray(at, i + 3); } }
  const gem = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const band = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const [x, h] = edge(i / 40 * TAU); return V(x * 1.02, h * 1.02 + y); }), true);
  return { solid: join([soft(new THREE.TubeGeometry(band, 72, 0.026, 8, true), TONES.gold), ...([[0, 0.485], [-0.24, 0.36], [0.24, 0.36], [0, 0.005]] as const).map(([x, h]) => round(ball(12, 9), TONES.gold, [x, h - (x ? 0 : h > 0.2 ? 0.075 : -0.005), 0.01], O, 0.038))]),
    glow: join([soft(faceted(gem).translate(0, y, 0), [0xc8307a, 0xf5659e, 0xffc0d6]), glint([-0.105, y + 0.105, 0.105], [0.024, 0.04, 0.008], [0.2, -0.4, -0.6])]) };
};

/** A golden buckle on a teal strap. */
export const buckle = () => {
  const box = (w: number, h: number, r: number) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
  const frame = box(0.19, 0.2, 0.06), y = 0.22;
  frame.holes.push(new THREE.Path(box(0.105, 0.115, 0.03).getPoints(6).reverse()));
  return one(round(new THREE.BoxGeometry(0.44, 0.2, 0.035, 6, 2, 1), TEAL, [-0.03, y, -0.01]), round(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 20).rotateX(Math.PI / 2), TEAL, [0.19, y, -0.01]), bare(round(ball(10, 7), [0x173f4e, 0x1f5768, 0x2f7f83], [0.235, y, 0.008], O, [0.018, 0.018, 0.006])),
    soft(faceted(slab(frame, 0.05, 0.014, 5)).translate(0, y, 0.025), TONES.gold), round(tube([[-0.16, y, 0.055], [0, y, 0.085], [0.16, y, 0.068]], () => 0.026, 6, 9), TONES.gold));
};
/** A twig that splits in two, bound at the fork. */
export const forkedTwig = () => one(
  round(tube([[0.01, 0, 0], [-0.015, 0.12, 0], [0.005, 0.26, 0]], t => 0.05 - 0.006 * t, 8, 11), TONES.bark), ...[-1, 1].map(s => round(tube([[0, 0.2, 0], [s * 0.05, 0.29, 0], [s * 0.16, 0.36, 0], [s * 0.21, 0.49, 0]], t => 0.043 - 0.018 * t, 10, 10), TONES.bark)),
  ...[-1, 1].map(s => round(petal({ long: 0.13, wide: 0.075, thick: 0.014, tip: 1.6 }), TONES.leaf, [s * 0.155, 0.355, 0.01], [0.2, 0, -s * 1.5], 1, veined)), round(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 12), [0xa9774f, 0xecc796, 0xf8deb0], [0.01, 0.0, 0]), ...tealBand([0.0, 0.215, 0], 0.052, [0, 0, 0], 4, 0.017),
);
/** A root tied into a knot. */
export const rootKnot = () => one(
  round(new THREE.TorusKnotGeometry(0.135, 0.047, 90, 10, 2, 3), TONES.bark, [0, 0.25, 0], [0, 0, 0], 1, c => times(c, 1 + 0.09 * Math.sin(c.p.x * 60 + c.p.y * 45))),
  ...([[-0.13, 0.13, -0.24, 0.02], [0.13, 0.13, 0.25, 0.03], [0.02, 0.1, 0.04, -0.03]] as const).map(([x, y, a, b]) => round(tube([[x, y, 0], [(x + a) / 2 + 0.01, (y + b) / 2 + 0.015, 0.01], [a, b, 0]], t => 0.036 * (1 - 0.75 * t), 7, 8), TONES.bark)), ...tealBand([0, 0.424, 0.0], 0.062, [0, 0, Math.PI / 2], 3, 0.018),
);
/** A drop of rain that hangs from a teal cap. */
export const raindrop = () => one(
  round(turned([[0, 0], [0.075, 0.012], [0.16, 0.085], [0.17, 0.17], [0.115, 0.28], [0.05, 0.38], [0, 0.45]], 18, 24), [0x2f74b8, 0x6fc3ee, 0xc0ecfb], O, O, 1, c => toward(c, color(0xb4ecfa), 0.5 * Math.max(0, 0.12 - c.p.y) / 0.12)), glint([-0.075, 0.2, 0.128], [0.022, 0.05, 0.012], [-0.25, -0.4, -0.25]),
  ...Array.from({ length: 5 }, (_, i) => round(petal({ long: 0.13, wide: 0.085, thick: 0.014, bend: 0.5, tip: 1.5 }).rotateX(2.45), TEAL, [0, 0.45, 0], [0, i / 5 * TAU + 0.3, 0])), round(ball(12, 9), TEAL, [0, 0.45, 0], O, [0.045, 0.035, 0.045]), round(new THREE.TorusGeometry(0.036, 0.013, 8, 18), TEAL, [0, 0.505, 0]),
);
/** A ball of cream twine with a teal end. */
export const twine = () => one(
  round(ball(22, 16), [0xa5845f, 0xd9bd8c, 0xf0dcb0], [0, 0.2, 0], O, 0.182),
  ...([[0.35, 0.2], [0.35, 0.2], [0.35, 0.2], [-0.75, 0.9], [-0.75, 0.9], [-0.75, 0.9], [1.35, -0.5], [1.35, -0.5], [1.35, -0.5]] as const).map(([lean, yaw], i) => { const off = (i % 3 - 1) * 0.06, r = Math.sqrt(0.188 ** 2 - off ** 2); return round(new THREE.TorusGeometry(r, 0.021, 7, 40).translate(0, 0, off).rotateX(Math.PI / 2), [0xb0906a, 0xeedcb4, 0xfff6dc], [0, 0.2, 0], [lean, yaw, lean * 0.5]); }),
  round(tube([[0.1, 0.045, 0.13], [0.2, 0.02, 0.14], [0.28, 0.035, 0.08], [0.33, 0.02, 0.06]], () => 0.019, 10, 8), [0xb0906a, 0xeedcb4, 0xfff6dc]), round(tube([[0.32, 0.021, 0.06], [0.355, 0.021, 0.055], [0.4, 0.025, 0.055]], () => 0.026, 5, 8), TEAL), ...tealBand([0, 0.2, 0], 0.2, [0.1, 0, -0.75], 2, 0.021),
);
