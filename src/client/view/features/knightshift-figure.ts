// The Knightshift: a ghost of the old city's watch. A wide hat, a long torn coat, and ridiculously big weapons of light, which he draws out of nothing. In tiles, looking along +z, about 2.2 tall.
// From his second stage on the hat is gone, and his hair is light. In the third twelve blades stand behind him like a sun.
// All of his movements are his own. He is slow, and then moves all at once.
import * as THREE from 'three';
import { WATCH } from '../../../rules/features/bosses/knightshift';
import { BOSS } from '../../../rules/features/bosses';
import { bare, fine, join, part, put } from '../shapes';
import { inkGlow, marks, PERSON, SOLID } from '../ink';
import type { Core } from './cores';
import { bar, blob, BossFigure, over, Springy, tube, v, type P } from './boss-figure';

const NIGHT = 0x4d5296, NIGHT2 = 0x373b75, DARKER = 0x2f3264, LINING = 0x7c3a5e, SILVER = 0xc9cfe2, SILVER2 = 0x949cbd, GHOST = 0xffc93f, GHOST2 = 0xfff3bd, GHOST3 = 0xf0982e, VOID = 0x17142c, BOOT = 0x2a2547, SASH = 0xb23a58, SASH2 = 0x8e2e46;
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

function blade(long: number, wide: number, thick: number, color: number) {
  const at: number[] = [], index: number[] = [], rows = [0, 0.86, 1];
  for (const t of rows) { const w = wide / 2 * (t < 1 ? 1 : 0.02); at.push(-w, t * long, 0, 0, t * long, t < 1 ? thick : 0.001, w, t * long, 0, 0, t * long, t < 1 ? -thick : -0.001); }
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); index.push(a, b, a + 4, b, b + 4, a + 4); }
  index.push(0, 2, 1, 0, 3, 2);
  return part(put(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index), [0, 0.06, 0]), color);
}
// ---- His weapons, all of light ----
/** The hammer along +y, with his right hand at 0. Its head is as long as he is wide three times over, and lies along x, the way that it swings. */
const HAMMER = 1.95, hammer = () => join([
  bar([0, -0.75, 0], [0, HAMMER, 0], 0.05, 0.062, GHOST3, 12), ...[-0.62, -0.4, 0.05, 0.27].map(y => bar([0, y, 0], [0, y + 0.07, 0], 0.075, 0.075, GHOST2, 12)), blob([0, -0.8, 0], [0.1, 0.1, 0.1], GHOST),
  solid(new THREE.BoxGeometry(1.15, 0.78, 0.78), GHOST, [0, HAMMER, 0]), ...[-1, 1].flatMap(s => [solid(new THREE.BoxGeometry(0.24, 0.98, 0.98), GHOST2, [s * 0.66, HAMMER, 0]), solid(new THREE.BoxGeometry(0.09, 0.84, 0.84), GHOST3, [s * 0.5, HAMMER, 0])]),
  ...[-1, 1].map(s => solid(new THREE.TorusGeometry(0.2, 0.045, 8, 24), GHOST2, [0, HAMMER, s * 0.39])), gem([0, HAMMER + 0.47, 0], [0.13, 0.16, 0.13], GHOST2),
]);
/** How much larger the bow is than its shape. */
const HUGE = 1.3;
/** The bow, held in the middle, with its ends up and down and its back toward +z. Its string is drawn by itself. */
const BOW = 1.62, BENT = -0.62, bow = () => join([
  ...[-1, 1].flatMap(s => [tube([[0, s * 0.12, 0.02], [0, s * 0.62, 0.16], [0, s * 1.16, -0.06], [0, s * BOW, BENT], [0, s * (BOW + 0.2), BENT - 0.02]], t => 0.085 * (1 - t * 0.62) + 0.012, GHOST, 26, 10), tube([[0, s * 0.3, 0.13], [0, s * 0.68, 0.235], [0, s * 1.08, 0.07]], t => 0.05 * Math.sin(Math.PI * (0.1 + 0.8 * t)), GHOST2, 16, 8), gem([0, s * 0.27, 0.07], [0.11, 0.09, 0.13], GHOST2)]),
  bar([0, -0.2, 0], [0, 0.2, 0], 0.062, 0.062, GHOST3, 12),
]);
/** One long along +y. */
const string = () => bare(bar([0, 0, 0], [0, 1, 0], 0.014, 0.014, GHOST2, 6));
/** An arrow as long as a spear, along +z from its nock. */
const arrow = () => join([bar([0, 0, 0], [0, 0, 1.75], 0.032, 0.032, GHOST3, 8), put(blade(0.55, 0.3, 0.06, GHOST2), [0, 0, 1.62], [Math.PI / 2, 0, 0]), ...[0, 1, 2].map(i => put(part(new THREE.BoxGeometry(0.02, 0.17, 0.36), GHOST), [Math.sin(i * TAU / 3) * -0.09, Math.cos(i * TAU / 3) * 0.09, 0.2], [0, 0, i * TAU / 3]))]);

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

