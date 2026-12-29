// How the Fleecer looks and moves: a lean grey wolf in a sheep's coat, with a ribbon, floppy borrowed ears and small horns. From the concept art.
// Its legs bend where a wolf's do: shoulder, elbow and wrist in front, hip, knee and hock behind. Paws are put on the ground first, and the legs follow.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { COAT, crouchOf, FLEECE, FLEECER } from '../../../rules/features/kinds/fleecer';
import { kindOf } from '../../../rules/features/kinds';
import { huntNow } from '../../../rules/features/kinds/woolgather';
import { reactsOf } from '../../../rules/features/reacts';
import { whiteAt } from './reacts';
import type { SeenImp } from '../../fight';
import { even, onEgg, petal, type Egg } from '../face';
import { COLORS } from '../palette';
import { ball, bare, Beast, faceOn, hump, join, O, part, past, put, strokeOf, TAU, type P } from './beast';
import type { Strip } from './figures';
import { Model, tube } from '../model';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

export const WOOL = [0xf6ecd6, 0xeaddc2, 0xfbf4e4] as const;
const FUR = 0x65739a, DARK = 0x3c4566, PALE = 0xa4adc6, NOSE = 0x2b2542, HORN = 0xc9a274, RIBBON = COLORS.teals[1], PINK = 0xf0a9a4, BLUSH = 0xe88a8f, MOUTH = 0x5a1f48, AMBER = 0xffc02e, FANG = 0xfffaf0;
/** Where its shoulders and hips are when it stands, seen from the point between them on its back, and how long the parts of its legs are from the top down. */
const BACK = 0.8, SHOULDER = { x: 0.125, y: -0.1, z: 0.33 }, HIP = { x: 0.12, y: -0.07, z: -0.4 };
const FRONT = [0.3, 0.3, 0.13] as const, HIND = [0.31, 0.32, 0.21] as const;
const SKULL: Egg = { at: O, size: [0.205, 0.18, 0.235] };

/** A tuft of fur along +y from 0, one long and two wide before its size: broad where it grows, and it ends in a point that bends a little. */
const tuft = () => {
  const shape = new THREE.SphereGeometry(1, 8, 7), at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const q = (at.getY(i) + 1) / 2, w = q > 0.3 ? 1.25 * (1 - q) ** 0.8 : 0.95; at.setXYZ(i, Math.sign(at.getX(i)) * Math.abs(at.getX(i) / Math.max(0.001, Math.hypot(at.getX(i), at.getZ(i)))) * w * Math.min(1, q * 5 + 0.1), q, at.getZ(i) / Math.max(0.001, Math.hypot(at.getX(i), at.getZ(i))) * w * Math.min(1, q * 5 + 0.1) - 0.5 * q * q); }
  shape.computeVertexNormals();
  return shape;
};
type Puff = readonly [x: number, y: number, z: number, w: number, h: number, d: number];
/** Leaves out the triangles that lie inside another puff, where nobody can ever see them. */
function outside(shape: THREE.BufferGeometry, own: Puff, all: readonly Puff[]) {
  const at = shape.getAttribute('position'), index = shape.index!, kept: number[] = [], [x, y, z, w, h, d] = own, FLAT = 0.92; // the flat sides of a puff reach a little less far than its corners
  const near = all.filter(p => p !== own && Math.hypot(p[0] - x, p[1] - y, p[2] - z) < Math.max(w, h, d) + Math.max(p[3], p[4], p[5]));
  const inside = (i: number, p: Puff) => ((x + at.getX(i) * w - p[0]) / p[3]) ** 2 + ((y + at.getY(i) * h - p[1]) / p[4]) ** 2 + ((z + at.getZ(i) * d - p[2]) / p[5]) ** 2 < FLAT ** 2;
  for (let i = 0; i < index.count; i += 3) { const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]; if (!near.some(p => corners.every(c => inside(c, p)))) kept.push(...corners); }
  shape.setIndex(kept);
  return shape;
}
/** Puffs of wool all over an egg, but not where `skip` says so. */
export function fluffy(s: Model, [x, y, z]: P, [w, h, d]: P, count: number, size: number, skip: (nx: number, ny: number, nz: number) => boolean = () => false) {
  const puffs: { at: Puff; color: number }[] = [], egg: Puff = [x, y, z, w, h, d];
  for (let i = 0; i < count; i++) {
    const ny = 1 - (i + 0.5) / count * 2, r = Math.sqrt(1 - ny * ny), a = i * 2.39996, nx = Math.sin(a) * r, nz = Math.cos(a) * r, k = size * (0.85 + 0.3 * ((i * 0.618) % 1));
    if (!skip(nx, ny, nz)) puffs.push({ at: [x + nx * w, y + ny * h, z + nz * d, k, k, k], color: WOOL[i % 5 === 0 ? 1 : i % 3 === 0 ? 2 : 0] });
  }
  const all = [egg, ...puffs.map(p => p.at)];
  for (const { at, color } of puffs) s.add(outside(new THREE.SphereGeometry(1, 10, 8), at, all), color, [at[0], at[1], at[2]], O, at[3]);
  s.mark(outside(ball(14, 10), egg, all), WOOL[1], [x, y, z], O, [w, h, d]);
}
/** The coat that lies on the ground, or hangs on it. */
export const coatShape = () => { const s = new Model(); fluffy(s, [0, 0, -0.03], [0.27, 0.23, 0.47], 58, 0.135, (_x, ny) => ny < -0.86); return join(s.parts); };
/** The borrowed ears, horns and cap of wool. */
const capShape = () => {
  const s = new Model();
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, front = Math.cos(a); s.add(new THREE.SphereGeometry(1, 10, 8), WOOL[i % 3]!, [Math.sin(a) * 0.185, 0.115 + 0.03 * (front < 0 ? 1 : 0), -0.02 + front * 0.12], O, 0.068 + 0.012 * (i % 2)); }
  for (const [x, y, z, r] of [[0, 0.17, -0.02, 0.12], [0.09, 0.17, -0.07, 0.1], [-0.09, 0.17, -0.07, 0.1], [0, 0.13, -0.14, 0.12]] as const) s.add(new THREE.SphereGeometry(1, 10, 8), WOOL[0], [x, y, z], O, r);
  for (const k of [-1, 1]) {
    // Floppy ears to the side.
    s.add(petal(12, 8), WOOL[1], [k * 0.19, 0.1, -0.04], [0, 0, -k * 1.9], [0.075, 0.27, 0.04]).mark(petal(10, 6), PINK, [k * 0.2, 0.1, -0.012], [0, 0, -k * 1.9], [0.045, 0.2, 0.022]);
    // Small curled horns.
    const curl = Array.from({ length: 9 }, (_, i): P => { const a = i / 8 * 4.6 - 0.6, r = 0.095 * (1 - i * 0.055); return [k * (0.165 + i * 0.007), 0.2 + Math.cos(a) * r - 0.02, -0.06 - Math.sin(a) * r]; });
    s.add(tube(curl, t => 0.043 * (1 - 0.72 * t), 18, 8), HORN);
  }
  return join(s.parts);
};

