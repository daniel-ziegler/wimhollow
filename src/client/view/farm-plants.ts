// More crops for the farm, each with a small twist that real ones don't have. They grow in planters and in the wild, like those in crops.ts, which adds their seeds.
// FARM_PLANTS has their looks after the seed: the sprout, what it is before it is ripe, and ripe.
import * as THREE from 'three';
import type { Shape } from './features/plants';
import { glowcaps } from './gathered';
import { fine, join, put } from './shapes';
import { mark, petal, rings, soft, times, TONES, toward, tube, turned, veined, type Corner, type Three, type Tones } from './soft';

type G = THREE.BufferGeometry;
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
/** Two seed leaves, then a few more. */
const sprout = (tones: Tones, foot: Tones = STALK, leaves = 5, long = 0.24): Shape => ({ solid: join([...mound(), stem([[0, 0, 0], [0.012, 0.1, 0], [0, 0.2, 0]], 0.02, 0.014, foot),
  ...many(leaves, i => blade([0, i % 2 ? 0.19 : 0.1, 0], i * TAU / leaves + 0.35, i % 2 ? 0.55 : 1.05, long * (0.9 + 0.2 * rnd(i)), long * 0.6, tones))]) });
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
const UMBELS = [[0.03, 1.0, 0.1, 0.2], [0.3, 0.8, 0.16, 0.175], [-0.3, 0.85, 0.14, 0.18], [-0.1, 0.66, 0.36, 0.17], [0.16, 0.86, -0.24, 0.16]] as const;
const MOONLIT: Tones = [0x8fa6ff, 0xc9dcff, 0xffffff], YOUNG: Tones = [0x4a2f7a, 0x8a62b8, 0xc9a4e0];
/** Umbrellas of berries on stems that end in a curl. A few berries are pale, as if the moon shone on them. */
const shineAt = (i: number) => [1, 5, 17, 19, 21, 23].includes(i);
/** Each umbrella: where its stem ends, and its berries. */
const umbels = (ripe: boolean) => UMBELS.map(([x, y0, z, r0], u) => { const y = ripe ? y0 : y0 * 0.82, r = ripe ? r0 : r0 * 0.6, n = ripe ? 24 : 11;
  return { x, y, z, u, top: [x, y - 0.13 * (ripe ? 1 : 0.6), z] as Three, spots: many(n, i => { const k = Math.sqrt((i + 0.5) / n), a = i * 2.4 + u; return [x + Math.sin(a) * r * k, y - k * k * 0.075 - 0.02, z + Math.cos(a) * r * k] as Three; }) }; });
const elder = (ripe: boolean): Shape => { const berry = (p: Three, i: number, u: number, tones: Tones) => fine(ball(p, (ripe ? 0.044 : 0.03) + 0.008 * rnd(i + u), tones, [0, 0, 0], undefined, 8, 6), 0.7), all = umbels(ripe);
  return { solid: join([...all.flatMap(({ x, y, z, u, top, spots }) => [stem([[x * 0.12, 0, z * 0.12], [x * 0.35, y * 0.45, z * 0.35], top], 0.026, 0.014, TONES.bark, 7), ...spots.filter((_, i) => i % 4 === 3).map(p => stem([top, p], 0.008, 0.006, WINE, 2, 4)), ...spots.flatMap((p, i) => ripe && shineAt(i) ? [] : [berry(p, i, u, ripe ? PLUM : YOUNG)])]),
      ...many(9, i => feather([0, 0.18 + (i % 3) * 0.17, 0], i * 2.4 + 0.5, 1.15 - (i % 3) * 0.16, 0.42 - (i % 3) * 0.03, i % 2 ? GREEN : LIGHT)),
      ...[1.1, -1.2, 0.1].map((a, i) => fiddle([0, 0.3 + i * 0.1, 0], a, 0.9, 0.3, 0.05, WINE))]),
    ...(ripe && { glow: join(all.flatMap(({ u, spots }) => spots.flatMap((p, i) => (shineAt(i) ? [berry([p[0], p[1] + 0.012, p[2]], i, u, MOONLIT)] : [])))) }) }; };
/** Where the pale berries of a ripe one are, for the soft shine around them at night. */
export const MOON_BERRIES: readonly Three[] = umbels(true).flatMap(({ spots }) => spots.filter((_, i) => shineAt(i)));
/** Where each stalk of grain starts, which way it leans, and how tall it is. */
const stalks = (n: number, tall: number, spread = 0.27, seed = 0) => many(n, i => { const k = Math.sqrt((i + 0.4) / n), a = i * 2.4 + seed, h = tall * (0.86 + 0.2 * rnd(i + seed)) * (1.06 - 0.16 * k), x = Math.sin(a) * k * spread, z = Math.cos(a) * k * spread; return { x, z, a, h, tx: x * 1.75, tz: z * 1.75 }; });
const grass = (n: number, tall: number, tones: Tones, spread = 0.2) => many(n, i => { const a = i * 2.4, k = Math.sqrt((i + 0.5) / n); return blade([Math.sin(a) * k * spread, 0, Math.cos(a) * k * spread], a, 0.12 + 0.35 * k, tall * (0.8 + 0.35 * rnd(i)), 0.05, tones, { bend: 0.7, belly: 0.25, cup: 0.3 }); });
const kernel = (at: Three, size: Three, tones: Tones, turn: Three) => fine(ball(at, size, tones, turn, c => { if (c.p.y > 0.55) times(c, 1.08); }, 6, 4), 0.65);
const hair = (at: Three, turn: Three, long: number, tones: Tones) => fine(put(soft(new THREE.CylinderGeometry(0.0015, 0.0055, 1, 4, 1).translate(0, 0.5, 0), tones), at, turn, [1, long, 1]), 0.4);
const OAT: Tones = [0xb98238, 0xf3cd6c, 0xfff0b4], STRAWY: Tones = [0xa07a3c, 0xdcb868, 0xf3dc98], BARLEY: Tones = [0xa85a28, 0xe89a34, 0xffd070];
/** Little bells that hang from fine branches. */
const bell = (size: number, tones: Tones) => join([fine(soft(turned([[0, 0], [0.32, -0.06], [0.44, -0.35], [0.5, -0.72], [0.74, -1], [0.6, -1.02], [0, -0.9]], 8, 8), tones, c => { if (c.p.y < -0.84) times(c, 1.08); }).scale(size, size, size), 0.75), ball([0, -1.04 * size, 0], 0.2 * size, [0x8a4a2c, 0xd08a3c, 0xf2c46a], [0, 0, 0], undefined, 5, 4)]);
const oatHead = (tones: Tones, size = 1) => join(many(7, i => { const y = i * 0.05, a = i * 2.4, long = (0.15 - i * 0.013) * size, x = Math.sin(a) * long, z = Math.cos(a) * long, end: Three = [x, y + 0.03, z];
  return [stem([[0, y, 0], [x * 0.6, y + 0.075, z * 0.6], end], 0.0065, 0.005, STRAWY, 4, 4), put(bell(0.092 * size, tones), end, [0.12, a, 0])]; }).flat());
