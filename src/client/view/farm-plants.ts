// More crops for the farm, each with a small twist that real ones don't have. They grow in planters and in the wild, like those in crops.ts, which adds their seeds.
// None is like another in its outline or height, from the sprout on: a small tree, an arch, a stack, a sheaf, a crescent and so on. Keep it so for a new one.
// FARM_PLANTS has their looks after the seed: the sprout, what it is before it is ripe, and ripe.
import * as THREE from 'three';
import type { Shape } from './gem-plant';
import { glowcaps, TALL_CLUMP } from './gathered';
import { fine, join, put } from './shapes';
import { mark, petal, rings, soft, times, TONES, toward, tube, veined, type Corner, type Three, type Tones } from './soft';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
/** The same number always gives the same share from 0 to 1. */
const rnd = (n: number) => { const k = Math.sin(n * 127.1 + 11.7) * 43758.5453; return k - Math.floor(k); };
const many = <T,>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
const PALE: Tones = [0xd9b9c4, 0xfff1ee, 0xffffff], GOLD = TONES.gold, EARTH: Tones = [0x3f2836, 0x74484a, 0x94635a];
const GREEN: Tones = [0x1f5a48, 0x4f9d58, 0x8cc765], LIGHT = TONES.leaf, SAGE: Tones = [0x245a66, 0x4c9a8c, 0x86ccb0], STALK: Tones = [0x3b7048, 0x86b45c, 0xb9d47a];
const ball = (at: Three, size: Three | number, tones: Tones, turn: Three = [0, 0, 0], paint?: (c: Corner) => void, a = 9, b = 7) => put(soft(new THREE.SphereGeometry(1, a, b), tones, paint), at, turn, size);
const stem = (points: Three[], from: number, to: number, tones: Tones, rows = 6, sides = 6) => fine(soft(tube(points, t => from + (to - from) * t, rows, sides), tones), 0.75);
/** A leaf that starts at `at`, points the way `a` and leans out by `lean`: 0 is straight up, 1.57 is level. */
const blade = (at: Three, a: number, lean: number, long: number, wide: number, tones: Tones, more: Partial<Parameters<typeof petal>[0]> = {}, paint: (c: Corner) => void = veined) =>
  fine(put(soft(petal({ long, wide, thick: 0.012, bend: 0.5, cup: 0.18, rows: 6, sides: 6, ...more }), tones, paint), at, [lean, a, 0]), 0.8);
const mound = () => [ball([0, 0, 0], [0.24, 0.065, 0.24], EARTH, [0, 0, 0], undefined, 14, 6)];
const blossom = (at: Three, size: number, turn: Three, petals: Tones = PALE, eye: Tones = GOLD, n = 5) => put(join([
  ...many(n, i => fine(soft(put(petal({ long: 0.95, wide: 0.85, thick: 0.06, bend: 0.25, belly: 0.6, tip: 0.8, rows: 4, sides: 5 }).rotateX(1.25), [0, 0, 0], [0, i * TAU / n, 0]), petals), 0.6)),
  fine(ball([0, 0.13, 0], [0.3, 0.17, 0.3], eye), 0.6)]), at, turn, size);
/** A flat five-pointed star on a surface that faces the way `a`, tipped down by `dip`. */
const starMark = (at: Three, a: number, dip: number, size: number, tones: Tones) => put(mark(V(0, 0, 0.012), many(10, i => { const b = i * TAU / 10, k = i % 2 ? size * 0.45 : size; return V(Math.sin(b) * k, Math.cos(b) * k, 0); }), V(0, 0, 1), tones), at, [-dip, a, 0]);
/** A stem that rolls up at its end, like a young fern. */
const fiddle = (at: Three, a: number, lean: number, tall: number, roll: number, tones: Tones, thick = 0.013) => put(stem([[0, 0, 0], [0, tall * 0.5, -0.01], ...many(13, i => { const b = Math.PI - i * 0.62, k = roll * (1 - i * 0.06); return [0, tall + Math.sin(b) * k, roll + Math.cos(b) * k] as Three; })], thick, thick * 0.8, tones, 20, 5), at, [lean, a, 0]);
const PLUM: Tones = [0x271a4a, 0x573b92, 0xa58ad8], WINE: Tones = [0x7a2a48, 0xb8486a, 0xe08a96];
const feather = (at: Three, a: number, lean: number, long: number, tones: Tones) => put(join([stem([[0, 0, 0], [0, long * 0.75, 0]], 0.009, 0.006, STALK, 3, 5), blade([0, long * 0.66, 0], 0, 0.1, long * 0.5, long * 0.27, tones),
  ...[0.3, 0.58].flatMap(y => [-1, 1].map(s => fine(put(soft(petal({ long: long * 0.46, wide: long * 0.25, thick: 0.012, bend: 0.3, rows: 5 }), tones, veined), [0, y * long, 0], [0.12, 0, -s * 1.05]), 0.8)))]), at, [lean, a, 0]);
/** Umbrellas of berries all the way up a slender small tree: where each is, and how wide. */
const UMBELS = [[0.01, 1.5, 0, 0.165], [0.2, 1.22, 0.07, 0.16], [-0.21, 1.1, 0.06, 0.155], [-0.12, 1.32, -0.15, 0.13], [0.07, 0.87, 0.23, 0.155], [0.22, 0.66, 0.02, 0.14], [-0.2, 0.62, 0.13, 0.145]] as const;
const MOONLIT: Tones = [0x8fa6ff, 0xc9dcff, 0xffffff], YOUNG: Tones = [0x4a2f7a, 0x8a62b8, 0xc9a4e0];
/** Umbrellas of berries on stems that end in a curl. A few berries are pale, as if the moon shone on them. */
const shineAt = (i: number) => [1, 5, 17, 19, 21, 23].includes(i);
/** One umbrella: where its stem ends, and its berries. */
const umbel = (u: number, x: number, y: number, z: number, r: number, n: number) => ({ x, y, z, u, top: [x, y - 0.13 * Math.min(1, r / 0.16), z] as Three,
  spots: many(n, i => { const k = Math.sqrt((i + 0.5) / n), a = i * 2.4 + u; return [x + Math.sin(a) * r * k, y - k * k * 0.075 - 0.02, z + Math.cos(a) * r * k] as Three; }) });
