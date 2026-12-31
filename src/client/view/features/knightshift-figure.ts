// The Knightshift: a ghost of the old city's watch. A wide hat, a long torn coat, a lantern that he won't put down, and one straight sword. In tiles, looking along +z, about 2.2 tall.
// From his second stage on the hat is gone, his hair is ghost fire, and a second sword is where the lantern was. In the third a clock of twelve blades stands behind him.
// All of his movements are his own. He holds still for long, and then moves all at once.
import * as THREE from 'three';
import { WATCH } from '../../../rules/features/bosses/knightshift';
import { CHASE, SWINGS } from '../../../rules/features/bosses/alike';
import { BOSS } from '../../../rules/features/bosses';
import { bare, fine, join, part, put } from '../shapes';
import { inkGlow, marks, PERSON, SOLID } from '../ink';
import type { Core } from './cores';
import { bar, blob, BossFigure, over, Springy, tube, v, type P } from './boss-figure';

const NIGHT = 0x4d5296, NIGHT2 = 0x373b75, DARKER = 0x2f3264, LINING = 0x7c3a5e, SILVER = 0xc9cfe2, SILVER2 = 0x949cbd, GHOST = 0x8ff0dc, GHOST2 = 0xd8fff2, VOID = 0x17142c, BOOT = 0x2a2547, SASH = 0xb23a58, SASH2 = 0x8e2e46, LIGHT = 0xffe08a;
const TAU = Math.PI * 2, mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How high his hips are as he stands, and his shoulders and neck over them. */
const HIPS = 1.1, CHEST = 0.64, SHOULDER: P = [0.27, 0.5, 0], UP = new THREE.Vector3(0, 1, 0);

// ---- Shapes ----
/** A piece of cloth with two sides: f(u, v) is its middle, u across and v down, both from 0 to 1. */
function cloth(f: (u: number, v: number) => THREE.Vector3, color: number, rows: number, cols: number, thick = 0.03) {
  const at: number[] = [], index: number[] = [], spots: THREE.Vector3[] = [], row = cols + 1, all = (rows + 1) * row;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) spots.push(f(j / cols, i / rows));
  const near = (i: number, j: number) => spots[Math.max(0, Math.min(rows, i)) * row + Math.max(0, Math.min(cols, j))]!;
  const out = spots.map((_, k) => { const i = Math.floor(k / row), j = k % row; return near(i, j + 1).clone().sub(near(i, j - 1)).cross(near(i + 1, j).clone().sub(near(i - 1, j))).normalize(); });
  for (const s of [1, -1]) spots.forEach((p, k) => at.push(p.x - out[k]!.x * thick * s / 2, p.y - out[k]!.y * thick * s / 2, p.z - out[k]!.z * thick * s / 2));
  const id = (i: number, j: number) => i * row + j, quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, b, d, c);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { quad(id(i, j + 1), id(i, j), id(i + 1, j + 1), id(i + 1, j)); quad(all + id(i, j), all + id(i, j + 1), all + id(i + 1, j), all + id(i + 1, j + 1)); }
  for (let j = 0; j < cols; j++) { quad(id(rows, j), all + id(rows, j), id(rows, j + 1), all + id(rows, j + 1)); quad(all + id(0, j), id(0, j), all + id(0, j + 1), id(0, j + 1)); }
  for (let i = 0; i < rows; i++) { quad(id(i, 0), all + id(i, 0), id(i + 1, 0), all + id(i + 1, 0)); quad(all + id(i, cols), id(i, cols), all + id(i + 1, cols), id(i + 1, cols)); }
  return fine(part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index), color), 0.8);
}
const solid = (shape: THREE.BufferGeometry, color: number, at: P = [0, 0, 0], turn: P = [0, 0, 0], size: number | P = 1) => fine(part(put(shape, at, turn, size), color), 0.8);
const lathe = (points: readonly (readonly [number, number])[], color: number, at: P = [0, 0, 0], turn: P = [0, 0, 0], size: number | P = 1, around = 40) => solid(new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), around), color, at, turn, size);
const gem = (at: P, size: P, color = SILVER) => solid(new THREE.OctahedronGeometry(1, 0), color, at, [0, 0, 0], size);
/** How far down the torn hem goes at `u`, with `torn` points in it. */
const hem = (u: number, torn: number, deep: number) => 1 - deep + deep * Math.abs(((u * torn) % 1) * 2 - 1);