/** An ear of barley that rolls over like a shepherd's crook, with its whiskers on the outside. */
const crook = (rows: number, step: number, fat: number, beard: number, tones: Tones, hairs: Tones) => { let x = 0, y = 0; const parts: G[] = [];
  for (let i = 0; i < rows; i++) { const b = (i / rows) ** 1.25 * 4.1, k = fat * (1.12 - 0.5 * i / rows), ux = Math.cos(b), uy = -Math.sin(b); x += Math.sin(b) * step; y += Math.cos(b) * step;
    for (const s of [-1, 1]) { parts.push(kernel([x + ux * s * k * 0.95, y + uy * s * k * 0.95, 0], [k, step * 1.05, k], tones, [0, 0, -b - s * 0.4]), kernel([x, y, s * k * 0.8], [k, step * 1.05, k], tones, [0, 0, -b])); }
    parts.push(hair([x - ux * k * 1.3, y - uy * k * 1.3, 0], [0.2 * Math.sin(i * 2), 0, -b + 0.75], beard * (1 - 0.4 * i / rows), hairs)); }
  return put(join(parts), [0, 0, 0], [0, -Math.PI / 2, 0]); };
/** An ear of two strands that wind around each other. */
const braid = (rows: number, step: number, fat: number, tones: Tones, hairs: Tones) => join([...many(rows, i => [0, Math.PI].map(o => { const a = i * 0.62 + o, k = fat * (0.75 + 0.45 * Math.sin(Math.PI * Math.min(1, i / rows * 0.85 + 0.12)));
  return kernel([Math.cos(a) * k * 0.95, i * step, Math.sin(a) * k * 0.95], [k, step * 1.25, k], o ? tones : hairs, [0, -a, 0.35]); })).flat(), ...many(5, i => hair([0, rows * step - 0.02, 0], [0.32, i * TAU / 5, 0], 0.12, hairs))]);
const grain = (n: number, tall: number, head: (i: number) => G, straw: Tones, nod: number, leaf: Tones, leaves = 7, seed = 0): Shape => ({ solid: join([...stalks(n, tall, 0.27, seed).flatMap(({ x, z, a, h, tx, tz }, i) =>
  [stem([[x, 0, z], [(x + tx) / 2, h * 0.55, (z + tz) / 2], [tx, h, tz]], 0.012, 0.009, straw, 5, 5), put(head(i), [tx, h - 0.01, tz], [nod * (0.6 + 0.8 * rnd(i * 3)), a, 0])]), ...grass(leaves, tall * 0.55, leaf, 0.24)]) });