const umbels = (ripe: boolean) => UMBELS.map(([x, y, z, r], u) => (ripe ? umbel(u, x, y, z, r, 20) : umbel(u, x * 0.85, y * 0.72, z * 0.85, r * 0.62, 9)));
const elder = (ripe: boolean): Shape => { const berry = (p: Three, i: number, u: number, tones: Tones) => fine(ball(p, (ripe ? 0.04 : 0.028) + 0.008 * rnd(i + u), tones, [0, 0, 0], undefined, 8, 6), 0.7), all = umbels(ripe), tall = ripe ? 1.36 : 0.96;
  return { solid: join([...all.flatMap(({ x, y, z, u, top, spots }) => [...(u ? [stem([[0, y - 0.26 * tall, 0], [x * 0.6, y - 0.2 * tall, z * 0.6], top], 0.024, 0.013, TONES.bark, 6)] : []), ...spots.filter((_, i) => i % 4 === 3).map(p => stem([top, p], 0.008, 0.006, WINE, 2, 4)), ...spots.flatMap((p, i) => ripe && shineAt(i) ? [] : [berry(p, i, u, ripe ? PLUM : YOUNG)])]),
      stem([[0.02, 0, 0], [0.06, tall * 0.25, 0.02], [-0.04, tall * 0.55, 0], [0.02, tall * 0.8, 0], [0.01, tall, 0]], ripe ? 0.062 : 0.044, 0.018, TONES.bark, 12, 9), ...many(4, i => stem([[0, 0.06, 0], [Math.sin(i * 1.6) * 0.1, 0.03, Math.cos(i * 1.6) * 0.1], [Math.sin(i * 1.6) * 0.19, -0.01, Math.cos(i * 1.6) * 0.19]], 0.034, 0.012, TONES.bark, 4)),
      ...many(9, i => feather([0, tall * (0.34 + 0.07 * i), 0], i * 2.4 + 0.9, 1.25, (ripe ? 0.32 : 0.26) - i * 0.012, i % 2 ? GREEN : LIGHT)),
      ...[1.1, -1.2].map((a, i) => fiddle([0, tall * (0.26 + i * 0.07), 0], a, 0.9, 0.16, 0.04, WINE))]),
    ...(ripe && { glow: join(all.flatMap(({ u, spots }) => spots.flatMap((p, i) => (shineAt(i) ? [berry([p[0], p[1] + 0.012, p[2]], i, u, MOONLIT)] : [])))) }) }; };
/** Where the pale berries of a ripe one are, for the soft shine around them at night. */
export const MOON_BERRIES: readonly Three[] = umbels(true).flatMap(({ spots }) => spots.filter((_, i) => shineAt(i)));
const ORANGE: Tones = [0xb84a2c, 0xf58531, 0xffb45c];
const curl = (at: Three, a: number, size: number) => put(stem(many(14, i => { const k = i / 13, r = 0.5 * (1 - k * 0.75); return [k * 0.9 + Math.cos(i * 0.9) * r * 0.5, k * 0.5 + Math.sin(i * 0.9) * r * 0.5, 0] as Three; }), 0.045, 0.03, STALK, 28, 5), at, [0, a, 0], size);
/** A gourd like a paper lantern, hanging from an arch of vine. It shines. */
const lantern = (r: number, at: Three, lean: number) => { const rose = new THREE.Color(0xff7f6a); return put(soft(rings(18, 48, (t, a) => { const e = t * Math.PI, rib = 0.9 + 0.1 * Math.abs(Math.sin(a * 4)) ** 0.6, w = Math.sin(e) ** 0.8 * rib * (0.52 + 0.5 * Math.min(1, Math.max(0, (1 - t) * 1.7)) ** 1.2); return V(Math.cos(a) * w, -2.1 + t * 2.1, Math.sin(a) * w); }, (t, a) => V(a, t, 0)), [0xf0803a, 0xffc451, 0xfff0a8], c => { times(c, 0.86 + 0.14 * Math.abs(Math.sin(c.l.x * 4)) ** 0.5); toward(c, rose, 0.8 * Math.max(0, (c.l.y - 0.42) / 0.58)); }), at, [0.05, 0, lean], r); };
const HOOKS = [[[-0.12, 0, -0.05], [-0.3, 0.6, -0.1], [-0.2, 1.12, -0.02], [0.08, 1.2, 0.08], [0.16, 1.02, 0.12]], [[-0.05, 0, 0], [-0.3, 0.3, 0.12], [-0.38, 0.6, 0.2], [-0.33, 0.7, 0.27], [-0.3, 0.6, 0.3]]] as Three[][];
const lanterns = (ripe: boolean): Shape => { const size = ripe ? 1 : 0.74, hang = [[HOOKS[0]!.at(-1)!, ripe ? 0.29 : 0.12, 0.04], [HOOKS[1]!.at(-1)!, ripe ? 0.155 : 0.075, -0.06]] as const;
  return { solid: put(join([...HOOKS.map((h, i) => stem(h, i ? 0.022 : 0.036, i ? 0.016 : 0.024, STALK, 16, 8)), ...hang.flatMap(([p, r]) => many(5, i => blade([p[0], p[1] + 0.02, p[2]], i * TAU / 5, 1.75, r * 0.9, r * 0.6, LIGHT, { bend: 0.3 }))),
      ...[[-0.27, 0.45, 2.6], [-0.27, 0.82, 3.9], [-0.05, 1.2, 4.6], [-0.2, 0.22, 1.9]].map(([x, y, a], i) => blade([x!, y!, -0.06], a!, 1.05, 0.26, 0.25, i % 2 ? GREEN : LIGHT, { lobes: 2.2, belly: 0.5, tip: 0.8, rows: 12, sides: 8 })), curl([-0.02, 1.2, 0.08], 0.2, 0.2), ...(ripe ? [] : [blossom([0.2, 0.2, 0.2], 0.13, [0.5, 0, 0], [0x8b78d8, 0xc9b8f6, 0xf4ecff])]), ...(ripe ? [] : [stem([[0.02, 0, 0], [0.16, 0.1, 0.12], [0.2, 0.2, 0.2]], 0.014, 0.011, STALK)])]), [0, 0, 0], [0, 0, 0], size),
    glow: put(join(hang.map(([p, r, lean]) => lantern(r, p, lean))), [0, 0, 0], [0, 0, 0], size) }; };
