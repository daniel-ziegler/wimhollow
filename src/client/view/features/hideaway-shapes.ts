// The hiding places that belong to one area each, as Becca chose them from pictures: two for most areas, and what lies in them is gone once somebody has looked. finds.ts draws them, with the hollow log.
import * as THREE from 'three';
import { noise } from '../../../rules/forest';
import type { HideawayLook } from '../../../rules/hideaways';
import { clamp } from '../../../rules/numbers';
import { bare, creased, crystal, outward, put } from '../shapes';
import { petal, rings, soft, toward, tube, turned, type Three, type Tones, type Corner } from '../soft';

type Shape = THREE.BufferGeometry;
type At = readonly [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), C = (c: number) => new THREE.Color(c), TAU = Math.PI * 2;
const DARK: Tones = [0x35262c, 0x463238, 0x543c42], GOLD: Tones = [0xb87a28, 0xe8ae48, 0xfadb8c], LEAF: Tones = [0x2f7446, 0x4a9a54, 0x7cba62], BARK: Tones = [0x5a3a2c, 0x8a5d42, 0xb08562], WOOD: Tones = [0xa87a50, 0xd6aa76, 0xecd0a0], STONE: Tones = [0x6d6379, 0xa89a92, 0xd2c4ac];
const SNOW: Tones = [0xa3b6e2, 0xdbe5f5, 0xfbfdff], BLUE: Tones = [0x2c6f86, 0x4fa9b8, 0x9adbd8], RED: Tones = [0x9c2f45, 0xd2546a, 0xf39aa2];
/** Marks what somebody takes out. */
const loot = (shape: Shape): Shape => { shape.userData.loot = true; return shape; };
const rnd = (i: number, s: number) => noise(i * 7.31 + s * 3.7, s * 11.13 + i * 1.7, 911);
const ball = (r: number, [x, y, z]: At, tones: Tones, size: At = [1, 1, 1], paint?: (c: Corner) => void) => put(soft(new THREE.SphereGeometry(r, r > 0.28 ? 22 : r > 0.13 ? 14 : 10, r > 0.28 ? 16 : r > 0.13 ? 10 : 7).scale(...size), tones, paint), [x, y, z]);
/** A dark opening that faces the front. */
const hole = (w: number, h: number, [x, y, z]: At, lean = 0, tones: Tones = DARK, floor = lean > -1 ? 0x8a6a50 : 0) => put(soft(new THREE.SphereGeometry(1, 24, 18).scale(w, h, 0.06), tones, c => { if (floor && c.p.y < -h * (0.3 + 0.1 * Math.sin(c.p.x / w * 4))) toward(c, C(floor), 0.6); }), [x, y, z], [lean, 0, 0]);
const acorn = ([x, y, z]: At, size = 1, turn = 0.4) => [soft(turned([[0, -0.13], [0.09, -0.07], [0.1, 0.03], [0, 0.07]]), GOLD), soft(turned([[0, 0.13], [0.02, 0.12], [0.1, 0.08], [0.125, 0.02], [0.02, 0.01]]), BARK)].map(s => loot(put(s, [x, y, z], [0.4, 0, turn], size)));
const berries = (at: readonly At[], tones: Tones, r = 0.07) => at.map(([x, y, z], i) => loot(ball(r * (0.85 + 0.3 * rnd(i, 3)), [x, y, z], tones)));
const gem = ([x, y, z]: At, size: number, tones: Tones, lean = 0, tall = 2.2) => put(soft(turned([[0, 0], [0.6, 0.02], [0.75, tall * 0.62], [0.42, tall * 0.86], [0, tall]], 10, 6), tones), [x, y, z], [0, 0.4, lean], size);
const tufts = (at: readonly At[], tones: Tones, long = 0.28): Shape[] => at.slice(0, tones[0] === 0 ? 1 : 0).flatMap(([x, , z], k) => [-0.55, 0.05, 0.6].map((bow, i) => put(soft(petal({ long: long + i * 0.05, wide: 0.075, bend: 0.5 }), tones), [x, 0, z], [0.4, k * 1.9 + bow, 0])));
/** A rock with flat sides and worn edges, as the boulders of the land. */
const stone = ([x, y, z]: At, size: At, seed: number, tones: Tones = STONE, moss = 0.45, turn: At = [0, 0, 0]) => {
  const planes = Array.from({ length: 15 }, (_, i) => { const up = 1 - 2 * (i + 0.5) / 15, a = i * 2.4 + rnd(i, seed + 2) * 1.1, f = Math.sqrt(1 - up * up); return { n: V(Math.cos(a) * f, up, Math.sin(a) * f), h: 0.78 + 0.24 * rnd(i, seed + 4) }; });
  return put(soft(rings(26, 40, (t, a) => {
    const f = Math.sin(t * Math.PI), d = V(-Math.cos(a) * f, -Math.cos(t * Math.PI), Math.sin(a) * f), sum = planes.reduce((s, { n, h }) => s + Math.max(0, d.dot(n) / h) ** 26, 0);
    return d.multiplyScalar(sum ** (-1 / 26)).multiply(V(...size));
  }), tones, c => { const m = c.n.y + 1.5 * (noise(c.p.x * 4.2 + seed, c.p.z * 4.2 + seed, 915) - 0.5); if (moss > 0.2 && m > 1.12 - moss * 0.35) for (const [k, s] of [[c.deep, 0x4c7a44], [c.main, 0x7da548], [c.pale, 0xa6c25c]] as const) k.copy(C(s)); }), [x, y, z], turn);
};
const snowOn = (c: Corner, from = 0.45) => { if (c.n.y > from) for (const [k, s] of [[c.deep, SNOW[0]], [c.main, SNOW[1]], [c.pale, SNOW[2]]] as const) k.copy(C(s)); };
/** A hollow bowl or stump: up the outside, over the rim and down inside. */
const hollow = (wide: number, tall: number, tones: Tones, rim: Tones, o: { flare?: number; rough?: number; low?: number; many?: number; paint?: (c: Corner) => void } = {}): Shape[] => {
  const { flare = 0, rough = 0.06, low = 0, many = 7, paint } = o, w = (a: number, t: number) => wide * (1 + flare * (1 - t) ** 3 * (1 + 0.5 * Math.sin(a * many))) * (1 + rough * Math.sin(a * many + 1) + rough * (noise(Math.cos(a) * 2, Math.sin(a) * 2 + t, 916) - 0.5));
  const top = (a: number) => tall * (1 + 0.14 * (noise(Math.cos(a) * 1.7 + 5, Math.sin(a) * 1.7, 917) - 0.5)) - low * Math.max(0, Math.sin(a)) ** 1.5;
  return [
    soft(rings(20, 44, (t, a) => V(-Math.cos(a) * w(a, t), t * top(a), Math.sin(a) * w(a, t))), tones, paint),
    soft(rings(4, 40, (t, a) => { const r = w(a, 1) * (1 - 0.2 * t); return V(-Math.cos(a) * r, top(a) + 0.03 * Math.sin(t * Math.PI), Math.sin(a) * r); }), rim),
    soft(rings(8, 40, (t, a) => { const r = w(a, 1) * (t > 0.7 ? 0.8 * (1 - t) / 0.3 : 0.8); return V(-Math.cos(a) * r, top(a) - Math.min(1, t / 0.7) * Math.min(tall * 0.6, 0.35), Math.sin(a) * r); }), DARK),
  ];
};