const tuft = (tones: Tones): Shape => ({ solid: join([...mound(), ...grass(9, 0.3, tones, 0.12)]) });
const ORANGE: Tones = [0xb84a2c, 0xf58531, 0xffb45c];
const vine = (a: number, far: number, high: number, size: number, tones: Tones) => { const x = Math.sin(a) * far, z = Math.cos(a) * far; return [stem([[0, 0, 0], [x * 0.6, high * 0.9, z * 0.6], [x, high, z]], 0.018, 0.013, STALK, 5, 5), blade([x - Math.sin(a) * 0.04, high, z - Math.cos(a) * 0.04], a, 1.2, size, size * 1.05, tones, { lobes: 2.2, belly: 0.5, tip: 0.8, rows: 12, sides: 8, bend: 0.4 })]; };
const curl = (at: Three, a: number, size: number) => put(stem(many(14, i => { const k = i / 13, r = 0.5 * (1 - k * 0.75); return [k * 0.9 + Math.cos(i * 0.9) * r * 0.5, k * 0.5 + Math.sin(i * 0.9) * r * 0.5, 0] as Three; }), 0.045, 0.03, STALK, 28, 5), at, [0, a, 0], size);
const vines = (flowers: Tones, at: readonly Three[], leaves: readonly [Tones, Tones] = [LIGHT, GREEN]) => [...[2.4, 3.3, 4.3, 5.2, 1.35].flatMap((a, i) => vine(a, 0.32, 0.3 + 0.09 * (i % 2), 0.32, leaves[i % 2]!)), ...at.map((p, i) => blossom(p, 0.15, [0.55, i - 0.6, 0], flowers, GOLD)), curl([0.3, 0.1, 0.25], 0.2, 0.24)];
const THREE_BLOOMS: readonly Three[] = [[-0.2, 0.28, 0.2], [0.3, 0.32, -0.05], [-0.02, 0.38, -0.12]];
/** A gourd like a paper lantern, hanging from an arch of vine. It shines. */
const lantern = (r: number, at: Three, lean: number) => { const rose = new THREE.Color(0xff7f6a); return put(soft(rings(18, 48, (t, a) => { const e = t * Math.PI, rib = 0.9 + 0.1 * Math.abs(Math.sin(a * 4)) ** 0.6, w = Math.sin(e) ** 0.8 * rib * (0.52 + 0.5 * Math.min(1, Math.max(0, (1 - t) * 1.7)) ** 1.2); return V(Math.cos(a) * w, -2.1 + t * 2.1, Math.sin(a) * w); }, (t, a) => V(a, t, 0)), [0xf0803a, 0xffc451, 0xfff0a8], c => { times(c, 0.86 + 0.14 * Math.abs(Math.sin(c.l.x * 4)) ** 0.5); toward(c, rose, 0.8 * Math.max(0, (c.l.y - 0.42) / 0.58)); }), at, [0.05, 0, lean], r); };
const HOOKS = [[[-0.12, 0, -0.05], [-0.3, 0.6, -0.1], [-0.2, 1.12, -0.02], [0.08, 1.2, 0.08], [0.16, 1.02, 0.12]], [[-0.05, 0, 0], [-0.3, 0.3, 0.12], [-0.38, 0.6, 0.2], [-0.33, 0.7, 0.27], [-0.3, 0.6, 0.3]]] as Three[][];
const lanterns = (ripe: boolean): Shape => { const hang = [[HOOKS[0]!.at(-1)!, ripe ? 0.29 : 0.12, 0.04], [HOOKS[1]!.at(-1)!, ripe ? 0.155 : 0.075, -0.06]] as const;
  return { solid: join([...HOOKS.map((h, i) => stem(h, i ? 0.022 : 0.036, i ? 0.016 : 0.024, STALK, 16, 8)), ...hang.flatMap(([p, r]) => many(5, i => blade([p[0], p[1] + 0.02, p[2]], i * TAU / 5, 1.75, r * 0.9, r * 0.6, LIGHT, { bend: 0.3 }))),
      ...[[-0.27, 0.45, 2.6], [-0.27, 0.82, 3.9], [-0.05, 1.2, 4.6], [-0.2, 0.22, 1.9]].map(([x, y, a], i) => blade([x!, y!, -0.06], a!, 1.05, 0.26, 0.25, i % 2 ? GREEN : LIGHT, { lobes: 2.2, belly: 0.5, tip: 0.8, rows: 12, sides: 8 })), curl([-0.02, 1.2, 0.08], 0.2, 0.2), ...(ripe ? [] : [blossom([0.2, 0.2, 0.2], 0.13, [0.5, 0, 0], [0x8b78d8, 0xc9b8f6, 0xf4ecff])]), ...(ripe ? [] : [stem([[0.02, 0, 0], [0.16, 0.1, 0.12], [0.2, 0.2, 0.2]], 0.014, 0.011, STALK)])]),
    glow: join(hang.map(([p, r, lean]) => lantern(r, p, lean)))}; };
/** A squash like a big acorn, with a scaly cap. */
const NUT: Tones = [0xb5652c, 0xf0ac54, 0xffe0a0], CAP: Tones = [0x5e3a34, 0x9a6448, 0xc89468];
const acorn = (r: number, at: Three, turn: Three, tones = NUT) => put(join([soft(rings(24, 48, (t, a) => { const e = t * Math.PI, w = Math.sin(e) ** 0.82 * (0.8 + 0.2 * t) * (0.95 + 0.05 * Math.abs(Math.sin(a * 5)) ** 0.6); return V(Math.cos(a) * w * 0.78, -Math.cos(e) * 0.95 - 0.14 * Math.max(0, 1 - t * 9), Math.sin(a) * w * 0.78); }, (t, a) => V(a, t, 0)), tones, c => times(c, 0.88 + 0.13 * Math.abs(Math.sin(c.l.x * 5)) ** 0.6)),
  ...many(4, row => many(13 - row * 3, i => { const a = (i + row % 2 / 2) * TAU / (13 - row * 3), e = 1.22 - row * 0.32; return fine(ball([Math.sin(a) * Math.sin(e) * 0.8, 0.12 + Math.cos(e) * 0.86, Math.cos(a) * Math.sin(e) * 0.8], [0.22, 0.09, 0.2], CAP, [e, a, 0], undefined, 7, 5), 0.6); })).flat(), ball([0, 0.36, 0], [0.76, 0.56, 0.76], CAP, [0, 0, 0], undefined, 16, 8),
  stem([[0, 0.85, 0], [0.03, 1.1, 0], [0.16, 1.24, 0.03]], 0.11, 0.08, CAP, 5, 7)]), at, turn, r);
/** A squash like a mushroom: a wide freckled cap on a pale, ribbed bulb. */
const BUTTER: Tones = [0xd89a3e, 0xffd873, 0xfff4bc], CREAM: Tones = [0xc9a2a4, 0xfbe6cf, 0xfffaf0], FRECKLE: Tones = [0xe0b070, 0xfff6dc, 0xffffff];
const button = (r: number, at: Three, turn: Three, tones = BUTTER) => put(join([soft(rings(20, 40, (t, a) => { const e = t * Math.PI, w = Math.sin(e) ** 0.8 * (0.94 + 0.06 * Math.abs(Math.sin(a * 4))); return V(Math.cos(a) * w * 0.62, -Math.cos(e) * 0.52 - 0.42, Math.sin(a) * w * 0.62); }, (t, a) => V(a, t, 0)), CREAM, c => times(c, 0.9 + 0.1 * Math.abs(Math.sin(c.l.x * 4)))),
  soft(rings(22, 48, (t, a) => { const e = t * Math.PI, w = Math.sin(e) ** 0.7 * (0.96 + 0.05 * Math.cos(a * 8)); return V(Math.cos(a) * w, -Math.cos(e) * (t < 0.5 ? 0.24 : 0.52) - 0.04, Math.sin(a) * w); }, (t, a) => V(a, t, 0)), tones, c => times(c, 0.93 + 0.07 * Math.cos(c.l.x * 8))),
  ...([[0.5, 0.5, 0.11], [1.6, 0.62, 0.08], [2.5, 0.42, 0.1], [3.6, 0.6, 0.09], [4.6, 0.45, 0.11], [5.6, 0.68, 0.07], [0.0, 0.8, 0.06], [1.0, 0.86, 0.07], [5.0, 0.84, 0.06]] as const).map(([a, k, q]) => ball([Math.sin(a) * k, 0.52 * Math.sqrt(1 - k * k) - 0.02, Math.cos(a) * k], [q, 0.04, q], FRECKLE, [k * 0.7 * Math.cos(a), 0, -k * 0.7 * Math.sin(a)], undefined, 8, 5)),
  stem([[0, 0.45, 0], [0.02, 0.66, 0], [0.13, 0.78, 0.03]], 0.1, 0.075, STALK, 5, 7)]), at, turn, r);