/** An acorn squash: wide, with deep ribs down to a point, deep green with a golden patch where it lay in the sun, and a small scaly cap like an acorn's. */
const NUT: Tones = [0x1f5146, 0x3f8a55, 0x9cc470], CAP: Tones = [0x5e3a34, 0x9a6448, 0xc89468], SUNNY = new THREE.Color(0xffa63c);
const acorn = (r: number, at: Three, turn: Three, tones = NUT) => { const rib = (a: number) => Math.abs(Math.sin(a * 4)) ** 0.55; return put(join([
  soft(rings(26, 72, (t, a) => { const e = t * Math.PI, w = Math.sin(e) ** 0.74 * (0.72 + 0.3 * t) * (0.72 + 0.28 * rib(a)); return V(Math.cos(a) * w, -Math.cos(e) * 0.84 - 0.3 * Math.max(0, 1 - t * 4) ** 1.5, Math.sin(a) * w); }, (t, a) => V(a, t, 0)), tones, c => { const k = rib(c.l.x); times(c, 0.72 + 0.3 * k); if (tones === NUT) toward(c, SUNNY, Math.max(0, Math.min(1, 1.5 * Math.max(0, Math.sin(c.l.x)) - 0.1 - Math.abs(c.l.y - 0.42) * 1.6)) * (0.45 + 0.5 * k)); }),
  ...many(2, row => many(9 - row * 3, i => { const a = (i + row % 2 / 2) * TAU / (9 - row * 3), e = 0.5 - row * 0.26; return fine(ball([Math.sin(a) * Math.sin(e) * 0.82, 0.03 + Math.cos(e) * 0.88, Math.cos(a) * Math.sin(e) * 0.82], [0.17, 0.08, 0.16], CAP, [e, a, 0], undefined, 7, 5), 0.6); })).flat(), ball([0, 0.79, 0], [0.4, 0.13, 0.4], CAP, [0, 0, 0], undefined, 14, 6),
  stem([[0, 0.85, 0], [0.03, 1.08, 0], [0.17, 1.22, 0.03]], 0.1, 0.075, STALK, 5, 7)]), at, turn, r); };
/** A squash like a mushroom: a wide freckled cap on a pale, ribbed bulb. */
const BUTTER: Tones = [0xd89a3e, 0xffd873, 0xfff4bc], CREAM: Tones = [0xc9a2a4, 0xfbe6cf, 0xfffaf0], FRECKLE: Tones = [0xe0b070, 0xfff6dc, 0xffffff];
const button = (r: number, at: Three, turn: Three, tones = BUTTER) => put(join([soft(rings(20, 40, (t, a) => { const e = t * Math.PI, w = Math.sin(e) ** 0.8 * (0.94 + 0.06 * Math.abs(Math.sin(a * 4))); return V(Math.cos(a) * w * 0.62, -Math.cos(e) * 0.52 - 0.42, Math.sin(a) * w * 0.62); }, (t, a) => V(a, t, 0)), CREAM, c => times(c, 0.9 + 0.1 * Math.abs(Math.sin(c.l.x * 4)))),
  soft(rings(22, 48, (t, a) => { const e = t * Math.PI, w = Math.sin(e) ** 0.7 * (0.96 + 0.05 * Math.cos(a * 8)); return V(Math.cos(a) * w, -Math.cos(e) * (t < 0.5 ? 0.24 : 0.52) - 0.04, Math.sin(a) * w); }, (t, a) => V(a, t, 0)), tones, c => times(c, 0.93 + 0.07 * Math.cos(c.l.x * 8))),
  ...([[0.5, 0.5, 0.11], [1.6, 0.62, 0.08], [2.5, 0.42, 0.1], [3.6, 0.6, 0.09], [4.6, 0.45, 0.11], [5.6, 0.68, 0.07], [0.0, 0.8, 0.06], [1.0, 0.86, 0.07], [5.0, 0.84, 0.06]] as const).map(([a, k, q]) => ball([Math.sin(a) * k, 0.52 * Math.sqrt(1 - k * k) - 0.02, Math.cos(a) * k], [q, 0.04, q], FRECKLE, [k * 0.7 * Math.cos(a), 0, -k * 0.7 * Math.sin(a)], undefined, 8, 5)),
  stem([[0, 0.45, 0], [0.02, 0.66, 0], [0.13, 0.78, 0.03]], 0.1, 0.075, STALK, 5, 7)]), at, turn, r);
const HOLLOW_LEAVES = [TONES.teal, SAGE] as const, UNRIPE_SAGE: Tones = [0x3a7a78, 0x86c4a8, 0xd0eccc], UNRIPE_NUT: Tones = [0x3b7048, 0xa9c46a, 0xe0eaa0];
/** One big squash that leans in a wide, flat ring of leaves like an oak's, with a small one beside it. */
const acorns = (ripe: boolean): Shape => { const long = ripe ? 0.52 : 0.4; return { solid: join([...mound(), ...many(8, i => blade([0, 0.03 + (i % 2) * 0.03, 0], i * TAU / 8 + 0.38, 1.42 - (i % 2) * 0.12, long * (i % 2 ? 0.8 : 1), long * 0.46, i % 2 ? LIGHT : GREEN, { lobes: 3.2, belly: 0.55, tip: 0.7, rows: 14, sides: 6, bend: 0.25 })),
  ...(ripe ? [acorn(0.37, [0.02, 0.36, -0.04], [0.3, 0.4, -0.3]), acorn(0.18, [-0.31, 0.19, 0.2], [0.5, 0, 0.5]), curl([0.2, 0.06, 0.3], -0.5, 0.2)]
    : [acorn(0.19, [0, 0.2, 0], [0.3, 0.4, -0.25], UNRIPE_NUT), ...([[-0.22, 0.24, 0.16], [0.24, 0.2, 0.13], [0.05, 0.16, 0.3]] as const).flatMap((p, i) => [stem([[0, 0.03, 0], [p[0] * 0.6, p[1] * 0.8, p[2] * 0.6], p], 0.014, 0.01, STALK, 4, 5), blossom(p, 0.13, [0.55, i, 0], [0xe0a860, 0xfff0c8, 0xffffff])])])]) }; };
