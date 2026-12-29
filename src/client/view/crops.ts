// The farm's crops, in the softer look: each fruit, each seed, and every plant from the seed to ripe.
// Each has an outline and a height of its own from the sprout on, so that people know it without its fruit: dewberries hang from long canes like a fountain, bellsquash climbs up
// a tower, moonmorels stand tall, cloudberries float on thin stalks over a small cloud, and star berries dangle from a low clover bush. What shines at night is in `glow`.
import * as THREE from 'three';
import type { CropId } from '../../rules/crops';
import { FARM_FRUIT, FARM_PLANTS } from './farm-plants';
import { GEM_STAGES, type Shape } from './gem-plant';
import { fine, join, put } from './shapes';
import { mark, petal, soft, surface, times, TONES, toward, tube, turned, veined, type Corner, type Three, type Tones } from './soft';

const O: Three = [0, 0, 0], TAU = Math.PI * 2, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const color = (c: number) => new THREE.Color(c);
const ball = (wide = 10, high = 8) => new THREE.SphereGeometry(1, wide, high);
const round = (shape: THREE.BufferGeometry, tones: Tones, at: Three = O, turn: Three = O, size: Three | number = 1, paint?: (c: Corner) => void) => soft(put(shape, at, turn, size), tones, paint);
const stalk = (points: readonly Three[], thick: number, tones: Tones = TONES.leaf, rows = 6) => round(tube(points, t => thick * (1 - 0.35 * t), rows, 6), tones);
const EARTH: Tones = [0x4a2f38, 0x8a5a48, 0xa8745a];

// ---- fruit ----
const PLUM: Tones = [0x5c1f6a, 0xa94cb4, 0xe3a0e6], AMBER: Tones = [0xc9682a, 0xf8a63e, 0xffdc8a], UNRIPE: Tones = [0xa8485e, 0xe88a8c, 0xf8bfb0], GREENISH: Tones = [0x6f8a3c, 0xb6c962, 0xe2e79a];
/** A berry made of many small balls, hanging or standing around `at`. */
const cluster = (size: number, tones: Tones, many: number, at: Three = O, fine = 8, tall = 1.12): THREE.BufferGeometry[] => Array.from({ length: many }, (_, i) => {
  const y = 1 - (i + 0.5) / many * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, each = size * 1.95 / Math.sqrt(many);
  return round(ball(fine, fine - 2), tones, [at[0] + Math.sin(a) * r * size * 0.74, at[1] + y * size * 0.74 * tall, at[2] + Math.cos(a) * r * size * 0.74], O, each, c => times(c, 0.9 + 0.2 * ((i * 7) % 5) / 4));
});
/** The small green leaves on top of a berry. */
const crown = (size: number, at: Three, tones: Tones = TONES.leaf) => Array.from({ length: 5 }, (_, i) => round(petal({ long: size * 1.05, wide: size * 0.5, thick: size * 0.08, bend: -0.5, rows: 4 }).rotateX(1.25), tones, at, [0, i / 5 * TAU + 0.3, 0], 1, veined));
const dew = (size: number, at: Three) => round(turned([[0, -0.9], [0.55, -0.62], [0.72, -0.15], [0.42, 0.45], [0.1, 0.95], [0, 1.15]], 8, 10), [0x7cc8e6, 0xc4f0fa, 0xffffff], at, O, size);
const dewberry = (size: number, at: Three = O, many = 22, fine = 8): Shape => ({ solid: join([...cluster(size, PLUM, many, at, fine), ...crown(size, [at[0], at[1] + size * 0.95, at[2]])]), glow: dew(size * 0.34, [at[0], at[1] - size * 1.35, at[2]]) });