/** A gourd with a curled neck, in the colors of dusk. The stars on it shine. */
const GOURD: Tones = [0x9a5a9c, 0xf0a08c, 0xffdcae], EVENING = new THREE.Color(0x7a6cd0);
const NECK: readonly Three[] = [[0, 0, 0], [0, 0.35, 0], [0, 0.75, 0], [0.02, 1.15, 0], [0.09, 1.5, 0], [0.25, 1.74, 0], [0.45, 1.72, 0], [0.5, 1.53, 0]];
const NECK_WIDE = (t: number) => t < 0.42 ? 0.6 * Math.sin(Math.PI * Math.min(1, (t + 0.04) / 0.62)) ** 0.75 : 0.13 + 0.44 * Math.max(0, (0.72 - t) / 0.3) ** 1.6;
const duskGourd = (r: number, at: Three, turn: Three, tones = GOURD) => put(join([soft(tube(NECK, NECK_WIDE, 44, 26), tones, c => toward(c, EVENING, 0.9 * Math.max(0, Math.min(1, (c.p.y - 0.62) / 0.85)))), stem([[0.5, 1.6, 0], [0.5, 1.42, 0], [0.56, 1.3, 0.02]], 0.1, 0.07, STALK, 4, 7)]), at, turn, r);
/** How far the skin is from the middle, seen the way `a` at height `y`. */
const gourdWide = (a: number, y: number) => { const p = duskGourd(1, [0, 0, 0], [0, 0, 0]).getAttribute('position'); let best = 9, wide = 0;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), far = Math.abs(p.getY(i) - y) + 0.6 * Math.abs(Math.atan2(Math.sin(Math.atan2(x, z) - a), Math.cos(Math.atan2(x, z) - a))); if (far < best) { best = far; wide = Math.hypot(x, z); } }
  return wide; };
const duskStars = (r: number, at: Three, turn: Three) => put(join(([[0.25, 0.42, 0.13], [-0.55, 0.62, 0.1], [0.95, 0.78, 0.09], [-0.15, 0.9, 0.08], [-1.1, 0.35, 0.09], [0.6, 0.18, 0.08], [1.5, 0.45, 0.1]] as const).map(([a, y, q]) => { const w = gourdWide(a, y) + 0.012; return starMark([Math.sin(a) * w, y, Math.cos(a) * w], a, y > 0.55 ? 0.42 : y > 0.3 ? 0.05 : -0.35, q, [0xffe9a0, 0xfff6d0, 0xffffff]); })), at, turn, r);
const HOLLOW_LEAVES = [TONES.teal, SAGE] as const, UNRIPE_SAGE: Tones = [0x3a7a78, 0x86c4a8, 0xd0eccc], UNRIPE_NUT: Tones = [0x3b7048, 0xa9c46a, 0xe0eaa0];
type Placed = readonly [number, Three, Three];
const patch = (make: (r: number, at: Three, turn: Three, tones?: Tones) => G, flowers: Tones, green: Tones, all: readonly Placed[], leaves?: readonly [Tones, Tones], shine?: (r: number, at: Three, turn: Three) => G) => (ripe: boolean): Shape => ({ solid: join([...vines(flowers, ripe ? [] : THREE_BLOOMS, leaves), ...(ripe ? all.map(p => make(...p)) : [make(all[0]![0] * 0.5, [0.12, all[0]![1][1] * 0.5, 0.24], all[0]![2], green)])]), ...(ripe && shine && { glow: join(all.map(p => shine(...p))) }) });
const acorns = patch(acorn, [0xe0a860, 0xfff0c8, 0xffffff], UNRIPE_NUT, [[0.27, [0.05, 0.27, 0.06], [0.1, 0.4, -0.18]], [0.18, [-0.29, 0.17, 0.2], [0.35, 0, 0.4]], [0.15, [0.3, 0.14, 0.3], [0.5, 0.3, -0.5]]]);
const buttons = patch(button, [0xd98a2c, 0xffd873, 0xfff4bc], UNRIPE_SAGE, [[0.32, [0.03, 0.3, 0.0], [0.12, 0, -0.08]], [0.2, [-0.27, 0.19, 0.27], [0.25, 0, 0.22]], [0.16, [0.28, 0.15, 0.3], [0.25, 0.6, -0.24]]], HOLLOW_LEAVES);
const dusks = patch(duskGourd, [0xb884d8, 0xe8d0ff, 0xffffff], UNRIPE_SAGE, [[0.42, [0.0, 0.03, -0.02], [0, 0.15, -0.05]], [0.26, [-0.29, 0.02, 0.25], [0.05, 2.7, 0.1]]], HOLLOW_LEAVES, duskStars);
/** A feathery plume of small leaves. */
const plume = (at: Three, a: number, lean: number, long: number, tones: Tones) => put(join([stem([[0, 0, 0], [0, long * 0.5, 0.01], [0, long * 0.92, 0.04]], 0.01, 0.006, STALK, 4, 5),
  ...many(9, i => { const y = long * (0.3 + 0.078 * i), s = i === 8 ? 0 : i % 2 ? 1 : -1; return fine(put(soft(petal({ long: long * (0.34 - i * 0.022), wide: 0.05, thick: 0.01, lobes: 2, bend: 0.3, rows: 7, sides: 5 }), tones, veined), [0, Math.min(y, long * 0.9), 0.03], [0.1, 0, -s * 0.85]), 0.6); })]), at, [lean, a, 0]);