/** The eyes of a hunter: amber, narrow, with a slit, under heavy brows. */
const glare = (angry: boolean) => [-1, 1].flatMap(k => onEgg(SKULL, k * 0.1, 0.035, -0.004, [
  bare(even(part(put(ball(18, 12), O, [0, 0, k * 0.42], [0.066, angry ? 0.036 : 0.043, 0.02]), NOSE), 0.9)),
  bare(even(part(put(ball(18, 12), [0, 0, 0.007], [0, 0, k * 0.42], [0.053, angry ? 0.026 : 0.032, 0.02]), AMBER), 0.9)),
  bare(even(part(put(ball(12, 10), [-k * 0.008, 0, 0.018], O, [0.0125, angry ? 0.024 : 0.028, 0.014]), NOSE), 0.9)),
  part(put(petal(8, 6), [-k * 0.06, angry ? 0.018 : 0.034, 0.022], [-0.1, 0, -k * (Math.PI / 2 - (angry ? 0.52 : 0.4))], [0.026, 0.155, 0.026]), DARK),
]));
type Look = 'sheep' | 'sly' | 'cross' | 'bite' | 'ouch';
function head(look: Look) {
  const s = new Model(), open = look === 'bite' ? 1 : look === 'ouch' ? 0.4 : 0;
  const face = look === 'sly' || look === 'cross' || look === 'bite' ? glare(look !== 'sly') : faceOn(SKULL, look === 'ouch' ? 'ouch' : 'calm', { apart: 0.1, eyes: 0.032, w: 0.066, h: 0.075, brow: DARK, blush: BLUSH, cheek: [0.15, -0.06, look === 'sheep' ? 0.05 : 0.03] });
  // The jaw below, which drops when it bites, with teeth all along it.
  s.in([0, -0.09, 0.08], [open * 0.72, 0, 0], () => {
    s.add(ball(14, 10), PALE, [0, -0.018, 0.13], O, [0.074, 0.04, 0.185]);
    if (!open) return;
    s.mark(ball(12, 8), MOUTH, [0, 0.013, 0.13], O, [0.06, 0.018, 0.16]).mark(ball(12, 8), COLORS.pinks[2], [0, 0.026, 0.14], O, [0.036, 0.014, 0.115]);
    for (const k of [-1, 1]) for (const [z, size] of [[0.27, 1], [0.2, 0.55], [0.14, 0.5]] as const) s.mark(new THREE.ConeGeometry(0.016, 0.075 * size, 6), FANG, [k * mix(0.062, 0.036, (z - 0.14) / 0.13), 0.03 + 0.025 * size, z]);
  });
  // Bared teeth above, two of them long, and wrinkles on its nose.
  if (look === 'cross' || open) {
    for (const k of [-1, 1]) for (const [z, size] of [[0.36, 1], [0.29, 0.5], [0.24, 0.5], [0.19, 0.45]] as const) s.mark(new THREE.ConeGeometry(0.018, 0.085 * size, 6), FANG, [k * mix(0.092, 0.045, (z - 0.19) / 0.17), -0.088 - 0.036 * size, z], [Math.PI, 0, 0]);
    for (const k of [-1, 1]) for (const z of [0.2, 0.26]) s.parts.push(strokeOf([[k * 0.014, 0.052 - (z - 0.2) * 0.45, z], [k * 0.05, 0.035 - (z - 0.2) * 0.45, z - 0.012]], 0.008, DARK));
  } else if (look === 'sly') for (const k of [-1, 1]) s.mark(new THREE.ConeGeometry(0.014, 0.055, 6), FANG, [k * 0.056, -0.108, 0.33], [Math.PI, 0, 0]);
  const lip = (k: number): P[] => [[k * 0.012, -0.085, 0.43], [k * 0.05, -0.102, 0.36], [k * 0.09, -0.096, 0.23], [k * 0.12, look === 'sheep' ? -0.085 : -0.045, 0.155]];
  return join([...s.parts, ...face, ...(open ? [] : [-1, 1].map(k => strokeOf(lip(k), 0.009)))]);
}
/** One part of a leg, that hangs down from 0. Thick at the top, and thinner towards the joint below. */
const bone = (long: number, top: number, low: number, color: number, swell = 0) => { const s = new Model(); s.add(tube([O, [0, -long * 0.5, 0], [0, -long, 0]], t => mix(top, low, smooth(t)) + swell * Math.sin(Math.PI * Math.min(1, t * 1.6)), 10, 12), color).add(ball(12, 10), color, O, O, top).add(ball(10, 8), color, [0, -long, 0], O, low); return s; };
function shapes() {
  const skull = new Model();
  skull.add(ball(24, 18), FUR, O, O, SKULL.size); even(skull.parts[0]!, 0.7);
  // A long, strong muzzle, paler along its sides, with a dark nose at its end.
  skull.add(tube([[0, -0.02, 0.08], [0, -0.036, 0.25], [0, -0.046, 0.42]], t => 0.125 - 0.06 * t, 10, 14), FUR); even(skull.parts[1]!, 0.6);
  skull.add(ball(14, 10), FUR, [0, -0.046, 0.415], O, [0.064, 0.052, 0.045]).add(ball(14, 10), NOSE, [0, -0.012, 0.45], O, [0.045, 0.034, 0.034]);
  skull.mark(tube([[0, 0.085, 0.13], [0, 0.066, 0.24], [0, 0.026, 0.4]], t => 0.05 - 0.026 * t, 8, 10), DARK);
  for (const k of [-1, 1]) {
    // Pointed tufts on its cheeks that sweep back.
    for (const [x, y, z, a, long] of [[0.15, 0, -0.03, 1.95, 0.24], [0.15, -0.06, -0.02, 2.3, 0.23], [0.12, -0.11, 0, 2.7, 0.19]] as const) skull.add(tuft(), y < -0.1 ? PALE : FUR, [k * x, y, z], [-0.95, 0, -k * a], [0.065, long, 0.045]);
  }
  const ear = new Model();
  ear.add(new THREE.ConeGeometry(0.08, 0.31, 10), FUR, [0, 0.13, 0], O, [1, 1, 0.5]).mark(new THREE.ConeGeometry(0.048, 0.22, 10), DARK, [0, 0.115, 0.022], O, [1, 1, 0.45]).add(new THREE.ConeGeometry(0.032, 0.11, 8), DARK, [0, 0.235, -0.002], O, [1, 1, 0.62]);
  // Its front half: a deep chest, shoulders, and a neck with a mane of dark points. Everything is seen from the middle of its back.
  const chest = new Model();
  chest.add(ball(20, 14), FUR, [0, -0.1, 0.23], [0.12, 0, 0], [0.175, 0.225, 0.3]).add(ball(16, 12), FUR, [0, -0.05, 0.02], O, [0.14, 0.15, 0.2]).add(tube([[0, -0.03, 0.34], [0, 0.07, 0.49], [0, 0.14, 0.62]], t => 0.165 - 0.035 * t, 10, 14), FUR);
  chest.mark(tube([[0, -0.2, 0.05], [0, -0.23, 0.24], [0, -0.1, 0.5]], t => 0.115 - 0.02 * t, 10, 12), PALE);
  for (let i = 0; i < 7; i++) for (const k of i % 2 ? [0] : [-1, 1]) chest.add(tuft(), DARK, [k * 0.055, 0.2 - i * 0.025, 0.58 - i * 0.09], [-1.22 - i * 0.02, 0, -k * 0.42], [0.075, 0.27 - i * 0.012, 0.045]);
  for (const k of [-1, 1]) for (const [y, z, a] of [[0.12, 0.52, 1.7], [0.02, 0.48, 2.1], [-0.08, 0.45, 2.55]] as const) chest.add(tuft(), FUR, [k * 0.1, y, z], [-1.0, 0, -k * a], [0.08, 0.25, 0.05]);
  // Its back half: a narrow waist, and hips.
  const loin = new Model();
  loin.add(tube([[0, -0.05, 0.08], [0, -0.035, -0.14], [0, -0.04, -0.42]], t => 0.142 - 0.022 * Math.sin(Math.PI * t) + 0.006 * t, 12, 14), FUR).add(ball(16, 12), FUR, [0, -0.045, -0.4], O, [0.15, 0.15, 0.15]);
  for (let i = 0; i < 4; i++) loin.add(tuft(), DARK, [(i % 2 ? 1 : -1) * 0.02, 0.065, 0.0 - i * 0.11], [-1.42, 0, (i % 2 ? 1 : -1) * 0.16], [0.085, 0.24, 0.035]);
  const ribbon = new Model();
  ribbon.add(new THREE.TorusGeometry(0.15, 0.028, 8, 24), RIBBON, [0, 0.07, 0.52], [1.0, 0, 0]);
  for (const k of [-1, 1]) ribbon.add(petal(8, 6), RIBBON, [0, -0.05, 0.62], [0.3, 0, -k * 1.25], [0.06, 0.18, 0.035]).add(petal(8, 6), RIBBON, [0, -0.05, 0.62], [0.35, 0, -k * 2.65], [0.04, 0.24, 0.02]);
  ribbon.add(ball(10, 8), COLORS.teals[2], [0, -0.05, 0.64], O, 0.036);
  const paw = new Model();
  paw.add(ball(14, 10), DARK, [0, 0.042, 0.045], O, [0.075, 0.046, 0.105]);
  for (const x of [-0.045, 0, 0.045]) paw.add(ball(8, 6), DARK, [x, 0.036, 0.125 - Math.abs(x) * 0.5], O, [0.028, 0.032, 0.036]).mark(new THREE.ConeGeometry(0.014, 0.065, 5), FANG, [x, 0.026, 0.175 - Math.abs(x) * 0.5], [Math.PI / 2 + 0.25, 0, 0]);
  const thigh = bone(HIND[0], 0.115, 0.06, FUR, 0.035), arm = bone(FRONT[0], 0.1, 0.055, FUR, 0.02);
  // A point of fur at each elbow.
  const fore = bone(FRONT[1], 0.056, 0.042, FUR).add(tuft(), FUR, [0, 0, -0.02], [-2.2, 0, 0], [0.035, 0.12, 0.03]), hock = bone(HIND[2], 0.044, 0.038, DARK).add(tuft(), DARK, [0, -0.01, -0.01], [-1.5, 0, 0], [0.03, 0.08, 0.026]);
  const front = [arm, fore, bone(FRONT[2], 0.044, 0.04, DARK)], hind = [thigh, bone(HIND[1], 0.064, 0.04, FUR), hock];
  const wool = (a: P, size: P, count: number) => { const s = new Model(); fluffy(s, a, size, count, 0.125, (_x, ny) => ny < -0.86); return join(s.parts); };
  const cuff = () => { const s = new Model(); fluffy(s, [0, -0.06, 0], [0.085, 0.12, 0.09], 12, 0.062); return join(s.parts); };
  const tail = new Model();
  tail.add(tube([O, [0, 0.0, -0.15], [0, 0.02, -0.34], [0, 0.08, -0.5]], t => 0.04 + 0.05 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8, 14, 10), FUR);
  // Shaggy, with a dark tip.
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = i / 8; tail.add(tuft(), i > 6 ? DARK : FUR, [Math.sin(a) * 0.035, 0.015 + 0.05 * q + Math.cos(a) * 0.035, -0.12 - 0.3 * q], [-Math.PI / 2 + 0.2 + Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.32], [0.07, 0.27, 0.06]); }
  tail.add(tuft(), DARK, [0, 0.055, -0.44], [-1.35, 0, 0], [0.075, 0.33, 0.07]);
  return { skull: join(skull.parts), ear: join(ear.parts), cap: capShape(), chest: join(chest.parts), loin: join(loin.parts), woolly: wool([0, -0.07, 0.2], [0.2, 0.225, 0.25], 40), rear: wool([0, -0.05, -0.26], [0.19, 0.185, 0.27], 34), ribbon: join(ribbon.parts), front: front.map(m => join(m.parts)), hind: hind.map(m => join(m.parts)), paw: join(paw.parts), cuff: cuff(), tail: join(tail.parts),
    heads: { sheep: head('sheep'), sly: head('sly'), cross: head('cross'), bite: head('bite'), ouch: head('ouch') }, tongue: join([part(put(petal(10, 8), [0, -0.09, 0.3], [2.5, 0, 0.2], [0.04, 0.17, 0.018]), COLORS.pinks[2])]) };
}
let made: ReturnType<typeof shapes> | null = null;
const SIZE = 1.12;