/** A low, uneven bank of the ground's own sand or snow. It has no line, and lies in the light just as the ground does, so that nobody sees where it ends. */
const drift = ([x, z]: readonly [number, number], wide: number, deep: number, high: number, seed: number, tones: Tones): Shape => {
  const edge = (a: number) => 1 + 0.7 * (noise(Math.cos(a) * 1.3 + seed, Math.sin(a) * 1.3, 941) - 0.5) + 0.35 * (noise(Math.cos(a) * 3.1, Math.sin(a) * 3.1 + seed, 942) - 0.5);
  const s = bare(soft(rings(8, 36, (t, a) => { const r = (1 - t) * edge(a); return V(-Math.cos(a) * r * wide, high * t ** 1.8 * (1 + 0.5 * (noise(Math.cos(a) * r * 2.3 + seed, Math.sin(a) * r * 2.3, 943) - 0.5)) - 0.012 + 0.012 * Math.min(1, t * 8), Math.sin(a) * r * deep); }), tones));
  const n = s.getAttribute('normal'), at = s.getAttribute('position'), up = V(0, 1, 0), v = V(0, 0, 0);
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).lerp(up, 1 - 0.55 * THREE.MathUtils.smoothstep(at.getY(i), 0.03, high)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return put(s, [x, 0, z]);
};
/** Honey that ran out between the grass. */
const puddle = () => {
  const edge = (a: number) => 1 + 0.2 * Math.sin(a * 2 + 0.6) + 0.17 * Math.sin(a * 3 + 2.2) + 0.09 * Math.sin(a * 5 + 1) + 0.05 * Math.sin(a * 9);
  const shape = bare(soft(rings(10, 72, (t, a) => { const r = 1 - t; return V(-Math.cos(a) * r * edge(a) * 0.42, 0.012 + 0.035 * (1 - r ** 6), Math.sin(a) * r * edge(a) * 0.23); }), [0xb87422, 0xd9962f, 0xf2c263]));
  shape.userData.ground = true;
  return put(shape, [0.12, 0, 0.36]);
};
const SAND: Tones = [0xf0cd90, 0xfada9c, 0xffe4a8], DRIFT: Tones = [0xd8e2f4, 0xf6f9ff, 0xffffff];
/** What the ground heaped up around some of them. Not calmed by `settled`, since it has to stay the color of the ground. */
const BANKS: { readonly [L in HideawayLook]?: () => Shape[] } = {
  spiralshell: () => [drift([-0.1, 0.06], 0.36, 0.2, 0.09, 2, SAND)],
  barrel: () => [drift([-0.34, 0.14], 0.36, 0.5, 0.13, 3, SAND), drift([0.1, 0.44], 0.36, 0.16, 0.05, 9, SAND)],
  snowhole: () => [drift([-0.7, 0.24], 0.62, 0.42, 0.2, 3, DRIFT), drift([0.72, 0.26], 0.55, 0.4, 0.18, 6, DRIFT), drift([0, 0.6], 0.6, 0.24, 0.05, 8, DRIFT)],
  bigcone: () => [drift([0.02, 0.04], 0.6, 0.44, 0.2, 4, DRIFT), drift([0.1, 0.5], 0.42, 0.2, 0.05, 7, DRIFT)],
  iceblock: () => [drift([-0.5, 0.34], 0.55, 0.32, 0.14, 3, DRIFT), drift([0.52, 0.3], 0.5, 0.32, 0.13, 6, DRIFT)],
};
/** Everything, facing the front (+z). */
/** Toward the edges of a petal and along it: fine streaks, a pale edge, and deeper color where it grows out. */
const streaked = (seed: number, edge: number, foot: number) => (c: Corner) => {
  const { x, y } = c.l, fine = noise(x * 7 + seed * 3.1, y * 1.3 + seed, 951);
  if (fine > 0.56 && y < 0.86) toward(c, C(foot), 0.34); if (Math.abs(x) < 0.09 && y < 0.8) toward(c, C(foot), 0.3);
  toward(c, C(foot), 0.55 * clamp(0.42 - y) / 0.42); if (Math.abs(x) > 0.9 || y > 0.95) toward(c, C(edge), 0.6);
};
/** A leaf's ribs, lighter on one half, with a few brown spots. */
const ribbed = (seed: number) => (c: Corner) => {
  const { x, y } = c.l, side = Math.abs(x), rib = (y * 6.5 - side * 1.7 + 9) % 1;
  if (side < 0.1) toward(c, C(0xb5d98a), 0.55); else if (rib < 0.2) toward(c, C(0x2a6640), 0.42); else if (x > 0) toward(c, C(0x9ccc6c), 0.22);
  if (noise(x * 2.6 + seed * 5, y * 6 + seed, 952) > 0.8) toward(c, C(0x9a7a3c), 0.5);
};
/** Leaves or petals around a middle, `lean` out from upright, no two quite alike. */
const whorl = (many: number, lean: number, from: number, out: number, shape: Parameters<typeof petal>[0], tones: Tones, paint: (seed: number) => (c: Corner) => void): Shape[] => Array.from({ length: many }, (_, i) => {
  const own = (s: number) => rnd(i + many * 3, s) - 0.5;
  return put(put(soft(petal({ rows: 12, sides: 14, ...shape, long: shape.long * (1 + own(71) * 0.3), wide: shape.wide * (1 + own(72) * 0.2), bend: (shape.bend ?? 0) + own(73) * 0.3 }), tones, paint(i + many)), [0, 0, out], [lean + own(74) * 0.2, 0, own(75) * 0.12]), [0, 0, 0], [0, from + (i + own(76) * 0.35) / many * TAU, 0]);
});
/** A petal that lies on a bud as tall as `tall`. layer: how many petals are below it. */
const wrapped = (a: number, wide: number, long: number, layer: number, seed: number, tones: Tones, paint: (c: Corner) => void, tall = 1.16): Shape => {
  const egg = (h: number) => 0.5 * Math.sin(Math.PI * Math.min(1, 0.1 + h * 0.9)) ** 0.72 * (1 - 0.32 * h);
  return soft(rings(16, 16, (t, round) => {
    const k = Math.cos(round) * (1 - 0.12 * Math.abs(Math.sin(round * 2))), u = Math.min(1, t * 1.02), half = wide * (u < 0.45 ? 0.62 + 0.38 * Math.sin(u / 0.45 * Math.PI / 2) : Math.max(0, Math.cos((u - 0.45) / 0.55 * Math.PI / 2)) ** 0.62), wave = 1 + 0.07 * Math.sin(u * 9 + seed * 2) * Math.abs(k);
    const h = u * long, turn = a + h * 0.75 + k * half * wave, open = 0.045 * Math.abs(k) ** 3 + 0.05 * clamp((u - 0.8) * 5) * (long < 0.95 ? 1 : 0), r = egg(h) + 0.016 * layer + open + Math.sin(round) * 0.014;
    return V(Math.sin(turn) * r, 0.03 + h * tall, Math.cos(turn) * r);
  }, (t, round) => V(Math.cos(round), t, Math.sin(round))), tones, paint);
};
const PINK: Tones = [0xc9487f, 0xf478a6, 0xffb8ca], ROSE: Tones = [0xb53672, 0xe85a94, 0xfb9dbb], GREEN: Tones = [0x2a6b45, 0x4a9a54, 0x86c065];
/** An open sheet, turned over if it looks up. */
const facing = (sheet: Shape): Shape => {
  const list = sheet.index!, n = sheet.getAttribute('normal'); let up = 0;
  for (let i = 0; i < n.count; i++) up += n.getY(i);
  if (up > 0) { for (let i = 0; i < list.count; i += 3) { const a = list.getX(i); list.setX(i, list.getX(i + 1)); list.setX(i + 1, a); } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  return sheet;
};
/** The cap of a big mushroom, which broke off its stem. Its rim is wavy, and torn in one place. */
const CAP: Tones = [0x62397f, 0x9560b0, 0xc79ad6], GILLS: Tones = [0x8f6f98, 0xd2bcd0, 0xf0e2ea], FLESH: Tones = [0xb79aa8, 0xe6d6d2, 0xfaf0e6];
const capParts = (): Shape[] => {
  const curve = new THREE.CatmullRomCurve3([[0, 0.5], [0.3, 0.46], [0.54, 0.3], [0.63, 0.1], [0.61, 0.02], [0.52, 0.04]].map(([x, y]) => V(x!, y!, 0)), false, 'centripetal');
  const tear = (a: number) => { const d = Math.abs(Math.atan2(Math.sin(a - 0.75), Math.cos(a - 0.75))); return 0.2 * clamp(1 - d / 0.24) ** 0.7; };
  const on = (t: number, a: number) => {
    const p = curve.getPoint(t), low = clamp((t - 0.35) / 0.4), r = p.x * (1 + low * (0.05 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7) - tear(a))) + 0.05 * (noise(Math.cos(a) * 1.6 + 3, Math.sin(a) * 1.6 + t * 2, 953) - 0.5) * Math.min(1, t * 5);
    return V(Math.sin(a) * r, p.y + low * 0.03 * Math.sin(a * 4 + 2), Math.cos(a) * r);
  };
  const top = soft(rings(24, 72, on, (t, a) => V(a, t, 0)), CAP, c => {
    const { x: a, y: t } = c.l, line = noise(Math.cos(a) * 11, Math.sin(a) * 11 + t * 0.8, 954);
    if (t > 0.42 && line > 0.6) toward(c, C(0x5a3478), 0.4); if (t < 0.4 && noise(c.p.x * 6, c.p.z * 6, 955) > 0.62) toward(c, C(0xd9a8dc), 0.3);
    if (t > 0.8 || tear(a) > 0.1 && t > 0.68) toward(c, C(0xf0dcea), 0.6);
  });
  // Flakes that lie on it, thicker in their middle, with torn edges.
  const flakes = ([[0.04, 0.4, 0.13], [0.27, 0.2, 0.1], [0.25, 1.5, 0.085], [0.3, 2.6, 0.11], [0.26, 3.9, 0.09], [0.3, 5.2, 0.1], [0.5, 0.05, 0.075], [0.53, 0.72, 0.06], [0.47, 1.25, 0.08], [0.55, 1.95, 0.06], [0.5, 2.6, 0.07], [0.52, 3.5, 0.07], [0.5, 4.4, 0.07], [0.54, 5.1, 0.06], [0.48, 5.75, 0.08]] as const).map(([t, a, size], i) => {
    const at = on(t, a), out = on(t + 0.02, a).sub(on(Math.max(0, t - 0.02), a)).cross(on(t, a + 0.05).sub(on(t, a - 0.05))).normalize(); if (out.y < 0) out.negate();
    const flat = rings(4, 14, (u, b) => { const r = size * (0.75 + 0.5 * rnd(i, 83)) * (1 - u) ** 0.6 * (1 + 0.5 * (rnd(Math.round(b / TAU * 14) % 14 + i * 20, 81) - 0.5) + 0.22 * Math.sin(b * (2 + i % 2) + i)); return V(-Math.cos(b) * r, -0.012 + 0.04 * u ** 0.5, Math.sin(b) * r); });
    flat.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), out)).translate(at.x, at.y, at.z);
    return soft(flat, [0xb898c0, 0xeadce6, 0xfff6f4]);
  });
  // Gills stand out below it, and what is left of the stem is broken.
  const under = soft(facing(rings(6, 180, (t, a) => { const r = 0.12 + 0.47 * t, ridge = Math.abs(((a / TAU * 45) % 1) - 0.5) * 2; return V(Math.sin(a) * r * (1 - tear(a) * t), 0.11 - 0.05 * t - 0.055 * ridge * Math.sin(Math.min(1, t * 1.3) * Math.PI) ** 0.6, Math.cos(a) * r * (1 - tear(a) * t)); }, (t, a) => V(Math.abs(((a / TAU * 45) % 1) - 0.5) * 2, t, 0))), GILLS, c => { if (c.l.x < 0.45) toward(c, C(0x7a5a86), 0.7); });
  const stem = soft(rings(6, 24, (t, a) => { const k = Math.min(1, t * 1.6), r = t > 0.65 ? 0.14 * (1 - t) / 0.35 : 0.17 - 0.03 * k; return V(-Math.sin(a) * r, 0.14 - 0.25 * k - (t > 0.6 && t < 0.7 ? 0.07 * rnd(Math.round(a / TAU * 24) % 24, 82) : 0), Math.cos(a) * r); }), FLESH, c => { if (noise(Math.atan2(c.p.x, c.p.z) * 5, c.p.y * 2, 956) > 0.58) toward(c, C(0xa88a98), 0.5); });
  return [top, ...flakes, under, stem];
};
/** Small mushrooms of the same kind. */
const young = ([x, y, z]: At, size: number, lean: number): Shape[] => [
  soft(tube([[0, -0.02, 0], [lean * 0.05, 0.1, 0], [lean * 0.12, 0.2, 0]], t => 0.036 - 0.01 * t, 5, 8), FLESH), put(soft(turned([[0, 0.1], [0.07, 0.085], [0.12, 0.03], [0.13, -0.015], [0.1, -0.01], [0, 0.015]], 9, 18), CAP, c => { if (c.n.y < 0 || c.p.y < 0) toward(c, C(0xf0dcea), 0.7); else if (noise(c.p.x * 26, c.p.z * 26, 957) > 0.7) toward(c, C(0xf0dcea), 0.8); }), [lean * 0.12, 0.19, 0], [0, 0, -lean * 0.5]),
].map(s => put(s, [x, y, z], [0, 0, 0], size));

