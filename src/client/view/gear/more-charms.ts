// The shapes of the patches for Life Steal, Speed, cooldowns and critical hits, and of those that make chains. They follow the same rules as in charms.ts.
import * as THREE from 'three';
import { eye, onEgg, spot } from '../face';
import type { Shape } from '../items';
import type { Element, Spell } from '../../../rules/patchwork';
import { faceted, petal, TONES, tube, turned, type Three, type Tones } from '../soft';
import { ball, bare, charmRing, join, O, round, stitch, TAU, V } from './pieces';

const one = (...solid: THREE.BufferGeometry[]): Shape => ({ solid: join(solid) });
const { bark: BARK, wood: WOOD, cream: CREAM } = TONES;
const DARK: Tones = [0x33263f, 0x584866, 0x82708f], RED: Tones = [0xa62c3f, 0xe8504a, 0xff8f73], GOLD: Tones = [0xb8743c, 0xf2b63d, 0xffdf86], WING: Tones = [0x8fc7d6, 0xc4eaf2, 0xf2fdff], VIOLET: Tones = [0x4b3078, 0x7d59a6, 0xb394d6], TEAL: Tones = [0x2a7f86, 0x4fb8bd, 0xa6e8e0];
type Egg = { at: Three; size: Three };
/** Two eyes and two pink cheeks on something round. */
const face = (egg: Egg, wide: number, up: number, big = 0.05) => [-1, 1].flatMap(s => [...onEgg(egg, s * wide, up, 0.003, eye(big, big * 1.08)), ...onEgg(egg, s * (wide + big * 0.8), up - big * 0.95, 0.002, [spot(0xf08fb0, O, [big * 0.42, big * 0.27, 0.005])])]);
/** The same on a flat front. */
const flat = (x: number, y: number, z: number, wide: number, big = 0.05) => [-1, 1].flatMap(s => [...eye(big, big * 1.08).map(g => g.translate(x + s * wide, y, z)), spot(0xf08fb0, [x + s * (wide + big * 0.8), y - big * 0.95, z], [big * 0.42, big * 0.27, 0.005])]);
const wing = (x: number, y: number, turn: number, long: number, wide: number, tones = WING) => round(petal({ long, wide, thick: 0.014, bend: 0.05, tip: 2 }), tones, [x, y, -0.04], [0, 0, turn]);
const stick = (points: readonly Three[], r: number, tones: Tones) => round(tube(points, () => r, 8, 6), tones);
const disc = (r: number, thick: number, tones: Tones, at: Three) => round(new THREE.CylinderGeometry(r, r * 1.03, thick, 32).rotateX(Math.PI / 2), tones, at);
/** The same, lying down. */
const disc2 = (r: number, thick: number, tones: Tones, y: number) => round(new THREE.CylinderGeometry(r, r * 0.92, thick, 32), tones, [0, y, 0]);
const box = (w: number, h: number, d: number, tones: Tones, at: Three) => round(new THREE.BoxGeometry(w, h, d, 4, 6, 2), tones, at);

export const mosquito = () => {
  const head: Egg = { at: [0, 0.3, 0.02], size: [0.115, 0.1, 0.1] };
  return one(round(ball(20, 14), RED, [0, 0.13, 0], O, [0.075, 0.13, 0.075]), round(ball(20, 14), [0x5d4d8a, 0x8d7bb8, 0xbcaedc], head.at, O, head.size), ...face(head, 0.05, 0.01, 0.042),
    wing(-0.06, 0.26, 0.95, 0.24, 0.12), wing(0.06, 0.26, -0.95, 0.24, 0.12), round(new THREE.ConeGeometry(0.018, 0.14, 10).rotateX(Math.PI), CREAM, [0, 0.2, 0.125]),
    ...[-1, 1].flatMap(s => [stick([[s * 0.05, 0.16, 0], [s * 0.17, 0.12, 0.02], [s * 0.2, 0, 0.03]], 0.009, DARK), stick([[s * 0.04, 0.39, 0.02], [s * 0.08, 0.45, 0.03]], 0.008, DARK)]), charmRing(0.42, 0, -0.02, 0.045));
};
export const stagBeetle = () => {
  const head: Egg = { at: [0, 0.3, 0.03], size: [0.13, 0.09, 0.09] };
  return one(round(ball(24, 16), VIOLET, [0, 0.155, 0], O, [0.16, 0.16, 0.12]), stick([[0, 0.29, 0.07], [0, 0.16, 0.122], [0, 0.03, 0.078]], 0.007, DARK), round(ball(20, 14), [0x5d3d86, 0x9270bd, 0xc6abe6], head.at, O, head.size), ...face(head, 0.055, 0.0, 0.042),
    ...[-1, 1].flatMap(s => [round(tube([[s * 0.06, 0.36, 0], [s * 0.14, 0.42, 0], [s * 0.11, 0.52, 0]], t => 0.03 * (1 - t) + 0.007, 10, 8), RED), round(tube([[s * 0.11, 0.42, 0], [s * 0.05, 0.47, 0]], t => 0.016 * (1 - t) + 0.005, 5, 7), RED), ...[0.22, 0.13, 0.05].map(y => stick([[s * 0.13, y, 0], [s * 0.22, y - 0.02, 0.01]], 0.011, DARK))]), charmRing(0.42, 0, -0.03, 0.045));
};
export const luckyPenny = () => one(
  disc(0.21, 0.05, [0x9a5530, 0xd98a3d, 0xffc27a], [0, 0.22, 0]), disc(0.165, 0.02, [0xb8743c, 0xf2b45c, 0xffdf9a], [0, 0.22, 0.03]), round(new THREE.TorusGeometry(0.195, 0.016, 8, 36), GOLD, [0, 0.22, 0.026]),
  ...[45, 135, 225, 315].map(a => { const t = a / 360 * TAU; return round(ball(12, 8), TONES.leaf, [Math.sin(t) * 0.042, 0.275 + Math.cos(t) * 0.042, 0.045], O, [0.036, 0.036, 0.012]); }), ...flat(0, 0.17, 0.042, 0.055, 0.04), charmRing(0.46, 0, 0, 0.045));