/** Where a paw is: how far before or behind the place below its shoulder or hip, how high, and how far its toes hang down. */
interface Paw { z: number; y: number; bend: number }
/** One paw on its way, `at` 0 to 1: it stands for the share `stands` and goes back with the ground, folds up, and reaches out in front again. */
function stepOf(at: number, stands: number, half: number, high: number): Paw {
  const p = ((at % 1) + 1) % 1;
  if (p < stands) { const q = p / stands; return { z: mix(half, -half, q), y: 0, bend: 0.5 * smooth(clamp((q - 0.7) / 0.3)) }; }
  const q = (p - stands) / (1 - stands);
  return { z: mix(-half, half, smooth(clamp(q * 1.08))) - 0.16 * half * Math.sin(TAU * q), y: high * Math.sin(Math.PI * q ** 0.8), bend: mix(1.5, 0, smooth(clamp((q - 0.25) / 0.6))) * hump(q * 0.8 + 0.2) };
}
/** Front left and right, back left and right. A gallop: both back legs push off one after the other, it flies stretched out, lands on its front legs, and flies again with its back bent. */
const GALLOP = [0.42, 0.55, 0, 0.11] as const, TROT = [0, 0.5, 0.5, 0] as const;
const turnTo = (dz: number, dy: number) => Math.atan2(-dz, -dy);