const ROOTS = [[0.02, 0.23, 1], [-0.22, 0.13, 0.92], [0.24, 0.05, 0.95], [-0.1, -0.16, 0.9], [0.14, -0.22, 0.85]] as const;
const HONEY = new THREE.Color(0xffd98a);
/** One root, wound like a horn, with its thick end up. */
const horn = (at: Three, turn: number, size: number, tip = 0) => put(soft(rings(38, 16, (t, a) => { const y = -0.5 + t * 0.72, w = (t < 0.88 ? 0.03 + 0.075 * t / 0.88 : 0.105 * Math.sqrt(Math.max(0, 1 - ((t - 0.88) / 0.12) ** 2))) * (1 + 0.11 * Math.sin(a * 2 + t * 27)); return V(Math.cos(a) * w, y, Math.sin(a) * w); }, (t, a) => V(a, t, 0)), ORANGE, c => { const g = Math.sin(c.l.x * 2 + c.l.y * 27); times(c, 0.93 + 0.1 * g); toward(c, HONEY, 0.8 * Math.max(0, Math.min(1, (g - 0.55) * 5))); }), at, [0, turn, tip], size);
/** Roots that wind up out of the soil like a unicorn's horn, each with curled fern tops. */
const carrots = (up: number): Shape => ({ solid: join(ROOTS.flatMap(([x, z, k], n) => [
  horn([x, up - 0.14, z], n, k * 1.15, (n - 2) * 0.05),
  ball([x, 0, z], [0.14, 0.035, 0.14], EARTH), ...many(up > 0.1 ? 4 : 3, i => fiddle([x, up + 0.07, z], i * TAU / 4 + n, 0.12 + 0.25 * rnd(i + n * 7), 0.17 + 0.12 * rnd(i * 5 + n), 0.045, i % 2 ? LIGHT : GREEN, 0.015)), ...many(3, i => plume([x, up + 0.07, z], i * TAU / 3 + n + 0.5, 0.5, 0.2, GREEN))])) });
const RUST: Tones = [0x6d2f46, 0xb65a5e, 0xe5968a], BRONZE: Tones = [0x51365e, 0x9c6480, 0xd59aa0];
const BLUE: Tones = [0x25358a, 0x4a6ae0, 0xa8c2ff];
const bilberry = (r: number, at: Three, a: number) => put(join([soft(new THREE.SphereGeometry(1, 14, 10), BLUE), starMark([0, 0, 1.0], 0, 0, 0.62, [0x9ab8e8, 0xe4f0ff, 0xffffff]), starMark([0, 0, 1.03], 0, 0, 0.24, [0x1b2468, 0x2c3f9c, 0x4a62c8])]), at, [-0.42, a, 0], r);
const twigs = many(10, i => { const a = i * 2.4 + 0.4, k = Math.sqrt((i + 0.6) / 10); return { a, x: Math.sin(a) * k * 0.4, z: Math.cos(a) * k * 0.4, y: 0.62 - k * 0.3 + 0.05 * rnd(i) }; });
const bilbush = (ripe: boolean): Shape => ({ solid: join(twigs.flatMap(({ a, x, y, z }, n) => [stem([[x * 0.15, 0, z * 0.15], [x * 0.7, y * 0.6, z * 0.7], [x, y, z]], 0.017, 0.009, RUST, 5, 5),
  ...many(7, i => { const t = 0.42 + 0.095 * i; return blade([x * (0.2 + 0.8 * t), y * t, z * (0.2 + 0.8 * t)], a + i * 2.4, i === 6 ? 0.2 : 0.95, 0.15, 0.095, i > 4 ? BRONZE : n % 2 ? SAGE : TONES.teal, { bend: 0.25, tip: 1 }); }),
  ...(ripe ? many(n % 2 ? 1 : 2, i => { const b = a + (i - 0.5) * 1.1 , f = 0.075; return bilberry(0.074 + 0.012 * rnd(n + i), [x * 1.04 + Math.sin(b) * f, y * (0.8 + 0.12 * i), z * 1.04 + Math.cos(b) * f], b * 0.5); })
    : many(2, i => fine(ball([x + Math.sin(a + i * 1.6) * 0.07, y * (0.78 + i * 0.12), z + Math.cos(a + i * 1.6) * 0.07], [0.035, 0.045, 0.035], [0xc05a86, 0xf2a6bf, 0xffd9e2]), 0.7)))])) });