/** The coat below the belt, open in front. */
function skirts() {
  const open = 0.55, edge = (off: number) => (u: number, w: number) => {
    const a = open + (TAU - 2 * open) * u, y = w * hem(u, 5, 0.14), r = 0.2 + 0.42 * y ** 1.15 + Math.sin(a * 7) * 0.035 * y - off;
    return new THREE.Vector3(Math.sin(a) * r, -0.95 * y, Math.cos(a) * r * 0.85 - 0.3 * y * y);
  }, trim = edge(-0.03);
  return join([cloth(edge(0), NIGHT, 20, 80), bare(cloth(edge(0.035), LINING, 20, 80, 0.02)), bare(cloth((u, w) => trim(u, 0.93 + w * 0.07), SILVER2, 2, 80, 0.02)), ...[0, 0.985].map(from => bare(cloth((u, w) => trim(from + u * 0.015, w), SILVER2, 20, 2, 0.02)))]);
}
const torso = () => join([
  lathe([[0.19, -0.05], [0.185, 0.05], [0.2, CHEST * 0.4], [0.27, CHEST * 0.8], [0.24, CHEST * 0.95], [0.1, CHEST], [0, CHEST]], NIGHT, [0, 0, 0], [0, 0, 0], [1.12, 1, 0.8]),
  ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => blob([s * (0.055 + i * 0.018), mix(0.1, CHEST - 0.13, i / 3), 0.165 + i * 0.022], [0.021, 0.021, 0.014], SILVER))),
  // The feathered shoulders of his cloak, and its high collar
  ...Array.from({ length: 9 }, (_, i) => { const a = TAU * (i + 0.5) / 9; return cloth((u, w) => { const off = TAU / 9 * 1.25 * (1 - w ** 2.2) * (u - 0.5), r = 0.12 + 0.36 * Math.sin(Math.min(1, w * 1.15) * Math.PI / 2); return new THREE.Vector3(Math.sin(a + off) * r, CHEST + 0.02 - 0.34 * w ** 1.7, Math.cos(a + off) * r * 0.86); }, i % 2 ? NIGHT2 : DARKER, 10, 8); }),
  cloth((u, w) => { const a = 0.55 + (TAU - 1.1) * u, r = 0.13 + 0.09 * (1 - w); return new THREE.Vector3(Math.sin(a) * r, CHEST - 0.03 + 0.24 * (0.75 + 0.25 * Math.abs(Math.cos(a / 2 + Math.PI))) * (1 - w), Math.cos(a) * r - 0.01); }, NIGHT, 8, 40),
]);
const belt = () => join([solid(new THREE.TorusGeometry(0.2, 0.045, 10, 36), SASH, [0, 0, 0], [Math.PI / 2, 0, 0], [1.08, 0.85, 1.4]), gem([0, 0, 0.2], [0.075, 0.075, 0.03])]);
/** From the shoulders down his back. */
const cape = () => cloth((u, w) => { const a = Math.PI + 1.25 * (2 * u - 1), y = w * hem(u, 5, 0.2), r = 0.24 + 0.5 * y; return new THREE.Vector3(Math.sin(a) * r + Math.sin(u * 13 + y * 3) * 0.05 * y, -1.3 * y, Math.cos(a) * r * 0.8 - 0.35 * y * y + Math.cos(u * 17) * 0.05 * y); }, NIGHT2, 22, 60);
/** One end of his sash, blown back from the knot. */
const ribbon = (long: number, wide: number, color: number) => cloth((u, w) => new THREE.Vector3(Math.sin(w * 7) * 0.07 * w, (u - 0.5) * wide * (1 + w * 0.7) * (w > 0.96 ? 0.55 + Math.abs(u - 0.5) : 1) - 0.35 * w * w + Math.sin(w * 9) * 0.06 * w, -long * w), color, 28, 6, 0.02);
const hat = () => join([
  lathe([[0, 0.02], [0.2, 0.01], [0.38, -0.02], [0.56, -0.05], [0.565, -0.035], [0.39, 0.01], [0.21, 0.05], [0.2, 0.1], [0.185, 0.2], [0.15, 0.235], [0.08, 0.225], [0, 0.215]], NIGHT2, [0, 0, 0], [0, 0, 0], 1, 56),
  solid(new THREE.CylinderGeometry(0.187, 0.2, 0.06, 40), SASH, [0, 0.09, 0]), solid(new THREE.TorusGeometry(0.565, 0.022, 6, 48), SILVER, [0, -0.043, 0], [Math.PI / 2, 0, 0]),
  // The crescent of the night watch
  solid((() => { const s = new THREE.Shape(); s.absarc(0, 0, 0.085, 0.9, TAU - 0.9, false); s.absarc(0.062, 0, 0.067, TAU - 1.35, 1.35, true); return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 24 }); })(), SILVER, [0, 0.13, 0.17], [-0.25, 0, 0.5]),
].map(p => put(p, [0, 0, 0], [0, 0, 0], [0.95, 1.12, 0.82])));
const eyes = () => join([-1, 1].map(s => bare(part(put(new THREE.SphereGeometry(1, 12, 8), [s * 0.062, 0, 0], [0, s * 0.3, s * 0.28], [0.06, 0.026, 0.02]), GHOST2))));

// Limbs are one long along +y, and get stretched between two points.
const thigh = () => join([bar([0, 0, 0], [0, 1, 0], 0.125, 0.105, NIGHT2, 14), blob([0, 1, 0], [0.105, 0.105, 0.105], NIGHT2)]);
const shin = () => join([bar([0, 0, 0], [0, 0.5, 0], 0.105, 0.09, NIGHT2, 14), lathe([[0.12, 0.2], [0.165, 0.2], [0.15, 0.27], [0.105, 0.6], [0.1, 1], [0, 1.02]], BOOT)]);
const foot = () => join([blob([0, 0.055, 0.08], [0.09, 0.065, 0.19], BOOT), blob([0, 0.08, 0], [0.1, 0.09, 0.1], BOOT)]);
const upper = () => join([bar([0, 0, 0], [0, 1, 0], 0.11, 0.095, NIGHT, 14), blob([0, 1, 0], [0.095, 0.095, 0.095], NIGHT)]);
const fore = () => join([bar([0, 0, 0], [0, 0.45, 0], 0.095, 0.08, NIGHT, 14), bar([0, 0.2, 0], [0, 0.8, 0], 0.085, 0.135, NIGHT, 18), bar([0, 0.76, 0], [0, 0.84, 0], 0.143, 0.143, SILVER, 18), blob([0, 1, 0], [0.072, 0.072, 0.072], BOOT)]);

/** The sword along +y with the hand at 0, its edges toward x. */
const LONG = 1.7;
const hilt = () => join([
  bar([0, -0.34, 0], [0, 0.03, 0], 0.03, 0.033, SASH), ...[0, 1, 2, 3].map(i => solid(new THREE.TorusGeometry(0.033, 0.01, 6, 14), SILVER, [0, -0.34 * (0.2 + i * 0.22), 0], [Math.PI / 2, 0, 0])),
  solid(new THREE.BoxGeometry(0.4, 0.055, 0.07), SILVER, [0, 0.05, 0]), ...[-1, 1].map(s => gem([s * 0.21, 0.05, 0], [0.045, 0.05, 0.045])), blob([0, -0.37, 0], [0.045, 0.045, 0.045], SILVER),
]);
function blade(long: number, wide: number, thick: number, color: number) {
  const at: number[] = [], index: number[] = [], rows = [0, 0.86, 1];
  for (const t of rows) { const w = wide / 2 * (t < 1 ? 1 : 0.02); at.push(-w, t * long, 0, 0, t * long, t < 1 ? thick : 0.001, w, t * long, 0, 0, t * long, t < 1 ? -thick : -0.001); }
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); index.push(a, b, a + 4, b, b + 4, a + 4); }
  index.push(0, 2, 1, 0, 3, 2);
  return part(put(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index), [0, 0.06, 0]), color);
}
const steel = () => join([blade(LONG, 0.135, 0.035, GHOST), bare(blade(LONG * 0.93, 0.05, 0.042, GHOST2))]);
/** It hangs from his hand. */
const lantern = () => join([
  bar([0, 0, 0], [0, -0.1, 0], 0.012, 0.012, SILVER2, 6), solid(new THREE.ConeGeometry(0.115, 0.1, 8), SILVER2, [0, -0.14, 0]), solid(new THREE.CylinderGeometry(0.086, 0.103, 0.035, 8), SILVER2, [0, -0.41, 0]),
  ...[0, 1, 2, 3].map(i => { const x = Math.cos(i * TAU / 4) * 0.08, z = Math.sin(i * TAU / 4) * 0.08; return bar([x, -0.4, z], [x, -0.18, z], 0.012, 0.012, SILVER2, 6); }),
]);
const flame = () => bare(blob([0, -0.29, 0], [0.056, 0.085, 0.056], LIGHT));

