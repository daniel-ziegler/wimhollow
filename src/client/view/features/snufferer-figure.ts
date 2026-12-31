// The Snufferer: a huge moth, hunched under wings that look like a cloak, with five stolen lanterns behind its ribs. In tiles, looking along +z, about 6 tall.
// Its body is the same in every stage. From the second on its wings are open, and in the third the same five lanterns burst and its wings burn.
import * as THREE from 'three';
import { SNUFF } from '../../../rules/features/bosses/snufferer';
import { CHASE, SWINGS } from '../../../rules/features/bosses/alike';
import { BOSS } from '../../../rules/features/bosses';
import { recolor } from '../fused';
import { bare, fine, join, part, put } from '../shapes';
import { inkGlow, marks, PERSON, SOLID } from '../ink';
import type { Core } from './cores';
import { bar, blob, BossFigure, over, Springy, tube, v, type P } from './boss-figure';

const HIDE = 0x66578f, HIDE2 = 0x4b3f72, HIDE3 = 0x8371ab, BRASS = 0xb98a4a, BRASS2 = 0x8a6340, BONE = 0xd8cdbb, LIGHT = 0xffd878, LIGHT2 = 0xfff3c0, FUR = 0xa898c2, FUR2 = 0xb9acc9, FACE = 0xe9e2ee, VOID = 0x17142c, FIRE = 0xff8a5c, FIRE2 = 0xff6a4c;
const TAU = Math.PI * 2, mix = (a: number, b: number, t: number) => a + (b - a) * t, blend = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
/** How high the middle of its body is, where everything hangs. */
const MIDDLE = 1.9, SHOULDER: P = [0.75, 2.35, 0.3], UP = new THREE.Vector3(0, 1, 0);

// ---- Shapes ----
/** A piece of cloth with two sides: f(u, v) is its middle, u across and v down, both from 0 to 1. */
function cloth(f: (u: number, v: number) => THREE.Vector3, color: number, rows: number, cols: number, thick: number) {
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
const down = ([x, y, z]: P): P => [x, y - MIDDLE, z];
const tooth = (u: number, n: number) => Math.abs(((u * n) % 1) * 2 - 1);
/** A tongue of fire through points. */
const flame = (points: readonly P[], r: number, color: number) => bare(tube(points, t => r * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) ** 0.8 * (1 - t * 0.35) + 0.004, color, 12, 7));

/** Where its five lanterns hang behind its ribs, from its middle. They are the same all along. */
const LANTERNS: readonly P[] = ([[-0.42, 3.72, 0.92], [0.36, 3.86, 0.92], [0, 3.2, 0.92], [-0.44, 2.66, 0.92], [0.42, 2.62, 0.92]] as const).map(p => down([p[0], p[1], p[2]]));
const frame = ([x, y, z]: P, k: number) => [
  solid(new THREE.CylinderGeometry(0.8, 1, 0.3, 8), BRASS2, [x, y - 1.05 * k, z], [0, 0, 0], k), solid(new THREE.ConeGeometry(0.85, 0.6, 8), BRASS, [x, y + 1.25 * k, z], [0, 0, 0], k),
  ...[0, 1, 2, 3].map(i => { const dx = Math.cos((i + 0.5) * TAU / 4) * 0.78 * k, dz = Math.sin((i + 0.5) * TAU / 4) * 0.78 * k; return bar([x + dx, y - k, z + dz], [x + dx, y + k, z + dz], 0.1 * k, 0.1 * k, BRASS2, 6); }),
];
const shining = (k: number, light = LIGHT) => join([bare(blob([0, 0, 0], [0.86 * k, 0.98 * k, 0.86 * k], light)), bare(blob([0, 0.1 * k, 0.3 * k], [0.5 * k, 0.66 * k, 0.62 * k], LIGHT2))]);

const trunk = () => join([
  blob(down([0, 3.25, 0.05]), [1, 1.35, 0.72], HIDE2), bare(blob(down([0, 3.25, 0.42]), [0.74, 1.1, 0.42], VOID)),
  ...[0, 1, 2, 3, 4].flatMap(i => [-1, 1].map(s => { const y = 2.35 + i * 0.4 - MIDDLE; return fine(tube([[s * 0.9, y + 0.3, 0.3], [s * 0.92, y + 0.14, 0.95], [s * 0.52, y - 0.06, 1.36], [s * 0.12, y - 0.16, 1.42]], t => 0.078 * (1 - t * 0.65), BONE, 16, 7), 0.8); })),
  ...LANTERNS.flatMap(at => frame(at, 0.2)),
]);
const tail = () => join([0, 1, 2, 3].map(i => blob([0, -i * 0.42, -i * 0.05], [0.72 - i * 0.12, 0.36, 0.6 - i * 0.1], i % 2 ? HIDE3 : FUR)));