const HEATH: Tones = [0x8c2c52, 0xd8587c, 0xf59aa8], BLUSH: Tones = [0xd68aa6, 0xffdfe2, 0xffffff];
const heart = (at: Three, a: number, lean: number, size: number, tones: Tones) => blade(at, a, lean, size, size * 0.95, tones, { belly: 0.24, tip: 1.7, bend: 0.45, cup: 0.25, rows: 7 });
const BUCK = [[0, 0.78, 0.06], [0.25, 0.64, 0.1], [-0.25, 0.68, 0.12], [0.1, 0.54, 0.28], [-0.14, 0.5, 0.32], [0.2, 0.68, -0.2], [-0.2, 0.72, -0.18]] as const;
/** A golden seed with three sides. */
const kasha = (at: Three, a: number, size: number) => fine(put(soft(new THREE.OctahedronGeometry(1).toNonIndexed(), [0xb4702f, 0xffcf55, 0xfff0b0]), at, [0, a, 0.3], [size, size * 1.55, size]), 0.7);
const buckwheat = (ripe: boolean): Shape => ({ solid: join(BUCK.flatMap(([x, y, z], n) => [stem([[x * 0.25, 0, z * 0.25], [x * 0.55 + 0.02, y * 0.5, z * 0.55], [x, y - 0.06, z]], 0.02, 0.012, HEATH, 6, 6),
  ...many(3, i => heart([x * (0.45 + 0.17 * i), y * (0.3 + 0.2 * i), z * (0.45 + 0.17 * i)], n * 1.3 + i * 2.3, 1.05, 0.2 - 0.02 * i, i % 2 ? SAGE : TONES.teal)),
  ...many(ripe ? 13 : 5, i => { const k = Math.sqrt((i + 0.4) / 13), a = i * 2.4 + n, r = 0.125 * k, p: Three = [x + Math.sin(a) * r, y - k * k * 0.05 + 0.02 * rnd(i), z + Math.cos(a) * r];
    return ripe && i % 3 === 2 ? kasha([p[0], p[1] + 0.02, p[2]], a, 0.036) : ripe ? blossom(p, 0.05, [0.4, a, 0], BLUSH, HEATH) : fine(ball(p, 0.032, HEATH), 0.7); })])) });
const RYE: Tones = [0x5c2a66, 0xb35cb8, 0xf0bdee];
const BEET: Tones = [0x6d1a4c, 0xc4387c, 0xf07fae], RIB = new THREE.Color(0xe0508c);
const beetLeaf = (at: Three, a: number, lean: number, long: number, tones: Tones) => put(join([stem([[0, 0, 0], [0, long * 0.45, 0]], 0.018, 0.013, BEET, 3, 6), blade([0, long * 0.36, 0], 0, 0.05, long * 0.72, long * 0.42, tones, { bend: 0.65, rows: 9, sides: 10, cup: 0.12 }, c => { veined(c); if (Math.abs(c.l.x) < 0.24) toward(c, RIB, 0.85); })]), at, [lean, a, 0]);
const BEETS = [[0.02, 0.2, 1.05], [-0.23, 0.0, 0.92], [0.24, -0.06, 0.95], [0, -0.23, 0.85]] as const;
const CANDY = new THREE.Color(0xffa9c8);
const heartRoot = () => { const g = new THREE.SphereGeometry(1, 22, 16), p = g.getAttribute('position'); g.setAttribute('aLocal', p.clone());
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (y + 1) / 2; p.setXYZ(i, x * (0.3 + 0.82 * k ** 0.62), y * 0.92 + Math.abs(x) ** 0.75 * 0.62 * k - 0.24 * k, z * (0.3 + 0.42 * k ** 0.6)); }
  g.computeVertexNormals(); return soft(g, BEET, c => { if (Math.abs(((c.l.y + 1.1) * 3.4) % 1 - 0.5) < 0.13 && c.l.y < 0.55) toward(c, CANDY, 0.75); }); };
const beets = (up: number, r: number): Shape => ({ solid: join(BEETS.flatMap(([x, z, k], n) => [put(heartRoot(), [x, up, z], [-0.35, (n - 1.5) * 0.12, (n - 1.5) * 0.1], r * k), ball([x, 0, z], [r * 1.1, 0.03, r], EARTH),
  ...many(3, i => { const a = n === 0 ? 2.2 + i * 0.95 : i * TAU / 3 + n * 0.8; return put(join([stem([[0, 0, 0], [0, 0.2 * k, 0]], 0.018, 0.013, BEET, 3, 6), fine(put(soft(petal({ long: 0.24 * k, wide: 0.23 * k, thick: 0.012, belly: 0.24, tip: 1.7, bend: 0.4, cup: 0.15, rows: 9, sides: 10 }), i % 2 ? SAGE : TONES.teal, c => { veined(c); if (Math.abs(c.l.x) < 0.24) toward(c, RIB, 0.85); }), [0, 0.19 * k, 0]), 0.8)]), [x, up + r * k * 0.5, z], [0.2 + 0.32 * rnd(i + n * 5), a, 0]); })])) });
const ROSE: Tones = [0xa8406e, 0xf08cae, 0xffc8d6];
/** A round truffle whose skin folds round and round like a rose that is still half closed. */
const roseBall = () => { const deep = new THREE.Color(0x9c3a68), pale = new THREE.Color(0xffe9e2);
  const fold = (t: number, a: number) => { const f = (1 - t) * 4.2 + a / TAU + 0.13 * Math.sin(a * 3 + (1 - t) * 5); return f - Math.floor(f); };
  return put(soft(rings(44, 38, (t, a) => { const e = t * Math.PI, k = 0.86 + 0.2 * fold(t, a) ** 1.4 * Math.min(1, t * 3) * Math.min(1, (1 - t) * 9); return V(Math.sin(e) * Math.cos(a) * k, -Math.cos(e) * k * 0.92, Math.sin(e) * Math.sin(a) * k); }, (t, a) => V(a, t, 0)), ROSE, c => { const f = fold(c.l.y, c.l.x); toward(c, deep, 0.6 * Math.max(0, 1 - f * 3.2)); toward(c, pale, 0.85 * Math.max(0, (f - 0.72) / 0.28)); }), [0, 0.24, 0], [0.5, 0, -0.12], 0.27); };