const GOURD: Tones = [0xb85a34, 0xf2964a, 0xffc987];
/** A squash like a bell: narrow at the stalk, and with a wavy rim. It stands on the rim. */
function bell(size: number, at: Three = O, turn: Three = O, tones: Tones = GOURD, fine = true): THREE.BufferGeometry {
  const ribs = 8, sides = fine ? 40 : 24, body = turned([[0, 0.05], [0.4, 0.02], [0.58, 0], [0.62, 0.07], [0.5, 0.22], [0.42, 0.45], [0.38, 0.66], [0.25, 0.85], [0.08, 0.92], [0, 0.93]], fine ? 22 : 13, sides), p = body.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + 0.055 * Math.cos(Math.atan2(z, x) * ribs); p.setX(i, x * k); p.setZ(i, z * k); }
  body.computeVertexNormals();
  const cream = color(0xffe9bf);
  return put(join([
    soft(body, tones, c => { const rib = Math.cos(Math.atan2(c.p.z, c.p.x) * ribs); times(c, 0.93 + 0.08 * rib, 0.9 + 0.1 * rib, 0.9 + 0.1 * rib); toward(c, cream, 0.75 * Math.max(0, 1 - Math.abs(c.p.y - 0.09) / 0.07)); }),
    round(tube([[0, 0.88, 0], [0.01, 1.02, 0], [0.07, 1.13, 0.02], [0.16, 1.15, 0.03]], t => 0.07 - 0.025 * t, 6, 7), TONES.leaf),
    ...[0, 1, 2, 3, 4].map(i => round(petal({ long: 0.3, wide: 0.17, thick: 0.02, bend: -0.7, rows: 4 }).rotateX(1.35), TONES.leaf, [0, 0.93, 0], [0, i / 5 * TAU, 0], 1, veined)),
  ]), at, turn, size);
}
const MOON: Tones = [0x6d74b8, 0xb9c4ee, 0xf0f4ff], PIT: Tones = [0x3d3f86, 0x6f78c4, 0x8f9ae0], FOOT: Tones = [0xa39bbb, 0xebe0d6, 0xfff8e8];
/** A mushroom with a tall cap full of hollows. Its foot is at `at`. */
function morel(size: number, at: Three = O, turn: Three = O, fine = true): Shape {
  const holes = Array.from({ length: 26 }, (_, i) => { const y = 0.93 - i / 25 * 1.72, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; return V(Math.sin(a) * r * 0.32, 0.72 + y * 0.42, Math.cos(a) * r * 0.32); });
  const deep = (p: THREE.Vector3) => { let d = 9; for (const h of holes) d = Math.min(d, p.distanceTo(h)); return d; };
  const field = (p: THREE.Vector3) => { const k = Math.hypot(p.x / 0.33, (p.y - 0.72) / 0.44, p.z / 0.33); return Math.max((k - 1) * 0.33, 0.082 - deep(p)); };
  const inside = color(PIT[1]), cap = soft(surface(field, [-0.38, 0.24, -0.38], [0.38, 1.2, 0.38], fine ? 0.032 : 0.055), MOON, c => toward(c, inside, 0.9 * Math.max(0, Math.min(1, (0.105 - deep(c.p)) / 0.035))));
  return {
    solid: put(join([round(turned([[0, 0], [0.18, 0], [0.19, 0.04], [0.13, 0.15], [0.115, 0.32], [0.14, 0.42], [0, 0.44]], 9, 14), FOOT), round(ball(14, 9), PIT, [0, 0.72, 0], O, [0.27, 0.38, 0.27])]), at, turn, size),
    glow: put(cap, at, turn, size),
  };
}
/** Puffy and amber, on a ruff of pale leaves. */
const cloudberry = (size: number, at: Three = O, many = 13, fine = 10): Shape => ({
  glow: join(cluster(size, AMBER, many, at, fine, 0.92)),
  solid: join(Array.from({ length: 6 }, (_, i) => round(petal({ long: size * 1.35, wide: size * 0.8, thick: size * 0.1, bend: 0.6, rows: 5 }).rotateX(1.15), [0xb0584e, 0xe8937c, 0xffc9a8], [at[0], at[1] - size * 0.75, at[2]], [0, i / 6 * TAU, 0], 1, veined))),
});