/** Its head around 0: a pale, still face in a collar of fur, with two feathered antennae. */
const HEAD = 0.95, collar = () => join(Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU; return blob([Math.sin(a) * 0.72 * HEAD, (-0.62 - Math.abs(Math.cos(a)) * 0.12) * HEAD, (-0.1 + Math.cos(a) * 0.55) * HEAD], [0.27 * HEAD, 0.4 * HEAD, 0.27 * HEAD], i % 2 ? FUR : FUR2); }));
const shaded = () => bare(blob([0, 0, 0.04], [0.62 * HEAD, 0.72 * HEAD, 0.56 * HEAD], VOID));
const face = () => join([blob([0, 0, 0], [0.62 * HEAD, 0.72 * HEAD, 0.55 * HEAD], FACE), ...[-1, 1].map(s => bare(blob([s * 0.29 * HEAD, 0.04 * HEAD, 0.43 * HEAD], [0.2 * HEAD, 0.29 * HEAD, 0.12 * HEAD], VOID, [0, s * 0.5, -s * 0.32])))]);
function antenna(s: number) {
  const points = ([[0.2, 0.55, 0.2], [0.5, 1.1, 0.3], [1, 1.5, 0.15], [1.6, 1.55, 0]] as const).map(([x, y, z]): P => [s * x * HEAD, y * HEAD, z * HEAD]), curve = new THREE.CatmullRomCurve3(points.map(p => v(p)));
  return join([fine(tube(points, t => 0.055 * (1 - t * 0.6), HIDE3, 18, 7), 0.8), ...Array.from({ length: 11 }, (_, i) => i + 2).flatMap(i => [-1, 1].map(side => {
    const p = curve.getPoint(i / 13), t = curve.getTangent(i / 13), end = p.clone().addScaledVector(new THREE.Vector3(-t.y, t.x, 0), side * 0.32 * Math.sin(i / 13 * Math.PI)).addScaledVector(t, 0.13);
    return fine(bar(p.toArray(), end.toArray(), 0.034, 0.012, FUR, 5), 0.8);
  }))]);
}
/** The same eyes look out from under the hood, and later from the open face. */
const eyes = (color: number) => join([-1, 1].map(s => bare(blob([s * 0.29 * HEAD, 0.03 * HEAD, 0.53 * HEAD], [0.13, 0.19, 0.07], color, [0, s * 0.5, -s * 0.32]))));
/** The tops of both wings, drawn over the head like a hood. Around the head. */
const hood = () => join([
  cloth((u, w) => { const open = 0.72 * Math.min(1, Math.max(0, w - 0.32) * 7), a = open + (TAU - 2 * open) * u, wide = Math.sin(w * Math.PI / 2), up = Math.cos(w * Math.PI / 2); return new THREE.Vector3(Math.sin(a) * (0.01 + 1.26 * wide), -0.35 + 1.42 * up, -0.18 + Math.cos(a) * (0.01 + 1.09 * wide) + 0.3 * up); }, HIDE3, 12, 36, 0.09),
  cloth((u, w) => { const t = (u - 0.5) * 2, a = t * 2.3; return new THREE.Vector3(Math.sin(a) * (0.92 + w * 0.1), 0.02 + Math.cos(a) * (0.94 + w * 0.2), 0.74 + 0.1 * Math.cos(a) - w * 0.42); }, FUR, 4, 36, 0.1),
]);

/** A wing folded around the body, from the shoulders down: what looks like a cloak. Its eyes are shut. */
const NECK = 4.95 - MIDDLE;
function folded(s: number) {
  const at = (u: number, w: number, out = 0) => { const a = 0.62 + 2.45 * u, y = w * (0.88 + 0.12 * tooth(u, 4)), r = 1.15 + 1.25 * y ** 0.9 + Math.sin(a * 6) * 0.05 * y + out; return new THREE.Vector3(s * Math.sin(a) * r, -4.8 * y, Math.cos(a) * r * 0.86 + 0.1); };
  const side = (f: (u: number, w: number) => THREE.Vector3) => (u: number, w: number) => f(s > 0 ? u : 1 - u, w);
  const shut = (u: number, w: number, wide: number, deep: number) => {
    const spots = [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => at(u + (t - 0.5) * wide, w + Math.sin(t * Math.PI) * deep, 0.18).toArray() as P);
    return [bare(tube(spots, t => 0.06 * Math.sin(Math.PI * (0.1 + 0.8 * t)), VOID, 18, 6)), bare(tube(spots.map(([x, y, z]): P => [x, y + 0.07, z]), t => 0.045 * Math.sin(Math.PI * t) + 0.004, LIGHT, 18, 6))];
  };
  return join([
    cloth(side((u, w) => at(u, w)), HIDE, 16, 44, 0.07), cloth(side((u, w) => at(u, w * 0.6 * (0.86 + 0.14 * tooth(u + 0.06, 5)), 0.12)), HIDE3, 12, 44, 0.07),
    ...[0.12, 0.3, 0.5, 0.7].map(u => bare(tube([0.02, 0.25, 0.5, 0.75, 0.9].map(w => at(u, w, 0.05).toArray() as P), t => 0.035 * (1 - t) + 0.014, HIDE2, 16, 5))), ...shut(0.2, 0.42, 0.26, 0.05), ...shut(0.13, 0.8, 0.14, 0.028),
  ]);
}

/** One open wing from its root at 0, as a sheet in x and y. low: a lower one. Its eye, and the fire along its edge. */
interface WingLook { spread: number; long: number; wide: number; torn: number; eye: number; size: number }
const HIGH: WingLook = { spread: 0.52, long: 5, wide: 3.9, torn: 5, eye: 0.62, size: 0.68 }, LOW: WingLook = { spread: -0.62, long: 3.7, wide: 3.1, torn: 4, eye: 0.62, size: 0.5 };
function wing(s: number, { spread, long, wide, torn, eye, size }: WingLook) {
  const along = new THREE.Vector3(Math.cos(spread) * s, Math.sin(spread), 0), across = new THREE.Vector3(-Math.sin(spread) * s, Math.cos(spread), 0);
  const at = (q: number, w: number, z = 0) => new THREE.Vector3().addScaledVector(along, q * long).addScaledVector(across, w * wide).add(new THREE.Vector3(0, 0, z - 0.8 * q * q + Math.sin(q * 9) * 0.05));
  const half = (q: number) => Math.sin(Math.min(1, 0.1 + q * 0.78) * Math.PI / 2) * (q > 0.72 ? Math.sqrt(Math.max(0, 1 - ((q - 0.72) / 0.28) ** 2)) : 1), edge = (q: number, w: number) => at(q, half(q) * w);
  const sheet = (k: number, z: number, color: number) => cloth((u, w) => { const q = k * w, e = 1 - (1 - tooth(u, torn)) * 0.13 * (w > 0.5 ? (w - 0.5) * 2 : 0); return at(q * e, half(q) * (u - 0.5) * k, z); }, color, 14, 30, 0.05);
  const middle = at(eye, 0), disc = (r: number, z: number, color: number) => bare(solid(new THREE.SphereGeometry(1, 24, 10), color, [middle.x, middle.y, middle.z + z], [0, 0, 0], [r, r, 0.07]));
  const n = spread < 0 ? 10 : 14, tongues = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), p = spread < 0 ? edge(0.55 + 0.44 * Math.sin(t * Math.PI), 0.5 - t) : edge(0.22 + 0.77 * Math.min(1, t * 1.25), t < 0.8 ? 0.5 : 0.5 - (t - 0.8) * 4), k = (spread < 0 ? 0.72 : 1) * (0.75 + ((i * 7) % 5) / 8);
    return flame([[p.x - s * 0.05, p.y - 0.25, p.z + 0.1], [p.x + s * 0.14, p.y + 0.3 * k, p.z + 0.1], [p.x, p.y + 0.75 * k, p.z], [p.x + s * 0.22, p.y + 1.25 * k, p.z]], 0.22 * k, i % 3 === 0 ? LIGHT : i % 3 === 1 ? FIRE : FIRE2);
  });
  return {
    wing: join([sheet(1, 0, HIDE), sheet(0.9, 0.05, HIDE3), sheet(0.74, 0.1, blend(HIDE3, FUR, 0.35)), ...[-0.36, -0.2, -0.06, 0.08, 0.22, 0.36].map(w => bare(tube([at(0, 0, 0.1), at(0.4, w * 0.6, 0.1), at(0.86, w * 1.05, 0.1)].map(p => p.toArray() as P), t => 0.035 * (1 - t) + 0.012, HIDE, 14, 5))), disc(size * 1.35, 0.17, VOID)]),
    // Around its own middle, so that it can open wide.
    eye: put(join([disc(size, 0.24, LIGHT), disc(size * 0.6, 0.3, LIGHT2), disc(size * 0.3, 0.37, VOID)]), [-middle.x, -middle.y, -middle.z]), middle: middle.toArray() as P,
    fires: [0, 1].map(odd => join(tongues.filter((_, i) => i % 2 === odd))),
  };
}
/** What its wings look like once they burn. */
const BURNT: readonly (readonly [number, number])[] = [[HIDE, 0x4a2c5a], [HIDE3, 0x7a3f72], [blend(HIDE3, FUR, 0.35), 0x92476f], [VOID, VOID]], EMBERS: readonly (readonly [number, number])[] = [[LIGHT, FIRE], [LIGHT2, LIGHT2], [VOID, VOID]];
const repaint = (shape: THREE.BufferGeometry, key: string, colors: readonly (readonly [number, number])[]) => {
  const known = colors.map(([from, to]) => [new THREE.Color(from), new THREE.Color(to)] as const), off = (a: THREE.Color, b: THREE.Color) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
  return recolor(shape, key, c => c.copy(known.reduce((a, b) => (off(b[0], c) < off(a[0], c) ? b : a))[1]));
};