const MOONY: Tones = [0x9a90c4, 0xe8ecf8, 0xffffff], CRATER = new THREE.Color(0xa7b4dc);
const PITS = [[0.35, 0.45, 0.8, 0.27], [-0.5, 0.25, 0.8, 0.2], [0.05, -0.1, 1, 0.17], [-0.2, 0.85, 0.45, 0.22], [0.75, 0.0, 0.6, 0.18], [0.5, 0.85, -0.1, 0.2], [-0.85, 0.5, 0.1, 0.24], [-0.65, -0.2, 0.7, 0.13]].map(([x, y, z, r]) => ({ way: V(x!, y!, z!).normalize(), r: r! }));
/** A round, pale truffle with craters, like a small full moon. */
const moonBall = () => put(soft(rings(28, 34, (t, a) => { const e = t * Math.PI, d = V(Math.sin(e) * Math.cos(a), -Math.cos(e), Math.sin(e) * Math.sin(a)); let k = 1 + 0.03 * Math.sin(d.x * 5 + 1) * Math.sin(d.y * 4 + d.z * 5); for (const { way, r } of PITS) { const f = d.distanceTo(way) / r; if (f < 1.25) k += f < 1 ? -0.085 * (1 - f * f) : 0.018; } return d.multiplyScalar(k); }), MOONY, c => { const d = c.p.clone().normalize(); for (const { way, r } of PITS) if (d.distanceTo(way) < r * 0.86) toward(c, CRATER, 0.75); }), [0, 0.24, 0], [0, 0, 0], 0.27);

// ---- mushrooms, on a bed of moss ----
const SPOTS = [[0.02, -0.04, 1], [-0.25, 0.14, 0.72], [0.25, 0.16, 0.62]] as const;
const moss = () => [...mound(), ...([[0.17, 0.12, 0.13], [-0.18, 0.08, 0.14], [0, -0.17, 0.13], [-0.05, 0.22, 0.11], [0.26, -0.08, 0.1], [-0.27, -0.1, 0.1]] as const).map(([x, z, r]) => ball([x, 0.03, z], [r, r * 0.62, r], [0x3f6f8c, 0x86c2c4, 0xcdeee0], [0, 0, 0], undefined, 10, 7))];
const onMoss = (make: () => G, size: number) => join(SPOTS.map(([x, z, k], i) => put(make(), [x, 0.03, z], [-0.1, (i - 1) * 0.7, 0], k * size)));
const caps = (size: number) => (): Shape => ({ solid: join([...moss(), onMoss(() => glowcaps().solid, size)]), glow: onMoss(() => glowcaps().glow, size) });
const roses = (size: number) => (): Shape => ({ solid: join([...moss(), onMoss(roseBall, size)]) });
const moons = (size: number) => (): Shape => ({ solid: join(moss()), glow: onMoss(moonBall, size) });

const GREEN_OAT: Tones = [0x5d9048, 0xb5cf6c, 0xe2ea9e], GREEN_EAR: Tones = [0x5d9048, 0xa6c660, 0xdbe694], TEAL_EAR: Tones = [0x3b7a78, 0x7cb8a0, 0xb6e0c4], TEAL_HAIR: Tones = [0x5a9a8c, 0xa9d8bc, 0xdcf2dc];
const GOLD_HAIR: Tones = [0xc98838, 0xffcf6a, 0xffe9a8], PINK_HAIR: Tones = [0xa8568c, 0xf0a6cc, 0xffdcea], HAZE: Tones = [0x6a4a6a, 0xa98099, 0xdcb8c0];
type Grown = readonly [sprout: () => Shape, before: () => Shape, ripe: () => Shape];
export const FARM_PLANTS = {
  elderberry: [() => sprout(GREEN, TONES.bark, 6, 0.28), () => elder(false), () => elder(true)],
  bell_oats: [() => tuft(LIGHT), () => grain(8, 0.55, () => oatHead(GREEN_OAT, 0.8), STALK, 0.5, LIGHT, 12), () => grain(11, 0.66, () => oatHead(OAT, 1.1), STRAWY, 0.35, STRAWY, 6)],
  crook_barley: [() => tuft(GREEN), () => grain(10, 0.42, () => crook(9, 0.03, 0.021, 0.1, GREEN_EAR, STALK), STALK, 0.2, GREEN, 12, 1), () => grain(12, 0.52, () => crook(13, 0.036, 0.031, 0.15, BARLEY, GOLD_HAIR), STRAWY, 0.12, STRAWY, 6, 1)],
  lantern_gourd: [() => sprout(GREEN, STALK, 4, 0.3), () => lanterns(false), () => lanterns(true)],
  acorn_squash: [() => sprout(GREEN, STALK, 4, 0.3), () => acorns(false), () => acorns(true)],
  unicorn_carrot: [() => ({ solid: join([...mound(), ...many(5, i => plume([0, 0.04, 0], i * TAU / 5, 0.5, 0.24, LIGHT))]) }), () => carrots(0.12), () => carrots(0.3)],
  bilberry: [() => sprout(SAGE, RUST, 6, 0.19), () => bilbush(false), () => bilbush(true)],
  buckwheat: [() => ({ solid: join([...mound(), stem([[0, 0, 0], [0, 0.22, 0]], 0.02, 0.014, HEATH), ...many(4, i => heart([0, 0.12 + (i % 2) * 0.1, 0], i * 1.57 + 0.4, 0.95, 0.2, i % 2 ? SAGE : TONES.teal))]) }), () => buckwheat(false), () => buckwheat(true)],
  braided_rye: [() => tuft(SAGE), () => grain(9, 0.62, () => braid(10, 0.028, 0.022, TEAL_EAR, TEAL_HAIR), SAGE, 0.12, SAGE, 12, 2), () => grain(12, 0.78, () => braid(14, 0.031, 0.034, RYE, PINK_HAIR), HAZE, 0.3, HAZE, 7, 2)],
  button_squash: [() => sprout(SAGE, STALK, 4, 0.3), () => buttons(false), () => buttons(true)],
  dusk_gourd: [() => sprout(SAGE, STALK, 4, 0.3), () => dusks(false), () => dusks(true)],
  heartbeet: [() => sprout(SAGE, BEET, 5, 0.23), () => beets(0.03, 0.095), () => beets(0.14, 0.175)],
  glowcap: [caps(0.32), caps(0.62), caps(0.95)],
  rose_truffle: [roses(0.3), roses(0.6), roses(0.95)],
  moon_truffle: [moons(0.3), moons(0.6), moons(0.95)],
} satisfies Record<string, Grown>;