export const spinningTop = () => one(
  round(new THREE.LatheGeometry([[0.002, 0], [0.03, 0.04], [0.2, 0.2], [0.215, 0.25], [0.16, 0.31], [0.05, 0.35], [0.032, 0.37], [0.032, 0.46], [0.002, 0.47]].map(([x, y]) => new THREE.Vector2(x, y)), 28), RED, [0, 0, 0]),
  round(new THREE.TorusGeometry(0.205, 0.022, 8, 36).rotateX(Math.PI / 2), GOLD, [0, 0.225, 0]), round(new THREE.TorusGeometry(0.13, 0.014, 8, 30).rotateX(Math.PI / 2), CREAM, [0, 0.13, 0]), round(ball(14, 10), GOLD, [0, 0.47, 0], O, 0.045),
  ...flat(0, 0.265, 0.198, 0.06, 0.04), charmRing(0.55, 0, 0, 0.045));
export const grasshopper = () => {
  const GREEN: Tones = [0x4f8a35, 0x8fce58, 0xc5e88a], head: Egg = { at: [0, 0.3, 0.08], size: [0.13, 0.115, 0.11] };
  return one(round(ball(22, 14), GREEN, [0, 0.17, -0.06], [0.5, 0, 0], [0.11, 0.1, 0.22]), round(ball(20, 14), GREEN, head.at, O, head.size), ...face(head, 0.055, 0.005, 0.044),
    ...[-1, 1].flatMap(s => [stick([[s * 0.1, 0.14, -0.08], [s * 0.2, 0.38, -0.12], [s * 0.22, 0, -0.2]], 0.024, GREEN), stick([[s * 0.07, 0.12, 0.05], [s * 0.13, 0, 0.1]], 0.012, DARK), stick([[s * 0.05, 0.4, 0.09], [s * 0.1, 0.5, 0.1], [s * 0.17, 0.53, 0.08]], 0.008, DARK)]), charmRing(0.45, 0, 0.03, 0.045));
};
export const handMirror = () => one(
  round(new THREE.CylinderGeometry(0.032, 0.042, 0.2, 16), WOOD, [0, 0.08, 0]), disc(0.17, 0.05, GOLD, [0, 0.33, 0]), disc(0.135, 0.014, WING, [0, 0.33, 0.025]), round(new THREE.TorusGeometry(0.155, 0.018, 8, 36), GOLD, [0, 0.33, 0.022]), ...flat(0, 0.33, 0.036, 0.05, 0.04), charmRing(0.55, 0, 0, 0.045));
export const prizePumpkin = () => {
  const ORANGE: Tones = [0xb8561f, 0xf08c36, 0xffb765], egg: Egg = { at: [0, 0.2, 0.03], size: [0.17, 0.2, 0.2] };
  return one(...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return round(ball(16, 12), ORANGE, [Math.sin(a) * 0.12, 0.2, Math.cos(a) * 0.12], O, [0.12, 0.19, 0.12]); }), round(ball(20, 14), ORANGE, egg.at, O, egg.size), ...face(egg, 0.07, 0.0, 0.05), stick([[0, 0.36, 0], [0.01, 0.44, 0], [0.06, 0.49, 0]], 0.03, TONES.leaf),
    disc(0.055, 0.02, [0xb8743c, 0xffd45a, 0xffeeb0], [0.13, 0.09, 0.2]), charmRing(0.5, 0, 0, 0.045));
};
export const dragonfly = () => {
  const head: Egg = { at: [0, 0.36, 0.02], size: [0.1, 0.09, 0.085] };
  return one(round(tube([[0, 0.31, 0], [0, 0.15, 0], [0, 0.01, 0]], t => 0.045 - 0.022 * t, 14, 12), TEAL), ...[0.23, 0.16, 0.09].map(y => round(new THREE.TorusGeometry(0.036, 0.006, 6, 18).rotateX(Math.PI / 2), CREAM, [0, y, 0])), round(ball(20, 14), [0x2f8f96, 0x68cbcd, 0xb9f0e6], head.at, O, head.size), ...face(head, 0.05, 0.005, 0.044),
    wing(-0.03, 0.29, 1.35, 0.27, 0.1), wing(0.03, 0.29, -1.35, 0.27, 0.1), wing(-0.03, 0.25, 1.75, 0.23, 0.085), wing(0.03, 0.25, -1.75, 0.23, 0.085), charmRing(0.47, 0, -0.01, 0.045));
};
export const pocketWatch = () => one(
  disc(0.2, 0.07, GOLD, [0, 0.21, 0]), disc(0.16, 0.012, CREAM, [0, 0.21, 0.038]), round(new THREE.TorusGeometry(0.18, 0.02, 8, 36), GOLD, [0, 0.21, 0.036]),
  ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return bare(round(ball(8, 6), DARK, [Math.sin(a) * 0.135, 0.21 + Math.cos(a) * 0.135, 0.046], O, i % 3 ? 0.006 : 0.011)); }),
  stick([[0, 0.21, 0.052], [0, 0.31, 0.052]], 0.008, RED), stick([[0, 0.21, 0.052], [0.065, 0.25, 0.052]], 0.01, RED), ...flat(0, 0.155, 0.046, 0.05, 0.034), round(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 14), GOLD, [0, 0.425, 0]), charmRing(0.49, 0, 0, 0.05));