/** Three squashes that grew one on top of the other: how big each is, and how high. */
const STACK = [[0.33, 0.32, 0.05], [0.24, 0.67, -0.09], [0.16, 0.92, 0.08]] as const;
/** The vine that they grow on, like a pumpkin's: it winds over the soil around them and once up around the stack. `k` is how far it has grown. */
const VINE: readonly Three[] = [[-0.1, 0.02, -0.27], [-0.32, 0.09, -0.1], [-0.35, 0.04, 0.14], [-0.16, 0.1, 0.35], [0.13, 0.04, 0.37], [0.33, 0.1, 0.21], [0.36, 0.05, -0.04], [0.31, 0.3, -0.18], [0.02, 0.5, -0.28], [-0.23, 0.56, -0.06], [-0.13, 0.55, 0.23], [0.16, 0.62, 0.2], [0.2, 0.78, -0.04], [0.02, 0.92, -0.16]];
const buttons = (ripe: boolean): Shape => { const k = ripe ? 1 : 0.55, vine = VINE.map(([x, y, z], i) => (ripe ? [x, y, z] : [x * (i < 7 ? 0.85 : k), i < 7 ? y : y * k, z * (i < 7 ? 0.85 : k)]) as Three);
  /** A leaf on a short stalk of its own, and a tendril that rolls up beside it. */
  const leaf = (i: number, a: number, size: number, tones: Tones) => { const [x, y, z] = vine[i]!, up: Three = [x + Math.sin(a) * 0.05, y + 0.1, z + Math.cos(a) * 0.05]; return [stem([[x, y, z], [x, y + 0.06, z], up], 0.013, 0.01, STALK, 4, 5), blade(up, a, 0.95, size, size * 1.05, tones, { lobes: 2.2, belly: 0.5, tip: 0.8, rows: 12, sides: 8, bend: 0.4 })]; };
  return { solid: join([...mound(), stem(vine, 0.026, 0.013, STALK, 60, 7),
    ...STACK.map(([r, y, tilt], i) => button(r * k, [(i - 1) * 0.02 * k, y * k, 0], [0.12, i * 0.5, tilt], ripe ? BUTTER : UNRIPE_SAGE)),
    ...leaf(1, 2.9, 0.22, TONES.teal), ...leaf(2, -0.9, 0.16, SAGE), ...leaf(3, 0.6, 0.18, LIGHT), ...leaf(6, 2.6, 0.22, SAGE), ...leaf(5, 0.4, 0.15, LIGHT), ...leaf(8, 3.0, 0.2, TONES.teal), ...(ripe ? leaf(12, 1.7, 0.16, LIGHT) : []),
    ...([[2, -2.6, 0.17], [4, -0.9, 0.2], [5, 0.2, 0.17], [9, 2.7, 0.15], [13, 0.4, 0.17]] as const).map(([i, a, size]) => curl(vine[i]!, a, size)),
    ...(ripe ? [] : [blossom([0.03, 0.6, 0.03], 0.14, [0.5, 0, 0], GOLD), blossom([-0.3, 0.16, 0.22], 0.12, [0.5, -0.5, 0], GOLD), blossom([0.28, 0.16, 0.24], 0.1, [0.5, 0.5, 0], GOLD)])]) }; };
/** A feathery plume of small leaves. */
const plume = (at: Three, a: number, lean: number, long: number, tones: Tones) => put(join([stem([[0, 0, 0], [0, long * 0.5, 0.01], [0, long * 0.92, 0.04]], 0.01, 0.006, STALK, 4, 5),
  ...many(9, i => { const y = long * (0.3 + 0.078 * i), s = i === 8 ? 0 : i % 2 ? 1 : -1; return fine(put(soft(petal({ long: long * (0.34 - i * 0.022), wide: 0.05, thick: 0.01, lobes: 2, bend: 0.3, rows: 7, sides: 5 }), tones, veined), [0, Math.min(y, long * 0.9), 0.03], [0.1, 0, -s * 0.85]), 0.6); })]), at, [lean, a, 0]);
const ROOTS = [[0.0, 0.17, 1.4], [-0.24, -0.02, 1.05], [0.23, -0.1, 1.15]] as const;
const HONEY = new THREE.Color(0xffd98a);
/** One root, wound like a horn, with its thick end up. */
const horn = (at: Three, turn: number, size: number, tip = 0) => put(soft(rings(38, 16, (t, a) => { const y = -0.5 + t * 0.72, w = (t < 0.88 ? 0.03 + 0.075 * t / 0.88 : 0.105 * Math.sqrt(Math.max(0, 1 - ((t - 0.88) / 0.12) ** 2))) * (1 + 0.11 * Math.sin(a * 2 + t * 27)); return V(Math.cos(a) * w, y, Math.sin(a) * w); }, (t, a) => V(a, t, 0)), ORANGE, c => { const g = Math.sin(c.l.x * 2 + c.l.y * 27); times(c, 0.93 + 0.1 * g); toward(c, HONEY, 0.8 * Math.max(0, Math.min(1, (g - 0.55) * 5))); }), at, [0, turn, tip], size);
/** Roots that wind up out of the soil like a unicorn's horn, each under a tall spray of fern curls. */
const carrots = (up: number, tall: number, size = 1): Shape => ({ solid: join(ROOTS.map(([x, z, k]) => [x, z, k * size] as const).flatMap(([x, z, k], n) => [
  horn([x, up * k - 0.14 * k, z], n, k * 1.15, (n - 2) * 0.05), ball([x, 0, z], [0.15 * k, 0.035, 0.15 * k], EARTH),
  ...many(5, i => fiddle([x, up * k + 0.07 * k, z], i * TAU / 5 + n, 0.08 + 0.3 * rnd(i + n * 7), tall * k * (0.45 + 0.3 * rnd(i * 5 + n)), 0.05, i % 2 ? LIGHT : GREEN, 0.018)), ...many(4, i => plume([x, up * k + 0.07 * k, z], i * TAU / 4 + n + 0.5, 0.42, tall * k * 0.55, i % 2 ? LIGHT : GREEN))])) });