const MORE = {
  // The two oldest beside the log. Afterwards the bud is in bloom, and the cap lies on its back.
  bud(open) {
    const ground = whorl(5, 1.36, 0.3, 0.14, { long: 1, wide: 0.46, bend: 0.4, cup: 0.16, tip: 1.9 }, GREEN, ribbed);
    if (open) return [
      ...ground, ...[...whorl(6, 0.95, 0.8, 0.26, { long: 0.52, wide: 0.34, bend: 0.4, cup: 0.1, tip: 2.2 }, GREEN, ribbed),
        ...whorl(7, 1.12, 0, 0.14, { long: 0.94, wide: 0.52, bend: 0.5, cup: 0.18, tip: 1.2 }, ROSE, i => streaked(i, 0xf9cdd2, 0x8a2a58)), ...whorl(6, 0.66, 0.5, 0.12, { long: 0.76, wide: 0.46, bend: 0.45, cup: 0.2, tip: 1.2 }, PINK, i => streaked(i, 0xfde2dc, 0xa83c6b)),
        soft(turned([[0, 0.05], [0.22, 0.1], [0.27, 0.22], [0.16, 0.31], [0, 0.32]]), GOLD, c => { if (noise(c.p.x * 22, c.p.z * 22, 958) > 0.55) toward(c, C(0xa8651e), 0.5); }),
        ...Array.from({ length: 22 }, (_, i) => { const a = i * 2.4, r = 0.05 + 0.2 * Math.sqrt(i / 22), out = 0.25 * r / 0.25; return [soft(tube([[Math.sin(a) * r, 0.26, Math.cos(a) * r], [Math.sin(a) * (r + out * 0.3), 0.36, Math.cos(a) * (r + out * 0.3)]], () => 0.012, 2, 5), GOLD), ball(0.032, [Math.sin(a) * (r + out * 0.32), 0.38, Math.cos(a) * (r + out * 0.32)], GOLD)]; }).flat()].map(s => put(s, [0, 0.02, 0], [0.14, 0.4, 0])),
    ];
    const petals = [
      soft(rings(14, 24, (t, a) => { const r = 0.46 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.72 * (1 - 0.32 * t); return V(-Math.cos(a) * r, 0.03 + t * 1.12, Math.sin(a) * r); }), ROSE),
      ...[0, 1, 2, 3].map(i => wrapped(i * TAU / 4 + 0.5, 1.0, 1.0, 0, i, PINK, streaked(i, 0xfde2dc, 0xb0416f))), ...[0, 1, 2, 3, 4].map(i => wrapped(i * TAU / 5 + 0.1, 0.8, 0.84 + 0.08 * rnd(i, 77), 1.6, i + 5, PINK, streaked(i + 5, 0xfbd9d6, 0x9c3563))), ...[0, 1, 2, 3].map(i => wrapped(i * TAU / 4 + 1.1, 0.62, 0.55 + 0.12 * rnd(i, 78), 3.2, i + 11, ROSE, streaked(i + 11, 0xf6aebf, 0x7e2650))),
      ...[0, 1, 2, 3, 4, 5].map(i => wrapped(i * TAU / 6 + 0.3, 0.42, 0.3 + 0.1 * rnd(i, 79), 4.8, i + 20, GREEN, ribbed(i + 20))),
    ];
    return [...ground, ...petals.map(s => put(s, [0, 0, 0], [0.16, 0, -0.1]))];
  },
  cap(open) {
    const beside = [...young([-0.62, 0, 0.3], 1.1, -0.6), ...young([-0.74, 0, 0.16], 0.75, -0.9), ...young([-0.5, 0, 0.46], 0.6, 0.4)];
    if (open) return [...capParts().map(s => put(s, [0, 0.42, 0], [Math.PI + 0.32, 0, 0.06])), ...beside]; // tipped toward the camera, so that its gills show
    // Propped up on a stone, so that it is dark below, with something round in there.
    return [...capParts().map(s => put(s, [0, 0.24, 0], [-0.42, 0, 0.08])), ...beside, put(soft(turned([[0, 0], [0.42, 0.01], [0.4, 0.12], [0, 0.14]]), DARK), [0, 0, -0.02]), stone([0.32, 0.1, 0.34], [0.19, 0.17, 0.15], 51, STONE, 0),
      ...([[-0.12, 0.09, 0.4, 0.085], [0.05, 0.08, 0.44, 0.07], [-0.02, 0.17, 0.36, 0.07]] as const).map(([x, y, z, r], i) => ball(r, [x, y, z], i === 1 ? GOLD : BLUE))];
  },
  // Giant Trees
  root() {
    const bark = (c: Corner) => { const m = c.n.y + 1.7 * (noise(c.p.x * 4 + 3, c.p.z * 5, 921) - 0.5); if (m > 0.95) for (const [k, s] of [[c.deep, 0x376840], [c.main, 0x5c9150], [c.pale, 0x86ad5e]] as const) k.copy(C(s)); };
    const root = (p: Three[], r: number) => soft(tube(p, t => r * (0.72 + 0.5 * Math.abs(t - 0.5)), 26, 16), [0x46302f, 0x6f4a40, 0x977058], bark);
    return [root([[-1.0, -0.1, 0.1], [-0.72, 0.32, 0.12], [-0.1, 0.72, 0.02], [0.52, 0.5, 0.06], [0.95, -0.1, 0.22]], 0.25), root([[-0.75, -0.1, -0.5], [-0.35, 0.35, -0.35], [0.1, 0.66, -0.1], [0.4, 0.3, -0.5], [0.6, -0.1, -0.7]], 0.2), root([[-0.42, 0.45, 0.1], [-0.48, 0.15, 0.32], [-0.62, -0.1, 0.55]], 0.11),
      hole(0.56, 0.44, [0, 0.16, -0.05]), ...acorn([-0.12, 0.12, 0.2], 1.25), ...acorn([0.16, 0.1, 0.25], 1.05, -0.7), ...acorn([0.02, 0.27, 0.12], 0.95, 1.4), ...tufts([[-0.95, 0, 0.35], [0.85, 0, 0.5]], LEAF, 0.34)];
  },
  giantacorn() {
    const nut = soft(turned([[0, 0], [0.2, 0.05], [0.42, 0.28], [0.46, 0.62], [0.42, 0.78], [0.3, 0.8]], 20, 32), [0x8a5426, 0xc98a43, 0xeec27c]);
    const cap = soft(turned([[0, 0.44], [0.05, 0.43], [0.1, 0.33], [0.36, 0.24], [0.53, 0.04], [0.5, -0.04], [0.3, 0]], 18, 32), BARK, c => { const a = Math.atan2(c.p.x, c.p.z); if (Math.sin(a * 14 + c.p.y * 26) * Math.sin(a * 14 - c.p.y * 26) > 0.25) toward(c, C(0x5a3a2c), 0.45); });
    return [put(nut, [0, 0, 0], [0.1, 0, -0.08]), put(cap, [-0.16, 0.9, -0.06], [-0.22, 0, 0.42]), hole(0.36, 0.1, [0.06, 0.81, 0.02], -1.2), ...berries([[0.16, 0.86, 0.16], [0.28, 0.85, 0.06], [0.05, 0.86, 0.2]], RED, 0.085), ...tufts([[-0.46, 0, 0.3], [0.45, 0, 0.32]], LEAF)];
  },
  // Birch Grove
  birchstump() {
    const paint = (c: Corner) => { if (c.p.y < 0.09 + 0.05 * Math.sin(Math.atan2(c.p.x, c.p.z) * 7)) toward(c, C(0x6d5f63), 0.6); };
    return [...hollow(0.42, 0.78, [0xa79ea6, 0xe4dcd8, 0xfbf7f0], [0xc79a6a, 0xe8c79a, 0xf6e4c2], { flare: 0.3, rough: 0.015, low: 0.24, many: 4, paint }), ...Array.from({ length: 13 }, (_, i) => { const a = -1.5 + (i * 0.79) % 3, y = 0.16 + (i * 0.37) % 0.42, r = 0.425 * (1 + 0.3 * (1 - y / 0.78) ** 3); return put(bare(soft(new THREE.SphereGeometry(1, 12, 8).scale(0.05 + 0.05 * rnd(i, 51), 0.014 + 0.012 * rnd(i, 52), 0.012), [0x3c363e, 0x4c444c, 0x5c545a])), [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0]); }), ...berries([[-0.1, 0.5, 0.12], [0.08, 0.52, 0.1], [0, 0.6, 0.02], [0.16, 0.48, 0.2]], [0x5a3a86, 0x8f63bd, 0xc9a5e2], 0.085), ...tufts([[-0.5, 0, 0.25], [0.5, 0, 0.3]], [0x4b4a80, 0x7d6cb4, 0xb6a2dc])];
  },
  leafpile() {
    const L: readonly Tones[] = [[0x8c8a34, 0xbdb246, 0xdcd06c], [0xa07c2c, 0xd0a53e, 0xe8c766], [0x7f9440, 0xa6b850, 0xc6d274], [0xa0642f, 0xc98a42, 0xe2ac62], [0x967030, 0xc2963c, 0xdfba5e]];
    const leaf = (i: number, x: number, y: number, z: number, lift: number) => put(put(soft(petal({ long: 0.17 + 0.1 * rnd(i, 21), wide: 0.12 + 0.05 * rnd(i, 22), thick: 0.008, rows: 3, sides: 4, bend: 0.25 + 0.5 * rnd(i, 23), cup: 0.12, tip: 2, belly: 0.4 }), L[Math.floor(rnd(i, 24) * 4.99)]!), [0, 0, 0], [Math.PI / 2 - lift + (rnd(i, 25) - 0.5) * 0.9, 0, (rnd(i, 26) - 0.5) * 0.9]), [x, y, z], [0, i * 2.4 + (rnd(i, 27) - 0.5) * 2.6, 0]);
    const high = (r: number, a: number) => 0.64 * Math.max(0, 1 - (r / (0.86 + 0.1 * Math.sin(a * 3 + 1))) ** 1.7);
    const pile = Array.from({ length: 430 }, (_, i) => { const a = i * 2.4 + rnd(i, 28), d = 0.92 * Math.sqrt((i + 0.5) / 430); return leaf(i, Math.sin(a) * d * 1.08, high(d, a) + 0.015 + 0.05 * rnd(i, 29), Math.cos(a) * d * 0.92, 0.15); });
    const strewn = Array.from({ length: 34 }, (_, i) => { const a = i * 2.4 + rnd(i, 30), d = 0.95 + 0.45 * rnd(i, 31); return leaf(i + 500, Math.sin(a) * d * 1.05, 0.03, Math.cos(a) * d * 0.95, 0.05); });
    return [ball(0.7, [0, -0.02, 0], [0x6e6a2c, 0x94862f, 0xb0a040], [1.05, 0.72, 0.9]), ...pile, ...strewn, ...acorn([-0.16, 0.46, 0.44], 1.1), ...acorn([0.28, 0.33, 0.56], 1, -0.8), ...berries([[0.06, 0.45, 0.48], [0.15, 0.41, 0.53], [0.05, 0.37, 0.56]], [0x5a3a86, 0x7d58a8, 0xa98bc8], 0.085)];
  },
  // Giant Flowers
  bell() {
    const P: Tones = [0x4a3a9c, 0x7c68cc, 0xb8a8ee], wave = (a: number, t: number) => 1 + 0.1 * t ** 5 * Math.cos(a * 5), wide = (t: number) => 0.14 + 0.34 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) + 0.12 * t ** 5;
    const at = (t: number, a: number, k: number) => V(-Math.cos(a) * wide(t) * wave(a, t) * k, Math.sin(a) * wide(t) * wave(a, t) * k, -0.55 + 1.05 * t + 0.05 * t ** 5 * Math.cos(a * 5));
    const bell = [soft(rings(24, 50, (t, a) => at(1 - t, a, 1)), P), soft(rings(20, 50, (t, a) => at(1 - t, a, 0.94)).scale(1, 1, 1), [0x33286e, 0x54449a, 0x7c68cc]), hole(0.33, 0.33, [0, 0, 0.05], 0, [0x2a2050, 0x362a64, 0x42357a]), ball(0.16, [0, 0, -0.56], LEAF, [1, 1, 0.7]), soft(tube([[0, 0, -0.6], [0.05, 0.12, -0.85], [0.3, 0.1, -1.05]], () => 0.05), LEAF)];
    return [...bell.map(s => put(put(s, [0, 0, 0], [0.12, 0, 0]), [0, 0.42, -0.02], [0, 0.45, 0])), ...berries([[0.16, 0.13, 0.4], [0.32, 0.12, 0.34], [0.24, 0.25, 0.3]], RED, 0.095), loot(ball(0.09, [0.36, 0.09, 0.66], GOLD)), ...tufts([[-0.6, 0, 0.3], [0.72, 0, 0.1]], LEAF, 0.34)];
  },
  seedpod() {
    const ribs = 9, pod = soft(rings(24, 54, (t, a) => { const r = [0.16, 0.42, 0.5, 0.42, 0.26].reduce((s, v, i, l) => { const x = t * (l.length - 1); return s + v * Math.max(0, 1 - Math.abs(x - i)); }, 0) * (1 + 0.05 * Math.cos(a * ribs)); return V(-Math.cos(a) * r, 0.04 + t * 0.86, Math.sin(a) * r); }), [0x4c7a52, 0x83ab6a, 0xc3d596]);
    const crown = Array.from({ length: ribs }, (_, i) => put(put(soft(petal({ long: 0.27, wide: 0.19, bend: 0.6, tip: 1 }), [0x7a5a3a, 0xb88d5a, 0xe2c08a]), [0, 0, 0.12], [1.15, 0, 0]), [0, 0.9, 0], [0, i / ribs * TAU, 0]));
    const crack = [hole(0.13, 0.27, [0.03, 0.42, 0.47], -0.05)];
    return [...[pod, ...crown, ball(0.15, [0, 0.93, 0], [0x7a5a3a, 0xb88d5a, 0xe2c08a], [1, 0.5, 1]), ...crack].map(s => put(s, [0, 0, 0], [0.12, 0, -0.16])), ...berries([[0.1, 0.36, 0.52], [0.05, 0.25, 0.53], [0.14, 0.05, 0.68], [-0.02, 0.05, 0.74], [0.3, 0.05, 0.6]], GOLD, 0.075), ...tufts([[-0.5, 0, 0.25], [0.55, 0, 0.2]], LEAF)];
  },
  // Boulder Brook
  nook: () => [stone([-0.56, 0.26, 0], [0.32, 0.38, 0.42], 1), stone([0.56, 0.22, 0.04], [0.3, 0.33, 0.4], 4), stone([0.02, 0.66, -0.04], [0.86, 0.17, 0.52], 7, STONE, 0.6, [0.08, 0, 0.06]), stone([0, 0.2, -0.36], [0.5, 0.36, 0.2], 9, STONE, 0), hole(0.36, 0.3, [0, 0.24, -0.04]), loot(gem([-0.06, 0.02, 0.18], 0.13, BLUE, 0.3)), loot(gem([0.1, 0.02, 0.2], 0.1, BLUE, -0.4)), ball(0.08, [0.2, 0.07, 0.34], STONE, [1.2, 0.7, 1]), ...tufts([[-0.86, 0, 0.24], [0.86, 0, 0.26]], LEAF)],
  // Honeywood
  comb() {
    const cell = (x: number, y: number, full: boolean) => [put(soft(new THREE.TorusGeometry(0.125, 0.036, 8, 6), GOLD), [x, y, 0.13], [0, 0, Math.PI / 6]), put(soft(new THREE.SphereGeometry(0.115, 12, 8).scale(1, 1, 0.3), full ? [0xc0701a, 0xf09a28, 0xffd274] : DARK), [x, y, full ? 0.13 : 0.1])];
    const cells = Array.from({ length: 4 }, (_, j) => Array.from({ length: [4, 5, 4, 3][j]! }, (_, i) => cell((i - ([4, 5, 4, 3][j]! - 1) / 2) * 0.225, 0.17 + j * 0.195, (i * 3 + j * 5) % 4 !== 0))).flat(2);
    const slab = put(soft(new THREE.SphereGeometry(1, 30, 18).scale(0.64, 0.5, 0.13), [0xa8641c, 0xd9973a, 0xf3c878]), [0, 0.44, 0.02]);
    return [...[slab, ...cells].map(s => put(s, [0, 0, 0], [-0.24, 0, 0.06])), puddle(), soft(tube([[0.2, 0.36, 0.2], [0.21, 0.2, 0.29], [0.18, 0.05, 0.36]], t => 0.035 + 0.02 * t), [0xc0701a, 0xf0a030, 0xffdc88]), ...tufts([[-0.66, 0, 0.2], [0.72, 0, 0.12]], LEAF)];
  },
  honeyjar() {
    const pot = soft(turned([[0, 0], [0.3, 0.02], [0.47, 0.24], [0.46, 0.5], [0.3, 0.7], [0.3, 0.78], [0.36, 0.84]], 22, 34), [0x8a4a32, 0xc27a52, 0xe8b088]);
    return [...[pot, hole(0.31, 0.31, [0, 0.83, 0], -Math.PI / 2, [0xc0701a, 0xf0a030, 0xffdc88])].map(s => put(s, [0, 0, 0], [0.18, 0, 0.2])), put(soft(turned([[0, 0.12], [0.1, 0.11], [0.36, 0.05], [0.38, 0], [0, 0]], 12, 30), WOOD, c => { const q = Math.hypot(c.p.x, c.p.z); if (Math.sin(q * 34) > 0.5) toward(c, C(0xa87a50), 0.45); }), [0.5, 0.2, 0.36], [1.12, 0.35, -0.12]), soft(tube([[-0.24, 0.84, 0.32], [-0.23, 0.62, 0.46], [-0.21, 0.42, 0.55]], t => 0.05 + 0.025 * t, 12, 10), [0xc0701a, 0xf0a030, 0xffdc88]), ...tufts([[-0.55, 0, 0.1], [0.4, 0, -0.2]], LEAF)];
  },
  // Thistle Down
  downnest() {
    const fluff = Array.from({ length: 110 }, (_, i) => { const a = i * 2.4, t = (i + 0.5) / 110, y = 0.08 + 0.72 * t, r = 0.56 * Math.sqrt(Math.max(0.05, 1 - (t * 1.5 - 0.5) ** 2)); if (Math.cos(a) > 0.6 && y < 0.56) return null; return ball(0.08 + 0.05 * rnd(i, 4), [Math.sin(a) * r, y, Math.cos(a) * r], [0xb7a7bd, 0xe2d8dc, 0xf8f2ec], [1.1, 0.8, 1]); }).filter((s): s is Shape => s !== null);
    const stalks = [[-0.62, 0.5, 0.05], [0.6, 0.66, 0.0], [0.42, 0.9, -0.3]].map(([x, h, z]) => [soft(tube([[x!, 0, z!], [x! * 1.05, h! * 0.6, z!], [x! * 1.2, h!, z!]], () => 0.03), LEAF), put(soft(turned([[0, 0], [0.11, 0.05], [0.1, 0.14], [0.02, 0.17]]), LEAF), [x! * 1.2, h!, z!]), put(soft(turned([[0, 0], [0.07, 0.02], [0.12, 0.14], [0, 0.1]]), [0x9c3f72, 0xd0669a, 0xeea0be]), [x! * 1.2, h! + 0.13, z!])]).flat();
    return [ball(0.5, [0, 0.36, -0.06], [0xa996b8, 0xe2d6e2, 0xffffff], [1.05, 0.8, 1]), ...fluff, hole(0.23, 0.2, [0, 0.33, 0.5]), ...berries([[0.12, 0.07, 0.68], [0.25, 0.07, 0.62], [0.2, 0.18, 0.6]], RED, 0.08), ...stalks];
  },
  burrow: () => [ball(0.72, [0, 0.06, -0.1], [0x6a4634, 0x9a6c4a, 0xc29a6c], [1.1, 0.62, 0.9], c => { if (c.n.y > 0.42 - 0.2 * noise(c.p.x * 6, c.p.z * 6, 925)) for (const [k, s] of [[c.deep, LEAF[0]], [c.main, LEAF[1]], [c.pale, LEAF[2]]] as const) k.copy(C(s)); }), hole(0.29, 0.23, [0, 0.2, 0.5], -0.3), ...acorn([0.36, 0.09, 0.66], 0.95, 1.2), ...berries([[-0.3, 0.06, 0.7], [-0.4, 0.06, 0.6]], RED, 0.065), stone([-0.1, 0.03, 0.78], [0.1, 0.06, 0.08], 2), ...tufts([[-0.6, 0, 0.42], [0.64, 0, 0.38]], LEAF), ...tufts([[0, 0, 0]], LEAF).map(s => put(s, [0.1, 0.48, -0.1]))],
  // Mushroom Forest
  trumpet() {
    const cup = (x: number, z: number, h: number, w: number, lean: number) => { const o = (t: number) => 0.09 + (w - 0.09) * t ** 2.4; return [
      soft(rings(18, 36, (t, a) => { const r = o(t) * (1 + 0.09 * t ** 4 * Math.sin(a * 5 + x * 9)); return V(-Math.cos(a) * r, t * h + 0.05 * t ** 6 * Math.sin(a * 5 + 1), Math.sin(a) * r); }), [0x9a4a6e, 0xd07a96, 0xf2b6b8], c => { if (Math.sin(Math.atan2(c.p.x, c.p.z) * 18) > 0.3) toward(c, C(0x9a4a6e), 0.25); }),
      soft(rings(12, 36, (t, a) => { const k = 1 - t, r = o(k) * 0.96 * (1 + 0.09 * k ** 4 * Math.sin(a * 5 + x * 9)) * (t > 0.7 ? (1 - t) / 0.3 : 1); return V(-Math.cos(a) * r, h * (0.45 + 0.555 * k) + 0.05 * k ** 6 * Math.sin(a * 5 + 1), Math.sin(a) * r); }), [0x7a3458, 0xb05a80, 0xe09aae])].map(s => put(s, [x, 0, z], [0.22, 0, lean])); };
    return [...cup(0, 0, 0.95, 0.52, -0.06), ...cup(-0.56, 0.2, 0.52, 0.3, 0.24), ...cup(0.5, 0.26, 0.4, 0.24, -0.3), ...berries([[-0.1, 0.9, 0.34], [0.1, 0.9, 0.32], [0, 0.96, 0.22]], BLUE, 0.1), loot(ball(0.08, [0.2, 0.92, 0.22], GOLD)), ...tufts([[-0.2, 0, 0.5]], [0x4d4a86, 0x7a6fb4, 0xa79ad4])];
  },
  // Glowing Deeps
  lampod() {
    const G: Tones = [0x2a9aa8, 0x7af0e4, 0xe4fff6], leaf = (a: number, lean: number, long: number) => put(put(soft(petal({ long, wide: 0.4, bend: -0.7, cup: 0.24, tip: 2, rows: 12, sides: 12 }), [0x2b3a7a, 0x4c62b0, 0x8ea4e0], c => toward(c, C(0x7af0e4), 0.5 * clamp((c.l.y - 0.6) * 2.4))), [0, 0, 0.2], [lean, 0, 0]), [0, 0.02, 0], [0, a, 0]);
    return [ball(0.29, [0, 0.42, 0], G, [1, 1.25, 1]), ...[0.62, 1.8, 3.1, 4.4, 5.65].map(a => leaf(a, 0.36, 0.95)), ...[-0.35, 1.2, 2.5, 3.8, 5].map(a => leaf(a, 1.15, 0.52)), ...berries([[0.52, 0.06, 0.44], [-0.5, 0.06, 0.5], [0.3, 0.05, 0.66]], G, 0.055)];
  },
  glowstone: () => [...hollow(0.52, 0.46, [0x34325e, 0x545a92, 0x8a92c4], [0x4c62b0, 0x8ea4e0, 0xc8d8ff], { rough: 0.05, low: 0.14, many: 5, flare: -0.15 }), ...([[0, 0, 0.17, 0], [-0.2, 0.05, 0.13, 0.4], [0.2, 0.08, 0.14, -0.4], [0.06, 0.22, 0.1, -0.15], [-0.12, -0.18, 0.13, 0.25], [0.17, -0.16, 0.11, -0.3]] as const).map(([x, z, s, lean]) => loot(gem([x, 0.18, z], s, [0x2a9aa8, 0x7af0e4, 0xe4fff6], lean, 2.6))), stone([0.6, 0.09, 0.34], [0.2, 0.13, 0.17], 6, [0x34325e, 0x545a92, 0x8a92c4], 0), ...tufts([[-0.6, 0, 0.26]], [0x2b3a7a, 0x4c62b0, 0x8ea4e0])],
  // Shelf Stumps
  shelfstump() {
    const shelf = (a: number, y: number, r: number) => put(put(soft(turned([[0, 0.11], [0.5, 0.1], [0.92, 0.04], [1, -0.02], [0.85, -0.06], [0, -0.05]], 12, 30).scale(r, r * 1.2, r * 0.8), [0x9a4a30, 0xd88850, 0xf6d09a], c => { const q = Math.hypot(c.p.x, c.p.z / 0.8) / r; if (q > 0.84) toward(c, C(0xfdeed0), 0.75); else if (Math.sin(q * 22) > 0.4) toward(c, C(0xa8542f), 0.35); }), [0, 0, 0.44], [0.08, 0, 0]), [0, y, 0], [0, a, 0]);
    return [...hollow(0.5, 0.74, [0x54405c, 0x84688a, 0xb096ae], WOOD, { flare: 0.4, rough: 0.05, low: 0.14, paint: c => { if (Math.sin(Math.atan2(c.p.x, c.p.z) * 23 + c.p.y * 2) > 0.5) toward(c, C(0x54405c), 0.35); } }), shelf(-0.62, 0.34, 0.27), shelf(-0.15, 0.17, 0.2), shelf(0.85, 0.42, 0.24), shelf(0.72, 0.16, 0.17), ...berries([[-0.1, 0.62, 0.14], [0.08, 0.6, 0.18], [0, 0.68, 0.02]], [0x5a3a86, 0x8f63bd, 0xc9a5e2], 0.095), ...acorn([0.2, 0.66, 0.04], 1)];
  },
  fallenshelf() {
    const big = soft(turned([[0, 0.14], [0.36, 0.13], [0.68, 0.06], [0.76, -0.02], [0.64, -0.06], [0, -0.04]], 18, 44), [0x9a4a30, 0xd88850, 0xf6d09a], c => { const q = Math.hypot(c.p.x, c.p.z); if (q > 0.65) toward(c, C(0xfdeed0), 0.75); else if (Math.sin(q * 28) > 0.45) toward(c, C(0xa8542f), 0.35); });
    return [put(big, [0, 0.36, -0.12], [-0.36, 0, 0.1]), put(soft(turned([[0, 0], [0.4, 0], [0.34, 0.12], [0.3, 0.3], [0, 0.3]], 12, 28), [0x54405c, 0x84688a, 0xb096ae]), [0, 0, -0.3]), hole(0.4, 0.2, [0, 0.12, 0.12], -0.3), ...berries([[-0.17, 0.09, 0.32], [0, 0.09, 0.36], [-0.08, 0.2, 0.28]], [0x5a3a86, 0x8f63bd, 0xc9a5e2], 0.09), loot(ball(0.1, [0.2, 0.09, 0.32], GOLD)), ...tufts([[-0.66, 0, 0.25], [0.68, 0, 0.2]], [0x4d4a86, 0x7a6fb4, 0xa79ad4])];
  },
  // Puffball Field
  crackedpuff() {
    const P: Tones = [0xa98fc0, 0xe8dcea, 0xffffff];
    const shell = soft(rings(24, 44, (t, a) => { const cut = 0.72 + 0.05 * Math.sin(a * 7) + 0.04 * Math.sin(a * 11 + 1) - 0.13 * Math.max(0, Math.sin(a)) ** 2, p = t * cut * Math.PI; return V(-Math.cos(a) * Math.sin(p) * 0.6, 0.52 - Math.cos(p) * 0.52, Math.sin(a) * Math.sin(p) * 0.6); }), P);
    const inside = soft(rings(12, 44, (t, a) => { const cut = 0.72 + 0.05 * Math.sin(a * 7) + 0.04 * Math.sin(a * 11 + 1) - 0.13 * Math.max(0, Math.sin(a)) ** 2, p = (cut - t * 0.34) * Math.PI, k = t > 0.8 ? (1 - t) / 0.2 : 1; return V(-Math.cos(a) * Math.sin(p) * 0.57 * k, 0.52 - Math.cos(p) * 0.5, Math.sin(a) * Math.sin(p) * 0.57 * k); }), [0x6a4a80, 0x9a76ac, 0xc7a8d0]);
    return [shell, inside, ...berries([[-0.12, 0.62, 0.12], [0.1, 0.62, 0.14], [0, 0.68, 0], [0.18, 0.64, -0.04]], [0x9c3563, 0xe0709a, 0xf9b8c8], 0.105), ball(0.17, [-0.66, 0.15, 0.3], P, [1, 0.9, 1]), ball(0.11, [0.62, 0.09, 0.4], P), ...tufts([[0.6, 0, 0]], [0x4d4a86, 0x7a6fb4, 0xa79ad4])];
  },
  puffnest: () => [...Array.from({ length: 26 }, (_, i) => { const a = i / 13 * TAU + (i > 12 ? 0.25 : 0), r = i > 12 ? 0.5 : 0.56, y = i > 12 ? 0.2 : 0.08; return put(soft(tube([[-0.28, 0, 0], [0, 0.03, 0.05], [0.28, 0.02 + 0.03 * rnd(i, 6), 0]], () => 0.05, 8, 7), i % 3 ? [0x5f5490, 0x8d80bc, 0xbdb0e0] : [0x6a4a80, 0x9a76ac, 0xc7a8d0]), [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, (rnd(i, 7) - 0.5) * 0.5]); }), hole(0.44, 0.44, [0, 0.12, 0], -Math.PI / 2), ...([[-0.17, 0.2, 0.08, 0.19], [0.17, 0.19, 0.12, 0.17], [0, 0.2, -0.18, 0.18]] as const).map(([x, y, z, r], i) => loot(ball(r, [x, y, z], i === 1 ? [0x9c3563, 0xe0709a, 0xf9b8c8] : [0xa98fc0, 0xe8dcea, 0xffffff], [1, 1.12, 1]))), ...tufts([[-0.7, 0, 0.2], [0.68, 0, 0.3]], [0x4d4a86, 0x7a6fb4, 0xa79ad4])],
  // Snowy firs
  snowhole: () => [ball(0.76, [0, 0.02, -0.12], SNOW, [1.12, 0.74, 0.86]), hole(0.29, 0.24, [0, 0.24, 0.5], -0.35, [0x33405e, 0x46587c, 0x5c7298]), ...berries([[-0.1, 0.12, 0.66], [0.03, 0.12, 0.69], [-0.03, 0.2, 0.62]], RED, 0.075), ...[-0.5, 0.1, 0.7].map((t, i) => put(soft(petal({ long: 0.46, wide: 0.13, bend: 0.5, tip: 2 }), [0x1f4f4a, 0x357a66, 0x6cab86]), [0.42, 0.34, 0.24], [0.9, 0.9 + t, 0.1 * i]))],
  bigcone() {
    const scales = Array.from({ length: 46 }, (_, i) => { const t = i / 46, a = i * 2.4, r = 0.4 * Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.8, y = 0.1 + t * 0.94; return put(put(soft(petal({ long: 0.27, wide: 0.27, bend: -0.5, cup: 0.12, tip: 1.1, thick: 0.045 }), [0x5a3426, 0x94603c, 0xc99a66], c => { if (c.l.y > 0.7 && c.n.y > 0.1 && i % 3 === 0) snowOn(c, 0.1); }), [0, 0, r * 0.62], [1.05 - 0.75 * t, 0, 0]), [0, y, 0], [0, a, 0]); });
    return [...[ball(0.3, [0, 0.52, 0], BARK, [1, 1.6, 1]), ...scales].map(s => put(s, [0, -0.1, 0], [0.1, 0, -0.3])), ...berries([[0.0, 0.14, 0.52], [0.14, 0.12, 0.56]], GOLD, 0.075)];
  },
  // Frozen Lake
  iceblock() {
    const I: Tones = [0x6fa8d0, 0xb4dcee, 0xf2fcff];
    return [loot(put(gem([0, 0, 0], 0.14, [0x9c3563, 0xe0709a, 0xf9b8c8], 0, 2.2), [-0.02, 0.2, 0.46], [0, 0, 0.25])), ...([[0, -0.02, 0.62, 0], [-0.44, 0.1, 0.4, 0.22], [0.42, 0.08, 0.44, -0.2], [0.08, 0.3, 0.26, -0.08]] as const).map(([x, z, s, lean]) => gem([x, -0.04, z - 0.12], s, I, lean, 1.7)), hole(0.25, 0.31, [-0.02, 0.36, 0.42], -0.05, [0x3f6a9c, 0x5a8cbc, 0x86b6da])];
  },
  icehole: () => [hole(0.56, 0.42, [0, 0.03, 0], -Math.PI / 2, [0x1f4468, 0x2f6690, 0x4c8cb4]), ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * TAU; return ball(0.16 + 0.06 * rnd(i, 8), [Math.sin(a) * 0.66, 0.03, Math.cos(a) * 0.52], i % 4 === 1 ? [0x6fa8d0, 0xb4dcee, 0xf2fcff] : SNOW, [1.3, 0.62, 1]); }), soft(tube([[-0.5, 0.22, -0.42], [0, 0.32, -0.12], [0.62, 0.24, 0.3]], () => 0.045, 12, 9), WOOD), soft(tube([[0.05, 0.3, -0.08], [0.06, 0.14, 0], [0.05, 0.02, 0.04]], () => 0.016), [0xb8a888, 0xe0d4b8, 0xfaf4e0]), loot(ball(0.075, [0.05, 0.08, 0.04], RED))],
  // Hot Springs
  steamcone: () => [...hollow(0.36, 0.66, [0xb06a4a, 0xe0a47c, 0xf8d9b4], [0xe8b48c, 0xf8dcb8, 0xfff6e4], { flare: 0.9, rough: 0.02, many: 3, low: 0.12, paint: c => { if (Math.sin(c.p.y * 30 + 1.5 * Math.sin(Math.atan2(c.p.x, c.p.z) * 3)) > 0.5) toward(c, C(0xc27a58), 0.35); } }), ...berries([[-0.08, 0.52, 0.08], [0.09, 0.52, 0.1], [0.01, 0.58, -0.04]], [0x2a9a98, 0x66d4c4, 0xd0fff0], 0.095), stone([0.66, 0.08, 0.36], [0.18, 0.12, 0.16], 8, STONE, 0)],
  warmbowl: () => [...[...hollow(0.6, 0.32, [0xb06a4a, 0xe0a47c, 0xf8d9b4], [0xe8b48c, 0xf8dcb8, 0xfff6e4], { flare: -0.25, rough: 0.04, many: 9 })], hole(0.5, 0.5, [0, 0.25, 0], -Math.PI / 2, [0x2a9a98, 0x66d4c4, 0xc0f8ea]), ...([[-0.18, 0.3, 0.05, 0.16], [0.14, 0.3, 0.14, 0.14], [0.08, 0.3, -0.18, 0.13]] as const).map(([x, y, z, r], i) => loot(ball(r, [x, y, z], i ? [0xc9a27c, 0xf0dcc0, 0xfffaf0] : [0xb8a0c8, 0xeadff0, 0xffffff], [1, 1.2, 1], c => { if (noise(c.p.x * 28 + i * 9, c.p.y * 28 + c.p.z * 9, 930) > 0.72) toward(c, C(0xa87858), 0.5); }))), stone([-0.68, 0.1, 0.34], [0.24, 0.15, 0.2], 11, STONE, 0), stone([0.7, 0.08, 0.28], [0.18, 0.12, 0.16], 12, STONE, 0)],
  // Crystal Ravine
  geode() {
    const K: Tones = [0x5c3592, 0x9a68cf, 0xdcc0fb], PINK: Tones = [0x9c4a86, 0xdc86bd, 0xffd0ea], up = V(0, 1, 0), bands = [C(0x948c9c), C(0xd9d0e2), C(0x8a62bc)];
    const point = (r: number, tall: number, tones: Tones) => { const g = creased(crystal(r, tall)); g.setAttribute('aOut', outward(g)); return soft(g, tones, c => { if (c.p.y > tall * 0.55) toward(c, C(tones[2]), 0.45); }); };
    // One half of a round stone, broken open: rough outside, pale bands along the break, and crystals that point to its middle.
    const half = (size: number, many: number, seed: number, at: At, tilt: number, turn: number) => {
      const edge = (a: number) => size * (1 + 0.26 * Math.cos(a) ** 2 + 0.42 * (noise(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4, 951) - 0.5) + 0.26 * (noise(Math.cos(a) * 3.6 + seed, Math.sin(a) * 3.6, 952) - 0.5)), lip = (a: number) => size * 0.42 * (noise(Math.cos(a) * 1.9 + seed, Math.sin(a) * 1.9, 953) - 0.5), deep = size * 0.34;
      const shell = soft(rings(14, 40, (t, a) => { const k = t * Math.PI / 2, r = edge(a) * Math.sin(k) ** 0.8; return V(-Math.cos(a) * r, -0.86 * size * Math.cos(k) * (1 + 0.16 * (noise(Math.cos(a) * r * 5 + seed, Math.sin(a) * r * 5, 954) - 0.5)) + lip(a) * t, Math.sin(a) * r); }), [0x5f5a74, 0x918a9e, 0xb9b0b8]);
      const rim = bare(soft(rings(12, 40, (t, a) => { const r = edge(a) * (1 - 0.24 * t); return V(-Math.cos(a) * r, lip(a) * (1 - 0.5 * t) + size * 0.02 * Math.sin(t * Math.PI), Math.sin(a) * r); }, t => V(t, 0, 0)), STONE, c => { const b = bands[c.l.x < 0.42 ? 0 : c.l.x < 0.72 ? 1 : 2]!; c.deep.copy(b).multiplyScalar(0.72); c.main.copy(b); c.pale.copy(b).lerp(C(0xffffff), 0.35); }));
      const bowl = bare(soft(rings(8, 40, (t, a) => { const r = edge(a) * 0.76 * (1 - t); return V(-Math.cos(a) * r, lip(a) * 0.5 * (1 - t) - deep * (1 - (1 - t) ** 2), Math.sin(a) * r); }), [0x3c2264, 0x57348a, 0x7a50b2]));
      const grown = Array.from({ length: many }, (_, i) => {
        // The largest stand in the middle and reach out over the edge, and small ones fill the rest.
        const t = Math.sqrt((i + 0.4) / many), a = i * 2.4 + rnd(i, seed) * 0.5, r = 0.68 * t * edge(a), x = -Math.cos(a) * r, z = Math.sin(a) * r, y = -deep * (1 - t * t * 0.8) - 0.04, big = i < many * 0.4;
        const way = V(x * 0.75 / size + (rnd(i, seed + 1) - 0.5) * 0.55, 1, z * 0.6 / size + (rnd(i, seed + 2) - 0.5) * 0.55).normalize(), wide = size * (big ? 0.13 + 0.06 * rnd(i, seed + 3) : 0.075 + 0.045 * rnd(i, seed + 3)), tall = size * (big ? 0.72 + 0.4 * rnd(i, seed + 4) : 0.3 + 0.24 * rnd(i, seed + 4)), pink = i % 7 === 2;
        const one = point(wide, tall, pink ? PINK : K).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way)).translate(x, y, z);
        return pink ? loot(one) : one;
      });
      return [shell, rim, bowl, ...grown].map(s => put(put(s, [0, 0, 0], [tilt, 0, 0]), at, [0, turn, 0]));
    };
    return [...half(0.58, 30, 3, [-0.22, 0.4, -0.12], 0.5, 0.25), ...half(0.34, 15, 8, [0.62, 0.22, 0.34], 0.62, -0.75), loot(put(point(0.055, 0.22, K), [0.1, 0.05, 0.66], [1.35, 0.5, 0])), loot(put(point(0.045, 0.17, PINK), [0.24, 0.05, 0.74], [1.4, -0.7, 0])), stone([-0.34, 0.03, 0.66], [0.11, 0.07, 0.09], 14, STONE, 0), stone([-0.82, 0.04, 0.34], [0.13, 0.09, 0.1], 15, STONE, 0)];
  },
  crystalnook: () => [...([[-0.52, -0.1, 0.4, 0.34], [-0.26, -0.36, 0.5, 0.14], [0.3, -0.36, 0.46, -0.16], [0.56, -0.08, 0.36, -0.38], [-0.74, 0.2, 0.2, 0.5], [0.78, 0.18, 0.18, -0.5]] as const).map(([x, z, s, lean], i) => gem([x, -0.04, z], s, i % 3 === 1 ? [0x5a86c8, 0x9cc8f0, 0xe8f8ff] : [0x6a3f9c, 0xa878d8, 0xe6ccff], lean, 2.3)), hole(0.3, 0.32, [0.02, 0.26, -0.02], 0, [0x43246c, 0x5a3488, 0x7448a4]), stone([-0.16, 0.05, 0.4], [0.12, 0.08, 0.1], 21, STONE, 0), ...([[-0.05, 0.13, 0.22, 0.12], [0.14, 0.11, 0.26, 0.1]] as const).map(([x, y, z, r]) => loot(ball(r, [x, y, z], GOLD)))],
  // Golden Larches
  needleheap() {
    const N: readonly Tones[] = [[0xa8701c, 0xd69c38, 0xf0c865], [0xa87a20, 0xe0b040, 0xf4d878], [0x94572a, 0xbd7c40, 0xdca264], [0x9c6a24, 0xc98e34, 0xe6b85a]];
    const edge = (a: number) => 0.9 + 0.09 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 5), high = (d: number, a: number) => 0.46 * Math.max(0, 1 - (d / edge(a)) ** 1.35) + 0.09 * (noise(Math.cos(a) * d * 4, Math.sin(a) * d * 4, 961) - 0.5);
    // Below the needles lie more of them, too deep in to be told apart.
    const below = bare(soft(rings(12, 40, (t, a) => { const d = (1 - t) * edge(a) * 0.86; return V(Math.sin(a) * d, high(d, a) - 0.12, Math.cos(a) * d); }), [0x6e4a1c, 0x8c6224, 0xa67830]));
    return [below, ...Array.from({ length: 1000 }, (_, i) => {
      const a = i * 2.4 + rnd(i, 41), d = 0.98 * ((i + 0.5) / 1000) ** 0.62, y = Math.max(0, high(d, a));
      const lie = new THREE.Euler(Math.PI / 2 - 0.12 + (rnd(i, 44) - 0.5) * 0.7, 0, 0);
      return put(put(bare(soft(petal({ long: 0.24 + 0.2 * rnd(i, 42), wide: 0.062, thick: 0.014, bend: 0.3, rows: 2, sides: 3 }), N[Math.floor(rnd(i, 43) * 3.99)]!)), [0, 0, 0], [lie.x, 0, 0]), [Math.sin(a) * d * 1.05, y + 0.04 * rnd(i, 45) - 0.01, Math.cos(a) * d * 0.94], [0, a + (rnd(i, 46) - 0.5) * 5, 0]);
    }), ...acorn([-0.2, 0.32, 0.44], 1.1, 2.4), ...berries([[0.14, 0.3, 0.46], [0.24, 0.25, 0.52], [0.08, 0.24, 0.55]], RED, 0.085)];
  },
  nest: () => [...Array.from({ length: 40 }, (_, i) => { const a = i * 0.61, lay = Math.floor(i / 14), r = 0.44 + 0.07 * lay; return put(soft(tube([[-0.3, 0, 0], [0, 0.02, 0.06], [0.3, 0.03 * rnd(i, 9), 0]], () => 0.032, 8, 6), i % 3 === 1 ? [0xa8701c, 0xe0a83c, 0xf8d880] : BARK), [Math.sin(a) * r, 0.08 + lay * 0.11, Math.cos(a) * r], [(rnd(i, 10) - 0.5) * 0.4, a + (rnd(i, 13) - 0.5) * 0.5, (rnd(i, 12) - 0.5) * 0.5]); }), hole(0.42, 0.42, [0, 0.14, 0], -Math.PI / 2), ...([[-0.15, 0.27, 0.06], [0.14, 0.27, 0.08], [0, 0.27, -0.16]] as const).map(([x, y, z], i) => loot(ball(0.14, [x, y, z], [0x5a93a8, 0xa6d4d8, 0xecfaf4], [1, 1.2, 1], c => { if (noise(c.p.x * 30 + i * 7, c.p.y * 30, 931) > 0.74) toward(c, C(0x6a5a50), 0.5); }))), ...[-0.5, 0.4].map(a => put(soft(petal({ long: 0.4, wide: 0.12, bend: 1.2 }), [0xb9a99a, 0xeae0d2, 0xffffff]), [0.42, 0.3, 0.05], [0.5, a + 1, 0]))],
  // Peaks in the mist
  cairnniche: () => [stone([-0.4, 0.18, 0], [0.34, 0.24, 0.34], 31, STONE, 0.5), stone([0.42, 0.18, 0.02], [0.32, 0.23, 0.34], 32, STONE, 0.5), stone([0, 0.2, -0.3], [0.4, 0.3, 0.2], 33, STONE, 0), stone([0, 0.52, -0.05], [0.62, 0.15, 0.42], 34, STONE, 0.5, [0, 0, 0.05]), stone([-0.03, 0.78, -0.06], [0.42, 0.14, 0.32], 35, STONE, 0.4, [0, 0.4, -0.07]), stone([0.02, 1.0, -0.06], [0.27, 0.12, 0.22], 36, STONE, 0.3), stone([0, 1.17, -0.06], [0.14, 0.09, 0.13], 37, STONE, 0), hole(0.2, 0.2, [0, 0.21, 0]), loot(ball(0.11, [0, 0.12, 0.18], GOLD)), ...tufts([[-0.7, 0, 0.22]], LEAF)],
  cloudnest: () => [stone([0.08, 0.26, -0.2], [0.5, 0.42, 0.34], 41, STONE, 0.5), ...Array.from({ length: 17 }, (_, i) => { const a = i / 11 * TAU, top = i > 10; if (!top && Math.cos(a) > 0.8) return null; return ball(0.2 + 0.06 * rnd(i, 14), top ? [Math.sin(a * 1.8) * 0.3 - 0.04, 0.33, Math.cos(a * 1.8) * 0.16 + 0.06] : [Math.sin(a) * 0.56, 0.14, Math.cos(a) * 0.4 + 0.14], [0xa9b8dc, 0xe6ecf8, 0xffffff], [1.2, 0.86, 1]); }).filter((s): s is Shape => s !== null), hole(0.3, 0.2, [0, 0.17, 0.42], -0.2, [0x55629a, 0x6a78b0, 0x8492c4]), loot(gem([-0.1, 0.02, 0.5], 0.12, GOLD, 0.2, 1.8)), loot(gem([0.08, 0.02, 0.54], 0.09, BLUE, -0.2, 1.8))],
  // The beach
  spiralshell() {
    const turns = 2.9 * TAU, big = 0.44, far = (k: number) => big * Math.exp(-0.16 * k), thick = (t: number) => far(t * turns) * 0.47 * (1 + 0.3 * Math.max(0, 1 - t * 14) ** 2);
    const line = (t: number) => { const k = t * turns, r = far(k); return V(-Math.sin(k) * r, -Math.cos(k) * r, 0.2 * (1 - r / big)); };
    const body = soft(rings(130, 14, (t, a) => { const k = t * turns, out = V(-Math.sin(k), -Math.cos(k), 0), r = thick(t); return line(t).addScaledVector(out, Math.cos(a) * r).add(V(0, 0, Math.sin(a) * r * 1.15)); }), [0xb5695c, 0xeaa78c, 0xfde2c6], c => { const a = Math.atan2(c.p.x, c.p.y); if (Math.sin(a * 13) > 0.55) toward(c, C(0xc4705e), 0.35); });
    const mouth = put(put(soft(new THREE.SphereGeometry(1, 22, 14).scale(0.255, 0.225, 0.05), [0x9c4a50, 0xc86c68, 0xe89c90]), [0, 0, 0], [0, Math.PI / 2, 0]), [0.02, -big, 0]);
    const lip = put(put(soft(new THREE.TorusGeometry(0.25, 0.035, 10, 34).scale(1.08, 0.98, 1), [0xe0b090, 0xfde2c6, 0xfffaf0]), [0, 0, 0], [0, Math.PI / 2, 0]), [0.02, -big, 0]);
    return [...[body, mouth, lip].map(s => put(s, [-0.06, 0.53, 0], [0, -0.75, 0.1])), ...berries([[0.34, 0.12, 0.42], [0.47, 0.1, 0.42], [0.42, 0.1, 0.54]], GOLD, 0.075)];
  },
  barrel() {
    const planks = 14, w = (t: number) => 0.38 + 0.1 * Math.sin(t * Math.PI), wood = soft(rings(16, planks * 4, (t, a) => { const r = w(t) * (1 - 0.03 * (Math.cos(a * planks) > 0.8 ? 1 : 0)); return V(-Math.cos(a) * r, Math.sin(a) * r, 0.55 - t * 1.1); }), WOOD, c => { if (Math.cos(Math.atan2(c.p.y, -c.p.x) * planks) > 0.85) toward(c, C(0x7a5236), 0.5); });
    const band = (t: number) => put(soft(new THREE.TorusGeometry(w(t) + 0.01, 0.035, 8, 40), [0x4a5468, 0x748094, 0xa8b4c0]), [0, 0, 0.55 - t * 1.1]);
    return [...[wood, band(0.06), band(0.3), band(0.72), hole(0.35, 0.35, [0, 0, 0.56])].map(s => put(put(s, [0, 0, 0], [0.12, 0, 0]), [0, 0.27, -0.1], [0, 0.35, 0])), ...berries([[0.12, 0.12, 0.52], [0.28, 0.12, 0.48], [0.2, 0.24, 0.45]], RED, 0.09), loot(ball(0.1, [0.36, 0.1, 0.62], GOLD)), ...tufts([[-0.6, 0, 0.3]], [0x7a8a4a, 0xb4bc6c, 0xe0e0a0], 0.42)];
  },
} satisfies { readonly [L in HideawayLook]?: (open: boolean) => Shape[] };
export type OwnLook = keyof typeof MORE;
export const OWN_LOOKS = Object.keys(MORE) as OwnLook[];