export const hourglass = () => one(
  ...[0.035, 0.425].map(y => disc2(0.15, 0.05, WOOD, y)), ...[-1, 1].flatMap(s => [stick([[s * 0.125, 0.05, 0], [s * 0.125, 0.41, 0]], 0.016, GOLD)]),
  round(new THREE.LatheGeometry([[0.002, 0.06], [0.1, 0.065], [0.105, 0.12], [0.07, 0.185], [0.018, 0.23], [0.07, 0.275], [0.105, 0.34], [0.1, 0.395], [0.002, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 26), WING),
  round(new THREE.ConeGeometry(0.108, 0.075, 24), GOLD, [0, 0.1, 0]), round(new THREE.CylinderGeometry(0.109, 0.075, 0.055, 24), GOLD, [0, 0.312, 0]), ...flat(0, 0.36, 0.102, 0.045, 0.034), charmRing(0.49, 0, 0, 0.045));
export const clothespin = () => one(
  ...[-1, 1].map(s => round(new THREE.BoxGeometry(0.085, 0.4, 0.09, 3, 6, 2), WOOD, [s * 0.055, 0.23, 0], [0, 0, s * 0.09])), stick([[-0.13, 0.29, 0.05], [0.13, 0.29, 0.05]], 0.02, GOLD), round(new THREE.TorusGeometry(0.04, 0.014, 8, 24), GOLD, [0, 0.29, 0.06]), ...flat(0, 0.17, 0.05, 0.05, 0.04), charmRing(0.47, 0, 0, 0.045));
export const clothesline = () => one(
  ...[-1, 1].map(s => stick([[s * 0.27, 0, 0], [s * 0.27, 0.42, 0]], 0.024, WOOD)), stick([[-0.27, 0.4, 0], [0, 0.35, 0], [0.27, 0.4, 0]], 0.011, CREAM),
  ...([[-1, RED], [1, TEAL]] as const).flatMap(([s, tones]) => [box(0.17, 0.19, 0.03, tones, [s * 0.115, 0.26, 0]), ...flat(s * 0.115, 0.25, 0.018, 0.034, 0.028), ...[-1, 1].map(e => box(0.022, 0.06, 0.05, GOLD, [s * 0.115 + e * 0.06, 0.365, 0]))]), charmRing(0.46, 0, 0, 0.045));
export const cuckooClock = () => {
  const head: Egg = { at: [0, 0.335, 0.13], size: [0.06, 0.056, 0.055] };
  return one(box(0.3, 0.3, 0.14, WOOD, [0, 0.24, 0]), ...[-1, 1].map(s => round(new THREE.BoxGeometry(0.28, 0.045, 0.2, 4, 2, 2), RED, [s * 0.1, 0.435, 0], [0, 0, -s * 0.62])),
    disc(0.095, 0.02, CREAM, [0, 0.175, 0.075]), round(new THREE.TorusGeometry(0.095, 0.013, 8, 30), GOLD, [0, 0.175, 0.082]), stick([[0, 0.175, 0.095], [0, 0.235, 0.095]], 0.009, DARK), stick([[0, 0.175, 0.095], [0.045, 0.155, 0.095]], 0.009, DARK),
    disc(0.07, 0.012, DARK, [0, 0.335, 0.072]), round(ball(18, 12), TEAL, head.at, O, head.size), ...face(head, 0.026, 0.008, 0.024), round(new THREE.ConeGeometry(0.016, 0.05, 10).rotateX(Math.PI / 2), GOLD, [0, 0.322, 0.2]),
    ...[-1, 1].flatMap(s => [stick([[s * 0.08, 0.1, 0.02], [s * 0.08, 0.0, 0.02]], 0.007, GOLD), round(ball(12, 10), GOLD, [s * 0.08, -0.02, 0.02], O, [0.024, 0.042, 0.024])]), charmRing(0.56, 0, 0, 0.045));
};
export const woodpecker = () => {
  const head: Egg = { at: [0.02, 0.35, 0], size: [0.105, 0.1, 0.095] };
  return one(round(ball(20, 14), CREAM, [0, 0.19, 0], [0, 0, 0.2], [0.11, 0.17, 0.1]), round(ball(20, 14), CREAM, head.at, O, head.size), ...face(head, 0.045, 0.005, 0.04), round(new THREE.ConeGeometry(0.028, 0.17, 12).rotateX(Math.PI / 2), GOLD, [0.02, 0.33, 0.165]),
    ...[-0.06, 0, 0.06].map((x, i) => round(petal({ long: 0.13, wide: 0.07, thick: 0.03, tip: 1.5 }), RED, [0.02 + x * 0.6, 0.42, -0.01], [0, 0, -x * 6 + (i - 1) * 0.1])), ...[-1, 1].map(s => round(ball(14, 10), DARK, [s * 0.1, 0.18, -0.01], [0, 0, s * 0.18], [0.035, 0.12, 0.07])), round(petal({ long: 0.16, wide: 0.1, thick: 0.02, tip: 1.2 }), DARK, [0, 0.1, -0.08], [2.4, 0, 0]), charmRing(0.5, 0.02, -0.05, 0.045));
};
export const crowFeather = () => one(
  round(petal({ long: 0.4, wide: 0.19, thick: 0.02, bend: 0.12, tip: 1.6 }), [0x2f3155, 0x575a8c, 0x9ea3d8], [-0.08, 0.1, 0], [0, 0, -0.42]), stick([[-0.13, 0, 0.012], [-0.05, 0.18, 0.02], [0.08, 0.46, 0.02]], 0.011, CREAM), charmRing(0.03, -0.12, 0, 0.045));
export const hedgehog = () => {
  const head: Egg = { at: [0, 0.14, 0.1], size: [0.13, 0.115, 0.11] };
  return one(round(ball(22, 14), [0x4f3428, 0x7d5644, 0xab8062], [0, 0.17, -0.03], O, [0.2, 0.17, 0.17]),
    ...Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, up = 0.15 + (i / 34) * 0.85, r = Math.sqrt(1 - up * up), n = new THREE.Vector3(Math.sin(a) * r, up, Math.cos(a) * r - 0.3).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n), e = new THREE.Euler().setFromQuaternion(q); return round(new THREE.ConeGeometry(0.03, 0.1, 7), [0x5f4032, 0x9b7258, 0xe6cfa8], [n.x * 0.2, 0.17 + n.y * 0.18, -0.03 + n.z * 0.18], [e.x, e.y, e.z]); }),
    round(ball(18, 12), [0xc99a6c, 0xf6d9b0, 0xfff0d6], head.at, O, head.size), ...face(head, 0.058, 0.02, 0.044), round(ball(10, 8), DARK, [0, 0.13, 0.215], O, 0.024), charmRing(0.42));
};
export const slingshot = () => one(
  stick([[0, 0, 0], [0, 0.2, 0]], 0.036, WOOD), ...[-1, 1].map(s => stick([[0, 0.17, 0], [s * 0.1, 0.25, 0], [s * 0.15, 0.42, 0]], 0.03, WOOD)), round(new THREE.CylinderGeometry(0.043, 0.043, 0.05, 16), TEAL, [0, 0.09, 0]),
  ...[-1, 1].map(s => stick([[s * 0.15, 0.4, 0.02], [0, 0.34, 0.05]], 0.011, RED)), round(ball(16, 12), GOLD, [0, 0.35, 0.06], O, 0.05), ...flat(0, 0.355, 0.108, 0.022, 0.018), charmRing(-0.01, 0, 0, 0.045));