const RUST: Tones = [0x6d2f46, 0xb65a5e, 0xe5968a], BRONZE: Tones = [0x51365e, 0x9c6480, 0xd59aa0];
const BLUE: Tones = [0x25358a, 0x4a6ae0, 0xa8c2ff];
const bilberry = (r: number, at: Three, a: number) => put(join([soft(new THREE.SphereGeometry(1, 14, 10), BLUE), starMark([0, 0, 1.0], 0, 0, 0.62, [0x9ab8e8, 0xe4f0ff, 0xffffff]), starMark([0, 0, 1.03], 0, 0, 0.24, [0x1b2468, 0x2c3f9c, 0x4a62c8])]), at, [-0.42, a, 0], r);
/** Flat cushions of leaves, one above the other on a crooked stem, like a very old small tree: where, and how wide. */
const CUSHIONS = [[0.25, 0.32, 0.12, 0.22], [-0.25, 0.52, 0.08, 0.23], [0.08, 0.8, -0.06, 0.27]] as const;
const bilbush = (ripe: boolean): Shape => { const k = ripe ? 1 : 0.78; return { solid: join([...mound(), stem([[-0.05, 0, 0], [0.13, 0.2 * k, 0], [-0.08, 0.45 * k, 0], [0.07, 0.76 * k, -0.05]], 0.06, 0.028, RUST, 12, 8), ...CUSHIONS.flatMap(([x, y0, z, r], n) => { const y = y0 * k;
  return [...(n < 2 ? [stem([[n ? -0.05 : 0.1, y - 0.14, 0], [x * 0.6, y - 0.05, z * 0.6], [x, y, z]], 0.03, 0.016, RUST, 5)] : []),
    ...many(17, i => { const q = Math.sqrt((i + 0.4) / 17), a = i * 2.4 + n; return blade([x + Math.sin(a) * q * r * 0.7, y + (1 - q * q) * 0.07, z + Math.cos(a) * q * r * 0.7], a, 0.35 + q * 1.1, 0.15, 0.1, i % 5 === 0 ? BRONZE : (i + n) % 2 ? SAGE : TONES.teal, { bend: 0.25, tip: 1, rows: 5 }); }),
    ...many(ripe ? 4 + n % 2 : 5, i => { const a = (i - (ripe ? 1.5 : 2)) * 0.85 + n * 0.3, at = (q: number, h: number): Three => [x + Math.sin(a) * r * q, y + h, z + Math.cos(a) * r * q];
      return ripe ? bilberry(0.07 + 0.022 * rnd(n * 3 + i), at(0.95, i % 2 ? 0.03 : -0.05), a * 0.6) : fine(ball(at(0.95, 0.01), [0.035, 0.045, 0.035], [0xc05a86, 0xf2a6bf, 0xffd9e2]), 0.7); })]; })]) }; };
const HEATH: Tones = [0x8c2c52, 0xd8587c, 0xf59aa8], BLUSH: Tones = [0xd68aa6, 0xffdfe2, 0xffffff];
const heart = (at: Three, a: number, lean: number, size: number, tones: Tones) => blade(at, a, lean, size, size * 0.95, tones, { belly: 0.24, tip: 1.7, bend: 0.45, cup: 0.25, rows: 7 });
/** Thin stalks close together, as in a sheaf, whose long heads nod outward: where each ends. */
const BUCK = [[0.03, 1.36, 0.03], [0.17, 1.16, 0.09], [-0.18, 1.22, 0.08], [0.04, 0.96, 0.22], [0.13, 1.26, -0.16], [-0.13, 1.08, -0.17]] as const;
/** A golden seed with three sides. */
const kasha = (at: Three, a: number, size: number) => fine(put(soft(new THREE.OctahedronGeometry(1).toNonIndexed(), [0xb4702f, 0xffcf55, 0xfff0b0]), at, [0, a, 0.3], [size, size * 1.55, size]), 0.7);
const buckwheat = (ripe: boolean): Shape => { const k = ripe ? 1 : 0.72; return { solid: join([...mound(), ...BUCK.flatMap(([x, y0, z], n) => { const y = y0 * k, head = 0.36 * k, line: Three[] = [[x * 0.3, 0, z * 0.3], [x * 0.55, y * 0.45, z * 0.55], [x * 0.9, y - head, z * 0.9], [x * 1.3, y - 0.04, z * 1.3], [x * 1.85, y - 0.03, z * 1.85]];
  return [stem(line, 0.019, 0.009, HEATH, 9, 6), ...many(3, i => heart([x * (0.4 + 0.15 * i), y * (0.14 + 0.17 * i), z * (0.4 + 0.15 * i)], n * 1.3 + i * 2.3, 1.05, 0.2 - 0.025 * i, i % 2 ? SAGE : TONES.teal)),
    ...many(ripe ? 13 : 9, i => { const t = i / (ripe ? 12 : 8), a = i * 2.4 + n, r = (ripe ? 0.035 + 0.06 * Math.sin(Math.PI * (0.12 + t * 0.75)) : 0.035), s = 0.9 + 0.75 * t * t, p: Three = [x * s + Math.sin(a) * r, y - head * (1 - t) - 0.03, z * s + Math.cos(a) * r];
      return ripe && i % 3 === 2 ? kasha([p[0], p[1] + 0.01, p[2]], a, 0.034) : ripe ? blossom(p, 0.052, [0.4, a, 0], BLUSH, HEATH) : fine(ball(p, 0.03, HEATH), 0.7); })]; })]) }; };
const BEET: Tones = [0x6d1a4c, 0xc4387c, 0xf07fae], RIB = new THREE.Color(0xe0508c);
const beetLeaf = (at: Three, a: number, lean: number, long: number, tones: Tones) => put(join([stem([[0, 0, 0], [0, long * 0.45, 0]], 0.018, 0.013, BEET, 3, 6), blade([0, long * 0.36, 0], 0, 0.05, long * 0.72, long * 0.42, tones, { bend: 0.65, rows: 9, sides: 10, cup: 0.12 }, c => { veined(c); if (Math.abs(c.l.x) < 0.24) toward(c, RIB, 0.85); })]), at, [lean, a, 0]);
const BEETS = [[0.02, -0.03, 1.75], [-0.3, 0.17, 0.72], [0.31, 0.13, 0.8]] as const;
const CANDY = new THREE.Color(0xffa9c8);
const heartRoot = () => { const g = new THREE.SphereGeometry(1, 22, 16), p = g.getAttribute('position'); g.setAttribute('aLocal', p.clone());
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (y + 1) / 2; p.setXYZ(i, x * (0.3 + 0.82 * k ** 0.62), y * 0.92 + Math.abs(x) ** 0.75 * 0.62 * k - 0.24 * k, z * (0.3 + 0.42 * k ** 0.6)); }
  g.computeVertexNormals(); return soft(g, BEET, c => { if (Math.abs(((c.l.y + 1.1) * 3.4) % 1 - 0.5) < 0.13 && c.l.y < 0.55) toward(c, CANDY, 0.75); }); };
