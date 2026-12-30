// Bags, rolls and other things that Ondalo carries, in the softer look of soft.ts. Also the two items it trades.
import * as THREE from 'three';
import { ball } from './face';
import { bare, join, put } from './shapes';
import { blend, board, cut, soft, surface, tube, turned, type Corner, type Three, type Tones } from './soft';

type Point = { x: number; y: number; z: number };
export type Field = (p: Point) => number;
type Paint = (corner: Corner) => void;
export const FLAT: Three = [0, 0, 0], SIDES = [-1, 1] as const;

export const CLOTHS = {
  canvas: [0x9a7a5c, 0xdcbf92, 0xf0dcb4], leather: [0x5e3d33, 0x99654a, 0xbd8861], dark: [0x452e30, 0x6d4a40, 0x8d6551], teal: [0x2c5a63, 0x4f8f8d, 0x80b9ab], rust: [0x7d3c37, 0xbb6650, 0xd98d6c],
  brass: [0x946130, 0xd9aa55, 0xf3d68c], cream: [0xb7a08c, 0xf0dfc2, 0xfff3dd], wood: [0x6b4634, 0xb98a58, 0xd9ae78], blue: [0x3b5478, 0x6d8db3, 0x9db9d2], navy: [0x274a5c, 0x477a88, 0x74a6a8],
  dusk: [0x6a3f4c, 0xa0626c, 0xc48a88], mustard: [0x8a6330, 0xc79a4e, 0xe6c47e], moon: [0x33485f, 0x5c7f98, 0x8bb0bf], pale: [0xb59c9c, 0xeedccb, 0xfff2e2],
} as const satisfies Record<string, Tones>;

const known = new Map<number, THREE.Color>();
const color = (hex: number) => { let c = known.get(hex); if (!c) known.set(hex, c = new THREE.Color(hex)); return c; };
/** Brings a corner this far toward other tones. */
export const tint = (c: Corner, [deep, main, pale]: Tones, share: number) => { c.deep.lerp(color(deep), share); c.main.lerp(color(main), share); c.pale.lerp(color(pale), share); };
export const step = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Tones with clean steps, for large round parts: see SOFT in ink.ts. */
export function soften(shape: THREE.BufferGeometry, tones: Tones, paint?: Paint) {
  const out = soft(shape, tones, paint), pale = out.getAttribute('aPale').array as Float32Array;
  for (let i = 0; i < pale.length; i += 3) pale[i]! += 4;
  return out;
}
export const skin = (field: Field, min: Three, max: Three, fine: number, tones: Tones, paint?: Paint) => soften(surface(field, min, max, fine), tones, paint);
export const place = (shape: THREE.BufferGeometry, tones: Tones, at: Three = FLAT, turn: Three = FLAT, size: Three = [1, 1, 1], paint?: Paint) => put(soften(shape, tones, paint), at, turn, size);
export const rope = (points: readonly Three[], thick: number, tones: Tones) => soften(tube(points, () => thick, 12, 7), tones);

/** An egg, a rod that may get thinner, and several of those that flow into each other. */
export function egg([x, y, z]: Three, [a, b, c]: Three, turn: Three = FLAT): Field {
  const back = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)).invert(), v = new THREE.Vector3();
  return p => {
    v.set(p.x - x, p.y - y, p.z - z).applyQuaternion(back);
    const far = Math.hypot(v.x / a, v.y / b, v.z / c), slope = Math.hypot(v.x / a ** 2, v.y / b ** 2, v.z / c ** 2);
    return slope < 1e-6 ? -Math.min(a, b, c) : far * (far - 1) / slope;
  };
}
export const rod = (a: Three, b: Three, from: number, to: number): Field => p => {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], px = p.x - a[0], py = p.y - a[1], pz = p.z - a[2], along = Math.max(0, Math.min(1, (px * x + py * y + pz * z) / (x * x + y * y + z * z)));
  return Math.hypot(px - x * along, py - y * along, pz - z * along) - from - (to - from) * along;
};
export const merged = (soft: number, first: Field, ...others: Field[]): Field => p => others.reduce((d, f) => blend(d, f(p), soft), first(p));
const box = ([x, y, z]: Three, [w, t, d]: Three, round: number, bulge = 0): Field => p => {
  const up = p.y - y, more = bulge * (1 - Math.min(1, (up / t) ** 2)), a = Math.abs(p.x - x) - w - more + round, b = Math.abs(up) - t + round, c = Math.abs(p.z - z) - d - more + round;
  return Math.hypot(Math.max(0, a), Math.max(0, b), Math.max(0, c)) + Math.min(0, Math.max(a, b, c)) - round;
};