const RUBY: Tones = [0x9c1f3a, 0xe63a3c, 0xff7d5e], PALE: Tones = [0x8aa35a, 0xd9e09a, 0xf6f3c8], STARS: Tones = [0xc98a34, 0xffd873, 0xfff0b8];
/** A star berry: like a strawberry, with small golden stars for seeds. It hangs from `at`, with its point down. */
function starberry(size: number, at: Three = O, turn: Three = O, tones: Tones = RUBY, sharp = false): THREE.BufferGeometry {
  const side = [[0, -1], [0.13, -0.93], [0.3, -0.62], [0.4, -0.32], [0.36, -0.1], [0.18, 0], [0, 0.01]] as const;
  const wide = (y: number) => { for (let i = 1; i < side.length; i++) { const [r0, y0] = side[i - 1]!, [r1, y1] = side[i]!; if (y <= y1) return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return 0; };
  const seeds = [-0.24, -0.5, -0.74].flatMap((y, row) => Array.from({ length: 5 - row }, (_, i) => {
    // Every corner of a star lies on the berry, so that none sticks out at its edge.
    const a = (i + row % 2 / 2) * TAU / (5 - row), long = 0.15 - row * 0.022, on = (right: number, up: number, out = 0.022) => { const r = wide(y + up) + out, b = a + right / wide(y); return V(Math.sin(b) * r, y + up, Math.cos(b) * r); };
    return mark(on(0, 0, 0.04), Array.from({ length: 10 }, (_, n) => { const b = n / 10 * TAU, k = n % 2 ? long * 0.45 : long; return on(Math.sin(b) * k, Math.cos(b) * k); }), V(Math.sin(a), -0.3, Math.cos(a)).normalize(), STARS);
  }));
  return put(join([round(turned(side, sharp ? 20 : 12, sharp ? 28 : 16), tones), ...seeds, ...Array.from({ length: 6 }, (_, i) => fine(round(petal({ long: 0.36, wide: 0.2, thick: 0.03, bend: 0.5, rows: 4, sides: 5 }), TONES.leaf, [0, 0.01, 0], [1.35, i / 6 * TAU, 0], 1, veined), 0.7))]), at, turn, size);
}

// ---- seeds ----
/** Three seeds of a kind, two lying and one in front. */
const three = (one: () => THREE.BufferGeometry) => join([put(one(), [-0.13, 0.12, -0.05], [0.1, 0, 0.5], 0.9), put(one(), [0.14, 0.13, -0.06], [0.1, 0, -0.55], 0.95), put(one(), [0.01, 0.13, 0.12], [0.15, 0, -0.08], 1.05)]);
const drop = (tones: Tones, wide: number, tall: number, paint?: (c: Corner) => void) => () => round(turned([[0, -0.5], [0.26, -0.42], [0.4, -0.12], [0.3, 0.2], [0.1, 0.44], [0, 0.5]], 12, 16), tones, O, O, [wide, tall, wide * 0.75], paint);
const stripes = (dark: number, many: number) => (c: Corner) => { if (Math.cos(Math.atan2(c.p.z, c.p.x) * many) > 0.55) toward(c, color(dark), 0.6); };
/** Flat, with a darker rim. */
const rimmed = (c: Corner) => { if (Math.abs(c.p.x) > 0.105) times(c, 0.86, 0.72, 0.55); };
/** Round, with small spots all over. */
const spore = (tones: Tones, spots: Tones) => () => join([round(ball(16, 12), tones, O, O, 0.115), ...Array.from({ length: 14 }, (_, i) => { const y = 1 - (i + 0.5) / 7, r = Math.sqrt(1 - y * y), a = i * 2.39996; return round(ball(7, 5), spots, [Math.sin(a) * r * 0.105, y * 0.105, Math.cos(a) * r * 0.105], O, 0.03); })]);
const SEEDS: Record<Exclude<CropId, 'gem'>, () => THREE.BufferGeometry> = {
  dewberry: drop([0x5c1f6a, 0xb25fbe, 0xe8b0ea], 0.27, 0.29, stripes(0x5c1f6a, 5)),
  bellsquash: drop([0xc9a068, 0xf8e3b4, 0xfffaea], 0.36, 0.38, rimmed),
  moonmorel: spore(MOON, PIT),
  cloudberry: drop([0xb8622c, 0xf3a548, 0xffdf9c], 0.29, 0.27, stripes(0xb8622c, 4)),
  edelweiss: drop([0xb7b9d4, 0xf3f1f6, 0xffffff], 0.24, 0.3, stripes(0x9a9cb8, 6)),
  // A star that is a little fat.
  starberry: () => join([round(ball(12, 9), STARS, O, O, [0.085, 0.085, 0.06]), ...Array.from({ length: 5 }, (_, i) => round(petal({ long: 0.17, wide: 0.12, thick: 0.05, tip: 1.6, belly: 0.25, rows: 5 }), STARS, O, [0, 0, i / 5 * TAU]))]),
  elderberry: drop([0x17123c, 0x3a3282, 0x8580cf], 0.24, 0.29, stripes(0x17123c, 4)),
  lantern_gourd: drop([0xd98a4a, 0xffdc9a, 0xfff6dc], 0.34, 0.38, rimmed),
  acorn_squash: drop([0xa8744a, 0xe9c48a, 0xfff0cc], 0.34, 0.36, rimmed),
  unicorn_carrot: drop([0x8a5a3c, 0xd9a86a, 0xf5d8a4], 0.19, 0.33, stripes(0x8a5a3c, 6)),
  bilberry: drop([0x25358a, 0x4a6ae0, 0xa8c2ff], 0.25, 0.27, stripes(0x25358a, 5)),
  buckwheat: drop([0xb4702f, 0xffcf55, 0xfff0b0], 0.3, 0.32, stripes(0xb4702f, 3)),
  button_squash: drop([0xc9a2a4, 0xfbe6cf, 0xfffaf0], 0.36, 0.36, rimmed),
  heartbeet: drop([0x6d1a4c, 0xc4387c, 0xf07fae], 0.29, 0.27, stripes(0x6d1a4c, 4)),
  moon_truffle: spore([0x9a90c4, 0xe8ecf8, 0xffffff], [0x8a94cc, 0xa7b4dc, 0xc4cef0]),
  glowcap: spore([0x3565ae, 0x72bdea, 0xc9f0fa], [0xcdeef2, 0xfffdf0, 0xffffff]),
  rose_truffle: spore([0xa8406e, 0xf08cae, 0xffc8d6], [0xffd6dc, 0xfff0ec, 0xffffff]),
};
const seeds = (crop: keyof typeof SEEDS) => (): Shape => ({ solid: three(SEEDS[crop]) });

// ---- plants ----
const mound = (wide: number) => round(ball(16, 8), EARTH, O, O, [wide, wide * 0.3, wide]);
const sown = (crop: keyof typeof SEEDS) => (): Shape => ({ solid: join([mound(0.24), put(SEEDS[crop](), [0.02, 0.1, 0.03], [0.2, 0, -0.35], 0.85)]) });
/** Leaves in a ring, leaning out by `lean` from upright. */
const ring = (count: number, long: number, wide: number, y: number, turn: number, lean: number, tones: readonly Tones[], shape: { lobes?: number; tip?: number; bend?: number } = {}) =>
  Array.from({ length: count }, (_, i) => round(petal({ long: long * (i % 2 ? 0.88 : 1), wide, thick: 0.022, bend: 0.35, cup: 0.1, rows: 7, sides: 8, ...shape }).rotateX(lean), tones[i % tones.length]!, [0, y, 0], [0, turn + i / count * TAU, 0], 1, veined));
const LIGHT = TONES.leaf, DARK: Tones = [0x1f4f4a, 0x3f8a5c, 0x7cb867], SILVER: Tones = [0x3f7380, 0x84b9a8, 0xc3e2c8];
/** A leaf at a point, the way `a`, leaning out by `lean` from upright. */
const leafAt = (at: Three, a: number, lean: number, long: number, wide: number, tones: Tones, shape: { lobes?: number; tip?: number; bend?: number } = {}) =>
  round(petal({ long, wide, thick: 0.018, bend: 0.4, cup: 0.12, rows: shape.lobes ? 8 : 5, sides: 6, ...shape }).rotateX(lean), tones, at, [0, a, 0], 1, veined);
/** A point part of the way along a line of points. */
const along = (points: readonly Three[], t: number): Three => new THREE.CatmullRomCurve3(points.map(p => V(...p))).getPoint(t).toArray();

const blossom = (at: Three, size: number, tones: Tones, turn = 0) => [...Array.from({ length: 5 }, (_, i) => round(petal({ long: size, wide: size * 0.85, thick: 0.012, bend: -0.2, tip: 0.9, rows: 4 }), tones, at, [0.45, 0.2, (i + turn) / 5 * TAU])), round(ball(8, 6), TONES.gold, [at[0], at[1], at[2] + 0.02], O, size * 0.3)];
const WHITE: Tones = [0xc9b9d8, 0xfff4f4, 0xffffff];
const both = (solid: THREE.BufferGeometry[], fruit: readonly Shape[]): Shape => { const glow = fruit.flatMap(f => f.glow ?? []); return { solid: join([...solid, ...fruit.map(f => f.solid)]), ...(glow.length && { glow: join(glow) }) }; };

/** Long canes that rise together and bend all the way over: which way, how far out, how high, and how low each one ends. */
const CANES = [[0.1, 0.42, 0.98, 0.36], [-0.95, 0.45, 1.06, 0.46], [1.15, 0.45, 1.02, 0.42], [-1.95, 0.44, 1.12, 0.62], [2.15, 0.43, 1.14, 0.66], [3.14, 0.34, 1.2, 0.82]] as const;
const CANE: Tones = [0x5a3358, 0x99608a, 0xcf9ab8];
const fountain = (grown: number, hang: (end: Three, middle: Three, i: number) => Shape[]): Shape => {
  const canes = CANES.map(([a, far, high, end]) => [[0, 0, 0], [0.12, high * 0.62, 0.12], [0.5, high, 0.5], [0.9, high * 0.86, 0.9], [1.05, end, 1.05]].map(([k, y]) => [Math.sin(a) * far * k!, y! * grown, Math.cos(a) * far * k!] as Three));
  return both([mound(0.25), ...canes.flatMap((cane, i) => [stalk(cane, 0.026, CANE, 12), ...[0.3, 0.46, 0.6, 0.76].map((t, k) => leafAt(along(cane, t), CANES[i]![0] + (k % 2 ? 1.1 : -1.1), 1.15, 0.23 - k * 0.02, 0.15, (i + k) % 2 ? DARK : LIGHT, { lobes: 2.4 }))])],
    canes.flatMap((cane, i) => hang(cane.at(-1)!, along(cane, 0.7), i)));
};
const under = ([x, y, z]: Three, down: number): Three => [x, y - down, z];
const dewberryCanes = (): Shape => fountain(0.8, (end, middle, i) => [dewberry(0.125, under(end, 0.11), 14, 6), ...(i < 5 ? [dewberry(0.09, under(middle, 0.13), 11, 6)] : [])]);
const dewberryFlowers = (): Shape => fountain(0.62, (end, middle, i) => [{ solid: join(i % 3 ? blossom(under(end, 0.02), 0.1, WHITE, i * 0.3) : cluster(0.07, UNRIPE, 9, under(end, 0.06), 6)) }, { solid: join(blossom([middle[0], middle[1] + 0.03, middle[2]], 0.085, WHITE, i * 0.4)) }]);
const dewberrySprout = (): Shape => { const cane: Three[] = [[0, 0, 0], [-0.05, 0.24, 0], [0.06, 0.4, 0.03], [0.2, 0.32, 0.08]]; return { solid: join([mound(0.22), stalk(cane, 0.02, CANE, 9), ...[0.35, 0.58, 0.8, 1].map((t, i) => leafAt(along(cane, t), i % 2 ? 0.4 : 2.7, 1.1, 0.17, 0.12, i % 2 ? DARK : LIGHT, { lobes: 2.4 }))]) }; };

/** A stem as tall as a person, with bells hanging around it, smaller and smaller toward the top: which way, how high the stalk of each is, and how big. */
const TOWER = [[0.75, 0.56, 0.43], [-0.85, 0.66, 0.38], [2.4, 0.72, 0.33], [-0.05, 0.94, 0.31], [-2.2, 0.9, 0.31], [1.35, 1.08, 0.26], [-1.15, 1.18, 0.24], [0.45, 1.32, 0.19]] as const;
const TRUNK: readonly Three[] = [[0, 0, 0], [0.03, 0.4, 0], [-0.03, 0.85, 0], [0.02, 1.2, 0], [0, 1.45, 0]];
const tower = (grown: number, hang: (at: Three, a: number, size: number, i: number) => THREE.BufferGeometry[]): Shape => {
  const trunk = TRUNK.map(([x, y, z]) => [x, y * grown, z] as Three);
  return { solid: join([mound(0.25), stalk(trunk, 0.042, LIGHT, 12), ...ring(6, 0.42, 0.36, 0.05, 0.35, 1.25, [LIGHT, DARK], { lobes: 2.2, tip: 1 }), ...ring(4, 0.17, 0.1, 1.42 * grown, 0.4, 0.5, [LIGHT]),
    ...TOWER.flatMap(([a, high, size], i) => { const y = high * grown, out = 0.07 + size * 0.52 * grown, x = Math.sin(a) * out, z = Math.cos(a) * out;
      return [stalk([[0, y - 0.05, 0], [x * 0.5, y + 0.05, z * 0.5], [x, y, z]], 0.017, LIGHT, 5), leafAt([x * 0.2, y + 0.02, z * 0.2], a + 0.7, 1.0, 0.13 + size * 0.35, 0.12 + size * 0.3, i % 2 ? DARK : LIGHT, { lobes: 2.2, tip: 1 }), ...hang([x, y, z], a, size, i)]; })]) };
};
const squashRipe = (): Shape => tower(1, (at, a, size) => [bell(size, under(at, size * 1.04), [0.1, a, 0], GOURD, false)]);
const squashFlowers = (): Shape => tower(0.72, (at, a, size, i) => (i === 0 || i === 3 ? [bell(size * 0.45, under(at, size * 0.46), [0.1, a, 0], GREENISH, false)] : blossom(at, 0.06 + size * 0.17, TONES.gold, i * 0.3)));
const squashSprout = (): Shape => ({ solid: join([mound(0.22), stalk([[0, 0, 0], [0.02, 0.2, 0], [-0.01, 0.44, 0]], 0.028, LIGHT), ...[0.12, 0.24, 0.35].flatMap((y, i) => [0, 1].map(k => leafAt([0, y, 0], i * 1.5 + k * Math.PI + 0.8, 1.1, 0.2 - i * 0.03, 0.17 - i * 0.03, i % 2 ? DARK : LIGHT, { tip: 1 }))), ...ring(2, 0.1, 0.07, 0.42, 0.4, 0.3, [LIGHT])]) });

/** Moss, with mushrooms standing in it. */
const moss = () => [mound(0.27), ...([[0.17, 0.12, 0.13], [-0.18, 0.08, 0.14], [0, -0.17, 0.13], [-0.05, 0.22, 0.11], [0.26, -0.08, 0.1], [-0.27, -0.1, 0.1]] as const).map(([x, z, r]) => round(ball(10, 7), [0x3f6f8c, 0x86c2c4, 0xcdeee0], [x, 0.03, z], O, [r, r * 0.62, r]))];
/** One stands high over the others on a long foot, which leans a little. */
const morels = (scale: number): Shape => { const lift = 0.46 * scale; return both([...moss(), round(tube([[0.06, 0, -0.02], [0.08, lift * 0.5, -0.05], [0.02, lift + 0.12 * scale, -0.07]], t => (0.115 - 0.03 * t) * scale, 6, 10), FOOT)],
  [morel(0.72 * scale, [0.03, lift, -0.07], [0, 0, -0.06], false), morel(0.5 * scale, [-0.25, 0.03, 0.12], [0.08, 0, 0.2], false), morel(0.33 * scale, [0.24, 0.03, 0.2], [0.1, 0, -0.22], false)]); };
const sproutingMorels = (): Shape => { const pins = [[0.03, -0.03, 0.27, 0.065], [-0.17, 0.12, 0.16, 0.05], [0.18, 0.13, 0.11, 0.045]] as const;
  return { solid: join([...moss(), ...pins.map(([x, z, y, r]) => stalk([[x, 0, z], [x + 0.01, y * 0.5, z], [x, y, z]], r * 0.5, FOOT, 3))]), glow: join(pins.map(([x, z, y, r]) => round(ball(10, 8), MOON, [x, y + r * 0.8, z], O, [r * 0.85, r * 1.5, r * 0.85]))) }; };

/** Berries that seem to float, each on a thin, wavy stalk of its own: where, and how big. */
const FLOAT = [[0.3, 0.4, 0.2, 0.1], [-0.3, 0.58, 0.18, 0.13], [0.06, 0.78, 0.12, 0.15], [0.3, 0.9, -0.14, 0.115], [-0.17, 1.1, -0.12, 0.14], [-0.38, 0.86, -0.12, 0.085]] as const;
const strings = (tall: number) => FLOAT.map(([x, y, z], i) => { const s = i % 2 ? 0.045 : -0.045; return stalk([[x * 0.15, 0.03, z * 0.15], [x * 0.5 + s, y * 0.35 * tall, z * 0.5], [x * 0.8 - s, y * 0.7 * tall, z * 0.8], [x, y * tall, z]], 0.017, [0x7a3f4c, 0xc07a68, 0xe8a98c], 9); });
const CLOUD: Tones = [0xa9b0e4, 0xeef0ff, 0xffffff], BLUSHING = color(0xf6c6dc);
/** The round heaps of a cloud, which flow into each other: where, and how big. */
const PUFFS = [[0, 0.1, -0.05, 0.2], [0.23, 0.07, 0.02, 0.16], [-0.24, 0.06, 0.04, 0.155], [0.12, 0.06, 0.22, 0.15], [-0.11, 0.07, 0.24, 0.135], [0.17, 0.09, -0.22, 0.14], [-0.17, 0.1, -0.2, 0.15], [0.36, 0.02, 0.15, 0.09], [-0.37, 0.02, -0.1, 0.09]] as const;
function cloud(size: number, puffs: readonly (readonly [number, number, number, number])[] = PUFFS, step = 0.045): THREE.BufferGeometry {
  // Two heaps that meet get a soft crease between them.
  const field = (p: THREE.Vector3) => { let d = 9; for (const [x, y, z, r] of puffs) { const e = Math.hypot(p.x - x, p.y - y, p.z - z) - r, h = Math.max(0, 0.035 - Math.abs(d - e)) / 0.035; d = Math.min(d, e) - h * h * 0.009; } return d; };
  const far = Math.max(...puffs.map(([x, , z, r]) => Math.max(Math.abs(x), Math.abs(z)) + r)) + step, top = Math.max(...puffs.map(([, y, , r]) => y + r)) + step, low = Math.min(...puffs.map(([, y, , r]) => y - r)) - step;
  return put(soft(surface(field, [-far, low, -far], [far, top, far], step), CLOUD, c => toward(c, BLUSHING, 0.5 * Math.max(0, 1 - Math.max(0, c.p.y) / 0.1))), O, O, size);
}
/** Under each berry there is a small cloud of its own. */
const TUFT = [[0, 0, 0, 0.1], [0.095, -0.012, 0.03, 0.07], [-0.09, -0.01, 0.045, 0.075], [0.02, -0.012, -0.09, 0.07]] as const;
/** A few leaves that look out from under the cloud. */
const cloudLeaves = (long = 1) => ring(5, 0.44 * long, 0.27 * long, 0.03, 0.4, 1.4, [SILVER, LIGHT], { lobes: 2.6, tip: 0.9 });
const cloudRipe = (): Shape => { const tuft = cloud(1, TUFT, 0.035); return {
  solid: join([cloud(1), ...cloudLeaves(), ...strings(1), ...FLOAT.map(([x, y, z, size], i) => put(tuft.clone(), [x, y + size * 0.1, z], [0, i, 0], size * 7))]),
  glow: join(FLOAT.flatMap(([x, y, z, size]) => cluster(size, AMBER, 11, [x, y + size * 0.95, z], 7, 0.92))) }; };
const cloudFlowers = (): Shape => ({ solid: join([cloud(0.8), ...cloudLeaves(0.85), ...strings(0.68), ...FLOAT.flatMap(([x, y, z], i) => blossom([x, y * 0.68 + 0.02, z], 0.085, WHITE, i * 0.3))]) });
const cloudSprout = (): Shape => ({ solid: join([mound(0.22), cloud(0.48), ...ring(3, 0.2, 0.13, 0.04, 0.5, 1.3, [SILVER], { lobes: 2.6, tip: 0.9 }), ...FLOAT.slice(1, 4).flatMap(([x, y, z], i) => [stalk([[x * 0.1, 0.03, z * 0.1], [x * 0.2 + 0.03, y * 0.25, z * 0.3], [x * 0.35, y * 0.46, z * 0.35]], 0.013, [0x7a3f4c, 0xc07a68, 0xe8a98c], 5), round(ball(8, 6), [0xb0584e, 0xe8937c, 0xffc9a8], [x * 0.35, y * 0.46 + 0.02, z * 0.35], [0, i, 0], [0.028, 0.038, 0.028])])]) });

/** Three round leaves on a stalk that leans out. */
const trefoil = (a: number, far: number, high: number, size: number, tones: Tones) => { const x = Math.sin(a) * far, z = Math.cos(a) * far; return [fine(stalk([[0, 0.02, 0], [x * 0.55, high * 0.75, z * 0.55], [x, high, z]], 0.013, LIGHT, 5), 0.75),
  ...[-1, 0, 1].map(s => fine(round(petal({ long: size, wide: size * 0.86, thick: 0.012, bend: 0.35, cup: 0.18, belly: 0.6, tip: 0.8 }), tones, [x, high, z], [1.15, a + s * 1.15, 0], 1, veined), 0.8))]; };
/** Star berries hang from thin stalks that bend out over a low bush: which way, how far out, how high, and how big. */
const DANGLE = [[0.15, 0.34, 0.31, 0.24], [-0.75, 0.36, 0.3, 0.23], [1, 0.36, 0.29, 0.22], [-1.65, 0.35, 0.3, 0.19], [1.95, 0.35, 0.3, 0.19], [0.55, 0.23, 0.46, 0.2], [-0.35, 0.2, 0.47, 0.2]] as const;
const starberryPlant = (ripe: boolean): Shape => ({ solid: join([mound(0.24), ...Array.from({ length: 9 }, (_, i) => trefoil(i * 2.4 + 0.3, i < 4 ? 0.11 : 0.22, i < 4 ? 0.37 : 0.27, 0.17, i % 2 ? DARK : LIGHT)).flat(),
  ...DANGLE.flatMap(([a, far, high, size], i) => { const x = Math.sin(a) * far, z = Math.cos(a) * far; return [fine(stalk([[0, 0.05, 0], [x * 0.5, high + 0.1, z * 0.5], [x, high, z]], 0.012, LIGHT), 0.75), ...(ripe ? [starberry(size, [x, high, z], [0.15, a, 0])] : i < 5 ? blossom([x, high + 0.02, z], 0.085, WHITE, i * 0.3) : [starberry(0.12, [x, high, z], [0, a, 0], PALE)])]; })]) });
const starberrySprout = (): Shape => ({ solid: join([mound(0.22), ...[0.3, 2.4, 4.5].flatMap((a, i) => trefoil(a, 0.1, 0.09, 0.12, i % 2 ? DARK : LIGHT))]) });

type FarmPlant = keyof typeof FARM_PLANTS;
/** Every crop from the seed to ripe. */
export const CROP_STAGES: Record<CropId, readonly (() => Shape)[]> = {
  gem: GEM_STAGES,
  dewberry: [sown('dewberry'), dewberrySprout, dewberryFlowers, dewberryCanes],
  bellsquash: [sown('bellsquash'), squashSprout, squashFlowers, squashRipe],
  moonmorel: [sown('moonmorel'), sproutingMorels, () => morels(0.64), () => morels(1)],
  cloudberry: [sown('cloudberry'), cloudSprout, cloudFlowers, cloudRipe],
  starberry: [sown('starberry'), starberrySprout, () => starberryPlant(false), () => starberryPlant(true)],
  ...(Object.fromEntries(Object.entries(FARM_PLANTS).map(([crop, looks]) => [crop, [sown(crop as FarmPlant), ...looks]])) as unknown as Record<FarmPlant, readonly (() => Shape)[]>),
};
/** The items, standing on the ground. */
export const CROP_ITEMS = {
  dewberry: () => { const a = dewberry(0.17, [0, 0.25, 0]); return { ...a, solid: join([a.solid, round(petal({ long: 0.26, wide: 0.17, thick: 0.016, bend: -0.3, lobes: 2.4, rows: 9, sides: 8 }), LIGHT, [0.02, 0.42, 0], [0.3, 0, -1.1], 1, veined)]) }; },
  bellsquash: () => ({ solid: bell(0.46, [0, 0, 0], [0.05, 0.2, 0.06]) }),
  moonmorel: () => morel(0.47),
  cloudberry: () => cloudberry(0.18, [0, 0.24, 0], 14, 12),
  starberry: () => ({ solid: starberry(0.48, [0, 0.48, 0], [0, 0.35, 0], RUBY, true) }),
  dewberry_seed: seeds('dewberry'), bellsquash_seed: seeds('bellsquash'), moonmorel_seed: seeds('moonmorel'), cloudberry_seed: seeds('cloudberry'), starberry_seed: seeds('starberry'),
  ...FARM_FRUIT,
  ...(Object.fromEntries(Object.keys(FARM_PLANTS).map(crop => [`${crop}_seed`, seeds(crop as FarmPlant)])) as Record<`${FarmPlant}_seed`, () => Shape>),
} satisfies Record<string, () => { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }>;