/** An arrow that came down from the sky, with its point in the ground. */
export const fallenShape = () => put(arrow(), [0, 2, 0], [Math.PI / 2, 0, 0]);

type Name = 'mask' | 'hairA' | 'hairB' | 'dial' | 'hour' | 'quarter' | 'skirts' | 'torso' | 'belt' | 'cape' | 'ribbonA' | 'ribbonB' | 'hat' | 'eyes' | 'head' | 'thigh' | 'shin' | 'foot' | 'upper' | 'fore' | 'hammer' | 'bow' | 'string' | 'arrow';
let shapes: Record<Name, THREE.BufferGeometry> | null = null;
const make = () => shapes ??= {
  skirts: skirts(), torso: torso(), belt: belt(), cape: cape(), ribbonA: ribbon(1.15, 0.13, SASH), ribbonB: ribbon(0.95, 0.11, SASH2), hat: hat(), eyes: eyes(), head: join([blob([0, 0, 0], [0.155, 0.175, 0.155], VOID), tube([[0, -0.22, -0.01], [0, -0.05, 0]], () => 0.09, VOID, 4, 10)]),
  thigh: thigh(), shin: shin(), foot: foot(), upper: upper(), fore: fore(), hammer: hammer(), bow: bow(), string: string(), arrow: arrow(),
  mask: mask(), hairA: hair(0), hairB: hair(1), dial: dial(), hour: hour(0.6), quarter: hour(0.95),
};

const shines = inkGlow(marks(PERSON | SOLID));

interface Limb { a: THREE.Group; b: THREE.Group; long: readonly [number, number] }
/** Everything that a pose says. hand and lamp: where his right and his left hand are, from the hips. yaw, pitch: the way that the hammer points from his right hand, and pitch may go on over the top and behind him. roll: how far its head is turned. yaw2, pitch2, roll2: the same for the bow in his left hand, which is upright at a pitch of half a turn. both: how far his left hand holds the hammer too. drawn: how far the string is drawn. feet: right and left, x, y and z. */
interface Pose { high: number; ahead: number; side: number; lean: number; twist: number; bank: number; nod: number; look: number; hand: P; yaw: number; pitch: number; roll: number; lamp: P; yaw2: number; pitch2: number; roll2: number; right: P; left: P; blown: number; both: number; drawn: number }
export class KnightshiftFigure extends BossFigure {
  private readonly hips = this.joint(this.whole, [0, HIPS, 0]); private readonly coat = this.joint(this.hips); private readonly chest = this.joint(this.hips);
  private readonly head = this.joint(this.chest, [0, 0.8, 0.02]); private readonly eyes = this.joint(this.head, [0, 0, 0.145]); private readonly brim = this.joint(this.head, [0, 0.17, -0.12]);
  private readonly cloak = this.joint(this.chest, [0, CHEST - 0.02, 0]); private readonly ribbons: THREE.Group[];
  private readonly legs: Limb[]; private readonly feet: THREE.Group[]; private readonly arms: Limb[];
  private readonly hammer = this.joint(this.chest); private readonly bow = this.joint(this.chest); private readonly strings = [0, 1].map(() => this.joint(this.bow)); private readonly arrow = this.joint(this.bow);
  /** From his second stage on. */
  private readonly face = this.joint(this.head); private readonly fire: THREE.Group[];
  private readonly clock = this.joint(this.whole, [0, 2.15, -0.65]); private ticked = 0;
  /** What hangs on him swings after him: to the side, and back. */
  private readonly sway = new Springy(0, 60, 5); private readonly trail = new Springy(0, 60, 11);
  private wind = 0;
  get core(): Core { return { on: this.chest, at: [0, 0.35, 0], wide: 0.24 }; }