/** One big root and two small ones. The big one wears its leaves like a crown. */
const beets = (up: number, r: number, tall: number): Shape => ({ solid: join(BEETS.flatMap(([x, z, k], n) => [put(heartRoot(), [x, up * k, z], [-0.3, (n - 1) * 0.12, (n - 1) * 0.12], r * k), ball([x, 0, z], [r * k * 1.05, 0.03, r * k], EARTH),
  ...many(n ? 3 : 7, i => beetLeaf([x, up * k + r * k * 0.55, z - r * k * 0.1], i * TAU / (n ? 3 : 7) + n * 0.8 + 0.45, n ? 0.4 : 0.2 + 0.35 * (i % 2), tall * (n ? 0.5 : 1 - 0.22 * (i % 2)), i % 2 ? SAGE : TONES.teal))])) });
const ROSE: Tones = [0xa8406e, 0xf08cae, 0xffc8d6];
/** A round truffle whose skin folds round and round like a rose that is still half closed. */
const roseBall = () => { const deep = new THREE.Color(0x9c3a68), pale = new THREE.Color(0xffe9e2);
  const fold = (t: number, a: number) => { const f = (1 - t) * 4.2 + a / TAU + 0.13 * Math.sin(a * 3 + (1 - t) * 5); return f - Math.floor(f); };
  return put(soft(rings(44, 38, (t, a) => { const e = t * Math.PI, k = 0.86 + 0.2 * fold(t, a) ** 1.4 * Math.min(1, t * 3) * Math.min(1, (1 - t) * 9); return V(Math.sin(e) * Math.cos(a) * k, -Math.cos(e) * k * 0.92, Math.sin(e) * Math.sin(a) * k); }, (t, a) => V(a, t, 0)), ROSE, c => { const f = fold(c.l.y, c.l.x); toward(c, deep, 0.6 * Math.max(0, 1 - f * 3.2)); toward(c, pale, 0.85 * Math.max(0, (f - 0.72) / 0.28)); }), [0, 0.24, 0], [0.5, 0, -0.12], 0.27); };
const MOONY: Tones = [0x9a90c4, 0xe8ecf8, 0xffffff], CRATER = new THREE.Color(0xa7b4dc);
const PITS = [[0.35, 0.45, 0.8, 0.27], [-0.5, 0.25, 0.8, 0.2], [0.05, -0.1, 1, 0.17], [-0.2, 0.85, 0.45, 0.22], [0.75, 0.0, 0.6, 0.18], [0.5, 0.85, -0.1, 0.2], [-0.85, 0.5, 0.1, 0.24], [-0.65, -0.2, 0.7, 0.13]].map(([x, y, z, r]) => ({ way: V(x!, y!, z!).normalize(), r: r! }));
/** A round, pale truffle with craters, like a small full moon. */
const moonBall = () => put(soft(rings(28, 34, (t, a) => { const e = t * Math.PI, d = V(Math.sin(e) * Math.cos(a), -Math.cos(e), Math.sin(e) * Math.sin(a)); let k = 1 + 0.03 * Math.sin(d.x * 5 + 1) * Math.sin(d.y * 4 + d.z * 5); for (const { way, r } of PITS) { const f = d.distanceTo(way) / r; if (f < 1.25) k += f < 1 ? -0.085 * (1 - f * f) : 0.018; } return d.multiplyScalar(k); }), MOONY, c => { const d = c.p.clone().normalize(); for (const { way, r } of PITS) if (d.distanceTo(way) < r * 0.86) toward(c, CRATER, 0.75); }), [0, 0.24, 0], [0, 0, 0], 0.27);

// ---- mushrooms ----
const MOSS: Tones = [0x3f6f8c, 0x86c2c4, 0xcdeee0];
const moss = () => [...mound(), ...([[0.17, 0.12, 0.13], [-0.18, 0.08, 0.14], [0, -0.17, 0.13], [-0.05, 0.22, 0.11], [0.26, -0.08, 0.1], [-0.27, -0.1, 0.1]] as const).map(([x, z, r]) => ball([x, 0.03, z], [r, r * 0.62, r], MOSS, [0, 0, 0], undefined, 10, 7))];
/** On long stems, one cap above the other. */
const caps = (size: number) => (): Shape => { const { solid, glow } = glowcaps(TALL_CLUMP); return { solid: join([...moss(), put(solid, [0, 0.02, 0], [0, 0, 0], size)]), glow: put(glow, [0, 0.02, 0], [0, 0, 0], size) }; };
/** One big truffle in the middle of a rose that opens on the ground, wider and wider: three rings of petals, how many, how far out they lean and how long. Two buds are beside it. */
const FRILL: Tones = [0x9c3a68, 0xe886aa, 0xffd3dc], OUTER: Tones = [0xb8567c, 0xf6b4c6, 0xffeceb];
const PETALS = [[5, 0.5, 0.36, 0.34], [7, 0.95, 0.42, 0.33], [8, 1.35, 0.46, 0.32]] as const;
const rose = (at: Three, size: number, open: number, turn: number) => put(join([put(roseBall(), [0, 0.03, 0], [0.25, 0, 0], 0.88),
  ...PETALS.slice(0, open > 0.5 ? 3 : 2).flatMap(([n, lean, long, wide], row) => many(n, i => blade([0, 0.015, 0], (i + row * 0.5) * TAU / n, lean * (0.45 + 0.55 * open), long, wide, row === 2 ? OUTER : FRILL, { belly: 0.72, tip: 0.45, bend: 0.45 - 0.9 * open * (row / 2), cup: 0.3, rows: 7, sides: 8 })))]), at, [0, turn, 0], size);
const roses = (size: number, open: number) => (): Shape => ({ solid: join([...mound(), ...([[0.3, 0.12, 0.09], [-0.32, 0.02, 0.09], [0.06, -0.3, 0.1]] as const).map(([x, z, r]) => ball([x, 0.02, z], [r, r * 0.6, r], MOSS)),
  rose([0, 0.03, -0.04], size, open, 0.2), ...(open > 0.2 ? [rose([-0.27, 0.01, 0.27], size * 0.36, open * 0.4, 1), rose([0.31, 0.01, 0.24], size * 0.3, open * 0.3, 2)] : [])]) });