// An arm is one long along +y, and gets stretched between two points. The hand is at 0 with its long, thin fingers along +z.
const upper = () => fine(bar([0, 0, 0], [0, 1, 0], 0.23, 0.17, HIDE3, 12), 0.8), fore = () => fine(join([bar([0, 0, 0], [0, 1, 0], 0.17, 0.11, HIDE3, 12), blob([0, 0, 0], [0.175, 0.12, 0.175], HIDE3)]), 0.8);
const hand = () => join([blob([0, 0, 0], [0.17, 0.14, 0.17], HIDE3), ...[-1.5, -0.5, 0.5, 1.5].map(i => fine(tube([[i * 0.05, 0, 0], [i * 0.19, 0.06, 0.36], [i * 0.29, -0.02, 0.74], [i * 0.3, -0.3, 1.02]], t => 0.095 * (1 - t) + 0.012, HIDE3, 14, 7), 0.8))]);
/** What comes out of a burst lantern. */
const blaze = () => join(([[0, 0.8, 0.16], [-0.1, 0.55, 0.11], [0.11, 0.6, 0.11]] as const).map(([dx, h, r]) => flame([[dx, 0.05, 0.08], [dx + 0.07, h * 0.45, 0.18], [dx - 0.04, h * 0.8, 0.14], [dx + 0.06, h, 0.11]], r, dx ? FIRE2 : LIGHT)));

// ---- The small moths, and a lamp on the ground ----
export const mothShape = () => join([blob([0, 0, 0], [0.17, 0.17, 0.27], FUR), blob([0, 0.03, 0.26], [0.17, 0.17, 0.15], FACE), blob([0, -0.05, -0.27], [0.12, 0.12, 0.24], HIDE3), ...[-1, 1].flatMap(s => [bare(blob([s * 0.085, 0.05, 0.37], [0.05, 0.065, 0.04], VOID)), fine(tube([[s * 0.06, 0.15, 0.3], [s * 0.16, 0.36, 0.38], [s * 0.3, 0.42, 0.36]], t => 0.024 * (1 - t * 0.6), HIDE3, 10, 5), 0.8)])]);
/** Its right wing, along +x from its root. The left one is the same, mirrored by turning it over. */
export const mothWingShape = () => { const sheet = (k: number, y: number, color: number) => solid(new THREE.SphereGeometry(1, 20, 8), color, [0.42 * k + 0.02, y, -0.05], [0, 0.35, 0], [0.44 * k, 0.022, 0.31 * k]); return join([sheet(1, 0, HIDE), sheet(0.72, 0.012, HIDE3), bare(solid(new THREE.SphereGeometry(1, 14, 6), LIGHT, [0.45, 0.024, -0.04], [0, 0, 0], [0.1, 0.02, 0.1])), bare(solid(new THREE.SphereGeometry(1, 14, 6), LIGHT, [0.45, -0.012, -0.04], [0, 0, 0], [0.1, 0.02, 0.1])), solid(new THREE.SphereGeometry(1, 16, 8), HIDE, [0.24, -0.01, -0.3], [0, -0.5, 0], [0.26, 0.02, 0.2])]); };
export const smallLampShape = () => join([...frame([0, 0, 0], 0.2), solid(new THREE.TorusGeometry(0.075, 0.018, 6, 14), BRASS2, [0, 0.37, 0])]);
export const smallLightShape = () => shining(0.2);

type Name = 'trunk' | 'tail' | 'collar' | 'shaded' | 'face' | 'feelerR' | 'feelerL' | 'eyes' | 'hot' | 'hood' | 'foldR' | 'foldL' | 'upper' | 'fore' | 'hand' | 'light' | 'ember' | 'blaze';
interface WingShapes { plain: THREE.BufferGeometry; burnt: THREE.BufferGeometry; eye: THREE.BufferGeometry; hot: THREE.BufferGeometry; middle: P; fires: THREE.BufferGeometry[] }
let shapes: { one: Record<Name, THREE.BufferGeometry>; wings: WingShapes[] } | null = null;
const make = () => shapes ??= {
  one: { trunk: trunk(), tail: tail(), collar: collar(), shaded: shaded(), face: face(), feelerR: antenna(-1), feelerL: antenna(1), eyes: eyes(0xffe9a0), hot: eyes(FIRE), hood: hood(), foldR: folded(-1), foldL: folded(1), upper: upper(), fore: fore(), hand: hand(), light: shining(0.2), ember: shining(0.2, 0xff9a5c), blaze: blaze() },
  wings: [HIGH, LOW].flatMap(look => [-1, 1].map(s => { const w = wing(s, look); return { plain: w.wing, burnt: repaint(w.wing, 'burnt', BURNT), eye: w.eye, hot: repaint(w.eye, 'hot', EMBERS), middle: w.middle, fires: w.fires }; })),
};
const shines = inkGlow(marks(PERSON | SOLID));