const buckle = ([x, y, z]: Three, size = 1) => place(new THREE.TorusGeometry(0.03 * size, 0.0085 * size, 5, 4), CLOTHS.brass, [x, y, z], [0, 0, Math.PI / 4]);
function pocket([x, y, z]: Three, [w, t, d]: Three, body: Tones, flap: Tones) {
  const f = box([x, y, z], [w, t, d], 0.05, 0.02), low: Three = [x - w - 0.07, y - t - 0.07, z - d - 0.07], high: Three = [x + w + 0.07, y + t + 0.07, z + d + 0.07];
  return [skin(f, low, high, 0.026, body), skin(p => cut(f(p) - 0.014, y + t * 0.25 - p.y, 0.03), low, high, 0.022, flap), buckle([x, y + t * 0.22, z + (z < 0 ? -d - 0.03 : d + 0.03)], 0.8)];
}
interface Sack { /** Two pockets on its back, and one on each side. */ pockets?: boolean; sides?: boolean; /** How far down its flap comes. */ flap?: number }
/** A soft rucksack from its middle and half its size. The side with pockets looks to -z. Each part is made only when it is asked for. */
export function sack([x, y, z]: Three, [w, t, d]: Three, body: Tones, over: Tones, { pockets = true, sides = true, flap = 0.3 }: Sack = {}): (() => THREE.BufferGeometry[])[] {
  const plain = box([x, y, z], [w, t, d], Math.min(w, d) * 0.8, w * 0.15), bag: Field = p => plain(p) + Math.sin(p.x * 11 + p.y * 5) * Math.sin(p.y * 9 + p.z * 7) * 0.008, fine = Math.max(0.02, w / 14);
  const low: Three = [x - w * 1.12 - 0.12, y - t * 1.12 - 0.12, z - d * 1.12 - 0.12], high: Three = [x + w * 1.12 + 0.12, y + t * 1.12 + 0.12, z + d * 1.12 + 0.12], back = z - d - w * 0.07, from = y + t * (1 - flap * 2);
  return [
    () => [skin(bag, low, high, fine, body, c => tint(c, [body[0], body[0], body[1]], step(y - t * 0.55, y - t, c.p.y) * 0.55))],
    // The flap lies over the top, a little thicker, with a wavy lower edge.
    () => [skin(p => cut(bag(p) - 0.024, from - Math.cos((p.x - x) / w * 3.1) * 0.03 + t * flap * 0.9 * step(z - d * 0.5, z + d * 0.7, p.z) - p.y, 0.035), [low[0], from - 0.12, low[2]], high, Math.min(fine, 0.024), over)],
    ...(pockets ? SIDES.map(s => () => [...pocket([x + s * w * 0.47, y - t * 0.48, back - 0.02], [w * 0.38, t * 0.3, 0.07], body, over), place(board(0.05, t * 0.95, 0.018, 0.008), CLOTHS.dark, [x + s * w * 0.47, y + t * 0.22, back - 0.028]), buckle([x + s * w * 0.47, y - t * 0.03, back - 0.045])]) : []),
    ...(sides ? SIDES.map(s => () => pocket([x + s * (w * 1.1 + 0.03), y - t * 0.42, z], [w * 0.3, t * 0.33, 0.08], body, over)) : []),
  ];
}
/** A rolled blanket with two straps around it. */
export const roll = (long: number, r: number, tones: Tones, at: Three) => [
  place(turned([[0, -long / 2], [r * 0.8, -long / 2], [r, -long / 2 + 0.03], [r, -long / 4], [r, 0], [r, long / 4], [r, long / 2 - 0.03], [r * 0.8, long / 2], [0, long / 2]], 18, 18), tones, FLAT, [0, 0, Math.PI / 2]),
  ...SIDES.flatMap(s => [...[0.68, 0.34].map(k => bare(place(new THREE.TorusGeometry(r * k, r * 0.07, 5, 18), [tones[0], tones[0], tones[1]], [s * (long / 2 + 0.002), 0, 0], [0, Math.PI / 2, 0]))),
    place(new THREE.TorusGeometry(r * 1.03, 0.022, 6, 20), CLOTHS.dark, [s * long * 0.27, 0, 0], [0, Math.PI / 2, 0], [1, 1, 1.6])]),
].map(p => put(p, at));
export const scroll = (long: number, r: number, at: Three, turn: Three) => [
  place(new THREE.CylinderGeometry(r, r, long, 18, 1).translate(0, long / 2, 0), CLOTHS.cream, at, turn), put(bare(place(new THREE.CylinderGeometry(r * 0.6, r * 0.6, 0.004, 14), CLOTHS.leather, [0, long + 0.001, 0])), at, turn),
  put(place(new THREE.TorusGeometry(r * 1.03, 0.011, 5, 14), CLOTHS.rust, [0, long * 0.45, 0], [Math.PI / 2, 0, 0]), at, turn),
];
export const pot = (at: Three, r: number) => place(turned([[0, 0], [r * 0.7, 0], [r, r * 0.45], [r * 0.98, r * 1.1], [r * 1.08, r * 1.2], [r * 0.9, r * 1.2], [0, r * 0.95]], 16, 18), CLOTHS.blue, at);