/** What was under the hat: a pale mask with a crack in it. */
const mask = () => join([
  solid(new THREE.SphereGeometry(1, 28, 20, 0, Math.PI, 0.35, Math.PI * 0.68), 0xe6e4f2, [0, -0.01, 0.01], [0, 0, 0], [0.16, 0.2, 0.172]), ...[-1, 1].map(s => bare(blob([s * 0.062, 0.005, 0.15], [0.054, 0.036, 0.03], VOID, [0, s * 0.35, s * 0.3]))),
  bare(tube([[0.03, 0.15, 0.12], [0.07, 0.09, 0.15], [0.045, 0.05, 0.168], [0.09, -0.04, 0.158], [0.07, -0.1, 0.145]], () => 0.009, VOID, 14, 6)),
]);
/** Ghost fire that is blown back from his head, half of the strands each. */
const hair = (odd: number) => join([
  ...(odd ? [] : [bare(solid(new THREE.SphereGeometry(1, 24, 16), GHOST, [0, 0.055, -0.045], [-0.35, 0, 0], [0.178, 0.172, 0.178]))]),
  ...([[-0.09, 0.05], [0, 0.12], [0.09, 0.06], [-0.05, 0.02], [0.06, 0], [0, -0.05]] as const).flatMap(([x, y], i) => (i % 2 !== odd ? [] : [bare(tube([[x, 0.09 + y * 0.6, -0.03 - i * 0.015], [x + 0.14, 0.22 + y * 0.6, -0.15 - i * 0.02], [x * 1.4 + 0.48, 0.16 + y * 0.9 - i * 0.04, -0.36], [x * 1.8 + 0.9 - i * 0.05, 0.2 + y * 1.7 - i * 0.12, -0.56]], t => 0.115 * Math.sin(Math.PI * (0.2 + 0.8 * t)) ** 0.8 * (1 - t * 0.35), odd ? GHOST : GHOST2, 22, 8))])),
]);
/** The clock: two rings, and the blade of an hour with its foot at 0. The third, sixth, ninth and twelfth are longer. */
const DIAL = 1.42, dial = () => join([DIAL, DIAL * 0.86].map(size => bare(part(new THREE.TorusGeometry(size, 0.026, 8, 72), GHOST))));
const hour = (long: number) => join([blade(long, 0.13, 0.035, GHOST), bare(blade(long * 0.86, 0.048, 0.044, GHOST2)), bar([-0.11, 0.05, 0], [0.11, 0.05, 0], 0.026, 0.026, GHOST2, 8)]);

/** One of the two watchmen who guard him: a small ghost without feet, in a hat and cloak like his. And their spear, along +z with the hand at 0. */
export const watchmanShape = () => join([
  lathe([[0.02, 0.98], [0.15, 0.94], [0.25, 0.72], [0.3, 0.4], [0.4, 0.1], [0.36, 0.06], [0, 0.12]], NIGHT, [0, 0, 0], [0, 0, 0], [1, 1, 0.85], 28), solid(new THREE.TorusGeometry(0.27, 0.035, 8, 28), SASH, [0, 0.55, 0], [Math.PI / 2, 0, 0], [1, 0.85, 1.3]), gem([0, 0.55, 0.245], [0.06, 0.06, 0.03]),
  blob([0, 1.06, 0], [0.17, 0.17, 0.16], VOID), ...[-1, 1].map(s => bare(blob([s * 0.062, 1.05, 0.145], [0.042, 0.032, 0.025], GHOST2))), ...[-1, 1].map(s => blob([s * 0.27, 0.68, 0.14], [0.085, 0.085, 0.1], BOOT)), put(hat(), [0, 1.17, -0.09], [-0.5, 0, 0.08], 0.62),
]);
export const spearShape = () => join([bar([0, 0, -0.75], [0, 0, 0.95], 0.028, 0.028, BOOT, 8), solid(new THREE.TorusGeometry(0.05, 0.018, 6, 14), SILVER, [0, 0, 0.93]), bare(put(blade(0.5, 0.15, 0.04, GHOST), [0, 0, 0.88], [Math.PI / 2, 0, 0]))]);

/** A blade of the clock that has come down, with its point in the ground. */
export const fallenShape = () => put(join([blade(1.7, 0.17, 0.05, GHOST), bare(blade(1.45, 0.065, 0.06, GHOST2)), bar([-0.24, 0.06, 0], [0.24, 0.06, 0], 0.045, 0.045, GHOST2, 8)]), [0, 1.68, 0], [Math.PI, 0, 0]);

type Name = 'mask' | 'hairA' | 'hairB' | 'dial' | 'hour' | 'quarter' | 'skirts' | 'torso' | 'belt' | 'cape' | 'ribbonA' | 'ribbonB' | 'hat' | 'eyes' | 'head' | 'thigh' | 'shin' | 'foot' | 'upper' | 'fore' | 'hilt' | 'steel' | 'lantern' | 'flame';
let shapes: Record<Name, THREE.BufferGeometry> | null = null;
const make = () => shapes ??= {
  skirts: skirts(), torso: torso(), belt: belt(), cape: cape(), ribbonA: ribbon(1.15, 0.13, SASH), ribbonB: ribbon(0.95, 0.11, SASH2), hat: hat(), eyes: eyes(), head: join([blob([0, 0, 0], [0.155, 0.175, 0.155], VOID), tube([[0, -0.22, -0.01], [0, -0.05, 0]], () => 0.09, VOID, 4, 10)]),
  thigh: thigh(), shin: shin(), foot: foot(), upper: upper(), fore: fore(), hilt: hilt(), steel: steel(), lantern: lantern(), flame: flame(),
  mask: mask(), hairA: hair(0), hairB: hair(1), dial: dial(), hour: hour(0.6), quarter: hour(0.95),
};

const shines = inkGlow(marks(PERSON | SOLID));

