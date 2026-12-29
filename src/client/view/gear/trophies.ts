// The rarer second drop of enemies, from Veterans and stronger (rules/features/drops.ts): one for the forest, one for the Hollow and one for the mountain.
// Each is a whole or better piece of what an enemy is, where its usual drop is only a scrap of it. Standing on the ground and facing +z, as in materials.ts.
import * as THREE from 'three';
import type { Shape } from '../items';
import { boulder, crystal, put } from '../shapes';
import { faceted, petal, soft, tube, veined, type Tones } from '../soft';
import { ball, glint, join, O, round, TAU } from './pieces';

const one = (...solid: THREE.BufferGeometry[]): Shape => ({ solid: join(solid) });

/** For the enemies of the forest, first of all the thistle cubs: the whole ring of golden petals. */
export const goldenMane = () => {
  const ring = (n: number, long: number, wide: number, r: number, z: number, turn: number, tones: Tones) => Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * TAU; return round(petal({ long, wide, thick: 0.022, bend: -0.2, belly: 0.5, tip: 1.5, sides: 8 }), tones, [Math.sin(a) * r, 0.29 + Math.cos(a) * r, z], [0, 0, -a], 1, veined); });
  return one(...ring(12, 0.2, 0.1, 0.1, -0.02, 0, [0xc4581e, 0xf08c2e, 0xffb95a]), ...ring(12, 0.15, 0.088, 0.095, 0.025, 0.5, [0xd88a20, 0xffc83c, 0xffeb94]),
    round(new THREE.TorusGeometry(0.1, 0.03, 9, 28), [0x8a5a24, 0xc98a38, 0xf0bd62], [0, 0.29, 0.035]), glint([-0.055, 0.375, 0.07], [0.025, 0.01, 0.008], [0, 0, 0.6]));
};
/** For those that live among mushrooms, first of all the Whirligills: the curl from its very middle, which still seems to turn. */
export const whirlEye = (): Shape => {
  const y = 0.27, curl = (from: number, tones: Tones) => round(tube(Array.from({ length: 26 }, (_, i) => { const t = i / 25, a = from + t * TAU * 1.15, r = 0.05 + 0.175 * t; return [Math.sin(a) * r, y + Math.cos(a) * r, 0.05 * (1 - t)] as const; }), t => 0.02 + 0.03 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7, 60, 10), tones);
  return { solid: join([curl(0, [0xb0653c, 0xeda565, 0xffd49a]), curl(TAU / 3, [0x2f7f80, 0x5fc0b4, 0xb4f0dc]), curl(TAU * 2 / 3, [0xc98a50, 0xf9cf94, 0xfff0cc])]), glow: join([round(ball(18, 14), [0x46b8a8, 0x9cf5dc, 0xf0fff8], [0, y, 0.055], O, 0.058)]) };
};
/** For those of the mountain, first of all the Moletains: a stone broken open, with something warm that beats inside. */
export const mountainHeart = (): Shape => {
  const half = (s: number) => soft(faceted(boulder(0.19, s > 0 ? 5 : 21, 1)).applyMatrix4(new THREE.Matrix4().makeRotationZ(-s * 0.32).multiply(new THREE.Matrix4().makeScale(0.68, 1.12, 0.85))).translate(s * 0.165, 0.21, -0.02), [0x3a3f63, 0x7f8cb4, 0xd3def4]);
  return { solid: join([half(-1), half(1)]), glow: join(([[0, 0.02, 0.075, 0.44, 0, 0], [-0.045, 0.06, 0.05, 0.3, 0.22, 0.5], [0.05, 0.07, 0.048, 0.27, -0.25, 0.2]] as const).map(([x, z, r, tall, lean, turn]) => put(soft(faceted(crystal(r, tall)).rotateY(turn), [0xd8402c, 0xff8a4a, 0xffd890]), [x, 0.04, z], [0, 0, lean]))) };
};