export class FleecerFigure extends Beast {
  private readonly whole; private readonly spine; private readonly chest; private readonly loin; private readonly neck; private readonly ears; private readonly tail; private readonly legs; private readonly wool; private readonly heads; private readonly tongue;
  private stride = 0; private gallops = 0; private lean = 0; private turned: number | null = null; private shown: Paw[] = [];

  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group);
    this.spine = this.joint(this.whole, [0, BACK, 0]);
    this.chest = this.joint(this.spine); this.loin = this.joint(this.spine);
    this.add(s.chest, this.chest); this.add(s.loin, this.loin);
    this.neck = this.joint(this.chest, [0, 0.2, 0.68]);
    this.add(s.skull, this.neck);
    this.ears = [-1, 1].map(k => { const ear = this.add(s.ear, this.neck, [k * 0.105, 0.12, -0.05]); ear.userData.side = k; return ear; });
    this.heads = Object.fromEntries(Object.entries(s.heads).map(([name, shape]) => [name, this.add(shape, this.neck)])) as Record<Look, THREE.Group>;
    this.tongue = this.add(s.tongue, this.neck);
    this.tail = this.add(s.tail, this.loin, [0, 0.01, -0.5]);
    this.legs = [0, 1, 2, 3].map(i => {
      const back = i > 1, k = i % 2 ? 1 : -1, bones = (back ? s.hind : s.front).map(shape => this.add(shape, this.whole));
      return { back, k, bones, paw: this.add(s.paw, this.whole), cuff: this.add(s.cuff, bones[0]!) };
    });
    this.wool = [this.add(s.woolly, this.chest), this.add(s.rear, this.loin), this.add(s.cap, this.neck), this.add(s.ribbon, this.chest)];
  }

  /** Where its step on the ladder shows. */
  get spots(): Spots[] {
    const { flash, neck } = this;
    return [{ flash, head: { on: neck, at: [0, 0.17, -0.02], wide: 0.15 }, brow: { on: neck, at: [0.1, 0.06, 0.18], turn: 0.4 }, neck: { on: this.chest, at: [0, 0.05, 0.5], wide: 0.17, tip: 1 }, back: { on: this.spine, at: [0, 0.14, -0.05], wide: 0.13 },
      hands: this.legs.filter(l => !l.back).map(l => ({ on: l.paw, at: [0, 0.06, 0.12], way: [0, 0.45, 1] })) }];
  }
  get core(): Core { return { on: this.spine, at: [0, -0.02, 0.05], wide: 0.32, long: 0.75 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    biteOf(imp);
    const { state, t } = imp, { leap, bite } = FLEECE, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsOf(imp.kind), dressed = imp.form === COAT, ease = Math.min(1, seconds * 14);
    const go = clamp(imp.speed / 1.6), runs = imp.speed > 2.6;
    this.gallops += ((runs ? 1 : 0) - this.gallops) * Math.min(1, seconds * 9);
    this.stride += imp.speed * seconds / mix(1.05, 2.5, this.gallops);
    const beat = this.stride, g = this.gallops * go;
    /** y: how high its back is above where it stands. bend: how much its back is rounded. pitch: nose down. */
    let y = 0, pitch = 0, roll = 0, twist = 0, bend = 0, low = 0, nod = 0, look = 0, tilt = 0, wag = 0.12, tailUp = -0.35, hot = 0, size = 1, face: Look = dressed ? 'sly' : 'cross', pant = false, earsBack = 0, fallen = 0, sinks = 0, shift = 0;
    let paws: Paw[] = TROT.map((_, i) => {
      const a = stepOf(beat - TROT[i]!, 0.5, 0.24, 0.13), b = stepOf(beat - GALLOP[i]!, 0.24, i > 1 ? 0.5 : 0.46, i > 1 ? 0.3 : 0.27), k = this.gallops;
      return { z: mix(a.z, b.z, k) * go, y: mix(a.y, b.y, k) * go, bend: mix(a.bend, b.bend, k) * go };
    });
    const still = (...at: readonly (readonly [z: number, y?: number, bend?: number])[]) => { paws = at.map(([z, up = 0, toes = 0]) => ({ z, y: up, bend: toes })); };
    if (state === 'chase' || state === 'idle' || state === 'lurk' || state === 'snarl') {
      bend = 0.3 * Math.cos(TAU * (beat - 0.9)) * g; y = (0.055 * Math.cos(2 * TAU * (beat - 0.38)) - 0.03) * g + 0.012 * Math.cos(2 * TAU * beat) * go * (1 - g);
      pitch = -0.11 * Math.cos(TAU * (beat - 0.27)) * g; low = 0.3 * g; nod = -pitch * 0.9 + 0.1 * bend; tailUp = mix(-0.45, 0.05, g) + 0.2 * Math.sin(TAU * beat) * g; earsBack = 0.7 * g;
      if (state === 'chase') { roll = -0.14 * g * (imp.id % 2 ? 1 : -1); look = 0; if (g > 0.4) face = dressed ? 'sly' : 'cross'; }
      // Nothing to see here, only a sheep: it chews grass, and looks up now and then.
      if (state === 'idle' || state === 'lurk') {
        const slow = 1 - go, eats = clamp(Math.sin(time * 1.1) * 3) * slow, checks = state === 'lurk' && slow > 0.5 && Math.sin(time * 1.1) < -0.4;
        low = 1.05 * eats; nod += 0.25 * eats + Math.sin(time * 9) * 0.05 * eats; look = Math.sin(time * 0.7) * 0.4 * (1 - eats) * slow; tailUp = -0.6; face = checks ? 'sly' : 'sheep'; wag = 0.3;
      }
    }
    switch (state) {
      case 'wind': case 'crouch': {
        // Down in front, its weight on its back legs, and dead still just before it leaps.
        const most = crouchOf(state), q = clamp(t / most), e = out3(clamp(q * (state === 'wind' ? 2.2 : 3.5))), last = most - t < leap.lock, shake = last ? 0 : Math.sin(t * 0.032) * 0.05 * e;
        y = -0.27 * e; pitch = 0.12 * e; bend = 0.26 * e; twist = shake; low = 0.45 * e; nod = -0.25 * e; shift = -0.1 * e; still([0.2 * e], [0.1 * e], [0.3 * e], [0.16 * e]); tailUp = 0.05; wag = last ? 0 : 0.3; face = 'cross'; earsBack = e; hot = last ? 0.35 : 0;
        break;
      }
      case 'pounce': case 'spring': {
        // Stretched out like an arrow, jaws open, then it gathers its back legs for the landing.
        const q = clamp(t / 400), out = 1 - smooth(clamp((q - 0.55) / 0.45)), up = hump(clamp(q * 0.95 + 0.06));
        y = 0.42 * up; pitch = mix(-0.32, 0.3, smooth(q)); bend = mix(0.3, -0.34, out); low = 0.28; nod = -pitch * 0.7; tailUp = 0.25; earsBack = 1; face = 'bite';
        const high = 0.4 * up; still([mix(0.3, 0.62, out), high + 0.24 * out, 0.4], [mix(0.2, 0.52, out), high + 0.16 * out, 0.4], [mix(0.35, -0.62, out), high + 0.14, 1.2], [mix(0.25, -0.5, out), high + 0.08, 1.2]);
        break;
      }
      case 'snarl': {
        // It rears back on its hind legs with its jaws wide open, and holds still just before it bites. Before the third bite it rears up higher.
        const n = biteOf(imp), hard = n === 2 ? 1 : 0, warns = bite.warns[n]!, e = out3(clamp(t / (warns - bite.lock[n]!))), held = t > warns - bite.lock[n]!;
        shift = -0.24 * e; pitch = -(0.24 + 0.2 * hard) * e; y = 0.02 * e + 0.1 * hard * e; bend = -0.12 * e; low = -0.35 * e; nod = -0.12 * e; tilt = held ? 0 : Math.sin(t * 0.08) * 0.05; face = t > warns * 0.25 ? 'bite' : 'cross'; earsBack = 1; tailUp = 0.15; hot = held ? 0.35 : 0.1 * e;
        if (held || go < 0.4) still([0.24 * e, (0.2 + 0.2 * hard) * e, 0.9 * e], [0.06 + 0.1 * hard * e, 0.26 * hard * e, 0.9 * hard * e], [0.1 * e], [-0.08 * e]);
        break;
      }
      case 'snap': {
        // Its head shoots forward, shuts, and shakes.
        const q = clamp(t / bite.snaps), e = hump(clamp(q * 1.15 + 0.1)), shut = q > 0.42;
        y = -0.05 + 0.08 * e; shift = 0.16 * e; pitch = -0.1 * e; bend = -0.2 * e; low = 0.3; nod = mix(-0.5, 0.3, smooth(clamp(q * 2.4))) * (0.4 + 0.6 * e); tilt = shut ? Math.sin(t * 0.07) * 0.28 * (1 - q) : 0; still([0.3 * e, 0.12 * e, 0.6 * e], [0.08], [-0.26 * e], [-0.12 * e]); face = shut ? 'cross' : 'bite'; earsBack = 1; tailUp = 0.1;
        break;
      }
      // Out of breath, with its tongue out. It comes to a stop with stiff front legs.
      case 'tired': { const e = 1 - smooth(clamp((t - 600) / 250)), b = Math.sin(time * 15), skids = 1 - smooth(clamp(t / 320)); y = -0.09 * e - 0.08 * skids + b * 0.012 * e; pitch = 0.05 * e - 0.16 * skids; shift = -0.12 * skids; low = 0.55 * e; nod = b * 0.05 * e; still([0.08 + 0.26 * skids], [-0.03 + 0.24 * skids], [0.06 + 0.26 * skids], [-0.05 + 0.2 * skids]); pant = t > 250; tailUp = -0.7; earsBack = 0.4; face = 'sly'; break; }
      case 'dizzy': { const w = time * 5, e = clamp(t / 160); y = -0.12 * e; roll = Math.sin(w) * 0.1; low = 0.5; look = Math.sin(w + 0.8) * 0.4; tilt = Math.cos(w) * 0.28; still([0.18], [0.02], [0.12], [-0.08]); tailUp = -0.9; earsBack = 1; face = 'ouch'; pant = t > 300; break; }
      case 'peel': {
        // The coat flies off, it shakes itself, throws its head back and howls.
        const shakes = 1 - smooth(clamp((t - 200) / 140)), e = smooth(clamp((t - 230) / 160)) * (1 - smooth(clamp((t - 760) / 140)));
        roll = Math.sin(t * 0.06) * 0.2 * shakes; twist = Math.sin(t * 0.05) * 0.12 * shakes; y = -0.05 * e; pitch = -0.2 * e; bend = -0.1 * e; low = -0.75 * e; nod = -0.35 * e + Math.sin(t * 0.05) * 0.03 * e; still([0.1 * e], [0.02], [0.05], [-0.08]); tailUp = -0.2; earsBack = 1.2 * e; face = t > 260 && t < 780 ? 'bite' : 'cross'; hot = t < 120 ? 0.25 : 0; break;
      }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / FLEECER.hurt))); pitch = -0.2 * e; shift = -0.1 * e; twist = Math.sin(t / 30) * 0.12 * e; nod = -0.3 * e; still([0.16 * e, 0.12 * e, 0.5], [0.05], [0.1 * e], [-0.1 * e]); face = 'ouch'; tailUp = -0.8; earsBack = 1; break; }
      case 'dead': { const q = clamp(t / 420); fallen = 1.45 * out3(q); y = hump(q) * 0.3 * reacts.fling; sinks = 0.1 * smooth(q); still([0.25, 0.1, 0.6], [0.1, 0.05, 0.6], [-0.25, 0.1, 0.8], [-0.1, 0.05, 0.8]); face = 'ouch'; earsBack = 1; size = 1 - smooth(clamp((t - 480) / 300)); break; }
      case 'sprout': { size = past(clamp(t / FLEECER.sprout)); face = 'sheep'; break; }
    }
    if (sinceHit < 0.3 && state !== 'hurt' && state !== 'dead' && state !== 'peel') { const e = reacts.bend * Math.exp(-sinceHit * 11); y -= 0.05 * e; roll += Math.sin(sinceHit * 50) * (dressed ? 0.09 : 0.05) * e; nod -= 0.2 * e; }
    // It turns its body smoothly, also between two leaps.
    this.turned = this.turned === null ? imp.facing : this.turned + Math.atan2(Math.sin(imp.facing - this.turned), Math.cos(imp.facing - this.turned)) * Math.min(1, seconds * 17);
    this.lean += (roll - this.lean) * ease;
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = this.turned; this.group.scale.setScalar(SIZE * Math.max(0.01, size));
    this.whole.rotation.z = fallen; this.whole.position.set(-0.45 * Math.sin(fallen), y * (fallen ? 1 : 0) + (fallen ? 0.12 : 0) - sinks, 0);
    const back = BACK + (fallen ? 0 : y);
    this.spine.position.set(0, back, shift); this.spine.rotation.set(pitch, twist, this.lean);
    this.chest.rotation.x = bend * 0.8; this.loin.rotation.x = -bend;
    this.neck.position.set(0, 0.2 - 0.17 * low, 0.68 + 0.03 * low); this.neck.rotation.set(nod - bend * 0.5 + 0.18 * Math.max(0, low), look, tilt); this.tail.rotation.set(tailUp, Math.sin(time * 9) * wag, 0);
    for (const ear of this.ears) ear.rotation.set(-0.1 - 0.95 * earsBack, 0, -(ear.userData.side as number) * (0.2 + 0.25 * earsBack));
    // Paws glide from one pose into the next, but a gallop is drawn as it is.
    const quick = Math.min(1, seconds * (runs ? 40 : 24));
    this.shown = paws.map((p, i) => { const old = this.shown[i] ?? p; return { z: mix(old.z, p.z, quick), y: mix(old.y, p.y, quick), bend: mix(old.bend, p.bend, quick) }; });
    this.legs.forEach((leg, i) => this.bendLeg(leg, this.shown[i]!, back, shift, pitch + (leg.back ? -bend : bend * 0.8)));
    for (const { cuff } of this.legs) cuff.visible = dressed;
    for (const [name, h] of Object.entries(this.heads)) h.visible = name === face;
    this.tongue.visible = pant;
    const w = 1 + 0.025 * Math.sin(TAU * 2 * beat) * g + (sinceHit < 0.4 ? 0.16 * reacts.squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 30) : 0);
    this.wool.forEach((wool, i) => { wool.visible = dressed; if (i < 2) wool.scale.set(w, w, 1); });
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
  /** Bends a leg so that its paw is where it should be. The lowest part leans by itself, and the two above it are two sides of a triangle. */
  private bendLeg({ back, k, bones, paw }: FleecerFigure['legs'][number], to: Paw, high: number, shift: number, turn: number) {
    const [a, b, c] = back ? HIND : FRONT, at = back ? HIP : SHOULDER, top = { y: high + at.y * Math.cos(turn) - at.z * Math.sin(turn), z: shift + at.y * Math.sin(turn) + at.z * Math.cos(turn) };
    let z = at.z + (back ? -0.02 : 0.03) + to.z, y = to.y;
    // Below its hock or wrist it leans forward when the paw is far behind, and its heel comes up.
    const lean = back ? 0.42 + 0.95 * (z - top.z) - 0.55 * to.bend : -0.1 + 0.75 * (z - top.z) - 0.9 * to.bend;
    let jz = z - Math.sin(lean) * c, jy = y + 0.05 + Math.cos(lean) * c, dz = jz - top.z, dy = jy - top.y;
    const far = Math.hypot(dz, dy), most = (a + b) * 0.985, least = Math.abs(a - b) + 0.12, long = Math.max(least, Math.min(most, far));
    // Too far away: the paw comes along.
    if (long !== far && far > 0) { const nz = top.z + dz / far * long, ny = top.y + dy / far * long; z += nz - jz; y += ny - jy; jz = nz; jy = ny; dz = jz - top.z; dy = jy - top.y; }
    const angle = Math.acos(Math.max(-1, Math.min(1, (a * a + long * long - b * b) / (2 * a * long)))), way = Math.atan2(dz, -dy) + (back ? angle : -angle), kz = top.z + Math.sin(way) * a, ky = top.y - Math.cos(way) * a, x = k * at.x;
    const set = (g: THREE.Object3D, py: number, pz: number, r: number) => { g.position.set(x, py, pz); g.rotation.x = r; };
    set(bones[0]!, top.y, top.z, turnTo(kz - top.z, ky - top.y)); set(bones[1]!, ky, kz, turnTo(jz - kz, jy - ky)); set(bones[2]!, jy, jz, turnTo(z - jz, y + 0.05 - jy)); set(paw, y, z, to.bend * 0.9);
  }
}
const bites = new Map<number, { n: number; state: SeenImp['state'] }>();
/** Which of its three bites it is at, 0 to 2. Ask in every frame while it bites. */
export function biteOf({ id, state }: SeenImp) {
  let b = bites.get(id);
  if (!b) bites.set(id, b = { n: 0, state });
  if (b.state !== state) { if (state === 'snarl') b.n = b.state === 'snap' ? Math.min(2, b.n + 1) : 0; b.state = state; }
  return b.n;
}
/** The strip of ground that it leaps along. It lights up fully once it doesn't turn any more. */
export function leapStrip(imp: SeenImp): Strip | null {
  const F = huntNow(), { leap } = F, strip = { long: 5, wide: 0.6 * (kindOf(imp).power?.reach ?? 1), look: 'leap' as const };
  if (imp.state === 'wind' || imp.state === 'crouch') { const most = crouchOf(imp.state, F); return { ...strip, fill: clamp(imp.t / (most - leap.lock * 0.4)), show: clamp(imp.t / 110), aims: true }; }
  if (imp.state === 'pounce' || imp.state === 'spring') return { ...strip, fill: 1, show: 1 - clamp(imp.t / 330), aims: false };
  return null;
}