interface Limb { a: THREE.Group; b: THREE.Group; long: readonly [number, number] }
/** Everything that a pose says. sword: where the hand is, from the hips, then the way the blade points (yaw, and pitch, which may go on over the top and behind him), and how far its edge is rolled. feet: right and left, x, y and z. */
interface Pose { high: number; ahead: number; side: number; lean: number; twist: number; bank: number; nod: number; look: number; hand: P; yaw: number; pitch: number; roll: number; /** His left hand, with the lantern, and later with the second sword, which points and rolls like the first. */ lamp: P; yaw2: number; pitch2: number; roll2: number; right: P; left: P; blown: number }
/** The same with left and right swapped. */
const mirrored = (p: Pose): Pose => { const flip = ([x, y, z]: P): P => [-x, y, z]; return { ...p, side: -p.side, twist: -p.twist, bank: -p.bank, look: -p.look, hand: flip(p.lamp), yaw: -p.yaw2, pitch: p.pitch2, roll: -p.roll2, lamp: flip(p.hand), yaw2: -p.yaw, pitch2: p.pitch, roll2: -p.roll, right: flip(p.left), left: flip(p.right) }; };

export class KnightshiftFigure extends BossFigure {
  private readonly hips = this.joint(this.whole, [0, HIPS, 0]); private readonly coat = this.joint(this.hips); private readonly chest = this.joint(this.hips);
  private readonly head = this.joint(this.chest, [0, 0.8, 0.02]); private readonly eyes = this.joint(this.head, [0, 0, 0.145]); private readonly brim = this.joint(this.head, [0, 0.17, -0.12]);
  private readonly cloak = this.joint(this.chest, [0, CHEST - 0.02, 0]); private readonly ribbons: THREE.Group[];
  private readonly legs: Limb[]; private readonly feet: THREE.Group[]; private readonly arms: Limb[];
  private readonly sword = this.joint(this.chest); private readonly lamp = this.joint(this.chest); private readonly burns = this.joint(this.lamp);
  /** From his second stage on. */
  private readonly second = this.joint(this.chest); private readonly face = this.joint(this.head); private readonly fire: THREE.Group[];
  private readonly clock = this.joint(this.whole, [0, 2.15, -0.65]); private readonly hours: THREE.Group[]; private ticked = 0;
  /** What hangs on him swings after him: to the side, and back. */
  private readonly sway = new Springy(0, 60, 5); private readonly trail = new Springy(0, 60, 11); private readonly dangle = new Springy(0, 90, 3);
  private wind = 0;
  get core(): Core { return { on: this.chest, at: [0, 0.35, 0], wide: 0.24 }; }

