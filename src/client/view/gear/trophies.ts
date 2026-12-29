// The rarer second drop of each kind of enemy, from Veterans and stronger, and what a boss gives whoever beats it again (rules/features/drops.ts).
// Each is a whole or better piece of what that enemy is, where its usual drop is only a scrap of it. Standing on the ground and facing +z, as in materials.ts.
import * as THREE from 'three';
import type { Shape } from '../items';
import { boulder, crystal, put } from '../shapes';
import { faceted, petal, soft, times, TONES, toward, tube, turned, veined, type Tones } from '../soft';
import { ball, bare, glint, join, O, round, TAU } from './pieces';

const one = (...solid: THREE.BufferGeometry[]): Shape => ({ solid: join(solid) });
const color = (c: number) => new THREE.Color(c);
const IVORY: Tones = [0xb58d63, 0xf0dcb0, 0xfff8e0];
/** Petals side by side around a middle, all leaning out by `lean`. */
const around = (n: number, y: number, r: number, long: number, wide: number, lean: number, tones: (i: number) => Tones, turn = 0) =>
  Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * TAU; return put(round(petal({ long, wide, thick: 0.02, bend: 0.25, belly: 0.5, tip: 1.4, sides: 8 }), tones(i), O, O, 1, veined), [Math.sin(a) * r, y, Math.cos(a) * r], [lean, a, 0]); });

/** Imps: one big thorn, still in its frill of petals. */
export const impThorn = () => {
  const dark = color(0x8a3a5c);
  return one(round(tube([[-0.06, 0.06, 0], [-0.09, 0.22, 0], [-0.03, 0.4, 0], [0.12, 0.52, 0]], t => 0.095 * (1 - t) ** 0.75 + 0.004, 30, 16), IVORY, O, O, 1, c => toward(c, dark, 0.7 * Math.max(0, 1 - c.p.y / 0.2))),
    ...around(9, 0.05, 0.05, 0.2, 0.085, 1.15, i => (i % 2 ? [0xa8286c, 0xe8558c, 0xff9cbc] : [0xc23b5a, 0xf5785f, 0xffb98a])).map(p => p.translate(-0.05, 0, 0)), glint([-0.105, 0.27, 0.07], [0.012, 0.045, 0.008], [0, 0, -0.1]));
};
/** Thistle cubs: the whole ring of golden petals. */
export const goldenMane = () => {
  const ring = (n: number, long: number, wide: number, r: number, z: number, turn: number, tones: Tones) => Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * TAU; return round(petal({ long, wide, thick: 0.022, bend: -0.2, belly: 0.5, tip: 1.5, sides: 8 }), tones, [Math.sin(a) * r, 0.29 + Math.cos(a) * r, z], [0, 0, -a], 1, veined); });
  return one(...ring(12, 0.2, 0.1, 0.1, -0.02, 0, [0xc4581e, 0xf08c2e, 0xffb95a]), ...ring(12, 0.15, 0.088, 0.095, 0.025, 0.5, [0xd88a20, 0xffc83c, 0xffeb94]),
    round(new THREE.TorusGeometry(0.1, 0.03, 9, 28), [0x8a5a24, 0xc98a38, 0xf0bd62], [0, 0.29, 0.035]), glint([-0.055, 0.375, 0.07], [0.025, 0.01, 0.008], [0, 0, 0.6]));
};
/** Honey hives: a drop of the best honey in a cup of dark wax. */
export const royalHoney = (): Shape => ({
  solid: join([round(turned([[0, 0], [0.13, 0], [0.2, 0.07], [0.225, 0.17], [0.2, 0.2], [0.17, 0.16], [0, 0.13]], 24, 6), [0x6a3b1c, 0xa9682c, 0xdc9c48]), ...Array.from({ length: 5 }, (_, i) => { const a = i / 5 * TAU; return round(ball(12, 9), TONES.gold, [Math.sin(a) * 0.205, 0.215, Math.cos(a) * 0.205], O, 0.028); })]),
  glow: join([round(turned([[0, 0.13], [0.15, 0.15], [0.165, 0.23], [0.125, 0.33], [0.055, 0.43], [0, 0.5]], 30, 26), [0xe07812, 0xffb02c, 0xffe48a]), glint([-0.075, 0.29, 0.115], [0.017, 0.05, 0.009], [-0.2, -0.5, -0.25])]),
});
/** Totterstacks: a stone that stands on its tip and never falls. */
export const steadyStone = () => one(
  round(ball(26, 20), [0x3f7f7c, 0x74bdaf, 0xc6f0dc], [0, 0.325, 0], O, [0.15, 0.2, 0.14]), round(new THREE.TorusGeometry(0.146, 0.012, 8, 36).rotateX(Math.PI / 2), [0xc9a86a, 0xfff0c4, 0xffffff], [0, 0.335, 0], [0, 0, 0.16], [1, 1, 0.94]),
  round(ball(20, 12), [0x68617c, 0xa59aa8, 0xe2d6d0], [0, 0.07, 0], O, [0.2, 0.07, 0.17]), glint([-0.065, 0.42, 0.102], [0.018, 0.035, 0.008], [-0.4, -0.45, -0.3]));