export const firecracker = () => one(
  round(new THREE.CylinderGeometry(0.115, 0.115, 0.32, 28, 4), RED, [0, 0.18, 0]), ...[0.05, 0.31].map(y => round(new THREE.CylinderGeometry(0.12, 0.12, 0.045, 28), GOLD, [0, y, 0])), round(ball(18, 8), CREAM, [0, 0.34, 0], O, [0.105, 0.02, 0.105]),
  ...flat(0, 0.19, 0.118, 0.042, 0.036), stick([[0, 0.34, 0], [0.02, 0.42, 0], [0.09, 0.45, 0]], 0.009, BARK), round(faceted(new THREE.OctahedronGeometry(0.045)), GOLD, [0.11, 0.455, 0]), charmRing(0.4, -0.08, 0, 0.045));
export const domino = () => one(
  box(0.25, 0.44, 0.07, CREAM, [0, 0.23, 0]), stitch(V(-0.1, 0.23, 0.038), V(0.1, 0.23, 0.038), DARK, 0.007), ...([[-0.06, 0.39], [0.06, 0.39], [0, 0.34], [-0.06, 0.29], [0.06, 0.29]] as const).map(([x, y]) => bare(round(ball(12, 8), RED, [x, y, 0.036], O, [0.024, 0.024, 0.008]))), ...flat(0, 0.14, 0.038, 0.05, 0.04), charmRing(0.48, 0, 0, 0.045));
export const snowball = () => {
  const egg: Egg = { at: [0, 0.21, 0], size: [0.21, 0.205, 0.2] };
  return one(round(ball(28, 20), [0x9cc8de, 0xe0f1fa, 0xffffff], egg.at, O, egg.size), ...face(egg, 0.075, -0.02, 0.052), ...[0, 1, 2].flatMap(i => onEgg(egg, 0, 0.115, 0.004, [bare(round(new THREE.BoxGeometry(0.012, 0.09, 0.008), [0x4a94b8, 0x6cb4d6, 0x9ad4ea], O, [0, 0, i * Math.PI / 3]))])), charmRing(0.44));
};
/** A small iron pot with a face, its lid pushed up by berry-red bubbles. */
export const simmeringPot = () => {
  const pot: Egg = { at: [0, 0.17, 0], size: [0.2, 0.16, 0.19] }, iron: Tones = [0x33405e, 0x566892, 0x8fa3cc], berry: Tones = [0xa8264c, 0xe8557a, 0xffa3b5];
  return one(round(ball(28, 20), iron, pot.at, O, pot.size), round(new THREE.TorusGeometry(0.175, 0.024, 10, 32).rotateX(Math.PI / 2), iron, [0, 0.275, 0]), round(ball(22, 10), berry, [0, 0.285, 0], O, [0.165, 0.03, 0.16]), ...face(pot, 0.07, -0.005, 0.05),
    ...[-1, 1].flatMap(s => [round(new THREE.TorusGeometry(0.042, 0.016, 8, 20), GOLD, [s * 0.215, 0.215, 0]), round(ball(10, 8), iron, [s * 0.1, 0.015, 0.03], O, [0.032, 0.03, 0.032])]),
    ...([[-0.1, 0.315, 0.06, 0.05], [0.09, 0.32, 0.07, 0.06], [0, 0.31, 0.1, 0.035]] as const).map(([x, y, z, r]) => round(ball(16, 12), berry, [x, y, z], O, r)),
    round(ball(22, 12), iron, [0.01, 0.37, -0.02], [0, 0, -0.2], [0.17, 0.05, 0.16]), round(ball(14, 10), GOLD, [0.025, 0.43, -0.02], O, 0.034), charmRing(0.47, 0.03, -0.03, 0.045));
};
export const jamJar = () => one(
  round(turned([[0, 0], [0.14, 0.005], [0.165, 0.04], [0.165, 0.24], [0.13, 0.29], [0, 0.29]], 16, 28), [0x8a2444, 0xd0406a, 0xf58aa6]), round(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 26), WING, [0, 0.3, 0]),
  round(turned([[0.19, 0.29], [0.15, 0.32], [0.14, 0.355], [0, 0.375]], 10, 26), GOLD), round(new THREE.TorusGeometry(0.145, 0.012, 7, 28).rotateX(Math.PI / 2), RED, [0, 0.315, 0]), box(0.17, 0.13, 0.02, CREAM, [0, 0.14, 0.16]), ...flat(0, 0.15, 0.172, 0.04, 0.034), charmRing(0.42));