interface Limb { a: THREE.Group; b: THREE.Group; hand: THREE.Group }
interface Wing { root: THREE.Group; plain: THREE.Group; burnt: THREE.Group; eye: THREE.Group; hot: THREE.Group; fires: THREE.Group[]; side: number; low: boolean }
/** Everything that a pose says. right, left: its hands, from its middle. curl: how far its fingers bend down. wings: how far the right and the left ones are swept, forward with more than 0. raise: how high they are held. open: how wide the eyes on them are. */
interface Pose { high: number; ahead: number; lean: number; twist: number; bank: number; nod: number; look: number; right: P; left: P; curl: number; wingR: number; wingL: number; raise: number; open: number; /** How brightly its lanterns burn, 0 to 1 or more. */ lit: number; /** How far the cloak stands open in front, for its arms. */ gapes?: number }

export class SnuffererFigure extends BossFigure {
  private readonly body = this.joint(this.whole, [0, MIDDLE, 0]); private readonly tail = this.joint(this.body, [0, 0, 0]); private readonly head = this.joint(this.body, [0, 5.1 - MIDDLE, 0.6]);
  private readonly shade = this.joint(this.head); private readonly face = this.joint(this.head); private readonly feelers: THREE.Group[]; private readonly calmEyes = this.joint(this.head); private readonly hotEyes = this.joint(this.head); private readonly hood = this.joint(this.head);
  private readonly folds: THREE.Group[]; private readonly arms: Limb[]; private readonly wings: Wing[]; private readonly lights: { light: THREE.Group; ember: THREE.Group; blaze: THREE.Group }[];
  /** What hangs on it swings after it. */
  private readonly sway = new Springy(0, 40, 5); private readonly trail = new Springy(0, 45, 7); private beats = 0;
  /** How brightly its lanterns are now, from 0 to 1 or more, for the light around it. */
  lit = 1; burns = false;
  get core(): Core { return { on: this.body, at: [0, 1.35, 0.3], wide: 0.7 }; }