/** Whirligills: the curl from its very middle, which still seems to turn. */
export const whirlEye = (): Shape => {
  const y = 0.27, curl = (from: number, tones: Tones) => round(tube(Array.from({ length: 26 }, (_, i) => { const t = i / 25, a = from + t * TAU * 1.15, r = 0.05 + 0.175 * t; return [Math.sin(a) * r, y + Math.cos(a) * r, 0.05 * (1 - t)] as const; }), t => 0.02 + 0.03 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.7, 60, 10), tones);
  return { solid: join([curl(0, [0xb0653c, 0xeda565, 0xffd49a]), curl(TAU / 3, [0x2f7f80, 0x5fc0b4, 0xb4f0dc]), curl(TAU * 2 / 3, [0xc98a50, 0xf9cf94, 0xfff0cc])]), glow: join([round(ball(18, 14), [0x46b8a8, 0x9cf5dc, 0xf0fff8], [0, y, 0.055], O, 0.058)]) };
};
/** Bellstilts: its bell, whole, still with a bit of stalk and its clapper. */
export const wholeBell = (): Shape => {
  const deep = color(0x3f7cc0), y = 0.1;
  return { solid: join([
    round(turned([[0, 0.36], [0.06, 0.35], [0.115, 0.28], [0.125, 0.18], [0.15, 0.08], [0.215, 0.015], [0.2, 0.01], [0.12, 0.07], [0, 0.12]], 26, 30), [0x4f8fd0, 0x92cdf2, 0xe4f7ff], [0, y, 0], O, 1, c => toward(c, deep, 0.45 * Math.max(0, Math.cos(Math.atan2(c.p.x, c.p.z) * 5)) ** 6)),
    ...around(5, y + 0.03, 0.17, 0.11, 0.12, 1.75, () => [0x4f8fd0, 0xa4d8f6, 0xf0fbff]), round(tube([[0, y + 0.34, 0], [0.01, y + 0.41, 0], [0.07, y + 0.46, 0]], () => 0.02, 8, 8), TONES.leaf),
    ...[-1, 1].map(s => round(petal({ long: 0.12, wide: 0.06, thick: 0.014 }), TONES.leaf, [0, y + 0.35, 0], [0.1, 0, -s * 1.25], 1, veined)), glint([-0.07, y + 0.23, 0.094], [0.012, 0.045, 0.008], [-0.1, -0.5, 0.05])]),
  glow: join([round(ball(14, 10), [0xe0982c, 0xffd45c, 0xfff2b0], [0, y - 0.03, 0.05], O, 0.05)]) };
};
/** Fleecers: a lock of wool that is gold all through, tied with a red thread. */
export const goldenFleece = () => one(...([[0, 0.3, 0, 0.14], [-0.14, 0.27, 0, 0.105], [0.145, 0.275, 0, 0.1], [-0.08, 0.39, 0, 0.1], [0.075, 0.395, 0, 0.105], [-0.07, 0.24, 0.075, 0.09], [0.075, 0.245, 0.07, 0.085], [0, 0.34, 0.085, 0.085], [-0.04, 0.1, 0, 0.07], [0.045, 0.09, 0.02, 0.066]] as const)
  .map(([x, y, z, r]) => round(ball(18, 13), [0xc07a20, 0xf7c040, 0xfff0a8], [x, y, z], O, [r, r * 0.92, r * 0.9], c => times(c, 0.88 + 0.12 * Math.min(1, c.p.y / 0.25)))), ...[0.012, -0.014].map(d => round(new THREE.TorusGeometry(0.068, 0.018, 8, 22).rotateX(Math.PI / 2), TONES.coral, [0, 0.158 + d, 0.008])), glint([-0.045, 0.4, 0.125], [0.03, 0.012, 0.008], [-0.4, 0, 0.5]));