/** A few stalks in a bundle, tied with straw. */
const sheaf = (head: () => G, straw: Tones) => (): Shape => ({ solid: join([...many(5, i => put(join([stem([[0, 0, 0], [0, 0.24, 0]], 0.014, 0.011, straw, 3, 5), put(head(), [0, 0.23, 0])]), [(i - 2) * 0.03, 0, (i % 2) * 0.03], [0.05 * (i % 2 ? 1 : -1), 0, (2 - i) * 0.24])),
  put(soft(new THREE.TorusGeometry(0.075, 0.018, 6, 18).rotateX(Math.PI / 2), GOLD_HAIR), [0, 0.13, 0.015], [0, 0, 0], [1.15, 1, 0.75])]) });
/** The clump of an elderberry, closer up. */
const elderClump = (): Shape => { const { u, y, top, spots } = umbels(true)[0]!, at = ([a, b, c]: Three): Three => [(a - top[0]) * 1.25, (b - y) * 1.6 + 0.42, (c - top[2]) * 1.25];
  const one = (p: Three, i: number, tones: Tones) => fine(ball(at(p), 0.062 + 0.01 * rnd(i + u), tones, [0, 0, 0], undefined, 12, 9), 0.8);
  return { solid: join([stem([[0.05, 0, 0], [0, 0.16, 0], [0, 0.3, 0]], 0.022, 0.018, TONES.bark), ...spots.filter((_, i) => i % 3 === 0).map(p => stem([[0, 0.27, 0], at(p)], 0.011, 0.009, WINE, 2, 5)), ...spots.flatMap((p, i) => (shineAt(i) ? [] : [one(p, i, PLUM)])), blade([0, 0.2, 0], 1.1, 1.1, 0.26, 0.15, GREEN)]),
    glow: join(spots.flatMap((p, i) => (shineAt(i) ? [one(p, i, MOONLIT)] : []))) }; };
/** What people pick, standing on the ground. */
export const FARM_FRUIT = {
  elderberry: elderClump,
  bell_oats: sheaf(() => oatHead(OAT, 1), STRAWY),
  crook_barley: sheaf(() => crook(11, 0.034, 0.032, 0.12, BARLEY, GOLD_HAIR), STRAWY),
  lantern_gourd: (): Shape => ({ solid: join([...many(5, i => blade([0, 0.52, 0], i * TAU / 5, 1.75, 0.22, 0.15, LIGHT, { bend: 0.3 })), stem([[0, 0.5, 0], [0.01, 0.6, 0], [0.09, 0.66, 0.02]], 0.028, 0.022, STALK)]), glow: lantern(0.25, [0, 0.525, 0], 0) }),
  acorn_squash: (): Shape => ({ solid: acorn(0.3, [0, 0.31, 0], [0.12, 0.3, -0.12]) }),
  unicorn_carrot: (): Shape => ({ solid: join([horn([0, 0.44, 0], 0.3, 1.1), ...many(4, i => fiddle([0, 0.66, 0], i * TAU / 4 + 0.4, 0.3, 0.13, 0.035, i % 2 ? LIGHT : GREEN, 0.014))]) }),
  bilberry: (): Shape => ({ solid: join([bilberry(0.17, [-0.14, 0.17, 0.05], -0.1), bilberry(0.15, [0.16, 0.15, 0.08], 0.2), bilberry(0.16, [0.02, 0.36, -0.02], 0.05), blade([0.03, 0.48, -0.03], 1.2, 1.0, 0.24, 0.15, SAGE), blade([0, 0.48, -0.03], -1.3, 0.9, 0.2, 0.13, TONES.teal)]) }),
  buckwheat: (): Shape => ({ solid: join([stem([[0, 0, 0], [0.01, 0.2, 0], [0, 0.36, 0]], 0.02, 0.014, HEATH), heart([0, 0.12, 0], 1.3, 0.95, 0.24, TONES.teal), heart([0, 0.16, 0], -1.4, 0.9, 0.2, SAGE),
    ...many(14, i => { const k = Math.sqrt((i + 0.4) / 14), a = i * 2.4, p: Three = [Math.sin(a) * 0.19 * k, 0.47 - k * k * 0.12, Math.cos(a) * 0.19 * k]; return i % 3 === 2 ? kasha([p[0], p[1] + 0.03, p[2]], a, 0.075) : blossom(p, 0.085, [0.5, a, 0], BLUSH, HEATH); })]) }),
  braided_rye: sheaf(() => braid(11, 0.032, 0.036, RYE, PINK_HAIR), HAZE),
  button_squash: (): Shape => ({ solid: button(0.36, [0, 0.34, 0], [0.22, 0, -0.06]) }),
  dusk_gourd: (): Shape => ({ solid: duskGourd(0.33, [0, 0, 0], [0, 0.15, 0]), glow: duskStars(0.33, [0, 0, 0], [0, 0.15, 0]) }),
  heartbeet: (): Shape => ({ solid: join([put(heartRoot(), [0, 0.27, 0], [-0.12, 0, 0], 0.27), ...many(3, i => beetLeaf([0, 0.42, 0], i * TAU / 3 + 1.1, 0.32, 0.36, i % 2 ? SAGE : TONES.teal))]) }),
  moon_truffle: () => ({ glow: put(moonBall(), [0, -0.02, 0], [0, 0, 0], 1.15) }),
};