export const echoShell = () => {
  const egg: Egg = { at: [0, 0.19, 0.01], size: [0.16, 0.15, 0.08] };
  return one(...[-2, -1, 0, 1, 2].map(i => round(petal({ long: 0.36 - Math.abs(i) * 0.02, wide: 0.13, thick: 0.05, bend: 0.1, tip: 2.6 }), i % 2 ? [0xb85f68, 0xf0908c, 0xffc6ba] : [0xc4707a, 0xf8b0a8, 0xffdccf], [0, 0.04, -0.01], [0, 0, -i * 0.42])), round(ball(20, 14), [0xc4707a, 0xf8b0a8, 0xffdccf], egg.at, O, egg.size), ...face(egg, 0.06, 0, 0.044), round(ball(14, 8), CREAM, [0, 0.04, 0.02], O, [0.09, 0.035, 0.05]), charmRing(0.44));
};
export const candle = () => one(
  disc2(0.2, 0.035, GOLD, 0.02), round(new THREE.TorusGeometry(0.045, 0.013, 8, 20), GOLD, [0.225, 0.045, 0]), round(turned([[0, 0.03], [0.115, 0.035], [0.12, 0.26], [0.1, 0.285], [0, 0.28]], 14, 26), CREAM), ...flat(0, 0.14, 0.118, 0.042, 0.036),
  stick([[0, 0.28, 0], [0, 0.33, 0]], 0.008, DARK), round(ball(18, 14), [0xd9602e, 0xf2803d, 0xffb066], [0, 0.385, 0], O, [0.052, 0.085, 0.05]), bare(round(ball(12, 10), [0xffc23d, 0xffdf6a, 0xfff6c0], [0, 0.365, 0.03], O, [0.03, 0.05, 0.028])), charmRing(0.46, 0, 0, 0.04));
export const stormKite = () => {
  const half = (s: number, y: number, tones: Tones) => { const shape = new THREE.Shape([[0, 0.27], [s * 0.18, 0.27], [0, y]].map(([a, b]) => new THREE.Vector2(a, b))); return round(faceted(new THREE.ExtrudeGeometry(shape, { depth: 0.024, bevelEnabled: false })), tones, [0, 0, -0.012]); }, bow = (x: number, y: number, tones: Tones) => [-1, 1].map(s => round(ball(10, 8), tones, [x + s * 0.03, y, 0], [0, 0, s * 0.4], [0.032, 0.02, 0.014]));
  return one(half(1, 0.47, [0x7a6bc2, 0xa79be0, 0xd2caf6]), half(-1, 0.47, [0x5f529f, 0x7d6fc4, 0xb0a4ea]), half(1, 0.08, [0x4b3f88, 0x6d5fb4, 0x9a8dda]), half(-1, 0.08, [0x43387c, 0x5f529f, 0x8c7fcc]),
    stick([[0, 0.08, 0.016], [0, 0.47, 0.016]], 0.007, DARK), stick([[-0.18, 0.27, 0.016], [0.18, 0.27, 0.016]], 0.007, DARK), stick([[0.03, 0.43, 0.026], [-0.025, 0.36, 0.026], [0.03, 0.355, 0.026], [-0.02, 0.29, 0.026]], 0.012, GOLD), ...flat(0, 0.21, 0.018, 0.036, 0.03),
    stick([[0, 0.08, 0], [0.04, 0.04, 0], [-0.03, 0, 0]], 0.006, DARK), ...bow(0.035, 0.045, GOLD), ...bow(-0.025, 0.005, TEAL), charmRing(0.47, 0, 0, 0.04));
};
export const seedling = () => one(
  round(turned([[0, 0], [0.11, 0.005], [0.145, 0.2], [0, 0.2]], 12, 26), [0xa2502c, 0xd97a4a, 0xf4a878]), round(new THREE.CylinderGeometry(0.17, 0.165, 0.055, 26), [0xb8623a, 0xee9a62, 0xffc496], [0, 0.215, 0]), bare(round(ball(16, 8), BARK, [0, 0.24, 0], O, [0.14, 0.014, 0.14])), ...flat(0, 0.11, 0.142, 0.044, 0.036),
  stick([[0, 0.24, 0], [0.008, 0.31, 0], [0, 0.35, 0]], 0.012, TONES.leaf), ...[-1, 1].map(s => round(petal({ long: 0.19, wide: 0.11, thick: 0.02, bend: 0.05, tip: 1.6 }), TONES.leaf, [0, 0.335, 0], [0, 0, -s * 0.95])), charmRing(0.4, 0, -0.02, 0.045));
export const rainbowRibbon = () => one(
  ...([[1, [0xb8743c, 0xffc93f, 0xffe594], [0xb84d22, 0xf2803d, 0xffb27e]], [-1, [0x3f8840, 0x6fbb5a, 0xaee08c], [0x5a4a9c, 0x8d7bd0, 0xc0b2f0]]] as const).flatMap(([s, outer, inner]) => [round(ball(20, 14), outer, [s * 0.125, 0.29, 0], [0, 0, s * 0.25], [0.12, 0.1, 0.05]), round(ball(16, 12), inner, [s * 0.13, 0.295, 0.03], [0, 0, s * 0.25], [0.072, 0.058, 0.035])]),
  round(petal({ long: 0.27, wide: 0.1, thick: 0.02, tip: 0.6 }), RED, [0, 0.27, -0.01], [0, 0, 2.72]), round(petal({ long: 0.27, wide: 0.1, thick: 0.02, tip: 0.6 }), [0x2f6f9c, 0x58a8d8, 0xa0d6f2], [0, 0.27, -0.01], [0, 0, -2.72]),
  round(ball(20, 14), CREAM, [0, 0.29, 0.03], O, [0.066, 0.062, 0.05]), ...flat(0, 0.295, 0.08, 0.026, 0.024), charmRing(0.36, 0, 0, 0.045));