  constructor() {
    super();
    const { one: s, wings } = make(), with_ = (to: THREE.Object3D, shape: THREE.BufferGeometry, at: P = [0, 0, 0]) => { const g = this.joint(to, at); this.add(g, shape); return g; }, glowing = (to: THREE.Object3D, shape: THREE.BufferGeometry, at: P = [0, 0, 0]) => { const g = this.joint(to, at); this.glow(g, shape); return g; };
    this.add(this.body, s.trunk); this.add(this.tail, s.tail); this.add(this.head, s.collar); this.add(this.shade, s.shaded); this.add(this.face, s.face); this.glow(this.calmEyes, s.eyes); this.glow(this.hotEyes, s.hot); this.add(this.hood, s.hood);
    this.feelers = [s.feelerR, s.feelerL].map(shape => with_(this.face, shape));
    this.folds = [s.foldR, s.foldL].map(shape => with_(this.body, shape, [0, NECK, 0]));
    this.arms = [0, 1].map(() => ({ a: with_(this.body, s.upper), b: with_(this.body, s.fore), hand: with_(this.body, s.hand) }));
    this.wings = wings.map((w, i) => {
      const side = i % 2 ? 1 : -1, low = i > 1, root = this.joint(this.body, low ? [side * 0.35, 3.4 - MIDDLE, -0.3] : [side * 0.4, 4.3 - MIDDLE, -0.45]);
      return { root, side, low, plain: with_(root, w.plain), burnt: with_(root, w.burnt), eye: glowing(root, w.eye, w.middle), hot: glowing(root, w.hot, w.middle), fires: w.fires.map(f => glowing(root, f)) };
    });
    this.lights = LANTERNS.map(at => ({ light: glowing(this.body, s.light, at), ember: glowing(this.body, s.ember, at), blaze: glowing(this.body, s.blaze, at) }));
  }
  /** Something that shines by itself, also at night. */
  private glow(to: THREE.Object3D, shape: THREE.BufferGeometry) { const m = new THREE.Mesh(shape, shines); m.frustumCulled = false; to.add(m); }
  /** Bends an arm from the shoulder to `to`, with its elbow out. */
  private bend({ a, b, hand }: Limb, s: number, to: THREE.Vector3, curl: number) {
    const from = v([s * SHOULDER[0], SHOULDER[1], SHOULDER[2]]), p = 1.45, q = 1.5, way = to.clone().sub(from), far = Math.max(0.4, Math.min(p + q - 0.02, way.length()));
    way.normalize(); to.copy(from).addScaledVector(way, far);
    const along = (p * p - q * q + far * far) / (2 * far), out = Math.sqrt(Math.max(0.0001, p * p - along * along)), pole = v([s, -0.35, -0.25]), side = pole.addScaledVector(way, -pole.dot(way)).normalize(), elbow = from.clone().addScaledVector(way, along).addScaledVector(side, out);
    for (const [g, one, two] of [[a, from, elbow], [b, elbow, to]] as const) { const w = two.clone().sub(one), l = w.length(); g.position.copy(one); g.quaternion.setFromUnitVectors(UP, w.divideScalar(l)); g.scale.set(1, l, 1); }
    // Its fingers go on the way that the arm goes, as level as they can be.
    const goes = to.clone().sub(elbow).normalize(), level = Math.hypot(goes.x, goes.z);
    hand.position.copy(to); hand.rotation.set(-Math.atan2(goes.y, level) + curl, level > 0.05 ? Math.atan2(goes.x, goes.z) : 0, 0, 'YXZ');
  }

  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const { back: BACK, claws: CLAWS, snuff: DARK, beats: BEATS, swoops: SWOOPS, eyes: EYES, sweeps: SWEEPS, embers: EMBER, calls: CALLS, plunges: PLUNGE, gapes: GAPE, quakes: QUAKE } = SNUFF;
    const told = Number(more.stage ?? 1), begun = Number(more.begun ?? 0), changing = act === 'opens' ? age - BACK.turns : 9, looks = changing < 0 ? told - 1 : told, wide = looks > 1, hot = looks > 2;
    const { time, going, jolt } = this, breath = Math.sin(time * 1.3), step = this.stride * 0.55;
    // At rest it is hunched over its lanterns, one hand before them. With open wings it hangs in the air and hardly moves them.
    this.beats += seconds * (wide ? 2.6 + going * 3.5 : 1);
    const beat = Math.sin(this.beats), floats = wide ? 0.35 + beat * -0.1 : 0;
    let p: Pose = { high: floats + breath * 0.04, ahead: 0, lean: 0.06 + breath * 0.015 + 0.12 * going, twist: Math.sin(step) * 0.06 * going, bank: Math.sin(step) * (wide ? 0.02 : 0.05) * going, nod: 0.06, look: Math.sin(time * 0.6) * 0.12,
      right: wide ? [-1.35, 0.45 + breath * 0.06, 1.95] : [-0.95, -0.1 + breath * 0.05, 1.95], left: wide ? [1.35, 0.4 - breath * 0.06, 1.95] : [1, 0.4 - breath * 0.05, 2], curl: 0.35, wingR: 0.1 + beat * 0.22, wingL: 0.1 + beat * 0.22, raise: 0.04 + beat * -0.03, open: 1, lit: 1 }, key = wide ? 'floats' : 'stands', quick = 8;
    /** One claw across in front of it: s is -1 for the right. It draws back far out and high, its body goes along, and the claw comes last. */
    const across = (s: number, began: number, at: number) => {
      const back = over(age, began, mix(began, at, 0.62)), go = over(age, at - 0.16, at + 0.05), rest = over(age, at + 0.15, at + 0.45), a = mix(1.75, -0.95, go) * s, held = back * (1 - go), hit: P = [Math.sin(a) * 2.35, mix(1.5 * back + 0.3 * (1 - back), -0.55, go), Math.max(-0.2, Math.cos(a) * 2.2 + 0.35)], other: P = [-s * 1.3, 0.2 + 0.3 * go, 1.2 - 0.9 * go];
      p = { ...p, high: floats + 0.12 * held - 0.3 * go * (1 - rest), ahead: -0.25 * held + 0.5 * go * (1 - rest), lean: 0.02 - 0.1 * held + 0.34 * go * (1 - rest * 0.6), twist: s * 0.6 * held - s * 0.55 * go * (1 - rest * 0.5), bank: s * 0.12 * held - s * 0.1 * go, look: -s * 0.35 * held, nod: 0.1, curl: mix(-0.35, 0.7, go), right: s < 0 ? hit : other, left: s < 0 ? other : hit, wingR: mix(-0.35, 0.35, go), wingL: mix(-0.35, 0.35, go), gapes: 1 };
      quick = 22;
    };
    /** How far into the next of several blows it is: up from 0 to 1, and down again as it lands. */
    const pulse = (of: { first: number; every: number }, times: number, sharp = 0.12) => {
      const n = Math.max(0, Math.ceil((age - of.first) / of.every)), next = of.first + n * of.every, last = n >= times, since = age - (next - of.every);
      return { n, up: last ? 0 : over(age, next - Math.min(of.every, of.first) + 0.12, next - sharp) * (1 - over(age, next - sharp, next)), hit: n > 0 ? Math.exp(-Math.max(0, since) * 5) : over(age, of.first - sharp, of.first), last };
    };
    if (act === 'rise' || act === 'home') {
      // A hill of cloth that breathes. Then two eyes open in it, and it straightens up.
      const up = act === 'home' ? 0 : over(age, 0.7, 1.5);
      p = { ...p, high: -0.55 * (1 - up) + breath * 0.05, lean: 0.42 * (1 - up) - 0.05 * up, nod: 0.6 * (1 - up) - 0.1 * up, look: 0, lit: mix(0.45, 1.1, up), right: [mix(-0.7, -1.3, up), mix(-1, 0.3, up), 1.6], left: [mix(0.7, 1.3, up), mix(-1, 0.5, up), 1.6] };
      key = 'rise'; quick = 9;
    } else if (act === 'claws') {
      const [a, b, c] = CLAWS.lands;
      if (age < a + 0.16) { across(-1, 0.03, a); key = 'claw 0'; } else if (age < b + 0.16) { across(1, a + 0.16, b); key = 'claw 1'; } else {
        // Both up over its head, and there it holds them. Then straight down.
        const up = over(age, b + 0.16, b + 0.62), strain = over(age, b + 0.6, c - 0.15), go = over(age, c - 0.13, c + 0.02), rest = over(age, c + 0.35, c + CLAWS.ends), held = up * (1 - go), shiver = Math.sin(time * 40) * 0.03 * strain * (1 - go), y = mix(mix(0.3, 3.7, up), -1.55 + 1.6 * rest, go);
        p = { ...p, high: floats + 0.4 * held - (0.45 + floats) * go * (1 - rest), ahead: -0.35 * held + 0.55 * go * (1 - rest), lean: -0.22 * held - 0.06 * strain * (1 - go) + 0.62 * go * (1 - rest), nod: 0.25 * held, look: 0, twist: 0, bank: 0, curl: mix(-0.9 * up, 0.5, go), right: [-0.95 + shiver, y, mix(1.2, 2.5, go)], left: [0.95 + shiver, y, mix(1.2, 2.5, go)], wingR: mix(-0.55 * up, 0.5, go), wingL: mix(-0.55 * up, 0.5, go), raise: 0.25 * held - 0.12 * go, lit: 1 + 0.3 * strain * (1 - go), gapes: 1.3 };
        key = 'claw 2'; quick = 24;
      }
    } else if (act === 'swing') { across(this.swings < 0 ? -1 : 1, 0, CHASE.lands * SWINGS.snufferer.slower); key = `swing ${this.swings}`; }
    else if (act === 'scales') {
      // It shakes itself, and the dust comes off it in clouds.
      const on = over(age, 0.1, 0.6) * (1 - over(age, 2.9, 3.3)), shake = Math.sin(time * 23) * on;
      p = { ...p, high: floats + 0.15 * on, lean: -0.1 * on, twist: shake * 0.1, bank: shake * 0.035, nod: -0.3 * on, look: 0, right: [-1.5, 1.1, 1.1], left: [1.5, 1.1, 1.1], curl: -0.3, wingR: -0.25 * on + shake * 0.12, wingL: -0.25 * on - shake * 0.12, raise: 0.12 * on }; key = act; quick = 14;
    } else if (act === 'plunges') {
      // Deep down first, with everything drawn in. Then it is up and gone, and comes down with its hands first.
      const n = Math.max(0, begun - 1), from = PLUNGE.up + n * PLUNGE.every, lands = from + PLUNGE.flies, up = age < PLUNGE.up ? 0 : age < lands ? 1 : 0, low = up ? 0 : begun === 0 ? over(age, 0.05, PLUNGE.up - 0.1) : over(age, lands + 0.4, from + PLUNGE.every - 0.1) * (age > lands ? 1 : 0), hit = begun > 0 && age >= lands ? Math.exp(-(age - lands) * 3.2) : 0, falls = up * over(age, lands - 0.5, lands - 0.3), rises = up - falls;
      p = { ...p, high: floats * (1 - low) - 0.62 * low - 0.7 * hit, lean: 0.42 * low - 0.3 * rises + 0.85 * falls + 0.5 * hit, nod: 0.4 * low - 0.5 * rises - 0.2 * falls, look: 0, twist: 0, bank: 0, right: [mix(-1, -1.75, up) - 0.5 * hit, 0.3 - 0.9 * low - 0.9 * rises + 0.9 * falls - 1.2 * hit, 1.7 + 0.6 * falls], left: [mix(1, 1.75, up) + 0.5 * hit, 0.3 - 0.9 * low - 0.9 * rises + 0.9 * falls - 1.2 * hit, 1.7 + 0.6 * falls], curl: 0.4 * low - 0.5 * falls, wingR: 0.6 * low + 0.6 * rises - 0.75 * falls + 0.5 * hit, wingL: 0.6 * low + 0.6 * rises - 0.75 * falls + 0.5 * hit, raise: -0.25 * rises + 0.35 * falls, gapes: 0.9 * up + 0.5 * hit, lit: 1 + 0.8 * falls }; key = up ? 'plunge' : 'crouch'; quick = up ? 20 : 16;
    } else if (act === 'gapes') {
      // The cloak wide open and all its lanterns blazing. With each breath it swells and leans back, then it shuts its arms.
      const { breaths, lands, ends } = GAPE, open = over(age, 0.05, 0.6), breath_ = Math.max(...breaths.map(t => (age >= t - 0.18 ? Math.exp(-Math.abs(age - t) * 5) : 0))), full = over(age, breaths[2] + 0.1, lands - 0.3), go = over(age, lands - 0.13, lands + 0.03), rest = over(age, lands + 0.4, lands + ends), held = open * (1 - go), shiver = Math.sin(time * 42) * 0.03 * full * (1 - go), wide_ = 2.15 + 0.3 * full;
      p = { ...p, high: floats + (0.3 + 0.45 * full) * held - 0.4 * go * (1 - rest), lean: -0.12 * held - 0.16 * breath_ * held - 0.12 * full * held + 0.5 * go * (1 - rest), nod: -0.2 * held + 0.3 * go * (1 - rest), look: 0, twist: 0, bank: 0, right: [mix(-1.1, -wide_, held) + 0.75 * go * (1 - rest) + shiver, mix(0.4, 1.5 + 0.5 * full, held), mix(1.9, 0.9, held)], left: [mix(1.1, wide_, held) - 0.75 * go * (1 - rest) + shiver, mix(0.4, 1.5 + 0.5 * full, held), mix(1.9, 0.9, held)], curl: mix(0.5, -0.5, held), wingR: -0.55 * held + 1.05 * go * (1 - rest), wingL: -0.55 * held + 1.05 * go * (1 - rest), raise: 0.18 * held, gapes: 1.5 * held, lit: 1 + 0.35 * open + 0.7 * breath_ + 0.5 * full - 0.6 * go }; key = act; quick = 20;
    } else if (act === 'quakes') {
      // Its fists go up again for each burst, a little less high than the first time.
      const { up, hit } = pulse(QUAKE, QUAKE.rings.length + (told > 1 ? QUAKE.back : 0)), y = mix(-0.6, 4.2, up) - 0.9 * hit, z = mix(1.9, 1.3, up);
      p = { ...p, high: floats + 0.25 * up - 0.5 * hit, ahead: 0.25 * hit, lean: 0.12 - 0.24 * up + 0.5 * hit, nod: 0.1 + 0.15 * hit, look: 0, twist: 0, bank: 0, right: [-1.05, y, z], left: [1.05, y, z], curl: 0.9, wingR: -0.4 * up + 0.35 * hit, wingL: -0.4 * up + 0.35 * hit, raise: 0.12 * up, lit: 1 + 0.6 * hit }; key = act; quick = 26;
    } else if (act === 'calls') {
      const up = over(age, 0.05, CALLS.comes - 0.1) * (1 - over(age, CALLS.ends - 0.3, CALLS.ends));
      p = { ...p, high: floats + 0.3 * up, lean: -0.16 * up, nod: -0.35 * up, look: 0, right: [mix(-1, -1.95, up), mix(0.2, 2.5, up), 1.3], left: [mix(1, 1.95, up), mix(0.2, 2.5, up), 1.3], curl: -0.6 * up, wingR: -0.4 * up, wingL: -0.4 * up, raise: 0.18 * up, lit: 1 + 0.6 * up }; key = act; quick = 12;
    } else if (act === 'snuff') {
      // It closes its hands over its own lanterns, and all light goes with them. Then they burst open again.
      const shut = over(age, 0.2, DARK.lands - 0.7), go = over(age, DARK.lands - 0.08, DARK.lands + 0.1), rest = over(age, DARK.lands + 0.4, DARK.lands + DARK.ends), held = shut * (1 - go), out = go * (1 - rest);
      p = { ...p, high: floats * (1 - held * 0.6) - 0.3 * held + 0.35 * out, lean: 0.3 * held - 0.24 * out, nod: 0.45 * held - 0.3 * out, look: 0, twist: 0, right: [mix(-1.2, -0.42, held) - 0.9 * out, mix(0.4, 1.15, held) + 0.9 * out, 1.75 - 0.4 * out], left: [mix(1.2, 0.42, held) + 0.9 * out, mix(0.4, 1.35, held) + 0.9 * out, 1.75 - 0.4 * out], curl: 0.55 * held - 0.6 * out, wingR: 0.85 * held - 0.6 * out, wingL: 0.85 * held - 0.6 * out, raise: 0.1 * out, open: 1 - 0.85 * held, lit: mix(1, 0.06, held) + 1.1 * out }; key = act; quick = 18;
    } else if (act === 'beats') {
      const { up, hit } = pulse(BEATS, BEATS.times[told - 1] ?? 3);
      p = { ...p, high: floats + 0.35 * up - 0.1 * hit, ahead: -0.2 * up + 0.15 * hit, lean: -0.14 * up + 0.2 * hit, nod: 0.1, look: 0, right: [-1.6, 0.8 + 0.5 * up, 1.2 - 0.6 * hit], left: [1.6, 0.8 + 0.5 * up, 1.2 - 0.6 * hit], wingR: -0.85 * up + 0.95 * hit, wingL: -0.85 * up + 0.95 * hit, raise: 0.2 * up - 0.05 * hit }; key = act; quick = 26;
    } else if (act === 'swoops') {
      // Low, with its wings swept back. Then it is gone, and turns around far behind you.
      const crossing = more.runs === true, hit = SWOOPS.first + Math.max(0, begun - 1) * SWOOPS.every, go = begun > 0 && age - hit < SWOOPS.crosses + 0.12 ? 1 : 0, back = 1 - go;
      p = { ...p, high: 0.5 * back + 0.15 * go, ahead: -0.4 * back + 0.3 * go, lean: 0.25 * back + 0.95 * go, nod: -0.25 * back - 0.7 * go, look: 0, twist: 0, right: [-1.7, mix(1.2, 0.8, go), mix(0.4, 2.2, go)], left: [1.7, mix(1.2, 0.8, go), mix(0.4, 2.2, go)], curl: -0.2, wingR: -0.8 * back - 0.45 * go, wingL: -0.8 * back - 0.45 * go, raise: 0.2 * back }; key = go ? 'crosses' : 'aims'; quick = crossing ? 40 : 12;
    } else if (act === 'eyes') {
      const { up, hit, last } = pulse(EYES, EYES.times[told - 1] ?? 4), on = last ? 0.3 : over(age, 0, 0.8);
      p = { ...p, high: 0.7 * on + 0.1 * up, lean: -0.12 * on, nod: 0.4 * on, look: 0, right: [-0.6, 0.5, 1.2], left: [0.6, 0.5, 1.2], curl: 0.4, wingR: 0.12 * on - 0.12 * hit, wingL: 0.12 * on - 0.12 * hit, raise: 0.08 * on, open: 1 + 0.25 * up + 0.5 * hit, lit: 0.7 + hit }; key = act; quick = 20;
    } else if (act === 'sweeps') {
      // One wing far back while the other has just come over, and then the other way.
      const { n, up, hit } = pulse(SWEEPS, SWEEPS.times + 1), side = Number((more.turn as readonly number[] | null)?.[1] ?? 1), next = (n % 2 ? -1 : 1) * side, was = -next;
      p = { ...p, high: 0.4 + 0.15 * up, lean: 0.05 + 0.12 * hit, twist: next * 0.4 * up - was * 0.45 * hit, bank: -next * 0.1 * up, nod: 0.05, look: 0, right: [-1.5, 0.7, 1.2], left: [1.5, 0.7, 1.2], wingR: next < 0 ? -0.9 * up : 1.1 * hit, wingL: next > 0 ? -0.9 * up : 1.1 * hit, raise: 0.12 * up }; key = act; quick = 26;
    } else if (act === 'embers') {
      const { up, hit } = pulse(EMBER, EMBER.times);
      p = { ...p, high: 0.45 - 0.2 * up + 0.2 * hit, ahead: 0.1 * hit, lean: 0.28 * up - 0.34 * hit, nod: 0.2 * up - 0.3 * hit, look: 0, right: [mix(-0.7, -2, hit), mix(0.7, 1.5, hit), 1.3], left: [mix(0.7, 2, hit), mix(0.7, 1.5, hit), 1.3], curl: 0.4 * up - 0.5 * hit, wingR: 0.5 * up - 0.5 * hit, wingL: 0.5 * up - 0.5 * hit, raise: 0.1 * hit, lit: 1 + 0.5 * up + 1.1 * hit }; key = act; quick = 24;
    } else if (act === 'lies' || act === 'opens' || act === 'stunned' || act === 'beaten') {
      // It comes down on its hands, and its lanterns go out. Once it is fed they grow brighter again, and then it gets up all at once.
      const beaten = act === 'beaten', opens = act === 'opens', stunned = act === 'stunned';
      const flat = opens ? 1 - over(age, BACK.turns - 0.15, BACK.turns + 0.2) : stunned ? over(age, 0.05, 0.45) * (1 - over(age, BOSS.stunned - 0.5, BOSS.stunned)) : over(age, 0.35, 1.05), reel = stunned || opens ? 0 : over(age, 0, 0.3) * (1 - flat), burst = opens ? over(age, BACK.turns - 0.05, BACK.turns + 0.25) * (1 - over(age, BACK.rises - 0.45, BACK.rises)) : 0;
      const fed = act === 'lies' ? over(age, BACK.lies, BACK.lies + 6) : 0, heave = opens ? Math.sin(time * 34) * 0.025 * over(age, 0, BACK.turns) * flat : Math.sin(time * 2.6) * 0.05 * fed, deep = stunned ? 0.6 : 1;
      p = { ...p, high: mix(floats, -0.75 * deep, flat) + 0.55 * burst, ahead: -0.35 * reel, lean: 0.62 * flat * deep - 0.3 * reel - 0.25 * burst + heave, twist: stunned ? Math.sin(time * 3) * 0.08 * flat : 0, bank: 0.05 * flat * deep, nod: 0.55 * flat - 0.35 * reel - 0.4 * burst, look: 0,
        right: [mix(-1.2, -1.45, flat) - 0.7 * burst, mix(0.4, -0.55, flat) + 1.5 * burst, mix(1.8, 1.95, flat) - 0.8 * burst], left: [mix(1.2, 1.35, flat) + 0.7 * burst, mix(0.4, -0.5, flat) + 1.5 * burst, mix(1.8, 2.05, flat) - 0.8 * burst], curl: mix(0.35, -0.1, flat) - 0.5 * burst, wingR: 0.65 * flat - 0.3 * reel - 0.5 * burst, wingL: 0.6 * flat - 0.3 * reel - 0.5 * burst, raise: -0.32 * flat + 0.25 * burst, open: 1 - 0.8 * flat * (stunned ? 0.5 : 1),
        lit: stunned ? 1 - 0.45 * flat : beaten ? 1 - over(age, 0.6, 1.7) : opens ? 0.8 + 1.6 * burst : Math.max(1 - over(age, 0.4, 1.4), 0.05) + 0.75 * fed * (0.85 + 0.15 * Math.sin(time * 5)) };
      key = act === 'opens' ? 'lies' : act; quick = opens ? 22 : 11;
    }
    this.calm(act === 'home' || act === 'beaten' || act === 'lies');
    const all = this.joined.to(key, [p.high, p.ahead, p.lean, p.twist, p.bank, p.nod, p.look, ...p.right, ...p.left, p.curl, p.wingR, p.wingL, p.raise, p.open, p.lit, p.gapes ?? (act === 'calls' || act === 'scales' ? 0.8 : 0)], seconds, quick), n = (i: number) => all[i]!;
    this.body.position.set(0, MIDDLE + n(0), n(1)); this.body.rotation.set(n(2) - jolt * 0.05, n(3), n(4));
    this.head.rotation.set(n(5) - n(2) * 0.5 + jolt * 0.08, n(6) - n(3) * 0.4, 0);
    const aside = this.sway.to(-this.turning * 0.1, seconds), back = this.trail.to(going * 0.5 + (more.runs === true ? 1.4 : 0), seconds);
    this.tail.rotation.set(-n(2) * 0.55 + back * 0.55 + Math.sin(time * 1.4) * 0.05, 0, aside * 1.5);
    this.feelers.forEach((f, i) => f.rotation.set(-back * 0.35 + Math.sin(time * 1.9 + i * 1.7) * 0.06, 0, Math.sin(time * 1.3 + i * 2.1) * 0.05 + aside));
    this.arms.forEach((arm, i) => this.bend(arm, i ? 1 : -1, v([n(7 + i * 3), n(8 + i * 3), n(9 + i * 3)]), n(13)));