/** In a crescent that is open toward the front, biggest at the back and smaller toward both ends, like the moon through a month: how far around, and how big. */
const CRESCENT = [[Math.PI, 1], [2.0, 0.72], [-2.0, 0.72], [1.15, 0.5], [-1.15, 0.5], [0.55, 0.3], [-0.55, 0.3]] as const;
const moons = (size: number) => (): Shape => ({ solid: join([...mound(), ...([[0.03, 0.02, 0.13], [-0.13, 0.1, 0.1], [0.14, 0.1, 0.09]] as const).map(([x, z, r]) => ball([x, 0.04, z], [r, r * 0.55, r], MOSS, [0, 0, 0], undefined, 10, 7))]),
  glow: join(CRESCENT.map(([a, k]) => put(moonBall(), [Math.sin(a) * 0.32, -0.04 * k * size, Math.cos(a) * 0.26 + 0.02], [0, a * 0.4, 0], k * size))) });

type Grown = readonly [sprout: () => Shape, before: () => Shape, ripe: () => Shape];
const WOOLLY: Tones = [0x7f93a0, 0xb9cbc0, 0xe6f0dc], SNOWY: Tones = [0xb7b9d4, 0xf3f1f6, 0xffffff], SLATE: Tones = [0x5f5f80, 0x9a9cb8, 0xc9cde0];
const rocks = (k: number) => [ball([-0.17, 0.03, -0.08], [0.15 * k, 0.12 * k, 0.12 * k], SLATE, [0, 0.4, 0.1], undefined, 7, 5), ball([0.19, 0.02, -0.12], [0.1 * k, 0.08 * k, 0.09 * k], SLATE, [0, 1.4, 0], undefined, 7, 5)];
/** A white star with a yellow middle that looks up and to the front. */
const edelStar = (at: Three, size: number, a: number) => put(join([...many(7, i => fine(soft(put(petal({ long: 1, wide: 0.42, thick: 0.08, bend: 0.2, belly: 0.4, tip: 1.6, rows: 5, sides: 5 }).rotateX(1.35), [0, 0, 0], [0, i * TAU / 7, 0]), SNOWY, veined), 0.7)),
  ...many(6, i => fine(soft(put(petal({ long: 0.62, wide: 0.34, thick: 0.08, bend: 0.1, rows: 4, sides: 5 }).rotateX(1.15), [0, 0.05, 0], [0, (i + 0.5) * TAU / 6, 0]), SNOWY), 0.7)), ...many(6, i => { const b = i * TAU / 5, r = i === 5 ? 0 : 0.17; return fine(ball([Math.sin(b) * r, 0.16, Math.cos(b) * r], 0.11, GOLD, [0, 0, 0], undefined, 7, 5), 0.6); })]), at, [0.65, a, 0], size);
const EDEL = [[0, 0.62, 0.02, 0.23], [0.24, 0.44, 0.1, 0.19], [-0.24, 0.48, 0.08, 0.2], [0.08, 0.3, 0.27, 0.17], [-0.13, 0.27, 0.25, 0.15]] as const;
const stars = (ripe: boolean): Shape => ({ solid: join([...mound(), ...rocks(1), ...many(9, i => blade([0, 0.03, 0.03], i * TAU / 9, 1.0, 0.24, 0.06, i % 2 ? WOOLLY : SAGE)),
  ...EDEL.flatMap(([x, y, z, size], i) => { const h = ripe ? y : y * 0.68; return [stem([[x * 0.2, 0, z * 0.3], [x * 0.7, h * 0.55, z * 0.7], [x, h, z]], 0.016, 0.012, WOOLLY, 5), blade([x * 0.6, h * 0.45, z * 0.6], i * 2.4, 0.8, 0.12, 0.04, WOOLLY), ripe ? edelStar([x, h, z], size, i * 0.25 - 0.3) : ball([x, h + 0.02, z], [0.045, 0.06, 0.045], SNOWY)]; })]) });

export const FARM_PLANTS = {
  // A bare twig with a tuft on top.
  elderberry: [() => ({ solid: join([...mound(), stem([[0, 0, 0], [0.05, 0.16, 0], [-0.02, 0.34, 0]], 0.03, 0.018, TONES.bark), ...many(5, i => feather([-0.02, 0.33, 0], i * TAU / 5 + 0.4, 0.95, 0.25, i % 2 ? GREEN : LIGHT))]) }), () => elder(false), () => elder(true)],
  // A shoot that is still rolled up.
  lantern_gourd: [() => ({ solid: join([...mound(), fiddle([0, 0, 0], 0.8, 0.12, 0.36, 0.08, STALK, 0.026), blade([0, 0.1, 0], 2.2, 1.0, 0.2, 0.2, LIGHT, { lobes: 2.2, belly: 0.5, tip: 0.8, rows: 10 }), blade([0.01, 0.2, 0.01], -1.0, 0.95, 0.16, 0.16, GREEN, { lobes: 2.2, belly: 0.5, tip: 0.8, rows: 10 })]) }), () => lanterns(false), () => lanterns(true)],
  // Leaves flat on the ground.
  acorn_squash: [() => ({ solid: join([...mound(), ...many(4, i => blade([0, 0.05, 0], i * TAU / 4 + 0.75, 1.3, 0.28, 0.15, i % 2 ? LIGHT : GREEN, { lobes: 3.2, belly: 0.55, tip: 0.7, rows: 12, bend: 0.25 })), ball([0, 0.08, 0], [0.045, 0.055, 0.045], UNRIPE_NUT)]) }), () => acorns(false), () => acorns(true)],
  unicorn_carrot: [() => ({ solid: join([...mound(), ...many(5, i => plume([0, 0.04, 0], i * TAU / 5, 0.5, 0.24, LIGHT))]) }), () => carrots(0.18, 0.85, 0.56), () => carrots(0.32, 0.72)],
  // A crooked twig with two tufts.
  bilberry: [() => ({ solid: join([...mound(), stem([[-0.03, 0, 0], [0.06, 0.1, 0], [-0.03, 0.22, 0]], 0.026, 0.016, RUST), stem([[0.05, 0.09, 0], [0.13, 0.13, 0.03]], 0.018, 0.012, RUST, 3), ...many(6, i => blade([-0.03, 0.21, 0], i * TAU / 6, 1.1, 0.11, 0.075, i % 2 ? SAGE : TONES.teal)), ...many(5, i => blade([0.13, 0.13, 0.03], i * TAU / 5, 1.1, 0.09, 0.065, i % 2 ? BRONZE : SAGE))]) }), () => bilbush(false), () => bilbush(true)],
  // Three thin shoots.
  buckwheat: [() => ({ solid: join([...mound(), ...([[0.02, 0.42, 0], [-0.09, 0.3, 0.05], [0.1, 0.33, 0.04]] as const).flatMap(([x, y, z], n) => [stem([[x * 0.4, 0, z], [x, y * 0.5, z], [x * 1.1, y, z]], 0.015, 0.01, HEATH, 4), heart([x, y * 0.5, z], n * 2 + 0.6, 1.05, 0.13, SAGE), heart([x * 1.1, y - 0.02, z], n * 2 + 2.4, 0.7, 0.11, TONES.teal)])]) }), () => buckwheat(false), () => buckwheat(true)],
  // One round leaf like a parasol.
  button_squash: [() => ({ solid: join([...mound(), stem([[0, 0, 0], [0.03, 0.14, 0], [0, 0.27, 0]], 0.024, 0.017, STALK), ...many(3, i => blade([0, 0.26, 0], i * TAU / 3 + 0.8, 1.45, 0.19, 0.24, HOLLOW_LEAVES[i % 2]!, { belly: 0.55, tip: 0.6 })), blade([0, 0.1, 0], 2.0, 1.0, 0.13, 0.12, SAGE)]) }), () => buttons(false), () => buttons(true)],
  heartbeet: [() => ({ solid: join([...mound(), ...many(4, i => beetLeaf([0, 0.02, 0], i * TAU / 4 + 0.75, 0.42, 0.32 - 0.05 * (i % 2), i % 2 ? SAGE : TONES.teal))]) }), () => beets(0.03, 0.1, 0.42), () => beets(0.15, 0.175, 0.5)],
  glowcap: [caps(0.32), caps(0.64), caps(1)],
  rose_truffle: [roses(0.42, 0), roses(0.74, 0.4), roses(1.06, 1)],
  moon_truffle: [moons(0.2), moons(0.45), moons(0.7)],
  // White woolly stars on silver stalks, over a small gray rock.
  edelweiss: [() => ({ solid: join([...mound(), ...rocks(0.7), ...many(6, i => blade([0.02, 0.03, 0.05], i * TAU / 6, 0.8, 0.17, 0.05, i % 2 ? WOOLLY : SAGE))]) }), () => stars(false), () => stars(true)],
} satisfies Record<string, Grown>;