/** The patches that turn something into an element, and those that change what elements do: a round button of felt in its color, with a small sign of it on top. A new element needs its colors and its sign here, and in scripts/items/elements.mjs for its picture. */
const FELT: Record<Element | 'braid' | 'cup' | 'honey' | 'tinder' | 'owl' | 'frog' | 'pinwheel' | 'ring' | 'gnome' | 'bath' | 'bead' | 'barrel' | 'swallow' | 'moon' | 'thistle' | 'drum' | 'turtle' | 'burdock' | 'kerchief' | 'daisy' | 'chime' | 'cat' | 'lantern', { button: Tones; sign: () => THREE.BufferGeometry[] }> = {
  fire: { button: [0xb8431f, 0xf0743a, 0xffa86a], sign: () => [round(ball(18, 14), [0xd9602e, 0xffb03d, 0xffd97a], [0, 0.4, 0], O, [0.07, 0.11, 0.05])] },
  lightning: { button: [0x5a4a9c, 0x8d7bd0, 0xc0b2f0], sign: () => [stick([[0.05, 0.5, 0], [-0.04, 0.42, 0], [0.04, 0.4, 0], [-0.03, 0.32, 0]], 0.024, GOLD)] },
  life: { button: [0x3f8840, 0x6fbb5a, 0xaee08c], sign: () => [-1, 1].map(s => round(petal({ long: 0.17, wide: 0.1, thick: 0.02, bend: 0.05, tip: 1.6 }), TONES.leaf, [0, 0.34, 0], [0, 0, -s * 0.8])) },
  wind: { button: [0x3f9a94, 0x6cc7bd, 0xb4ebe0], sign: () => [stick([[-0.09, 0.36, 0], [0.04, 0.37, 0], [0.08, 0.42, 0], [0.04, 0.47, 0], [0, 0.44, 0]], 0.02, CREAM), stick([[-0.05, 0.31, 0], [0.1, 0.32, 0]], 0.016, CREAM)] },
  shadow: { button: [0x2a1740, 0x4d2d73, 0x8656b8], sign: () => [round(new THREE.TorusGeometry(0.07, 0.026, 8, 24, 4.2).rotateZ(0.95), [0x7a3fb0, 0xb06ae6, 0xdcaeff], [0, 0.4, 0])] },
  radiance: { button: [0xc98a24, 0xf6c343, 0xffe594], sign: () => [round(ball(18, 12), [0xf2a531, 0xffd257, 0xfff0a6], [0, 0.4, 0], O, [0.05, 0.05, 0.03]), ...Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return stick([[Math.sin(a) * 0.065, 0.4 + Math.cos(a) * 0.065, 0], [Math.sin(a) * 0.1, 0.4 + Math.cos(a) * 0.1, 0]], 0.011, GOLD); })] },
  braid: { button: [0xc97a86, 0xf4b6bc, 0xffe2e2], sign: () => ([[0, [0xb8431f, 0xf0743a, 0xffa86a]], [Math.PI, [0x3f9a94, 0x6cc7bd, 0xb4ebe0]]] as const).map(([from, tones]) => stick(Array.from({ length: 15 }, (_, i) => [-0.13 + i * 0.26 / 14, 0.4 + 0.045 * Math.sin(i * 0.9 + from), 0.03 * Math.cos(i * 0.9 + from)] as const), 0.021, tones)) },
  cup: { button: [0x8a5240, 0xb0714a, 0xe3b478], sign: () => [round(turned([[0, 0.34], [0.05, 0.35], [0.09, 0.42], [0.095, 0.45], [0, 0.44]], 10, 24), BARK)] },
  honey: { button: [0xc9781c, 0xf0a530, 0xffd98a], sign: () => [round(ball(18, 14), [0xe08a1c, 0xffc23d, 0xffe9a0], [0, 0.39, 0], O, [0.055, 0.075, 0.045])] },
  owl: { button: [0x2f2a52, 0x4d4680, 0x8078b8], sign: () => [round(ball(18, 14), [0x5a4a86, 0x8470b8, 0xb8a6e0], [0, 0.39, 0], O, [0.09, 0.075, 0.05]), ...[-1, 1].flatMap(s => [stick([[s * 0.05, 0.44, 0], [s * 0.085, 0.49, 0]], 0.02, BARK), round(ball(12, 10), [0xe8a52e, 0xffd257, 0xfff0a6], [s * 0.036, 0.4, 0.045], O, [0.026, 0.026, 0.014])])] },
  tinder: { button: [0x5a4a44, 0x8a7466, 0xc4ae98], sign: () => [stick([[-0.07, 0.33, 0], [0.05, 0.45, 0]], 0.014, BARK), stick([[0.07, 0.33, 0], [-0.05, 0.45, 0]], 0.014, BARK), round(ball(12, 10), [0xd9602e, 0xffb03d, 0xffd97a], [0, 0.44, 0.01], O, [0.035, 0.05, 0.03])] },
  chime: { button: [0x5fa99c, 0xa9ded0, 0xe0f8f0], sign: () => [stick([[-0.12, 0.5, 0], [0.12, 0.5, 0]], 0.02, BARK), ...[0.09, 0.13, 0.11].map((long, i) => stick([[(i - 1) * 0.075, 0.485, 0], [(i - 1) * 0.075, 0.485 - long, 0]], 0.017, GOLD))] },
  cat: { button: [0x241f36, 0x4a4266, 0x7d74a4], sign: () => [-1, 1].flatMap(s => [round(new THREE.ConeGeometry(0.058, 0.13, 18), [0x241f36, 0x4a4266, 0x7d74a4], [s * 0.095, 0.385, 0], [0, 0, -s * 0.3]), round(new THREE.ConeGeometry(0.03, 0.075, 14), [0xc97a86, 0xf4b6bc, 0xffe2e2], [s * 0.093, 0.375, 0.035], [0, 0, -s * 0.3])]) },
  lantern: { button: [0xc98a24, 0xf6c343, 0xffe594], sign: () => [round(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 20), [0xf2d58a, 0xfff0b8, 0xfffbe6], [0, 0.4, 0]), ...[0.335, 0.465].map(y => round(new THREE.CylinderGeometry(0.082, 0.082, 0.022, 22), [0x5a4a9c, 0x8d7bd0, 0xc0b2f0], [0, y, 0])), round(new THREE.TorusGeometry(0.035, 0.009, 7, 20), GOLD, [0, 0.5, 0]), ...Array.from({ length: 4 }, (_, i) => round(petal({ long: 0.055, wide: 0.03, thick: 0.012, tip: 1.8 }), GOLD, [0, 0.4, 0.074], [0, 0, i * Math.PI / 2]))] },
  frog: { button: [0x3f8a4a, 0x74c264, 0xb8e89a], sign: () => [-1, 1].flatMap(s => [round(ball(18, 14), [0x3f8a4a, 0x74c264, 0xb8e89a], [s * 0.09, 0.37, 0], O, 0.058), ...eye(0.034, 0.038).map(g => g.translate(s * 0.09, 0.378, 0.052))]) },
  pinwheel: { button: [0x3f9a94, 0x6cc7bd, 0xb4ebe0], sign: () => [...Array.from({ length: 4 }, (_, i) => round(petal({ long: 0.13, wide: 0.09, thick: 0.02, bend: 0.03, tip: 2 }), ([RED, GOLD, TEAL, VIOLET] as const)[i]!, [0, 0.43, 0], [0, 0, i * Math.PI / 2 + 0.4])), round(ball(12, 10), CREAM, [0, 0.43, 0.02], O, 0.024)] },
  ring: { button: [0x9a7fc4, 0xc9b2ea, 0xf0e4ff], sign: () => [-0.1, 0, 0.1].flatMap((x, i) => { const y = i === 1 ? 0.4 : 0.36; return [stick([[x, y - 0.05, 0], [x, y + 0.02, 0]], 0.018, CREAM), round(ball(18, 10), RED, [x, y + 0.025, 0], O, [0.052, 0.036, 0.045])]; }) },
  gnome: { button: [0xc9906c, 0xf2c8a2, 0xffe6cf], sign: () => [round(new THREE.ConeGeometry(0.12, 0.24, 24), RED, [0, 0.45, 0]), round(new THREE.TorusGeometry(0.115, 0.02, 8, 28).rotateX(Math.PI / 2), CREAM, [0, 0.335, 0])] },
  bead: { button: [0x5a8fb8, 0xa4dcf0, 0xe8fbff], sign: () => [round(ball(18, 14), [0x5a8fb8, 0xa4dcf0, 0xf4feff], [0, 0.4, 0], O, 0.07), round(ball(10, 8), CREAM, [-0.025, 0.43, 0.055], O, 0.016)] },
  barrel: { button: [0x7d5233, 0xb9814f, 0xe3b478], sign: () => [round(turned([[0, 0.33], [0.075, 0.335], [0.095, 0.4], [0.08, 0.47], [0, 0.465]], 12, 24), [0x7d5233, 0xb9814f, 0xe3b478]), round(new THREE.TorusGeometry(0.094, 0.011, 7, 26).rotateX(Math.PI / 2), [0x7f8794, 0xb4bcc8, 0xe4eaf0], [0, 0.4, 0]), round(ball(16, 8), [0x2f7fe0, 0x4aa8ff, 0xd6efff], [0, 0.468, 0], O, [0.068, 0.012, 0.068])] },
  swallow: { button: [0x33568f, 0x4f7fc4, 0xa0c0ee], sign: () => [...[-1, 1].map(s => round(petal({ long: 0.2, wide: 0.07, thick: 0.016, bend: 0.04, tip: 2 }), [0x26426f, 0x33568f, 0x6a92d0], [0, 0.36, 0], [0, 0, -s * 1.05])), round(ball(16, 12), [0x33568f, 0x4f7fc4, 0xa0c0ee], [0, 0.4, 0.01], O, [0.042, 0.07, 0.035]), round(ball(12, 10), RED, [0, 0.38, 0.035], O, [0.024, 0.035, 0.015])] },
  moon: { button: [0x383a70, 0x565a9c, 0x9ca0dc], sign: () => [round(ball(20, 14), [0xe0c066, 0xffeeb0, 0xfffbe6], [0, 0.42, 0], O, [0.09, 0.09, 0.04]), round(ball(10, 8), GOLD, [0.03, 0.4, 0.034], O, [0.022, 0.022, 0.01]), round(ball(10, 8), GOLD, [-0.03, 0.445, 0.034], O, [0.016, 0.016, 0.01])] },
  thistle: { button: [0x527a3d, 0x7fae5c, 0xbfe09a], sign: () => [round(ball(16, 12), [0x6a1a34, 0x8f2746, 0xc85a7a], [0, 0.38, 0], O, [0.07, 0.055, 0.05]), ...[-2, -1, 0, 1, 2].map(i => round(petal({ long: 0.13, wide: 0.035, thick: 0.02, tip: 1.4 }), [0x9c1f40, 0xd6365c, 0xff8aa4], [i * 0.018, 0.4, 0], [0, 0, -i * 0.3]))] },
  drum: { button: [0xa55c2a, 0xd98a4a, 0xf6c08a], sign: () => [round(turned([[0, 0.33], [0.07, 0.345], [0.115, 0.43], [0, 0.43]], 12, 26), [0xa55c2a, 0xd98a4a, 0xf6c08a]), round(new THREE.CylinderGeometry(0.118, 0.118, 0.018, 28), CREAM, [0, 0.438, 0]), ...[-1, 1].flatMap(s => [stick([[s * 0.03, 0.46, 0.03], [s * 0.13, 0.52, 0.03]], 0.01, BARK), round(ball(10, 8), RED, [s * 0.03, 0.462, 0.03], O, 0.02)])] },
  turtle: { button: [0x3f8a4a, 0x74b257, 0xb8e08a], sign: () => [round(ball(20, 14), [0x7d5233, 0xb9814f, 0xe3b478], [0, 0.4, 0], O, [0.105, 0.085, 0.06]), ...[[0, 0.41], [-0.055, 0.43], [0.055, 0.43], [0, 0.46]].map(([x, y]) => round(ball(10, 8), GOLD, [x!, y!, 0.05], O, [0.022, 0.02, 0.012]))] },
  burdock: { button: [0x4f8a4a, 0x7fb562, 0xc4e59a], sign: () => [round(ball(16, 12), [0x527a3d, 0x7fae5c, 0xbfe09a], [0, 0.4, 0], O, [0.07, 0.065, 0.055]), ...Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 0.42; return stick([[Math.sin(a) * 0.06, 0.4 + Math.cos(a) * 0.06, 0], [Math.sin(a) * 0.12, 0.4 + Math.cos(a) * 0.12, 0]], 0.011, [0x9a4a86, 0xcf6fae, 0xf4b0dc]); })] },
  daisy: { button: [0x3f8840, 0x6fbb5a, 0xaee08c], sign: () => [stick([[-0.13, 0.36, 0], [0, 0.32, 0], [0.13, 0.36, 0]], 0.014, TONES.leaf), ...[[-0.13, 0.39, 0.7], [0, 0.42, 1], [0.13, 0.39, 0.7]].flatMap(([x, y, k]) => [...Array.from({ length: 7 }, (_, i) => round(petal({ long: 0.085 * k!, wide: 0.045 * k!, thick: 0.014, tip: 1.2 }), CREAM, [x!, y!, 0], [0, 0, i * Math.PI * 2 / 7])), round(ball(12, 10), GOLD, [x!, y!, 0.015], O, [0.03 * k!, 0.03 * k!, 0.018])])] },
  kerchief: { button: [0xa62c3f, 0xe2473f, 0xff8f73], sign: () => [round(petal({ long: 0.17, wide: 0.17, thick: 0.02, bend: 0.03, tip: 1.2 }), RED, [0, 0.46, 0], [0, 0, Math.PI]), round(new THREE.TorusGeometry(0.075, 0.022, 8, 26).scale(1.3, 0.5, 1), RED, [0, 0.45, 0.01]), ...[[-0.04, 0.4], [0.04, 0.4], [0, 0.35]].map(([x, y]) => round(ball(8, 6), CREAM, [x!, y!, 0.03], O, 0.011))] },
  bath: { button: [0x7f8794, 0xb4bcc8, 0xe4eaf0], sign: () => [round(turned([[0, 0.33], [0.05, 0.34], [0.12, 0.4], [0.125, 0.42], [0, 0.415]], 10, 26), [0x7f8794, 0xb4bcc8, 0xe4eaf0]), round(ball(16, 8), [0x3f8fc4, 0x74c4ee, 0xc4ecff], [0, 0.415, 0], O, [0.1, 0.012, 0.1]), round(ball(14, 10), [0x3f7fb8, 0x6fb4e4, 0xb8e0fa], [0.03, 0.45, 0], O, [0.045, 0.035, 0.035])] },
};
export const elementPatch = (e: keyof typeof FELT) => one(disc(0.18, 0.06, FELT[e].button, [0, 0.19, 0]), round(new THREE.TorusGeometry(0.17, 0.016, 8, 36), CREAM, [0, 0.19, 0.02]), ...flat(0, 0.18, 0.032, 0.055, 0.044), ...FELT[e].sign());