  constructor() {
    super();
    const s = make(), limb = (to: THREE.Object3D, a: THREE.BufferGeometry, b: THREE.BufferGeometry, long: readonly [number, number]): Limb => { const l = { a: this.joint(to), b: this.joint(to), long }; this.add(l.a, a); this.add(l.b, b); return l; };
    this.add(this.coat, s.skirts); this.add(this.hips, s.belt); this.add(this.chest, s.torso); this.add(this.cloak, s.cape); this.add(this.head, s.head); this.glow(this.eyes, s.eyes); this.add(this.brim, s.hat);
    this.ribbons = [s.ribbonA, s.ribbonB].map((shape, i) => { const g = this.joint(this.hips, [0.1 - i * 0.05, 0, -0.18]); this.add(g, shape); return g; });
    this.legs = [0, 1].map(() => limb(this.whole, s.thigh, s.shin, [0.56, 0.56])); this.feet = [0, 1].map(() => { const g = this.joint(this.whole); this.add(g, s.foot); return g; });
    this.arms = [0, 1].map(() => limb(this.chest, s.upper, s.fore, [0.4, 0.4]));
    this.add(this.sword, s.hilt); this.glow(this.sword, s.steel); this.add(this.lamp, s.lantern); this.glow(this.burns, s.flame);
    this.add(this.second, s.hilt); this.glow(this.second, s.steel); this.add(this.face, s.mask); this.fire = [s.hairA, s.hairB].map(shape => { const g = this.joint(this.head, [0, 0.02, 0]); this.glow(g, shape); return g; });
    this.glow(this.clock, s.dial);
    this.hours = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, g = this.joint(this.clock, [-Math.sin(a) * DIAL * 0.93, Math.cos(a) * DIAL * 0.93, 0]); g.rotation.z = a; this.glow(g, i % 3 ? s.hour : s.quarter); return g; });
  }
  /** Something that shines by itself, also at night: his eyes, his blade and the flame. */
  private glow(to: THREE.Object3D, shape: THREE.BufferGeometry) { const m = new THREE.Mesh(shape, shines); m.frustumCulled = false; to.add(m); }
  /** Bends a limb from `from` to `to`, with its middle out toward `pole`. */
  private bend({ a, b, long: [p, q] }: Limb, from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3) {
    const way = to.clone().sub(from), far = Math.max(0.05, Math.min(p + q - 0.005, way.length())), along = (p * p - q * q + far * far) / (2 * far), out = Math.sqrt(Math.max(0.0001, p * p - along * along));
    way.normalize();
    const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), knee = from.clone().addScaledVector(way, along).addScaledVector(side, out);
    for (const [g, s, e] of [[a, from, knee], [b, knee, to]] as const) { const w = e.clone().sub(s), l = w.length(); g.position.copy(s); g.quaternion.setFromUnitVectors(UP, w.divideScalar(l)); g.scale.set(1, l, 1); }
  }
  /** The point of his sword, in the world. */
  tip(out: THREE.Vector3) { return this.sword.localToWorld(out.set(0, LONG, 0)); }

  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const { back: BACK, flurry: FLURRY, dash: DASH, clock: CLOCK, strokes: STROKES } = WATCH, told = Number(more.stage ?? 1), changing = act === 'rises' ? age - BACK.turns : 9, looks = changing < 0 ? told - 1 : told, two = looks > 1;
    const { time, going, jolt } = this, breath = Math.sin(time * 1.5), step = this.stride * 0.95, walk = going;
    // At rest he stands to one side, his sword low, and his lantern out to see who is there.
    let p: Pose = { high: 0.02 + breath * 0.012, ahead: 0, side: 0, lean: 0.03 + breath * 0.012, twist: -0.22, bank: 0, nod: 0.04, look: 0.2, hand: [-0.46, -0.06 + breath * 0.01, 0.2], yaw: -0.75, pitch: -0.72, roll: 0.6, lamp: two ? [0.48, -0.02 - breath * 0.01, 0.12] : [0.42, 0.18 + breath * 0.012, 0.36], yaw2: 1.05, pitch2: -0.55, roll2: -0.6, right: [-0.24, 0, -0.16], left: [0.22, 0, 0.18], blown: 0.25 }, key = 'rest', quick = 9;
    if (walk > 0.02) {
      // A long, slow stride, and the sword trails behind him.
      const swing = (at: number): P => [0, Math.max(0, Math.cos(at)) * 0.13 * walk, Math.sin(at) * 0.52 * walk], r = swing(step), l = swing(step + Math.PI), still = 1 - walk;
      p = { ...p, high: p.high - 0.03 * walk + Math.abs(Math.cos(step)) * 0.045 * walk, lean: p.lean + 0.1 * walk, twist: p.twist * still + Math.sin(step) * -0.13 * walk, bank: Math.sin(step) * 0.03 * walk, look: p.look * still + Math.sin(step) * 0.13 * walk,
        hand: [-0.46, -0.08, mix(0.2, -0.08, walk)], yaw: mix(-0.75, -2.55, walk), pitch: mix(-0.72, -0.42, walk), ...(two && { lamp: [0.46, -0.08, mix(0.12, -0.08, walk)] as P, yaw2: mix(1.05, 2.55, walk), pitch2: mix(-0.55, -0.42, walk) }), right: [mix(-0.24, -0.13, walk), r[1], mix(-0.16, 0, walk) + r[2]], left: [mix(0.22, 0.13, walk), l[1], mix(0.18, 0, walk) + l[2]], blown: 0.25 + 0.5 * walk };
    }
    /** One cut around him, from the one yaw to the other: his hips begin it, his arm follows, and the point comes last. It runs on past the end and settles. */
    const across = (from: number, to: number, began: number, at: number) => {
      const back = over(age, began, at - 0.16), hips = over(age, at - 0.15, at), cut = over(age, at - 0.1, at + 0.03), past = over(age, at, at + 0.22), dir = Math.sign(to - from), arm = from + (to - from) * cut + dir * past * 0.25 - dir * 0.2 * back * (1 - hips);
      p = { ...p, high: -0.08 - 0.09 * hips, ahead: -0.1 * back * (1 - hips) + 0.24 * hips, lean: -0.04 * back + 0.27 * hips, twist: (from * 0.42) * (1 - hips) + to * 0.42 * hips, bank: -dir * 0.1 * hips, look: 0, hand: [Math.sin(arm * 0.85) * 0.66, 0.34 - 0.12 * cut + 0.1 * back * (1 - cut), Math.max(-0.12, Math.cos(arm * 0.85) * 0.58)], yaw: arm + dir * 0.35 * Math.sin(cut * Math.PI), pitch: 0.3 * back * (1 - cut) - 0.06 * cut, roll: 0,
        lamp: [0.5, 0.25, -0.2 + 0.2 * hips], yaw2: 2.3, pitch2: 0.15, roll2: 0, right: dir > 0 ? [-0.2, 0.0, -0.3 + 0.75 * hips] : [-0.26, 0, -0.42], left: dir > 0 ? [0.24, 0, 0.28 - 0.5 * hips] : [0.22, 0, -0.2 + 0.72 * hips], blown: 0.4 + 0.6 * hips };
      quick = 34;
    };
    /** Straight ahead with everything he has. from: how he drew back for it. */
    const thrust = (lands: number, ends: number, windup: number) => {
      const back = over(age, 0.02, windup), go = over(age, lands - WATCH.stride - 0.02, lands - 0.03), rest = over(age, lands + 0.25, lands + ends), out = go * (1 - rest * 0.8), drawn = back * (1 - go);
      p = { ...p, high: -0.14 * back - 0.16 * out, ahead: -0.2 * drawn + 0.3 * out, lean: 0.1 * drawn + 0.5 * out, twist: -0.75 * drawn + 0.5 * out, bank: 0, look: 0.6 * drawn - 0.35 * out, nod: -0.4 * out, hand: [mix(-0.36, -0.14, go), mix(0.36, 0.42, go), mix(-0.24, 0.74, out)], yaw: 0.75 * drawn - 0.5 * out, pitch: 0.02 - 0.12 * drawn + 0.5 * out, roll: 1.2,
        lamp: [0.42, 0.3 * drawn + 0.2 * out, 0.45 * drawn - 0.5 * out], yaw2: 0.4 * drawn + 2.6 * out, pitch2: 0.1, right: [-0.2, 0, -0.42 * drawn + 0.68 * out], left: [0.2, 0, 0.35 * drawn - 0.72 * out], blown: 0.3 + 1.1 * out };
      quick = 34;
    };
    if (act === 'rise' || act === 'home') {
      // He stands with his head down, looks up, and lifts his sword before his face.
      const up = act === 'home' ? 0 : over(age, 0.5, 0.95), salute = over(age, 0.95, 1.35) * (1 - over(age, 1.75, BOSS.rise)) * (act === 'home' ? 0 : 1);
      p = { ...p, nod: 0.6 * (1 - up) - 0.08 * salute, lean: 0.12 * (1 - up), twist: mix(p.twist, 0, salute), look: 0, hand: [mix(-0.44, -0.14, salute), mix(-0.1, 0.38, salute), mix(0.2, 0.42, salute)], yaw: mix(-0.6, 0, salute), pitch: mix(-0.9, Math.PI / 2, salute), roll: mix(0.6, 0, salute), lamp: [0.42, mix(-0.12, 0.18, up), 0.3] };
      key = 'rise'; quick = 14;
    } else if (act === 'cuts') {
      const [a, b, c] = WATCH.cuts.lands;
      if (age < a + 0.13) { across(-2.1, 1.45, 0.03, a); key = 'cut 0'; } else if (age < b + 0.13) { across(1.7, -1.75, a + 0.13, b); key = 'cut 1'; } else {
        // High over his head, and there he holds it. Then straight down.
        const up = over(age, b + 0.13, b + 0.5), strain = over(age, b + 0.5, c - 0.12), cut = over(age, c - 0.1, c + 0.02), rest = over(age, c + 0.3, c + WATCH.cuts.ends), held = up * (1 - cut), shiver = Math.sin(time * 46) * 0.012 * strain * (1 - cut);
        p = { ...p, high: 0.03 * held - 0.27 * cut * (1 - rest), ahead: -0.16 * held + 0.32 * cut * (1 - rest), lean: -0.2 * held - 0.06 * strain * (1 - cut) + 0.55 * cut * (1 - rest * 0.8), twist: -0.18 * held, look: 0.1 * held, nod: 0.14 * held - 0.3 * cut * (1 - rest),
          hand: [-0.16 * held - 0.12 * cut + shiver, mix(0.86 * up, 0.1, cut), mix(0.02, 0.6, cut)], yaw: 0, pitch: mix(1.95 + 0.3 * strain, -0.72, cut), roll: Math.PI / 2, lamp: [0.44, 0.36 * held + 0.1, 0.5 * held - 0.3 * cut], right: [-0.2, 0, -0.38 * held + 0.55 * cut], left: [0.22, 0, 0.3 * held - 0.5 * cut], blown: 0.3 + 0.8 * cut * (1 - rest) };
        key = 'cut 2'; quick = 26;
      }
    } else if (act === 'swing') {
      const lands = CHASE.lands * SWINGS.knightshift.slower, dir = this.swings;
      // With two swords each hand has its own side.
      if (two && dir < 0) { across(-1.9, 1.6, 0, lands); p = mirrored(p); } else across(-1.9 * dir, 1.6 * dir, 0, lands);
      key = `swing ${dir}`;
    } else if (act === 'guard') {
      const { up, down } = WATCH.guard, held = over(age, 0.02, up - 0.05) * (1 - over(age, down, down + 0.3)), open = over(age, down + 0.05, down + 0.4);
      // The blade lies across his chest and his eyes are right over it. Then it sinks, and he breathes hard.
      p = { ...p, high: -0.09 * held - 0.1 * open, ahead: -0.08 * held, lean: 0.06 + 0.24 * open + Math.sin(time * 7) * 0.03 * open, twist: 0.3 * held, look: -0.3 * held, nod: 0.05 * held + 0.35 * open, hand: [mix(-0.46, -0.42, held), mix(-0.2, 0.36, held), mix(0.24, 0.42, held)], yaw: mix(-0.6, 1.3, held), pitch: mix(-0.85, 0.2, held), roll: mix(0.6, 1.5, held), lamp: [0.46, 0.1, mix(0.1, -0.34, held)], right: [-0.26, 0, -0.32], left: [0.24, 0, 0.26], blown: 0.25 };
      key = 'guard'; quick = 22;
    } else if (act === 'lunge') { thrust(WATCH.lunge.lands, WATCH.lunge.ends, WATCH.lunge.aims - 0.1); key = 'lunge'; }
    else if (act === 'answer') { thrust(WATCH.answer.lands, WATCH.answer.ends, WATCH.answer.lands - WATCH.stride - 0.06); key = 'answer'; quick = 40; }
    else if (act === 'flurry') {
      const { lands, ends } = FLURRY, n = lands.findIndex(t => age < t + 0.1), began = n > 0 ? lands[n - 1]! + 0.1 : 0.02;
      if (n >= 0 && n < 4) { across(-2, 1.5, began, lands[n]!); if (n % 2) p = mirrored(p); key = `slash ${n}`; }
      else {
        // Both far out behind him and high, held there, and then across each other.
        const last = lands[4], back = over(age, lands[3] + 0.1, lands[3] + 0.5), cut = over(age, last - 0.1, last + 0.03), rest = over(age, last + 0.3, last + ends), out = back * (1 - cut), arm = mix(1.95, -0.75, cut), wide = Math.sin(arm * 0.8) * 0.62;
        p = { ...p, high: 0.04 * out - 0.24 * cut * (1 - rest), ahead: -0.18 * out + 0.34 * cut * (1 - rest), lean: -0.24 * out + 0.5 * cut * (1 - rest * 0.7), twist: 0, look: 0, nod: 0.18 * out - 0.25 * cut, hand: [-wide, mix(0.62, 0.22, cut), mix(-0.05, 0.6, cut)], yaw: -arm, pitch: mix(0.55, -0.15, cut), roll: 0.3, lamp: [wide, mix(0.62, 0.34, cut), mix(-0.05, 0.54, cut)], yaw2: arm, pitch2: mix(0.55, -0.05, cut), roll2: -0.3, right: [-0.24, 0, -0.35 * out + 0.55 * cut], left: [0.24, 0, 0.25 * out - 0.5 * cut], blown: 0.3 + 0.9 * cut * (1 - rest) };
        key = 'cross';
      }
      quick = 34;
    } else if (act === 'dash') {
      // Low, both swords drawn back like wings. Then he is a line, and comes to a stop far behind you.
      const n = Math.max(0, Number(more.begun ?? 0) - 1), hit = DASH.first + n * DASH.every, crossing = more.runs === true, since = age - hit, went = Number(more.begun ?? 0) > 0 && since < DASH.crosses + 0.12 && since >= 0, go = went ? 1 : 0, back = went ? 0 : 1;
      p = { ...p, high: -0.24 * back - 0.2 * go, ahead: -0.12 * back + 0.3 * go, lean: 0.34 * back + 0.72 * go, twist: 0, look: 0, nod: -0.3 * back - 0.6 * go, hand: [-0.6 * back - 0.62 * go, 0.3, -0.28 * back + 0.2 * go], yaw: -2.5 * back - 1.7 * go, pitch: 0.12, roll: 0, lamp: [0.6, 0.3, -0.28 * back + 0.2 * go], yaw2: 2.5 * back + 1.7 * go, pitch2: 0.12, roll2: 0, right: [-0.2, 0, -0.5 * back + 0.5 * go], left: [0.22, 0, 0.36 * back - 0.75 * go], blown: 0.4 + 1.2 * go };
      key = went ? 'dashes' : 'aims'; quick = crossing ? 60 : 22;
    } else if (act === 'clock' || act === 'blades') {
      // He rises a little, and one sword points where the time is, or up to where the blades come from.
      const lasts = act === 'clock' ? CLOCK.first + 11 * CLOCK.every : 3, up = over(age, 0, 0.5) * (1 - over(age, lasts + 0.1, lasts + 0.5)), hangs = Math.sin(time * 2.2) * 0.04, beat = act === 'clock' ? Math.max(0, 1 - ((age - CLOCK.first + 99 * CLOCK.every) % CLOCK.every) / 0.16) * (age > CLOCK.first - 0.02 ? 1 : 0) : 0;
      p = { ...p, high: (0.34 + hangs - 0.05 * beat) * up, ahead: 0, lean: -0.1 * up, twist: 0, nod: 0.12 * up, look: 0, hand: [mix(-0.46, -0.3, up), mix(-0.06, 0.84, up), mix(0.2, 0.16, up)], yaw: mix(-0.75, -0.3, up), pitch: mix(-0.72, 1.45, up), roll: 0, lamp: [mix(0.48, 0.66, up), mix(-0.02, 0.26 - 0.14 * beat, up), 0.16], yaw2: mix(1.05, 1.5, up), pitch2: mix(-0.55, -0.35 - 0.3 * beat, up), roll2: -0.6, right: [-0.13, 0.36 * up + hangs * up, -0.16 * up], left: [0.13, 0.26 * up + hangs * up, 0.06], blown: 0.25 + 0.5 * up };
      key = act; quick = 16;
    } else if (act === 'strokes') {
      // Both swords up, and down into the ground with each stroke.
      const { first, every, times } = STROKES, n = Math.max(0, Math.floor((age - first) / every) + 1), next = first + n * every, last = n >= times + (Number(more.begun ?? 0) > times ? 1 : 0), up = last ? 0 : n ? over(age, next - every + 0.12, next - 0.25) * (1 - over(age, next - 0.1, next)) : over(age, 0.1, 0.6) * (1 - over(age, next - 0.1, next)), down = age < first - 0.1 ? 0 : (1 - up) * (last ? 1 - over(age, next - every + 0.3, next - every + STROKES.ends) : 1);
      p = { ...p, high: 0.06 * up - 0.42 * down, ahead: 0, lean: -0.18 * up + 0.42 * down, twist: 0, look: 0, nod: 0.1 * up - 0.2 * down, hand: [-0.17, mix(0.1, 0.84, up) + 0.16 * down, mix(0.3, 0.2, up) + 0.22 * down], yaw: 0, pitch: mix(-0.6, 1.5, up) - 0.75 * down, roll: 0, lamp: [0.17, mix(0.1, 0.84, up) + 0.16 * down, mix(0.3, 0.2, up) + 0.22 * down], yaw2: 0, pitch2: mix(-0.6, 1.5, up) - 0.75 * down, roll2: 0, right: [-0.24, 0, -0.34 * down], left: [0.24, 0, 0.3 * down], blown: 0.3 + 0.6 * down };
      key = 'strokes'; quick = 30;
    } else if (act === 'kneels' || act === 'rises') {
      // He falls on his sword, and nothing moves. Once his watchmen are there his shoulders begin to heave. Then he gets up all at once.
      const down = act === 'rises' ? 1 - over(age, BACK.turns - 0.12, BACK.turns + 0.12) : over(age, 0.3, 0.95), reel = act === 'kneels' ? over(age, 0, 0.22) * (1 - down) : 0, fills = act === 'rises' ? 1 : over(age, BACK.lies, BACK.lies + 1.5), heave = Math.sin(time * (act === 'rises' ? 30 : 3.4)) * (act === 'rises' ? 0.02 : 0.05) * fills, wide = act === 'rises' ? over(age, BACK.turns - 0.1, BACK.turns + 0.12) * (1 - over(age, BACK.rises - 0.35, BACK.rises)) : 0;
      p = { ...p, high: -0.52 * down + 0.12 * wide, ahead: -0.2 * reel, side: 0, lean: (0.42 + heave) * down - 0.32 * reel - 0.22 * wide, twist: 0.1 * down, look: 0, nod: 0.75 * down - 0.3 * reel - 0.35 * wide, bank: 0, hand: [mix(mix(-0.46, -0.2, down), -0.7, wide), mix(-0.06, 0.52, down) + 0.3 * wide, mix(0.2, 0.62, down) - 0.2 * wide], yaw: -0.75 * (1 - down) - 0.6 * wide, pitch: mix(-0.72, -1.25, down) + 0.95 * wide, roll: 0.3, lamp: [mix(0.42, 0.68, wide), mix(two ? -0.02 : 0.18, -0.28, down) + 0.34 * wide, 0.24 - 0.2 * wide], yaw2: mix(1.05, 1.35, wide), pitch2: mix(-0.55, 0.23, wide), right: [-0.18 - 0.08 * wide, 0.05 * down, mix(-0.16, -0.52, down)], left: [0.24, 0, mix(0.18, 0.36, down)], blown: 0.1 + 1.1 * wide };
      key = 'kneels'; quick = act === 'rises' ? 30 : 14;
    } else if (act === 'stunned' || act === 'beaten') {
      // Down on one knee, holding on to his sword.
      const beaten = act === 'beaten', down = over(age, beaten ? 0.35 : 0.05, beaten ? 1.05 : 0.4), up = beaten ? 0 : over(age, BOSS.stunned - 0.5, BOSS.stunned), kneel = down * (1 - up), reel = beaten ? over(age, 0, 0.25) * (1 - down) : 0;
      p = { ...p, high: -0.5 * kneel, ahead: -0.2 * reel, side: 0, lean: 0.3 * kneel - 0.3 * reel + Math.sin(time * 5) * 0.025 * kneel, twist: 0.1 * kneel, look: 0, nod: (beaten ? 0.75 : 0.45) * kneel - 0.3 * reel, bank: Math.sin(time * 2.4) * (beaten ? 0 : 0.06) * kneel, hand: [-0.2, mix(-0.06, 0.52, kneel), mix(0.2, 0.62, kneel)], yaw: 0, pitch: mix(-0.72, -1.25, kneel), roll: 0.3, lamp: [0.42, mix(0.18, -0.28, kneel), 0.24], right: [-0.18, 0.05 * kneel, mix(-0.16, -0.52, kneel)], left: [0.24, 0, mix(0.18, 0.36, kneel)], blown: 0.1 };
      key = act; quick = 14;
    }
    this.calm(act === 'home' || act === 'beaten' || act === 'kneels');
    const q = p, all = this.joined.to(key, [q.high, q.ahead, q.side, q.lean, q.twist, q.bank, q.nod, q.look, ...q.hand, q.yaw, q.pitch, q.roll, ...q.lamp, ...q.right, ...q.left, q.blown, q.yaw2, q.pitch2, q.roll2], seconds, quick), n = (i: number) => all[i]!;
    const rung = act === 'guard' ? jolt : 0, reels = act === 'guard' ? 0 : jolt;
    this.hips.position.set(n(2), HIPS + n(0), n(1) - rung * 0.1); this.hips.rotation.set(n(3) * 0.35, n(4) * 0.45, n(5));
    this.chest.rotation.set(n(3) * 0.65 - reels * 0.12 - rung * 0.1, n(4) * 0.55, n(5) * 0.5);
    this.head.rotation.set(n(6) - n(3) * 0.55 + reels * 0.1, n(7) - n(4) * 0.55, 0); this.brim.rotation.set(-0.34 - n(6) * 0.1, 0, -0.13);

    // ---- What hangs on him ----
    const aside = this.sway.to(-this.turning * 0.16 - n(4) * 0.12, seconds), back = this.trail.to(n(23), seconds); this.wind += seconds * (2.2 + back * 5);
    const flutter = Math.sin(this.wind) * (0.03 + back * 0.05);
    this.coat.rotation.set(back * 0.16 + flutter * 0.5 - n(3) * 0.2, 0, 0.1 + aside + flutter * 0.4); this.coat.scale.set(1, 1 - Math.max(0, -n(0)) * 0.55, 1 + back * 0.25);
    this.cloak.rotation.set(0.04 + back * 0.24 + flutter - n(3) * 0.25, 0, aside * 1.2 + flutter * 0.5);
    this.ribbons.forEach((r, i) => r.rotation.set(-0.55 + back * 0.6 + Math.sin(this.wind * 1.3 + i) * 0.1, 0.7 - i * 0.35 + aside * 1.5 + Math.sin(this.wind * 0.9 + i * 2) * 0.12, 0));

    // ---- Legs, on the ground wherever his body goes ----
    const hipAt = this.hips.position;
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1, o = 17 + i * 3, spot = new THREE.Vector3(n(o), n(o + 1), n(o + 2)), from = new THREE.Vector3(s * 0.1, 0, 0).applyEuler(this.hips.rotation).add(hipAt), ankle = spot.clone(); ankle.y += 0.09;
      this.bend(leg, from, ankle, new THREE.Vector3(s * 0.25, 0, 1));
      const f = this.feet[i]!; f.position.copy(spot); f.rotation.set(Math.min(0.9, spot.y * 2.2), s * (0.42 - 0.25 * walk), 0);
    });

    // ---- Sword and lantern ----
    const hand = new THREE.Vector3(n(8), n(9), n(10)), light = new THREE.Vector3(n(14), n(15), n(16)), reach = 0.79;
    const from = (s: number) => new THREE.Vector3(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    for (const [at, s] of [[hand, -1], [light, 1]] as const) { const way = at.clone().sub(from(s)); if (way.length() > reach) at.copy(from(s)).addScaledVector(way.normalize(), reach); }
    this.bend(this.arms[0]!, from(-1), hand, v([-0.8, -0.5, -0.4])); this.bend(this.arms[1]!, from(1), light, v([0.8, -0.6, -0.4]));
    for (const [sword, at, o] of [[this.sword, hand, 11], [this.second, light, 24]] as const) {
      const yaw = n(o), pitch = n(o + 1), roll = n(o + 2), way = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), flat = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), edge = flat.clone().multiplyScalar(Math.cos(roll)).addScaledVector(way.clone().cross(flat), Math.sin(roll));
      sword.position.copy(at); sword.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(edge, way, edge.clone().cross(way)));
    }
    this.second.visible = this.face.visible = two; this.lamp.visible = !two;
    this.eyes.position.z = two ? 0.178 : 0.145; this.eyes.scale.setScalar(two ? 0.72 : 1);
    // His hat is thrown off, turns in the air and is gone.
    const thrown = told === 2 && act === 'rises' ? Math.max(0, changing) : 0; this.brim.visible = !two || (thrown > 0 && thrown < 0.8);
    this.brim.position.set(thrown * 1.3, 0.17 + thrown * 3.4 - thrown * thrown * 4.2, -0.12 - thrown * 2.2); this.brim.scale.setScalar(Math.max(0.01, 1 - Math.max(0, thrown - 0.45) / 0.35));
    if (thrown) this.brim.rotation.set(-0.34 - thrown * 2, thrown * 14, -0.13);
    this.fire.forEach((g, i) => { g.visible = two; const flares = act === 'rises' && changing > 0 ? Math.exp(-changing * 3) : 0, l = 1 + Math.sin(this.wind * 1.7 + i * 2) * 0.09 + back * 0.12 + flares * 0.7; g.scale.set(l, 1 + flares * 0.4, l); g.rotation.set(0.12 - back * 0.1 + Math.sin(this.wind * 1.2 + i * 1.9) * 0.1, aside * 1.6 + Math.sin(this.wind + i * 2.4) * 0.09, 0); });

    // ---- The clock behind him ----
    const opens = looks > 2 && act !== 'beaten' ? (told === 3 && act === 'rises' ? over(age, BACK.turns, BACK.turns + 0.55) : 1) : act === 'beaten' && told > 2 ? 1 - over(age, 0.3, 1.1) : 0;
    this.clock.visible = opens > 0.01;
    if (this.clock.visible) {
      // It goes on by one hour at a time.
      this.ticked += seconds; const tick = Math.floor(this.ticked), jump = over(this.ticked - tick, 0, 0.16), struck = act === 'clock' ? Math.max(0, Math.floor((age - CLOCK.first) / CLOCK.every) + 1) : 0, returns = act === 'clock' ? over(age, CLOCK.first + 11 * CLOCK.every + 0.2, CLOCK.first + 11 * CLOCK.every + 0.7) : 1;
      this.clock.position.set(this.hips.position.x * 0.5, 2.15 + n(0) * 0.6, -0.65); this.clock.scale.setScalar(opens); this.clock.rotation.z = (1 - opens) * 3 + (act === 'clock' ? 0 : (tick + jump) * -TAU / 12);
      this.hours.forEach((g, i) => { const gone = act === 'clock' && i < struck ? returns : act === 'strokes' && age > 0.3 ? over(age, 1.9, 2.4) : 1; g.visible = gone > 0.02; g.scale.setScalar(Math.max(0.02, gone)); });
    }
    this.lamp.position.copy(light); const dangles = this.dangle.to(back * 0.6 + jolt * 0.3, seconds); this.lamp.rotation.set(-this.chest.rotation.x - this.hips.rotation.x + dangles, 0, -aside * 2);
    // When he falls, his light goes out.
    const goes = act === 'beaten' || act === 'kneels' ? 1 - over(age, act === 'beaten' ? 1.5 : 0.9, act === 'beaten' ? 2.1 : 1.4) : act === 'rises' ? 0 : 1; this.burns.visible = goes > 0.01; this.burns.scale.setScalar(Math.max(0.01, goes) * (1 + Math.sin(time * 11) * 0.04));
    // Then he goes up like smoke.
    const gone = act === 'beaten' ? 1 - over(age, BOSS.beaten - 0.45, BOSS.beaten - 0.05) : 1; this.whole.scale.set(Math.max(0.01, gone), 1 + (1 - gone) * 0.9, Math.max(0.01, gone)); this.whole.visible = gone > 0.01;
  }
}