const MEADOW = [0x62aa56, 0x78b954, 0x4c9854, 0x3a8451], PEAK = [0x4f9a78, 0x62aa84, 0x3e8468, 0x35705e];
/** The grass where each stands. Null where there is none. */
const GROUND: { readonly [L in OwnLook]?: readonly number[] } = {
  cap: [0x8465aa, 0xa07fbe, 0x70529a, 0x5c4488], root: [0x4f9455, 0x66a555, 0x3f8453, 0x2f7050], giantacorn: [0x4f9455, 0x66a555, 0x3f8453, 0x2f7050], trumpet: [0x8465aa, 0xa07fbe, 0x70529a, 0x5c4488], lampod: [0x6460b4, 0x7a7ac6, 0x5550a2, 0x474492], glowstone: [0x6460b4, 0x7a7ac6, 0x5550a2, 0x474492],
  shelfstump: [0x8468a6, 0xa184b8, 0x715696, 0x614886], fallenshelf: [0x8468a6, 0xa184b8, 0x715696, 0x614886], crackedpuff: [0x8965be, 0xa47fd1, 0x7452ab, 0x5e4198], puffnest: [0x8965be, 0xa47fd1, 0x7452ab, 0x5e4198],
  cairnniche: PEAK, cloudnest: PEAK, needleheap: [], nest: [0xe0a83c, 0xecb84a, 0x62aa84, 0x4f9a78], steamcone: PEAK, warmbowl: PEAK, geode: [0x72919a, 0x84a2a6, 0x5f7f8c, 0x52708a], crystalnook: [0x72919a, 0x84a2a6, 0x5f7f8c, 0x52708a],
  iceblock: PEAK, icehole: PEAK, snowhole: [], bigcone: [], spiralshell: [], barrel: [0xb9ab62, 0xcfc27c],
};
const FOOT: { readonly [L in OwnLook]?: number } = { snowhole: 0xb9c8ea, bigcone: 0xb9c8ea, spiralshell: 0xd8ac68, barrel: 0xd8ac68 };
/** The 10 marks what is part of the ground: it throws no shadow. */
const tinted = (banks: Shape[], ground = 0) => banks.map(s => { const l = s.getAttribute('aPale') as THREE.BufferAttribute; for (let i = 0; i < l.count; i++) { l.setX(i, Math.min(1.4, l.getX(i)) + 6); l.setZ(i, l.getZ(i) + ground); } return s; });
/** Settles one of them into its place: clean steps of light like everything around, calmer colors that take on some of the ground, a darker foot, and the grass of the place in front of it. */
export function settled(look: OwnLook, open: boolean): Shape[] {
  const parts = MORE[look](open).filter(s => !open || !s.userData.loot), sand = look === 'spiralshell' || look === 'barrel', grass = GROUND[look] ?? MEADOW, loose = look === 'leafpile' || look === 'needleheap', ground = C(FOOT[look] ?? grass[2]!), c = new THREE.Color(), gray = new THREE.Color(), p = new THREE.Vector3();
  const reach = new Float32Array(48);
  for (const shape of parts) {
    if (shape.userData.ground) { tinted([shape]); continue; }
    const at = shape.getAttribute('position');
    for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); if (p.y < 0.13) { const k = Math.floor((Math.atan2(p.x, p.z) / TAU + 1) * 48) % 48; reach[k] = Math.max(reach[k]!, Math.min(loose ? 0.92 : 9, Math.hypot(p.x, p.z))); } }
    for (const [name, dim] of [['aDeep', 1], ['color', 1], ['aPale', 0.97]] as const) {
      const list = shape.getAttribute(name) as THREE.BufferAttribute;
      for (let i = 0; i < list.count; i++) {
        c.fromBufferAttribute(list, i); const y = at.getY(i), l = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b, foot = 1 - THREE.MathUtils.smoothstep(y, 0, 0.2);
        c.lerp(gray.setRGB(l, l, l), 0.12).lerp(ground, loose ? 0.03 : sand ? 0.08 : 0.09 + 0.24 * foot).multiplyScalar(dim * (1 - (loose ? 0.12 : sand ? 0 : 0.2) * foot));
        // The 6 asks for the uneven light in ink.ts.
        list.setXYZ(i, name === 'aPale' ? Math.min(1.4, c.r) + 6 : Math.max(0.002, c.r), c.g, c.b);
      }
    }
  }
  const spread = Array.from(reach, (r, k) => Math.max(0.2, r, reach[(k + 1) % 48]! * 0.95, reach[(k + 47) % 48]! * 0.95));
  const blades = grass.length ? Array.from({ length: look === 'barrel' ? 40 : 170 }, (_, i) => {
    const a = rnd(i, 61) * TAU, front = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), r = spread[Math.floor(a / TAU * 48) % 48]! + (rnd(i, 62) - 0.25) * 0.24;
    if (look === 'barrel' && front < 0.9) return null;
    const long = (0.14 + 0.2 * rnd(i, 63)) * (front < 0.6 ? 0.55 : 1), blade = bare(soft(petal({ long, wide: 0.038, thick: 0.004, bend: 0.4 + 0.7 * rnd(i, 64), tip: 2, belly: 0.2, rows: 3, sides: 3 }), [0, 1, 2].map(() => grass[Math.floor(rnd(i, 65) * 0.999 * grass.length)]!) as unknown as Tones));
    const n = blade.getAttribute('normal'); for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0);
    return put(blade, [Math.sin(a) * r, -0.02, Math.cos(a) * r], [0, a + (rnd(i, 66) - 0.5) * 2.4, 0]);
  }).filter((b): b is Shape => b !== null) : [];
  return [...parts, ...blades, ...tinted(BANKS[look]?.() ?? [], 10)];
}