/** A greater element patch: two of its signs on one line. */
export const greater = (e: 'fire' | 'wind') => one(...[-1, 1].map(s => disc(0.15, 0.06, FELT[e].button, [s * 0.14, 0.19, 0])), ...FELT[e].sign());

/** Longer connectors for spirit energy: a glass bead on felt for each square. */
export const beads = (at: readonly (readonly [x: number, y: number])[]) => one(stick(at.map(([x, y]) => [x, y, 0] as [number, number, number]), 0.022, GOLD), ...at.map(([x, y]) => round(ball(18, 14), [0x5a8fb8, 0xa4dcf0, 0xf4feff], [x, y, 0.01], O, 0.085)));

/** The patches that cast a spell: a dark scroll of cloth, rolled at both ends, with what it casts on its front. The pictures are drawn in scripts/items/elements.mjs. */
const SPELL: Record<Spell, () => THREE.BufferGeometry[]> = {
  spirit: () => [round(ball(18, 14), [0x7f9fd0, 0xc9e2ff, 0xffffff], [0, 0.27, 0.05], O, [0.08, 0.08, 0.05])],
  fireball: () => [round(ball(18, 14), [0xc9452a, 0xf2803d, 0xffb066], [0, 0.27, 0.05], O, [0.085, 0.085, 0.05]), bare(round(ball(12, 10), GOLD, [0.01, 0.26, 0.085], O, [0.045, 0.045, 0.03]))],
  bolt: () => [stick([[0.04, 0.37, 0.05], [-0.04, 0.28, 0.05], [0.04, 0.26, 0.05], [-0.03, 0.16, 0.05]], 0.022, GOLD)],
  heals: () => [round(new THREE.BoxGeometry(0.05, 0.17, 0.04, 2, 4, 2), TONES.leaf, [0, 0.27, 0.05]), round(new THREE.BoxGeometry(0.17, 0.05, 0.04, 4, 2, 2), TONES.leaf, [0, 0.27, 0.05])],
  whirlwind: () => [[0.36, 0.085], [0.28, 0.06], [0.2, 0.035]].map(([y, r]) => round(new THREE.TorusGeometry(r!, 0.016, 8, 26).scale(1, 0.45, 0.5), WING, [0, y!, 0.05])),
  claw: () => [-1, 0, 1].map(s => stick([[s * 0.055 + 0.03, 0.38, 0.05], [s * 0.055 + 0.015, 0.27, 0.05], [s * 0.055 - 0.035, 0.16, 0.05]], 0.017, [0x8a62d8, 0xc3a2ff, 0xf0e4ff])),
  sunbeam: () => [round(ball(16, 12), GOLD, [0, 0.35, 0.05], O, [0.05, 0.05, 0.03]), ...[-1, 0, 1].map(s => stick([[s * 0.035, 0.27, 0.05], [s * 0.08, 0.16, 0.05]], 0.016, GOLD))],
  knives: () => [-1, 0, 1].map(s => round(petal({ long: 0.2, wide: 0.055, thick: 0.02, tip: 1.4 }), WING, [s * 0.02, 0.17, 0.05], [0, 0, -s * 0.5])),
};
export const spellPatch = (spell: Spell) => one(box(0.3, 0.32, 0.05, VIOLET, [0, 0.26, 0]), ...[0.08, 0.44].map(y => round(new THREE.CylinderGeometry(0.035, 0.035, 0.38, 16).rotateZ(Math.PI / 2), CREAM, [0, y, 0.01])), ...SPELL[spell]());