/** The clump of an elderberry, closer up. */
const elderClump = (): Shape => { const { u, y, top, spots } = umbel(0, 0.03, 1.46, 0.02, 0.23, 24), at = ([a, b, c]: Three): Three => [(a - top[0]) * 1.25, (b - y) * 1.6 + 0.42, (c - top[2]) * 1.25];
  const one = (p: Three, i: number, tones: Tones) => fine(ball(at(p), 0.062 + 0.01 * rnd(i + u), tones, [0, 0, 0], undefined, 12, 9), 0.8);
  return { solid: join([stem([[0.05, 0, 0], [0, 0.16, 0], [0, 0.3, 0]], 0.022, 0.018, TONES.bark), ...spots.filter((_, i) => i % 3 === 0).map(p => stem([[0, 0.27, 0], at(p)], 0.011, 0.009, WINE, 2, 5)), ...spots.flatMap((p, i) => (shineAt(i) ? [] : [one(p, i, PLUM)])), blade([0, 0.2, 0], 1.1, 1.1, 0.26, 0.15, GREEN)]),
    glow: join(spots.flatMap((p, i) => (shineAt(i) ? [one(p, i, MOONLIT)] : []))) }; };
/** What people pick, standing on the ground. */
export const FARM_FRUIT = {
  elderberry: elderClump,
  lantern_gourd: (): Shape => ({ solid: join([...many(5, i => blade([0, 0.52, 0], i * TAU / 5, 1.75, 0.22, 0.15, LIGHT, { bend: 0.3 })), stem([[0, 0.5, 0], [0.01, 0.6, 0], [0.09, 0.66, 0.02]], 0.028, 0.022, STALK)]), glow: lantern(0.25, [0, 0.525, 0], 0) }),
  acorn_squash: (): Shape => ({ solid: acorn(0.32, [0, 0.33, 0], [0.3, 0.3, -0.2]) }),
  unicorn_carrot: (): Shape => ({ solid: join([horn([0, 0.44, 0], 0.3, 1.1), ...many(4, i => fiddle([0, 0.66, 0], i * TAU / 4 + 0.4, 0.3, 0.13, 0.035, i % 2 ? LIGHT : GREEN, 0.014))]) }),
  bilberry: (): Shape => ({ solid: join([bilberry(0.17, [-0.14, 0.17, 0.05], -0.1), bilberry(0.15, [0.16, 0.15, 0.08], 0.2), bilberry(0.16, [0.02, 0.36, -0.02], 0.05), blade([0.03, 0.48, -0.03], 1.2, 1.0, 0.24, 0.15, SAGE), blade([0, 0.48, -0.03], -1.3, 0.9, 0.2, 0.13, TONES.teal)]) }),
  buckwheat: (): Shape => ({ solid: join([stem([[0, 0, 0], [0.01, 0.2, 0], [0, 0.36, 0]], 0.02, 0.014, HEATH), heart([0, 0.12, 0], 1.3, 0.95, 0.24, TONES.teal), heart([0, 0.16, 0], -1.4, 0.9, 0.2, SAGE),
    ...many(14, i => { const k = Math.sqrt((i + 0.4) / 14), a = i * 2.4, p: Three = [Math.sin(a) * 0.19 * k, 0.47 - k * k * 0.12, Math.cos(a) * 0.19 * k]; return i % 3 === 2 ? kasha([p[0], p[1] + 0.03, p[2]], a, 0.075) : blossom(p, 0.085, [0.5, a, 0], BLUSH, HEATH); })]) }),
  button_squash: (): Shape => ({ solid: button(0.36, [0, 0.34, 0], [0.22, 0, -0.06]) }),
  heartbeet: (): Shape => ({ solid: join([put(heartRoot(), [0, 0.27, 0], [-0.12, 0, 0], 0.27), ...many(3, i => beetLeaf([0, 0.42, 0], i * TAU / 3 + 1.1, 0.32, 0.36, i % 2 ? SAGE : TONES.teal))]) }),
  moon_truffle: () => ({ glow: put(moonBall(), [0, -0.02, 0], [0, 0, 0], 1.15) }),
};