/** How far a point is from the edge of a shape with straight sides, given by its corners in turn, below zero inside. */
const within = (corners: readonly (readonly [number, number])[], x: number, y: number) => {
  let far = Infinity, inside = false;
  corners.forEach(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length]!, ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    far = Math.min(far, Math.hypot(x - ax - ex * t, y - ay - ey * t));
    if (ay > y !== by > y && x < ax + ex * (y - ay) / ey) inside = !inside;
  });
  return inside ? -far : far;
};
const STONE: Tones = [0x5a547a, 0xa59aa8, 0xddd2cf], SPIRIT: Tones = [0x6fc4dc, 0xb5f0f2, 0xf2fffb], NIGHT: Tones = [0x1d1830, 0x2c2745, 0x413a5e];
/** A round river stone, worn into a button. A small spirit in the shape of a house lives in it and looks out. It stands up and faces +z. */
export function homewardButton() {
  const Y = 0.3, house = [[-0.09, -0.1], [0.09, -0.1], [0.09, 0.03], [0.12, 0.03], [0, 0.135], [-0.12, 0.03], [-0.09, 0.03]] as const;
  /** Its corners are round, because it is counted from a little farther out. */
  const at = (p: Point) => within(house, p.x, p.y - Y) - 0.03;
  const pebble: Field = p => {
    const x = p.x, y = p.y - Y, turn = Math.atan2(y, x), r = Math.hypot(x, y), wide = 0.268 + Math.sin(turn * 2 + 0.6) * 0.008 + Math.sin(turn * 3 - 0.8) * 0.006, a = r - wide + 0.075, b = Math.abs(p.z) - 0.085 + 0.075;
    const body = Math.hypot(Math.max(0, a), Math.max(0, b)) + Math.min(0, Math.max(a, b)) - 0.075;
    // A soft dish inside the rim, and the hollow that the spirit sits in.
    return cut(cut(body, -(Math.hypot(Math.max(0, r - 0.175), p.z - 0.11) - 0.05), 0.03), -Math.max(at(p) - 0.016, 0.035 - p.z), 0.012);
  };
  const spirit: Field = p => { const a = at(p), b = Math.abs(p.z - 0.045) - 0.012, r = 0.02; return Math.hypot(Math.max(0, a + r), Math.max(0, b + r * 0.5)) + Math.min(0, Math.max(a + r, b + r * 0.5)) - r; };
  const dark = (x: number, y: number, size: Three) => bare(place(ball(12, 8), NIGHT, [x, Y + y, 0.071], FLAT, size));
  return {
    solid: join([skin(pebble, [-0.32, Y - 0.32, -0.12], [0.32, Y + 0.32, 0.12], 0.015, STONE, c => { const far = at(c.p); if (far < 0.014 && c.p.z > 0.02) tint(c, NIGHT, 0.85); else if (far < 0.06 && c.p.z > 0) tint(c, SPIRIT, 0.45 * (1 - step(0.012, 0.06, far))); }),
      ...SIDES.map(s => dark(s * 0.05, -0.02, [0.02, 0.03, 0.008])), dark(0, -0.058, [0.013, 0.008, 0.006]),
      // Specks, as in a stone from a river.
      ...([[-0.2, 0.09, 0.013], [-0.178, 0.125, 0.008], [0.2, -0.085, 0.012], [0.12, -0.195, 0.009], [-0.1, -0.205, 0.012], [0.165, 0.155, 0.01]] as const).map(([x, y, r]) => bare(place(ball(10, 6), [STONE[0], 0x7d748f, 0x8d839c], [x, Y + y, 0.08], FLAT, [r, r * 0.8, 0.008])))]),
    glow: join([skin(spirit, [-0.18, Y - 0.16, 0], [0.18, Y + 0.2, 0.09], 0.013, SPIRIT)]),
  };
}
/** A rucksack with a second one sewn on below its flap. */
export const deeperBackpack = () => ({ solid: join([
  ...sack([0, 0.3, 0], [0.23, 0.27, 0.14], CLOTHS.canvas, CLOTHS.leather, { flap: 0.22, pockets: false }).flatMap(part => part()), ...roll(0.5, 0.075, CLOTHS.teal, [0, 0.645, 0]),
  ...pocket([0, 0.2, 0.17], [0.14, 0.11, 0.05], CLOTHS.canvas, CLOTHS.leather), ...SIDES.flatMap(s => [place(board(0.034, 0.27, 0.018, 0.008), CLOTHS.dark, [s * 0.13, 0.41, 0.18]), buckle([s * 0.13, 0.33, 0.2], 0.9)]),
]) });
const LINEN: Tones = [0x9c8a66, 0xddcda2, 0xf3e9c8], AMBER: Tones = [0xa8541f, 0xf0a035, 0xffd98a], SILVER: Tones = [0x5b6f92, 0xb4c8dc, 0xf0f8ff], SAGE: Tones = [0x48694f, 0x86a876, 0xb5cd9b], GOLDWOOD: Tones = [0xa8641c, 0xf2b63c, 0xffe79a];
/** Two straps down the front, each with a buckle. */
const straps = (w: number, up: number, low: number, z: number, tones: Tones = CLOTHS.dark) => SIDES.flatMap(s => [place(board(0.034, up - low, 0.018, 0.008), tones, [s * w, (up + low) / 2, z]), buckle([s * w, low + 0.05, z + 0.02], 0.9)]);
/** Ondalo's three backpacks, each larger than the one before. The first is a plain sack of flax with a wooden toggle and a sprig of its flowers. */
export const flaxBackpack = () => ({ solid: join([
  ...sack([0, 0.23, 0], [0.18, 0.2, 0.12], LINEN, SAGE, { flap: 0.27, pockets: false, sides: false }).flatMap(part => part()),
  rope([[-0.07, 0.42, 0.02], [-0.05, 0.5, 0], [0.05, 0.5, 0], [0.07, 0.42, 0.02]], 0.014, CLOTHS.leather),
  place(board(0.04, 0.16, 0.018, 0.008), CLOTHS.leather, [0, 0.3, 0.155]), place(ball(14, 10), CLOTHS.wood, [0, 0.235, 0.175], FLAT, [0.045, 0.028, 0.022]),
]) });
/** The second: leather over flax, side pockets, a blanket on top, and a large piece of amber for a clasp. */
export const amberBackpack = () => ({ solid: join([
  ...sack([0, 0.28, 0], [0.22, 0.25, 0.14], LINEN, CLOTHS.rust, { flap: 0.25, pockets: false }).flatMap(part => part()), ...roll(0.46, 0.07, CLOTHS.teal, [0, 0.6, 0]),
  ...straps(0.13, 0.5, 0.26, 0.18),
  place(new THREE.TorusGeometry(0.06, 0.014, 8, 18), CLOTHS.brass, [0, 0.29, 0.19]), place(ball(16, 12), AMBER, [0, 0.29, 0.19], FLAT, [0.055, 0.055, 0.038]),
]) });
/** The best: a frame of golden wood, two rolls, silver fittings and a pocket sewn on below its flap. */
export const goldenBackpack = () => ({ solid: join([
  // The frame shows at both sides and above.
  ...SIDES.map(s => rope([[s * 0.27, 0.03, -0.08], [s * 0.285, 0.4, -0.09], [s * 0.25, 0.86, -0.08]], 0.027, GOLDWOOD)), rope([[-0.26, 0.8, -0.08], [0, 0.85, -0.08], [0.26, 0.8, -0.08]], 0.024, GOLDWOOD),
  ...sack([0, 0.33, 0], [0.25, 0.29, 0.15], LINEN, CLOTHS.navy, { flap: 0.22 , pockets: false }).flatMap(part => part()),
  ...roll(0.52, 0.075, CLOTHS.dusk, [0, 0.7, 0.01]), ...roll(0.44, 0.06, CLOTHS.mustard, [0, 0.07, 0.2]),
  ...pocket([0, 0.24, 0.19], [0.13, 0.09, 0.045], LINEN, CLOTHS.navy), ...straps(0.17, 0.58, 0.38, 0.19, CLOTHS.leather),
  // A golden leaf on the flap.
  place(ball(14, 10), GOLDWOOD, [0, 0.47, 0.195], [0, 0, -0.5], [0.035, 0.06, 0.016]), rope([[-0.045, 0.4, 0.2], [0, 0.46, 0.215], [0.03, 0.52, 0.205]], 0.006, SILVER),
]) });
/** The gatherer's bags, from the first to the last: a round shoulder bag of flax cloth. Each is a little fuller than the one before, and closes with what it was made of. */
function gatherBag(size: number, cloth: Tones, flap: Tones, clasp: () => THREE.BufferGeometry[]) {
  const w = 0.25 * size, t = 0.2 * size, y = t + 0.02, z = 0.13 * size, blue: Tones = [0x3d6fb5, 0x7db4ec, 0xcfe8fd], green: Tones = [0x2c6a4c, 0x74b257, 0xa9cf6c];
  const strap = Array.from({ length: 9 }, (_, i): Three => { const a = Math.PI * i / 8; return [Math.cos(a) * w * 0.98, y + t * 0.62 + Math.sin(a) * 0.24, -0.02]; });
  const sprig = (x: number, up: number, turn: number, r: number) => [
    ...Array.from({ length: 5 }, (_, i) => { const a = (i + turn) / 5 * Math.PI * 2; return place(ball(10, 8), blue, [x + Math.sin(a) * r, up + Math.cos(a) * r, 0.01], FLAT, [r * 0.68, r * 0.68, 0.02]); }), place(ball(8, 6), CLOTHS.brass, [x, up, 0.03], FLAT, [r * 0.42, r * 0.42, 0.016])];
  const top = y + t * 0.95;
  return { solid: join([
    ...sack([0, y, 0], [w, t, z], cloth, flap, { flap: 0.27, pockets: false, sides: false }).flatMap(part => part()),
    place(tube(strap, () => 0.02, 24, 8), CLOTHS.leather),
    // What was just picked looks out of it.
    ...[[-0.15, 0.13, 0.2], [-0.05, 0.19, 0.6]].flatMap(([x, up, turn]) => [rope([[x! * 0.8, top - 0.06, -0.01], [x!, top + up!, 0]], 0.008, green), ...sprig(x!, top + up!, turn!, 0.036)]),
    place(ball(10, 8), green, [0.07, top + 0.05, 0], [0, 0, -0.5], [0.03, 0.1, 0.012]), place(ball(10, 8), green, [0.0, top + 0.05, 0], [0, 0, 0.25], [0.028, 0.09, 0.012]),
    ...clasp().map(part => put(part, [0, y - t * 0.02, z * 1.13 + 0.03])),
  ]) };
}
export const gatherBagShape = () => gatherBag(0.86, LINEN, SAGE, () => [place(ball(14, 10), CLOTHS.wood, FLAT, FLAT, [0.045, 0.045, 0.02])]);
export const amberGatherBag = () => gatherBag(0.96, LINEN, CLOTHS.mustard, () => [place(new THREE.TorusGeometry(0.052, 0.013, 8, 18), CLOTHS.brass), place(ball(14, 10), AMBER, FLAT, FLAT, [0.046, 0.046, 0.032])]);
export const silverGatherBag = () => gatherBag(1.06, LINEN, CLOTHS.navy, () => [place(board(0.1, 0.12, 0.022, 0.01), SILVER, [0, -0.06, 0]), place(ball(12, 8), CLOTHS.navy, [0, 0, 0.02], FLAT, [0.018, 0.018, 0.012]), ...SIDES.map(s => place(board(0.03, 0.11, 0.016, 0.006), SILVER, [s * 0.14, -0.03, -0.012]))]);
/** The Cooking Book: thick and well used, with a little pot on its cover, a ribbon and a spot of soup. It stands up and faces +z. */
export function cookingBook() {
  const cover: Tones = [0x6e3a34, 0xa8574a, 0xcf8168], paper: Tones = [0xcdb084, 0xf3e4bd, 0xfffaf0], y = 0.31;
  return { solid: join([
    ...SIDES.map(s => place(board(0.44, 0.56, 0.035, 0.03), cover, [0, y, s * 0.075])), place(board(0.4, 0.51, 0.12, 0.02), paper, [0.012, y, 0]), place(board(0.05, 0.56, 0.17, 0.024), cover, [-0.205, y, 0]),
    ...[-0.17, 0.17].map(up => place(board(0.448, 0.035, 0.012, 0.005), CLOTHS.brass, [0, y + up * 1.3, 0.096])),
    place(turned([[0, -0.075], [0.075, -0.07], [0.108, -0.01], [0.1, 0.045], [0.112, 0.055], [0, 0.06]], 12, 20), CLOTHS.navy, [0.015, y - 0.02, 0.095], FLAT, [1, 1, 0.3]), ...[-0.045, 0.015, 0.075].map((x, i) => place(tube([[x, y + 0.06, 0.1], [x + 0.018, y + 0.095, 0.1], [x - 0.01, y + 0.125 + 0.012 * (i % 2), 0.1]], () => 0.0085, 8, 6), CLOTHS.cream)),
    place(board(0.045, 0.17, 0.012, 0.004), CLOTHS.mustard, [0.1, 0.0, 0.03], [0.1, 0, -0.1]),
  ]) };
}