  constructor() {
    super();
    const s = make(), limb = (to: THREE.Object3D, a: THREE.BufferGeometry, b: THREE.BufferGeometry, long: readonly [number, number]): Limb => { const l = { a: this.joint(to), b: this.joint(to), long }; this.add(l.a, a); this.add(l.b, b); return l; };
    this.add(this.coat, s.skirts); this.add(this.hips, s.belt); this.add(this.chest, s.torso); this.add(this.cloak, s.cape); this.add(this.head, s.head); this.glow(this.eyes, s.eyes); this.add(this.brim, s.hat);
    this.ribbons = [s.ribbonA, s.ribbonB].map((shape, i) => { const g = this.joint(this.hips, [0.1 - i * 0.05, 0, -0.18]); this.add(g, shape); return g; });
    this.legs = [0, 1].map(() => limb(this.whole, s.thigh, s.shin, [0.56, 0.56])); this.feet = [0, 1].map(() => { const g = this.joint(this.whole); this.add(g, s.foot); return g; });
    this.arms = [0, 1].map(() => limb(this.chest, s.upper, s.fore, [0.4, 0.4]));
    this.glow(this.hammer, s.hammer); this.glow(this.bow, s.bow); for (const g of this.strings) this.glow(g, s.string); this.glow(this.arrow, s.arrow);
    this.add(this.face, s.mask); this.fire = [s.hairA, s.hairB].map(shape => { const g = this.joint(this.head, [0, 0.02, 0]); this.glow(g, shape); return g; });
    this.glow(this.clock, s.dial);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, g = this.joint(this.clock, [-Math.sin(a) * DIAL * 0.93, Math.cos(a) * DIAL * 0.93, 0]); g.rotation.z = a; this.glow(g, i % 3 ? s.hour : s.quarter); }
  }
  /** Something that shines by itself, also at night: his eyes and his weapons. */
  private glow(to: THREE.Object3D, shape: THREE.BufferGeometry) { const m = new THREE.Mesh(shape, shines); m.frustumCulled = false; to.add(m); }
  /** Bends a limb from `from` to `to`, with its middle out toward `pole`. */
  private bend({ a, b, long: [p, q] }: Limb, from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3) {
    const way = to.clone().sub(from), far = Math.max(0.05, Math.min(p + q - 0.005, way.length())), along = (p * p - q * q + far * far) / (2 * far), out = Math.sqrt(Math.max(0.0001, p * p - along * along));
    way.normalize();
    const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), knee = from.clone().addScaledVector(way, along).addScaledVector(side, out);
    for (const [g, s, e] of [[a, from, knee], [b, knee, to]] as const) { const w = e.clone().sub(s), l = w.length(); g.position.copy(s); g.quaternion.setFromUnitVectors(UP, w.divideScalar(l)); g.scale.set(1, l, 1); }
  }
  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const { back: BACK, pounds: POUNDS, bounds: BOUNDS, quakes: QUAKES, shots: SHOTS, vaults: VAULTS, rains: RAINS, draws: DRAWS } = WATCH, told = Number(more.stage ?? 1), changing = act === 'rises' ? age - BACK.turns : 9, looks = changing < 0 ? told - 1 : told, two = looks > 1, begun = Number(more.begun ?? 0);
    const { time, going, jolt } = this, breath = Math.sin(time * 1.5), step = this.stride * 0.95, walk = going, archer = more.weapon === 'bow';
    /** How much of his weapon is there, and of the arrow on the string. */
    const shown = act === 'home' ? 0 : act === 'rise' ? over(age, 1, 1.45) : act === 'draws' ? over(age, 0.32, 0.72) : act === 'kneels' ? 1 - over(age, 0.5, 1) : act === 'rises' ? over(age, BACK.turns, BACK.turns + 0.4) : act === 'beaten' ? 1 - over(age, 0.4, 1) : 1;
    let nocked = 0;
    // At rest the hammer lies on his shoulder, or the bow hangs from his left hand.
    let p: Pose = { high: 0.02 + breath * 0.012, ahead: 0, side: 0, lean: 0.05 + breath * 0.012, twist: archer ? -0.25 : -0.12, bank: 0, nod: 0.02, look: 0.12, hand: archer ? [-0.4, -0.12 + breath * 0.01, 0.12] : [-0.3, 0.3 + breath * 0.012, 0.36], yaw: -0.12, pitch: 2.35, roll: Math.PI / 2, lamp: archer ? [0.52, 0.02 - breath * 0.01, 0.3] : [0.4, -0.12, 0.2], yaw2: 0.35, pitch2: 1.25, roll2: 0.2, right: [-0.24, 0, -0.16], left: [0.22, 0, 0.18], blown: 0.25, both: 0, drawn: 0 }, key = 'rest', quick = 9;
    if (walk > 0.02) {
      // A long, slow stride, a little bent.
      const swing = (at: number): P => [0, Math.max(0, Math.cos(at)) * 0.13 * walk, Math.sin(at) * 0.52 * walk], r = swing(step), l = swing(step + Math.PI), still = 1 - walk;
      p = { ...p, high: p.high - 0.05 * walk + Math.abs(Math.cos(step)) * 0.05 * walk, lean: p.lean + 0.14 * walk, twist: p.twist * still + Math.sin(step) * -0.15 * walk, bank: Math.sin(step) * 0.05 * walk, look: p.look * still + Math.sin(step) * 0.15 * walk, pitch: p.pitch + Math.sin(step * 2) * 0.05 * walk, lamp: archer ? p.lamp : [0.4, -0.12, 0.05 - Math.sin(step) * 0.28 * walk], right: [mix(-0.24, -0.13, walk), r[1], mix(-0.16, 0, walk) + r[2]], left: [mix(0.22, 0.13, walk), l[1], mix(0.18, 0, walk) + l[2]], blown: 0.25 + 0.5 * walk };
    }
    /** The hammer all the way around him, from the one yaw to the other, with both hands and his whole body. It hangs back, is hard to get going, and then drags him along. */
    const haul = (from: number, to: number, began: number, at: number) => {
      const back = over(age, began, at - 0.26), strain = over(age, at - 0.34, at - 0.2), hips = over(age, at - 0.24, at - 0.02), swung = over(age, at - 0.18, at + 0.05), past = over(age, at, at + 0.3), dir = Math.sign(to - from), arm = from + (to - from) * swung + dir * past * 0.35 - dir * (0.3 * back + 0.12 * strain) * (1 - hips);
      p = { ...p, high: -0.1 * back - 0.1 * hips, ahead: -0.14 * back * (1 - hips) + 0.26 * hips, side: -dir * 0.08 * back * (1 - hips), lean: 0.1 * back + 0.14 * hips, twist: from * 0.45 * (1 - hips) + to * 0.5 * hips, bank: dir * 0.14 * back * (1 - hips) - dir * 0.12 * hips, look: 0, nod: 0, hand: [Math.sin(arm * 0.7) * 0.5 - 0.08, 0.16 + 0.08 * back * (1 - swung), Math.max(0.12, Math.cos(arm * 0.7) * 0.56)], yaw: arm, pitch: 0.34 * back * (1 - swung) + 0.12, roll: 0, both: 1,
        right: dir > 0 ? [-0.26, 0, -0.34 + 0.75 * hips] : [-0.3, 0, -0.4], left: dir > 0 ? [0.28, 0, 0.26 - 0.45 * hips] : [0.26, 0, -0.26 + 0.75 * hips], blown: 0.3 + 0.9 * hips };
      quick = 26;
    };
    /** The hammer over his head, up to `held`, where he shakes with its weight, and straight down at `at`. deep: how hard. */
    const smash = (began: number, held: number, at: number, ends: number, deep = 1) => {
      const up = over(age, began, held), strain = over(age, held, at - 0.14), cut = over(age, at - 0.12, at + 0.02), rest = over(age, at + ends * 0.5, at + ends), high = up * (1 - cut), down = cut * (1 - rest), shiver = Math.sin(time * 44) * 0.014 * strain * (1 - cut);
      p = { ...p, high: (0.05 + 0.05 * strain) * high * deep - 0.34 * down, ahead: -0.14 * high + 0.24 * down, side: 0, lean: -0.24 * high - 0.08 * strain * (1 - cut) + 0.6 * down, twist: 0, look: 0, nod: 0.16 * high - 0.35 * down, hand: [-0.1 + shiver, mix(mix(0.3, 0.95, up), 0.12, cut), mix(mix(0.36, 0.06, up), 0.62, cut)], yaw: 0, pitch: mix(1.95 + 0.35 * strain, -0.12, cut), roll: Math.PI / 2, both: 1, right: [-0.24, 0, -0.34 * high + 0.5 * cut], left: [0.26, 0, 0.24 * high - 0.5 * cut], blown: 0.3 + 0.9 * down };
      quick = 28;
    };
    /** Behind the bow, with his left side to the front. at: when he lets go. up: how far he aims into the sky. */
    const aim = (began: number, at: number, up = 0) => {
      const pull = over(age, began + 0.05, at - 0.12), let_ = age >= at ? over(age, at, at + 0.05) : 0, side = -1.05, way: P = [Math.sin(-side), 0, Math.cos(-side)], hum = Math.sin(time * 50) * 0.006 * pull * (1 - let_), kick = let_ * (1 - over(age, at + 0.05, at + 0.3));
      p = { ...p, high: -0.1, ahead: -0.04 * pull + 0.03 * kick, side: 0, lean: -0.06 - 0.22 * up, twist: side, bank: 0.04, look: -side * 0.4, nod: -0.55 * up, lamp: [0.27 + way[0] * 0.62 + hum, 0.42 + 0.42 * up, way[2] * 0.62 * (1 - 0.35 * up) + 0.06], yaw2: -side + 0.1 * kick, pitch2: Math.PI / 2 + 1.05 * up, roll2: 0, drawn: pull * (1 - let_), hand: [-0.4 - 0.2 * kick, 0.38, 0.05 - 0.25 * kick], right: [-0.3, 0, -0.42], left: [0.2, 0, 0.42], blown: 0.3 + 0.5 * kick };
      nocked = over(age, began, began + 0.15) * (age < at ? 1 : 0); quick = 26;
    };
    /** Bent low, and then stretched out in the air. */
    const jumps = (from: number, crouch: number, flies: number) => { const low = over(age, from, from + crouch * 0.8) * (1 - over(age, from + crouch - 0.06, from + crouch + 0.06)), air = over(age, from + crouch - 0.04, from + crouch + 0.1) * (1 - over(age, from + crouch + flies - 0.12, from + crouch + flies)); p = { ...p, high: p.high - 0.34 * low + 0.1 * air, lean: p.lean + 0.28 * low, right: [-0.2, 0.42 * air, mix(p.right[2], -0.35, air)], left: [0.22, 0.55 * air, mix(p.left[2], 0.25, air)], blown: 0.3 + 1.2 * air }; };
    if (act === 'rise' || act === 'home') {
      // He stands with his head down, looks up, throws his arms wide, and draws his weapon.
      const up = act === 'home' ? 0 : over(age, 0.45, 0.85), wide = act === 'home' ? 0 : over(age, 0.55, 0.9) * (1 - over(age, 1.1, 1.5));
      p = { ...p, nod: 0.6 * (1 - up) - 0.25 * wide, lean: 0.16 * (1 - up) - 0.16 * wide, look: 0, hand: [mix(p.hand[0], -0.78, wide), mix(p.hand[1], 0.6, wide), p.hand[2]], lamp: [mix(p.lamp[0], 0.78, wide), mix(p.lamp[1], 0.6, wide), p.lamp[2]] };
      key = 'rise'; quick = 14;
    } else if (act === 'draws') {
      // Whatever he had is gone, and he pulls the next one down out of the light.
      const up = over(age, 0.05, 0.3), down = over(age, 0.6, DRAWS.lasts), t = up * (1 - down);
      p = { ...p, high: p.high + 0.06 * t, lean: p.lean - 0.2 * t, twist: p.twist * (1 - t), look: 0, nod: -0.3 * t, hand: archer ? p.hand : [mix(p.hand[0], -0.3, t), mix(p.hand[1], 1.2, t), mix(p.hand[2], 0.2, t)], pitch: archer ? p.pitch : mix(p.pitch, 1.5, t), lamp: archer ? [mix(p.lamp[0], 0.34, t), mix(p.lamp[1], 1.2, t), 0.25] : p.lamp, pitch2: mix(p.pitch2, 1.57, t), blown: 0.3 + 0.9 * t };
      key = 'draws'; quick = 20;
    } else if (act === 'pounds') {
      const [a, b, c] = POUNDS.lands;
      if (age < a + 0.22) { haul(-1.9, 1.35, 0.02, a); key = 'haul 0'; } else if (age < b + 0.24) { haul(1.9, -1.45, a + 0.2, b); key = 'haul 1'; } else { smash(b + 0.24, b + 0.66, c, POUNDS.ends); key = 'smash'; }
    } else if (act === 'bounds') {
      const { crouch, flies, every } = BOUNDS, from = Math.max(0, begun - 1) * every, down = from + crouch + flies;
      smash(from, from + crouch + 0.2, down, 0.55, 0); jumps(from, crouch, flies); key = 'bounds'; quick = 32;
    } else if (act === 'quakes') {
      const { lands, first, every } = QUAKES;
      if (age < lands + 0.3) { smash(0.02, 0.7, lands, 0.6, 3); key = 'quake'; }
      else { // Once more for each wave, from half as high.
        const n = Math.max(0, begun - 1), at = lands + first + n * every, from = n ? at - every + 0.18 : lands + 0.3; smash(from, at - 0.24, at, 0.5, 1); key = `wave ${n}`; quick = 34; }
    } else if (act === 'shots') {
      const n = SHOTS.lands.findIndex(t => age < t + 0.16), i = n < 0 ? SHOTS.lands.length - 1 : n;
      aim(i ? SHOTS.lands[i - 1]! + 0.16 : 0.1, SHOTS.lands[i]!); key = `shot ${i}`;
    } else if (act === 'vaults') {
      const { crouch, flies, aims, again } = VAULTS, down = crouch + flies, first = down + 0.1 + aims;
      if (age < down) { jumps(0, crouch, flies); key = 'vaults'; quick = 30; } else if (told < 2 || age < first + 0.14) { aim(down, first); key = 'volley'; } else { aim(first + 0.14, first + 0.05 + again); key = 'volley 2'; }
    } else if (act === 'rains') {
      // One after another, straight up.
      const { first, every, shows, times } = RAINS, start = first - shows, lets = age < start ? 0 : Math.floor((age - start + 0.1) / every) + 1, last = lets >= times[told - 1]!;
      if (last && age > start + (lets - 1) * every + 0.4) key = 'rest'; else { aim(lets ? start + (lets - 1) * every - 0.1 + 0.14 : 0.1, start + lets * every, 1); key = lets ? 'rains' : 'skyward'; quick = 30; }
    } else if (act === 'kneels' || act === 'rises') {
      // He goes down, and nothing moves. Then his shoulders shake, because he is laughing, and he gets up all at once.
      const down = act === 'rises' ? 1 - over(age, BACK.turns - 0.12, BACK.turns + 0.12) : over(age, 0.3, 0.95), reel = act === 'kneels' ? over(age, 0, 0.22) * (1 - down) : 0, laughs = act === 'rises' ? 1 : over(age, BACK.lies, BACK.lies + 0.5), heave = Math.sin(time * (act === 'rises' ? 30 : 17)) * 0.035 * laughs, wide = act === 'rises' ? over(age, BACK.turns - 0.1, BACK.turns + 0.12) * (1 - over(age, BACK.rises - 0.35, BACK.rises)) : 0;
      p = { ...p, high: -0.52 * down + 0.12 * wide + heave * 0.5 * down, ahead: -0.2 * reel, side: 0, lean: (0.42 - 0.3 * laughs + heave) * down - 0.32 * reel - 0.22 * wide, twist: 0.1 * down, look: 0, nod: (0.75 - 1.05 * laughs) * down - 0.3 * reel - 0.35 * wide, bank: 0, hand: [mix(mix(-0.46, -0.3, down), -0.74, wide), mix(-0.06, -0.12, down) + 0.8 * wide, mix(0.2, 0.42, down) - 0.2 * wide], pitch: mix(2.35, 1.4, wide), lamp: [mix(0.42, 0.72, wide), mix(0.0, -0.22, down) + 0.9 * wide, 0.34 - 0.2 * wide], pitch2: 1.5, right: [-0.18 - 0.08 * wide, 0.05 * down, mix(-0.16, -0.52, down)], left: [0.24, 0, mix(0.18, 0.36, down)], blown: 0.1 + 1.1 * wide };
      key = 'kneels'; quick = act === 'rises' ? 30 : 14;
    } else if (act === 'stunned' || act === 'beaten') {
      // Down on one knee.
      const beaten = act === 'beaten', down = over(age, beaten ? 0.35 : 0.05, beaten ? 1.05 : 0.4), up = beaten ? 0 : over(age, BOSS.stunned - 0.5, BOSS.stunned), kneel = down * (1 - up), reel = beaten ? over(age, 0, 0.25) * (1 - down) : 0;
      p = { ...p, high: -0.5 * kneel, ahead: -0.2 * reel, side: 0, lean: 0.3 * kneel - 0.3 * reel + Math.sin(time * 5) * 0.025 * kneel, twist: 0.1 * kneel, look: 0, nod: (beaten ? 0.55 : 0.45) * kneel - 0.3 * reel, bank: Math.sin(time * 2.4) * (beaten ? 0 : 0.06) * kneel, hand: [-0.24, mix(p.hand[1], 0.3, kneel), mix(p.hand[2], 0.55, kneel)], yaw: 0, pitch: mix(p.pitch, archer ? p.pitch : 1.5, kneel), roll: Math.PI / 2, lamp: [0.42, mix(0.1, -0.2, kneel), 0.3], right: [-0.18, 0.05 * kneel, mix(-0.16, -0.52, kneel)], left: [0.24, 0, mix(0.18, 0.36, kneel)], blown: 0.1 };
      key = act; quick = 14;
    }
    this.calm(act === 'home' || act === 'beaten' || act === 'kneels');
    const q = p, all = this.joined.to(key, [q.high, q.ahead, q.side, q.lean, q.twist, q.bank, q.nod, q.look, ...q.hand, q.yaw, q.pitch, q.roll, ...q.lamp, ...q.right, ...q.left, q.blown, q.yaw2, q.pitch2, q.roll2, q.both, q.drawn], seconds, quick), n = (i: number) => all[i]!;
    const reels = jolt;
    this.hips.position.set(n(2), HIPS + n(0), n(1)); this.hips.rotation.set(n(3) * 0.35, n(4) * 0.45, n(5));
    this.chest.rotation.set(n(3) * 0.65 - reels * 0.12, n(4) * 0.55, n(5) * 0.5);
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

    // ---- His weapons ----
    const hand = new THREE.Vector3(n(8), n(9), n(10)), left = new THREE.Vector3(n(14), n(15), n(16)), reach = 0.79, from = (s: number) => new THREE.Vector3(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    const hold = (at: THREE.Vector3, s: number) => { const way = at.clone().sub(from(s)); if (way.length() > reach) at.copy(from(s)).addScaledVector(way.normalize(), reach); };
    const turn = (g: THREE.Group, o: number) => { const yaw = n(o), pitch = n(o + 1), roll = n(o + 2), way = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), flat = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), edge = flat.clone().multiplyScalar(Math.cos(roll)).addScaledVector(way.clone().cross(flat), Math.sin(roll)); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(edge, way, edge.clone().cross(way))); return way; };
    hold(hand, -1);
    const along = turn(this.hammer, 11); turn(this.bow, 24);
    left.lerp(hand.clone().addScaledVector(along, -0.42), n(27)); hold(left, 1);
    this.hammer.position.copy(hand); this.bow.position.copy(left);
    // His right hand goes with the string.
    const has = (which: string) => more.weapon === which && shown > 0.01, drawn = n(28), nock = new THREE.Vector3(0, 0, BENT - 0.72 * drawn);
    if (has('bow') && drawn > 0.04) { const at = nock.clone().multiplyScalar(HUGE).applyQuaternion(this.bow.quaternion).add(left); hand.lerp(at, Math.min(1, drawn * 4)); hold(hand, -1); }
    this.bend(this.arms[0]!, from(-1), hand, v([-0.8, -0.5, -0.4])); this.bend(this.arms[1]!, from(1), left, v([0.8, -0.6, -0.4]));
    this.hammer.visible = has('hammer'); this.bow.visible = has('bow');
    // A weapon grows out of his hand, longer first and then whole.
    const pulse = 1 + Math.sin(time * 7) * 0.012; for (const [g, size] of [[this.hammer, 1], [this.bow, HUGE]] as const) g.scale.set(Math.max(0.01, shown ** 2) * pulse, Math.max(0.01, shown + Math.sin(Math.min(1, shown) * Math.PI) * 0.25), Math.max(0.01, shown ** 2) * pulse).multiplyScalar(size);
    this.strings.forEach((g, i) => { const s = i ? 1 : -1, end = new THREE.Vector3(0, s * BOW, BENT), way = nock.clone().sub(end), long = way.length(); g.position.copy(end); g.quaternion.setFromUnitVectors(UP, way.divideScalar(long)); g.scale.set(1, long, 1); });
    this.arrow.position.copy(nock); this.arrow.visible = nocked > 0.02; this.arrow.scale.setScalar(Math.max(0.02, nocked));
    this.face.visible = two;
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
      this.ticked += seconds; const tick = Math.floor(this.ticked), jump = over(this.ticked - tick, 0, 0.16);
      this.clock.position.set(this.hips.position.x * 0.5, 2.15 + n(0) * 0.6, -0.65); this.clock.scale.setScalar(opens); this.clock.rotation.z = (1 - opens) * 3 + (tick + jump) * -TAU / 12;
    }
    // Then he goes up like smoke.
    const gone = act === 'beaten' ? 1 - over(age, BOSS.beaten - 0.45, BOSS.beaten - 0.05) : 1; this.whole.scale.set(Math.max(0.01, gone), 1 + (1 - gone) * 0.9, Math.max(0.01, gone)); this.whole.visible = gone > 0.01;
  }
}