    // ---- The cloak, which was never one ----
    const parting = told === 2 && act === 'opens' ? Math.max(0, changing) : wide ? 9 : 0, parts = over(parting, 0, 0.32), cloak = parting < 0.32;
    // Folded, it hangs from its shoulders and stays upright however far it leans, so that its hem stays on the ground.
    this.folds.forEach((f, i) => { const s = i ? 1 : -1; f.visible = cloak; f.rotation.set(-n(2) * 0.8 + back * 0.12, s * (parts * 0.7 + n(19) * 0.42), s * (parts * 1.25 + 0.02 * breath + n(19) * 0.1) + aside * 0.6 - n(4)); f.scale.set(1 + parts * 0.35, Math.max(0.3, (MIDDLE + n(0) + NECK - 0.12) / (MIDDLE + NECK)), 1 - parts * 0.6); });
    this.hood.visible = this.shade.visible = cloak; this.face.visible = !cloak; this.hood.rotation.x = -parts * 1.3; this.hood.scale.setScalar(1 - parts * 0.4);
    this.calmEyes.visible = !hot; this.hotEyes.visible = hot;
    const seesOut = act === 'home' ? 0.02 : act === 'rise' ? over(age, 0.45, 0.6) : act === 'beaten' ? 1 - over(age, 0.7, 1) : act === 'lies' ? 1 - over(age, 0.7, 1) : act === 'opens' ? over(age, BACK.turns - 0.5, BACK.turns - 0.35) : (time % 4.3) < 0.12 ? 0.15 : 1;
    for (const g of [this.calmEyes, this.hotEyes]) g.scale.set(1, Math.max(0.02, seesOut), 1);