/** Oompaws: the horn as a whole, with a gold rim at its mouth. */
export const wholeHorn = () => {
  const dark = color(0x8a5a3c), way = [[0.2, 0.27, 0.02], [0.1, 0.15, 0.02], [-0.06, 0.1, 0], [-0.21, 0.19, -0.01], [-0.2, 0.36, 0], [-0.07, 0.43, 0.02], [0.02, 0.36, 0.05]] as const, end = [0.215, 0.29, 0.02] as const, tilt = [0, 0, -0.72] as const;
  return one(round(tube(way, t => 0.012 + 0.108 * (1 - t) ** 0.85 * (1 + 0.05 * Math.sin(t * 60)), 70, 18), IVORY, O, O, 1, c => toward(c, dark, 0.6 * Math.max(0, 1 - Math.hypot(c.p.x - 0.02, c.p.y - 0.36, c.p.z - 0.05) / 0.17))),
    round(new THREE.TorusGeometry(0.12, 0.027, 10, 30).rotateX(Math.PI / 2), TONES.gold, end, tilt), bare(round(ball(18, 8), [0x4a2f28, 0x6e4636, 0x8a5a44], end, tilt, [0.106, 0.012, 0.106])),
    ...[0.012, -0.014].map(d => round(new THREE.TorusGeometry(0.093, 0.014, 8, 24).rotateY(Math.PI / 2), TONES.coral, [-0.03 + d, 0.102, 0.002])));
};
/** Moletains: a stone broken open, with something warm that beats inside. */
export const mountainHeart = (): Shape => {
  const half = (s: number) => soft(faceted(boulder(0.19, s > 0 ? 5 : 21, 1)).applyMatrix4(new THREE.Matrix4().makeRotationZ(-s * 0.32).multiply(new THREE.Matrix4().makeScale(0.68, 1.12, 0.85))).translate(s * 0.165, 0.21, -0.02), [0x3a3f63, 0x7f8cb4, 0xd3def4]);
  return { solid: join([half(-1), half(1)]), glow: join(([[0, 0.02, 0.075, 0.44, 0, 0], [-0.045, 0.06, 0.05, 0.3, 0.22, 0.5], [0.05, 0.07, 0.048, 0.27, -0.25, 0.2]] as const).map(([x, z, r, tall, lean, turn]) => put(soft(faceted(crystal(r, tall)).rotateY(turn), [0xd8402c, 0xff8a4a, 0xffd890]), [x, 0.04, z], [0, 0, lean]))) };
};

/** The Wartlock again: one of its warts, gold all through, on a bit of moss. */
export const goldenWart = () => one(round(ball(26, 18), TONES.leaf, [0, 0.07, 0], O, [0.24, 0.075, 0.2], c => times(c, 1 + 0.12 * Math.sin(c.p.x * 60) * Math.sin(c.p.z * 60))),
  round(ball(28, 20), TONES.gold, [0, 0.21, 0], O, [0.165, 0.16, 0.15]), ...([[-0.1, 0.33, 0.05, 0.062], [0.095, 0.345, 0.03, 0.07], [0.0, 0.38, -0.02, 0.055], [0.135, 0.2, 0.08, 0.048], [-0.135, 0.19, 0.07, 0.052], [0.01, 0.22, 0.145, 0.045]] as const).map(([x, y, z, r]) => round(ball(16, 12), TONES.gold, [x, y, z], O, r)), glint([-0.06, 0.28, 0.135], [0.024, 0.036, 0.008], [-0.3, -0.35, -0.4]));
/** The Seamantis again: a blade of her shears, with her green thread around its ring. */
export const shearBlade = () => {
  const silver: Tones = [0x5f7aa8, 0xb9cfe6, 0xffffff];
  return one(put(join([round(tube([[0, 0.17, 0], [0.045, 0.3, 0], [0.04, 0.45, 0], [-0.03, 0.6, 0]], t => 0.055 * (1 - t) ** 0.6 + 0.003, 26, 12), silver, O, O, [1, 1, 0.45]), round(new THREE.TorusGeometry(0.082, 0.028, 10, 28), TONES.gold, [0, 0.085, 0]), round(ball(14, 10), TONES.gold, [0.008, 0.2, 0.02], O, 0.032),
    ...[0.18, 0.5, 0.82].map(a => round(new THREE.TorusGeometry(0.037, 0.014, 7, 16).rotateY(Math.PI / 2), [0x349c1c, 0x83ea3e, 0xcbff94], [Math.sin(-a) * 0.082, 0.085 - Math.cos(a) * 0.082, 0], [0, 0, -a])), glint([0.03, 0.36, 0.024], [0.008, 0.07, 0.006])]), [0.1, 0.02, 0], [0, 0, 0.36]));
};
/** The Bellwether again: the clapper of its bell, with a spark that never goes out. */
export const goldenClapper = (): Shape => ({
  solid: join([round(ball(26, 18), TONES.gold, [0, 0.14, 0], O, [0.145, 0.135, 0.145]), round(ball(18, 12), TONES.gold, [0, 0.03, 0], O, [0.06, 0.035, 0.06]), round(tube([[0, 0.24, 0], [0, 0.36, 0], [0, 0.46, 0]], t => 0.036 - 0.012 * t, 10, 12), TONES.gold), round(new THREE.TorusGeometry(0.05, 0.02, 9, 22), [0x7d84ad, 0xcfd6ea, 0xffffff], [0, 0.505, 0]),
    glint([-0.06, 0.2, 0.115], [0.022, 0.04, 0.008], [-0.3, -0.4, -0.35])]),
  glow: join([bare(round(tube([[-0.13, 0.27, 0.07], [-0.03, 0.3, 0.06], [-0.05, 0.25, 0.1], [0.06, 0.29, 0.07], [0.035, 0.235, 0.11], [0.15, 0.26, 0.05]], () => 0.013, 40, 6), [0xffd84a, 0xfff08a, 0xffffff]))]),
});