    // ---- Its wings ----
    const grown = told === 2 && act === 'opens' ? over(parting, 0.08, 0.5) * (1 + 0.12 * Math.sin(Math.min(1, parting / 0.9) * Math.PI)) : wide ? 1 : 0, flares = told === 3 && act === 'opens' ? over(changing, 0, 0.3) * (1 + 0.9 * Math.exp(-Math.max(0, changing - 0.2) * 3)) : hot ? 1 : 0, out = act === 'beaten' ? 1 - over(age, 0.4, 1.8) : act === 'lies' ? 0.35 : 1;
    this.wings.forEach((w, i) => {
      const sweep = n(w.side < 0 ? 14 : 15), late = w.low ? 0.75 : 1;
      w.root.visible = grown > 0.02; if (!w.root.visible) return;
      w.root.scale.setScalar(Math.max(0.05, grown)); w.root.rotation.set(-n(2) * 0.35, -w.side * sweep * late, w.side * (n(16) * (w.low ? 0.6 : 1) + aside * 0.4 * w.side), 'YXZ');
      w.plain.visible = !hot; w.burnt.visible = hot; w.eye.visible = !hot; w.hot.visible = hot;
      const open = Math.max(0.06, n(17)); for (const g of [w.eye, w.hot]) g.scale.set(open < 1 ? 1 : open, open, 1);
      w.fires.forEach((f, k) => { const burns = flares * out; f.visible = burns > 0.05; const waves = 1 + Math.sin(time * (7 + k * 2) + i * 1.7 + k) * 0.045 + Math.sin(time * 13 + i + k * 2) * 0.02; f.scale.set(1, mix(0.8, waves, Math.min(1, burns)), 1); });
    });
    // ---- Its five lanterns ----
    this.lit = Math.max(0, n(18)); this.burns = hot;
    this.lights.forEach(({ light, ember, blaze }, i) => {
      const flickers = 1 + Math.sin(time * (6 + i) + i * 2.3) * 0.05, size = Math.min(1.25, this.lit) * flickers;
      light.visible = !hot && size > 0.04; ember.visible = hot && size > 0.04; for (const g of [light, ember]) g.scale.setScalar(Math.max(0.03, size));
      const high = hot ? this.lit * flares * (1 + Math.sin(time * (9 + i) + i) * 0.12) : 0; blaze.visible = high > 0.06; blaze.scale.set(Math.min(1.5, 0.6 + high * 0.4), Math.max(0.05, Math.min(2.2, high)), 1);
    });
    // Beaten, it falls to dust from the outside in.
    const gone = act === 'beaten' ? 1 - over(age, BOSS.beaten - 0.9, BOSS.beaten - 0.1) : 1; this.whole.scale.set(Math.max(0.01, 0.4 + gone * 0.6), Math.max(0.01, gone), Math.max(0.01, 0.4 + gone * 0.6)); this.whole.visible = gone > 0.01;
  }
}

