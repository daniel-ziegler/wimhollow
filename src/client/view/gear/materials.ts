// What people find and what enemies drop in worlds with gear, and the things that open a boss or that it drops. All in the softer look, standing on the ground and facing +z.
import * as THREE from 'three';
import { boulder, put } from '../shapes';
import { blend, faceted, petal, rings, soft, surface, times, TONES, toward, tube, turned, veined, type Tones } from '../soft';
import type { Shape } from '../items';
import { ball, bare, glint, join, O, outline, round, slab, TAU, V, vane, type Flat } from './pieces';

const one = (...solid: THREE.BufferGeometry[]): Shape => ({ solid: join(solid) });
const color = (c: number) => new THREE.Color(c);
/** A stone with clear sides. */
const cut = (shape: THREE.BufferGeometry, tones: Tones, paint?: Parameters<typeof soft>[2]) => soft(faceted(shape), tones, paint);

/** What stands in a clump of reeds, from the back to the front, on a drawing 512 wide and high that begins at the bottom: where it grows, how far its tip leans, how tall and wide it is and how light. */
const REEDS: readonly (readonly [x: number, up: number, lean: number, tall: number, wide: number, light: number])[] = [
  [328, 23, 60, 395, 18, 0.75], [308, 37, 78, 285, 14, 0.78], [284, 22, 12, 442, 19, 0.8], [307, 44, 17, 290, 19, 0.83], [271, 29, 43, 360, 21, 0.86], [319, 24, 15, 415, 21, 0.88], [228, 37, -53, 459, 16, 0.91], [288, 26, 45, 416, 16, 0.94],
  [186, 51, -82, 459, 22, 0.96], [255, 31, 31, 287, 18, 0.99], [223, 21, -12, 385, 17, 1.02], [271, 38, 38, 424, 20, 1.04], [235, 27, 17, 443, 17, 1.07], [233, 16, -27, 418, 18, 1.1], [296, 36, -6, 350, 17, 1.12],
], HEADS = [[178, 34, 384], [262, 40, 440], [340, 26, 366]] as const;
const LEAVES: Tones = [0x2f7446, 0x4a9a54, 0x72b562], TUFT: Tones = [0x3f8a4c, 0x5fa855, 0x83bf62], HEAD: Tones = [0x6e3a2e, 0xa35a3c, 0xc98558];
/** A clump of slim leaves with three cattails, as reeds always looked at the water. Flat, because everyone sees it from the front. */
export const reed = () => {
  const wide = 0.72 / 512, high = 0.84 / 512;
  /** Its middle and half its width at any height: a leaf bends more the higher it gets, and ends in a point. */
  const blade = (x: number, up: number, lean: number, tall: number, w: number, z: number, light: number, tones: Tones) => {
    const shape = rings(7, 6, (t, a) => {
      const q = 1 - t, left = q * q * (x - w / 2) + 2 * t * q * (x - w / 2 + lean * 0.2) + t * t * (x + lean), right = q * q * (x + w / 2) + 2 * t * q * (x + w / 2 + lean * 0.35) + t * t * (x + lean);
      return V(((left + right) / 2 - 256 + Math.cos(a) * (right - left) / 2) * wide, (up + tall * t * (2 - t * 0.9) / 1.1) * high, z - Math.sin(a) * 0.006 * (1 - t));
    }, (t, a) => V(Math.cos(a), t, -Math.sin(a)));
    return thin(round(shape, tones, O, O, 1, c => times(c, light * (0.66 + 0.5 * c.l.y))));
  };
  return one(...REEDS.map(([x, up, lean, tall, w, light], i) => blade(x, up, lean, tall, w * 1.15, (i - 8) * 0.011, light, LEAVES)),
    ...HEADS.flatMap(([x, up, tall], i) => { const z = 0.085 + i * 0.022; return [blade(x, up, 4, tall, 9, z, 0.95, LEAVES), thin(round(new THREE.CapsuleGeometry(0.0185, 0.105, 5, 10), HEAD, [(x + 3 - 256) * wide, (up + tall - 40) * high, z]))]; }),
    // Grass around its foot, so that it grows out of the ground and doesn't stand on it.
    ...Array.from({ length: 13 }, (_, i) => { const side = (i - 6) / 6, own = (i * 0.618) % 1; return blade(256 + side * 125, 4 + 26 * side * side, side * 40 + (own - 0.5) * 36, 60 + 70 * own, 20, 0.15 - 0.06 * side * side + own * 0.02, 0.92 + 0.16 * own, TUFT); }));
};
const FLAX: Tones = [0x3d6fb5, 0x7db4ec, 0xcfe8fd];
/** What stands in a clump of flax: where its flower is, how far up, how large, and how it is turned. */
const FLOWERS: readonly (readonly [x: number, y: number, z: number, size: number, turn: number])[] = [[-0.27, 0.5, 0, 0.92, 0.2], [0.25, 0.56, 0.01, 0.98, 0.9], [-0.1, 0.72, 0.03, 1.12, 0.5], [0.1, 0.4, 0.07, 1, 0.1], [-0.15, 0.3, 0.1, 0.78, 0.7]];
/** Brook flax: slim stems with small leaves, and sky-blue flowers with five round petals, so that people know it from afar. Seen from the front, as reed is. */
export const brookFlax = () => {
  const stem = (x: number, y: number, z: number) => thin(round(tube([[x * 0.22, 0, z * 0.5], [x * 0.55, y * 0.5, z * 0.8], [x, y, z]], () => 0.011, 10, 7), TONES.leaf));
  const leaves = (x: number, y: number, z: number, i: number) => [0.2, 0.36, 0.52, 0.68].map((t, k) => { const side = (k + i) % 2 ? 1 : -1, w = 0.22 + (1 - 0.22) * t; return thin(round(petal({ long: 0.15 - t * 0.05, wide: 0.034, thick: 0.01, bend: -0.2, tip: 1.6, sides: 6 }), TONES.leaf, [x * w * 0.95, y * t, z * 0.8], [0, 0, side * -0.85], 1, veined)); });
  const flower = ([x, y, z, size, turn]: (typeof FLOWERS)[number]) => [
    ...Array.from({ length: 5 }, (_, i) => round(petal({ long: 0.125 * size, wide: 0.115 * size, thick: 0.016, bend: -0.15, cup: 0.12, belly: 0.66, tip: 0.9, rows: 10, sides: 12 }), FLAX, [x, y, z + 0.02], [0.12, 0, (i + turn) / 5 * TAU], 1, c => { toward(c, color(0xf4fbff), 0.75 * Math.max(0, 0.34 - c.l.y) / 0.34); if (c.l.y > 0.3 && Math.abs(c.l.x) < 0.12) times(c, 0.9); })),
    round(ball(10, 8), TONES.gold, [x, y, z + 0.045], O, [0.026 * size, 0.026 * size, 0.02])];
  // A few buds that hang over, higher than most flowers.
  const buds = ([[0.17, 0.75, -0.02], [-0.33, 0.68, -0.03], [0.34, 0.36, 0.02]] as const).flatMap(([x, y, z]) => [stem(x, y, z), round(ball(10, 8), FLAX, [x + 0.004, y + 0.025, z], [0, 0, -x], [0.026, 0.042, 0.026]), round(ball(10, 6), TONES.leaf, [x, y - 0.002, z], O, [0.024, 0.022, 0.024])]);
  return one(...FLOWERS.flatMap((f, i) => [stem(f[0], f[1], f[2]), ...leaves(f[0], f[1], f[2], i), ...flower(f)]), ...buds,
    ...Array.from({ length: 9 }, (_, i) => { const s = (i - 4) / 4; return thin(round(petal({ long: 0.2 - Math.abs(s) * 0.05 + (i % 3) * 0.02, wide: 0.045, thick: 0.012, bend: -0.2, tip: 1.6, sides: 6 }), TUFT, [s * 0.1, 0, 0.06 - Math.abs(s) * 0.05], [0.1, 0, -s * 1.05], 1, veined)); }));
};
/** With a finer line around it, for what is slim. */
function thin(shape: THREE.BufferGeometry) { const out = shape.getAttribute('aOut'); for (let i = 0; i < out.count; i++) out.setXYZ(i, out.getX(i) * 0.5, out.getY(i) * 0.5, out.getZ(i) * 0.5); return shape; }
/** A cushion of pale moss, grown in the shape of a moon. */
export const moonMoss = () => {
  const spot = (a: number, r: number) => [-Math.cos(a) * r + 0.07, Math.sin(a) * r + 0.25] as const, knobs = Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = -1.95 + t * 3.9, [x, y] = spot(a, 0.17); return [x, y, 0.035 + 0.066 * Math.sin(Math.PI * t) ** 0.8] as const; });
  const field = (p: THREE.Vector3) => { let d = 9; for (const [x, y, r] of knobs) d = blend(d, Math.hypot(p.x - x, p.y - y, p.z) - r, 0.03); return d + 0.006 * Math.sin(p.x * 70) * Math.sin(p.y * 70) * Math.cos(p.z * 60); }, pale = color(0xe9e2ff);
  return one(soft(surface(field, [-0.26, -0.02, -0.16], [0.24, 0.52, 0.16], 0.0165), [0x3f6f8c, 0x86c2c4, 0xcdeee0], c => toward(c, pale, 0.3 * Math.max(0, c.n.y))),
    ...([[0.35, 0.21, 0.4], [1.0, 0.2, 0.6], [-0.35, 0.2, 0.8], [-1.05, 0.18, 0.3], [1.65, 0.19, 0.4]] as const).flatMap(([a, r, tall]) => { const [x, y] = spot(a, r), up = 0.05 + tall * 0.05; return [round(tube([[x, y - 0.02, 0.05], [x - 0.01, y + up * 0.5, 0.075], [x, y + up, 0.085]], () => 0.007, 4, 5), [0x3f6f8c, 0x86c2c4, 0xcdeee0]), round(ball(10, 8), [0xa99ae0, 0xe0d6ff, 0xffffff], [x, y + up, 0.087], O, 0.024)]; }));
};
/** A white woolly star with a yellow middle. */
export const edelweiss = () => {
  const y = 0.27, ring = (n: number, long: number, wide: number, z: number, turn: number, tones: Tones) => Array.from({ length: n }, (_, i) => round(petal({ long: long * (i % 2 ? 0.9 : 1), wide, thick: 0.02, bend: -0.25, belly: 0.4, tip: 1.6, sides: 8 }), tones, [0, y, z], [0, 0, (i + turn) / n * TAU], 1, veined));
  return one(round(tube([[0.05, 0, -0.02], [0.02, 0.12, -0.03], [0, y, -0.02]], () => 0.016, 6, 7), TONES.leaf), round(petal({ long: 0.16, wide: 0.07, thick: 0.014 }), TONES.leaf, [0.04, 0.04, 0], [0.1, 0, -1.0], 1, veined),
    ...ring(7, 0.25, 0.1, 0, 0, [0xb7b9d4, 0xf3f1f6, 0xffffff]), ...ring(6, 0.165, 0.085, 0.025, 0.4, [0xc9c8dc, 0xfcfaf6, 0xffffff]),
    ...Array.from({ length: 7 }, (_, i) => { const a = i * TAU / 6, r = i === 6 ? 0 : 0.047; return round(ball(10, 8), [0xc98a2c, 0xf7cb52, 0xffec9c], [Math.sin(a) * r, y + Math.cos(a) * r, 0.055], O, [0.028, 0.028, 0.024]); }));
};
/** One petal of a Bellstilt, with a pale edge and a few veins. */
export const bellPetal = () => {
  const pale = color(0xf2fbff), deep = color(0x3f86ba);
  return one(put(soft(petal({ long: 0.52, wide: 0.36, thick: 0.03, bend: -0.3, cup: 0.25, belly: 0.62, tip: 1.05, curl: 0.5, rows: 24, sides: 24 }), [0x4f9ccb, 0x8fd0ec, 0xe4f6fb], c => {
    toward(c, pale, 0.85 * Math.max(0, Math.abs(c.l.x) - 0.72) / 0.28); toward(c, deep, 0.7 * Math.max(0, 0.4 - c.l.y));
    if (c.l.y < 0.86) toward(c, deep, 0.5 * Math.max(...[0, 0.36, -0.36].map(v => Math.max(0, 1 - Math.abs(c.l.x - v) / 0.1))));
  }), [0.07, 0.03, 0], [0.2, 0.1, 0.3]));
};
/** A lump of resin with a little fern inside. */
export const amber = (): Shape => {
  const y = 0.2, shape = boulder(0.2, 12, 1).applyMatrix4(new THREE.Matrix4().makeScale(1.08, 1.0, 0.8)), light = color(0xffe07a);
  return { solid: join([round(turned([[0, 0], [0.12, 0.005], [0.13, 0.03], [0, 0.04]], 6, 12), TONES.bark, [0.01, 0, 0])]),
    glow: join([soft(faceted(shape).translate(0, y, 0), [0xc8641c, 0xf59f2c, 0xffcf62], c => toward(c, light, 0.45 * Math.max(0, 1 - Math.hypot(c.p.x + 0.05, c.p.y - y - 0.03) / 0.2))),
      ...[0, 1, 2, 3].flatMap(i => [-1, 1].map(s => bare(round(petal({ long: 0.075 - i * 0.012, wide: 0.032, thick: 0.006 }), [0x7a3a1c, 0x96501f, 0x96501f], [0.02 + i * 0.012, y - 0.07 + i * 0.043, 0.178 - Math.abs(i - 1) * 0.006], [0, 0, s * 1.05 - 0.25])))), bare(round(tube([[0.005, y - 0.12, 0.165], [0.03, y - 0.02, 0.178], [0.065, y + 0.1, 0.16]], () => 0.007, 6, 5), [0x7a3a1c, 0x96501f, 0x96501f])),
      glint([-0.1, y + 0.08, 0.13], [0.02, 0.036, 0.01], [0, -0.5, -0.5])]) };
};
/** A tuft of golden fur, tied together with a thread. */
export const softFur = () => {
  const FUR: Tones = [0xbd7c44, 0xecb673, 0xffdfa8], y = 0.13;
  const lock = (turn: number, long: number, wide: number, z: number, curl: number) => round(tube([[0, 0, 0], [0, long * 0.35, 0.01], [curl * 0.03, long * 0.75, 0.01], [curl * 0.1, long, 0]], t => wide * (0.4 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.02))) * (1 - t ** 5) + 0.003, 14, 12), FUR, [Math.sin(-turn) * 0.02, y, z], [0, 0, turn]);
  return one(...[-1.15, -0.72, -0.3, 0.12, 0.55, 1.0].map((turn, i) => lock(turn, 0.34 - 0.05 * Math.abs(turn), 0.062, i % 2 ? 0.02 : -0.02, turn > 0 ? 1 : -1)), ...[-0.5, -0.05, 0.42].map(turn => lock(turn, 0.24, 0.052, 0.055, turn > 0 ? 1 : -1)),
    ...[-0.5, 0, 0.5].map((turn, i) => lock(Math.PI + turn, 0.15, 0.05, i === 1 ? 0.03 : 0, 0)), ...[0.014, -0.014].map(d => round(new THREE.TorusGeometry(0.058, 0.018, 8, 22).rotateX(Math.PI / 2), TONES.coral, [0, y + d, 0.012])));
};
/** A piece of honeycomb with a drip of honey. */
export const beeswax = (): Shape => {
  const cells = [[0, 0], [1, 0], [-1, 0], [0.5, 0.87], [-0.5, 0.87], [0.5, -0.87], [-0.5, -0.87]] as const, w = 0.142, y = 0.24, hex = (r: number) => outline(Array.from({ length: 6 }, (_, i) => [Math.sin(i / 6 * TAU) * r, Math.cos(i / 6 * TAU) * r] as const));
  return { solid: join(cells.map(([x, up], i) => { const frame = hex(0.084); frame.holes.push(new THREE.Path(hex(0.058).getPoints().reverse())); return soft(faceted(slab(frame, 0.1, 0.006)).translate(x * w, y + up * w, 0), i % 2 ? [0xc07a28, 0xf3b944, 0xffe08a] : [0xc98530, 0xf8c551, 0xffe79a]); })),
    glow: join([...cells.map(([x, up], i) => soft(faceted(slab(hex(0.062), 0.05, 0)).translate(x * w, y + up * w, -0.0), i === 0 || i === 3 || i === 6 ? [0xd97a14, 0xf59a20, 0xffc04a] : [0x9c5a24, 0xb96f2a, 0xc98234])), round(tube([[-0.07, 0.13, 0.05], [-0.07, 0.07, 0.062], [-0.07, 0.03, 0.06]], t => 0.022 + 0.014 * t, 8, 10), [0xd97a14, 0xffac2e, 0xffd873])]) };
};
/** A small clay pot that runs over with honey, and a wooden dipper in it. */
export const grumbleHoney = (): Shape => {
  const HONEY: Tones = [0xd97a14, 0xffac2e, 0xffdc7a], CLAY: Tones = [0x8a4a34, 0xc9805a, 0xeeb083];
  return { solid: join([round(turned([[0, 0], [0.12, 0], [0.19, 0.06], [0.205, 0.15], [0.17, 0.235], [0.185, 0.265], [0.17, 0.285], [0, 0.27]], 26, 32), CLAY), round(new THREE.TorusGeometry(0.202, 0.012, 7, 30).rotateX(Math.PI / 2), TONES.cream, [0, 0.13, 0]),
    round(tube([[0.02, 0.27, 0], [0.09, 0.4, 0], [0.16, 0.53, 0]], () => 0.017, 8, 8), TONES.wood)]),
    glow: join([round(ball(24, 14), HONEY, [0, 0.275, 0], O, [0.165, 0.05, 0.165]), ...([[0.02, 0.19, 0.13], [-0.1, 0.165, 0.09], [0.115, 0.15, 0.075]] as const).map(([x, z, long]) => round(tube([[x, 0.28, z * 0.8], [x * 1.12, 0.25, z * 1.06], [x * 1.16, 0.25 - long, z * 1.1]], t => 0.026 + 0.014 * t, 10, 10), HONEY)),
      ...[0, 1, 2].map(i => round(ball(16, 8), HONEY, [0.045 + i * 0.022, 0.325 + i * 0.042, 0], [0, 0, -0.48], [0.062 - Math.abs(i - 1) * 0.012, 0.018, 0.062 - Math.abs(i - 1) * 0.012]))]) };
};
/** A plump sausage, tied at both ends, with a bite of the string left. */
export const pilferedSausage = () => {
  const SKIN: Tones = [0x8f2f2c, 0xd9623f, 0xffa878], SEAR: Tones = [0x5e2424, 0x8a3a2c, 0xb0563a], at = (t: number) => { const a = (t - 0.5) * 2.1; return [Math.sin(a) * 0.25, 0.4 - Math.cos(a) * 0.25, 0] as const; };
  const path = Array.from({ length: 9 }, (_, i) => at(i / 8)), fat = (t: number) => 0.092 * (1 - Math.abs(2 * t - 1) ** 7) ** 0.5 + 0.004;
  return one(round(tube(path, fat, 40, 18), SKIN), ...[0.26, 0.42, 0.58, 0.74].map(t => { const [x, y] = at(t); return round(ball(14, 8), SEAR, [x, y + 0.012, 0.082], [0, 0, (t - 0.5) * 2.1 + 0.7], [0.013, 0.05, 0.014]); }),
    ...[0, 1].flatMap(t => { const [x, y] = at(t), s = t ? 1 : -1; return [round(ball(12, 8), SKIN, [x + s * 0.018, y + 0.034, 0], O, 0.03), round(new THREE.TorusGeometry(0.02, 0.011, 7, 16), TONES.cream, [x + s * 0.005, y + 0.012, 0], [Math.PI / 2, s * 0.5, 0])]; }),
    round(tube([[at(1)[0], at(1)[1] + 0.02, 0.01], [0.3, 0.42, 0.03], [0.24, 0.47, 0.04], [0.32, 0.52, 0.02]], () => 0.009, 24, 6), TONES.cream), glint([-0.13, 0.245, 0.083], [0.04, 0.011, 0.008], [0, -0.3, -0.45]));
};
/** Pale crystals heaped up in a small stone bowl, with a faint light in them. */
export const spiritSalt = (): Shape => {
  const STONE: Tones = [0x5d5876, 0x9a93ac, 0xcfc8d4], SALT: Tones = [0xa79be0, 0xe4dcff, 0xffffff];
  const grain = (x: number, y: number, z: number, size: number, turn: number) => cut(new THREE.BoxGeometry(size, size, size).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(turn, turn * 1.7, turn * 0.6))).translate(x, y, z), SALT);
  const ring = (n: number, r: number, y: number, size: number, from: number) => Array.from({ length: n }, (_, i) => { const a = (i + from) / n * TAU, own = (i * 0.618 + from) % 1; return grain(Math.sin(a) * r, y + own * 0.02, Math.cos(a) * r, size * (0.85 + own * 0.35), own * 3); });
  return { solid: join([round(turned([[0, 0], [0.11, 0], [0.13, 0.03], [0.21, 0.1], [0.245, 0.19], [0.225, 0.205], [0.19, 0.17], [0, 0.15]], 26, 32), STONE)]),
    glow: join([round(ball(24, 14), SALT, [0, 0.185, 0], O, [0.195, 0.1, 0.195]), ...ring(9, 0.165, 0.215, 0.075, 0), ...ring(6, 0.1, 0.275, 0.08, 0.4), grain(0.005, 0.345, 0.01, 0.105, 0.5), grain(0.27, 0.035, 0.11, 0.07, 0.4), grain(-0.22, 0.03, 0.17, 0.055, 1.1), glint([-0.05, 0.34, 0.09], [0.012, 0.022, 0.008], [0, -0.4, -0.4])]) };
};
/** Three round stones that don't quite balance. */
export const wobbleStone = () => one(...([[0, 0.085, 0.17, 0.085, 0.03, [0x68617c, 0xa59aa8, 0xd8cec8]], [-0.035, 0.235, 0.13, 0.075, -0.14, [0x3f7f7c, 0x74bdaf, 0xb6e4cf]], [0.03, 0.365, 0.09, 0.06, 0.2, [0xb0683c, 0xe9ac66, 0xffd99c]]] as const).map(([x, y, w, h, lean, tones]) => round(ball(22, 16), tones, [x, y, 0], [0, 0, lean], [w, h, w * 0.86], c => times(c, 1 + 0.06 * Math.sin(c.p.x * 30 + y * 40) * Math.sin(c.p.y * 34)))));
const WHIRL: Flat = [[0.1, 0.0], [0.17, 0.14], [0.14, 0.32], [-0.02, 0.41], [-0.16, 0.33], [-0.16, 0.2], [-0.05, 0.16], [0.0, 0.23]];
/** A feather curled up like a shell. */
export const whirlFeather = () => { const wide = (t: number) => 0.078 * Math.min(1, Math.max(0, t - 0.08) * 6) ** 0.7 * (1 - t * 0.68) * (1 - 0.42 * Math.max(0, ((t * 5.5) % 1) - 0.72) / 0.28), tip = color(0xfff0d0); return one(vane(WHIRL, wide, 0.022, 1, [0xb0653c, 0xeda565, 0xffd49a], 48, c => toward(c, tip, 0.25)), vane(WHIRL, wide, 0.022, -1, [0xc98a50, 0xf9cf94, 0xfff0cc], 48), round(tube([[0.075, -0.04, 0], ...WHIRL.map(([x, y]) => [x, y, 0.02] as const)], t => 0.016 * (1 - t * 0.7), 30, 7), TONES.cream)); };
/** A tuft of wool as light as a cloud. */
export const cloudWool = () => one(...([[0, 0.17, 0, 0.15], [-0.15, 0.13, 0.01, 0.11], [0.155, 0.125, 0.01, 0.105], [-0.075, 0.26, 0.01, 0.105], [0.075, 0.265, 0, 0.115], [-0.08, 0.1, 0.07, 0.095], [0.075, 0.095, 0.075, 0.092], [0, 0.2, 0.09, 0.09]] as const).map(([x, y, z, r]) => round(ball(18, 13), [0x9d97cc, 0xe9e6fa, 0xffffff], [x, y, z], O, [r, r * 0.9, r * 0.9], c => times(c, 0.9 + 0.1 * Math.min(1, c.p.y / 0.2)))), round(tube(Array.from({ length: 12 }, (_, i) => { const a = i / 11 * 7.4, r = 0.055 * (1 - i / 14); return [Math.cos(a) * r, 0.2 + Math.sin(a) * r, 0.176] as const; }), () => 0.008, 22, 5), [0x9d97cc, 0xb9b2e0, 0xcfc9ee]));
/** A curved tip of horn with rings, broken off below. */
export const hornChip = () => {
  const ringed = (t: number) => 0.115 * (1 - t) ** 0.8 * (1 + 0.075 * Math.sin(t * 46) * (t < 0.72 ? 1 : 0)) + 0.004, dark = color(0x9a6a48);
  return one(round(tube([[0.12, 0.02, 0], [0.14, 0.17, 0], [0.06, 0.33, 0], [-0.1, 0.4, 0], [-0.22, 0.34, 0]], ringed, 48, 16), [0xa9835c, 0xecd3a4, 0xfff3d2], O, O, 1, c => toward(c, dark, 0.55 * Math.max(0, 1 - Math.hypot(c.p.x + 0.22, c.p.y - 0.34) / 0.2))), round(ball(16, 8), [0x7f5a40, 0xb98c62, 0xd9b388], [0.119, 0.022, 0], [0, 0, 0.1], [0.09, 0.02, 0.09]));
};
/** Raw iron: heavy, blue-gray, with bright corners. */
export const ironNugget = () => { const lump = (r: number, seed: number, x: number, y: number, z: number, wide: number) => cut(boulder(r, seed, 1).applyMatrix4(new THREE.Matrix4().makeScale(wide, 0.86, 0.95)).translate(x, y, z), [0x3a3f63, 0x7f8cb4, 0xd3def4]); return one(lump(0.17, 5, -0.03, 0.16, 0, 1.15), lump(0.1, 21, 0.17, 0.09, 0.06, 1), lump(0.075, 34, -0.17, 0.07, 0.1, 1), glint([-0.09, 0.235, 0.12], [0.034, 0.008, 0.006], [0, -0.4, 0.4]), glint([-0.09, 0.235, 0.12], [0.034, 0.008, 0.006], [0, -0.4, 0.4 + Math.PI / 2])); };

/** A thimble of gold with its little dents, and a thread that comes out of it. */
export const goldenThimble = () => {
  const side = (h: number) => (h < 0.2 ? 0.176 - (h - 0.08) * 0.092 : 0.165 - (h - 0.2) * 0.23) + 0.002;
  return one(round(turned([[0.15, 0.03], [0.185, 0.0], [0.2, 0.025], [0.182, 0.055], [0.176, 0.08], [0.165, 0.2], [0.135, 0.33], [0.09, 0.385], [0, 0.4]], 26, 28), TONES.gold),
    ...[0.15, 0.215, 0.28].flatMap((h, row) => Array.from({ length: 12 }, (_, i) => { const a = (i + row / 2) / 12 * TAU, r = side(h); return bare(round(ball(8, 6), [0x9a5a28, 0xc98a34, 0xe0a848], [Math.sin(a) * r, h, Math.cos(a) * r], [-0.15, a, 0], [0.021, 0.021, 0.009])); })),
    round(new THREE.TorusGeometry(0.183, 0.012, 7, 30).rotateX(Math.PI / 2), TONES.coral, [0, 0.085, 0]), round(new THREE.TorusGeometry(0.18, 0.012, 7, 30).rotateX(Math.PI / 2), TONES.coral, [0, 0.107, 0]), round(tube([[0.12, 0.095, 0.135], [0.2, 0.05, 0.16], [0.24, 0.015, 0.1], [0.32, 0.015, 0.11]], () => 0.011, 10, 6), TONES.coral), glint([-0.085, 0.31, 0.112], [0.014, 0.04, 0.008], [-0.2, -0.5, 0.1]));
};
/** A big sewing needle with a red thread through its eye. */
export const needle = () => one(
  round(tube([[0, 0.0, 0], [0, 0.12, 0], [0, 0.3, 0], [0, 0.43, 0]], t => 0.004 + 0.034 * Math.min(1, t * 1.9), 14, 12), [0x7d84ad, 0xcfd6ea, 0xffffff]),
  round(new THREE.TorusGeometry(0.036, 0.017, 9, 22), [0x7d84ad, 0xcfd6ea, 0xffffff], [0, 0.475, 0], O, [1, 1.55, 1.1]),
  round(tube([[-0.03, 0.4, 0.07], [0, 0.475, 0.012], [0.06, 0.5, -0.04], [0.17, 0.43, -0.02], [0.2, 0.3, 0.02], [0.12, 0.2, 0.05], [0.03, 0.17, 0.06], [-0.09, 0.2, 0.03], [-0.16, 0.14, 0], [-0.13, 0.05, 0.02], [-0.2, 0.0, 0.03]], () => 0.015, 60, 8), TONES.coral),
);
/** Black coal that glows from inside: plates of crust with gaps between them. */
export const wakingCoal = (): Shape => {
  const crust = new THREE.IcosahedronGeometry(1, 0), at = crust.getAttribute('position'), y = 0.2, plates: THREE.BufferGeometry[] = [];
  for (let i = 0; i < at.count; i += 3) {
    const p = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(at, i + k)), mid = p[0]!.clone().add(p[1]!).add(p[2]!).divideScalar(3), high = 0.96 + 0.13 * ((i * 7) % 5) / 4, low = p.map(v => v.clone().lerp(mid, 0.15).multiplyScalar(0.82)), top = p.map(v => v.clone().lerp(mid, 0.3).multiplyScalar(high)), tris: THREE.Vector3[] = [top[0]!, top[1]!, top[2]!];
    for (let k = 0; k < 3; k++) { const n = (k + 1) % 3; tris.push(low[k]!, low[n]!, top[n]!, low[k]!, top[n]!, top[k]!); }
    plates.push(cut(new THREE.BufferGeometry().setFromPoints(tris).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.3, 0.45, 0.1))).scale(0.23, 0.205, 0.21).translate(0, y, 0), [0x261d33, 0x4c4058, 0x857592]));
  }
  return { solid: join(plates), glow: join([bare(round(ball(20, 14), [0xf0541c, 0xff8a2a, 0xffc24a], [0, y, 0], O, [0.166, 0.148, 0.152]))]) };
};
/** A pale blue bell with a gold rim and a small cloud on top. */
export const skyBell = () => one(
  round(turned([[0, 0.36], [0.055, 0.355], [0.115, 0.3], [0.135, 0.19], [0.155, 0.1], [0.2, 0.05], [0.185, 0.04], [0.12, 0.08], [0, 0.12]], 24, 28), [0x4d86c4, 0x9fd4f4, 0xe0f6ff]), round(new THREE.TorusGeometry(0.192, 0.018, 8, 32).rotateX(Math.PI / 2), TONES.gold, [0, 0.052, 0]), round(new THREE.TorusGeometry(0.143, 0.01, 7, 30).rotateX(Math.PI / 2), TONES.gold, [0, 0.17, 0]), round(ball(14, 10), TONES.gold, [0, 0.02, 0.02], O, 0.043),
  ...([[0, 0.375, 0.062], [-0.065, 0.36, 0.045], [0.065, 0.36, 0.047]] as const).map(([x, y, r]) => round(ball(14, 10), [0xb9b4dc, 0xf6f3ff, 0xffffff], [x, y, 0], O, r)), round(new THREE.TorusGeometry(0.04, 0.013, 8, 20), TONES.gold, [0, 0.46, 0]), glint([-0.06, 0.25, 0.108], [0.013, 0.045, 0.008], [-0.1, -0.5, 0.05]),
);
/** A skein of green silk that has begun to sprout. */
export const livingThread = (): Shape => {
  const strands = Array.from({ length: 5 }, (_, i) => round(tube(Array.from({ length: 17 }, (_, k) => { const a = k / 16 * TAU, w = 0.115 + (i - 2) * 0.017; return [Math.sin(2 * a) * w * 0.62 + (i - 2) * 0.002, 0.21 + Math.cos(a) * (0.17 + (i - 2) * 0.013), Math.sin(a) * 0.035 + (i % 2) * 0.012] as const; }), () => 0.0135, 60, 7), i % 2 ? [0x3aae1e, 0x83ea3e, 0xcbff94] : [0x349c1c, 0x74dc38, 0xbdf886]));
  return { glow: join([...strands, round(tube([[0.0, 0.36, 0.03], [0.04, 0.43, 0.03], [0.02, 0.5, 0.03]], () => 0.013, 8, 7), [0x3aae1e, 0x83ea3e, 0xcbff94]), ...[-1, 1].map(s => round(petal({ long: 0.13, wide: 0.08, thick: 0.014, tip: 1.6, sides: 8 }), [0x3aae1e, 0x9cf060, 0xe6ffc8], [0.02, 0.485, 0.03], [0.1, 0, -s * 0.95], 1, veined))]),
    solid: join([0.017, -0.017].map(d => round(new THREE.TorusGeometry(0.042, 0.017, 7, 18).rotateX(Math.PI / 2), TONES.gold, [0, 0.21 + d, 0.008], O, [1.15, 1, 1]))) };
};
/** A flame that has turned solid. */
export const ember = (): Shape => {
  const flame = (k: number, z: number, tones: Tones, turn = 0, x = 0) => round(rings(20, 22, (t, a) => { const h = t * 0.5, w = 0.155 * Math.sin(Math.PI * Math.min(1, t ** 0.62)) ** 0.85 * (1 - t * 0.35), sway = 0.055 * Math.sin(t * 4.6) * t; return V(-Math.cos(a) * w + sway, h, Math.sin(a) * w * 0.72); }), tones, [x, 0.0, z], [0, turn, 0], k);
  return { glow: join([flame(1, 0, [0xd8381c, 0xf8642c, 0xff8f45]), flame(0.52, 0.02, [0xe2481e, 0xff7a34, 0xffa055], 0, -0.125), flame(0.45, 0.02, [0xe2481e, 0xff7a34, 0xffa055], 2.6, 0.13), bare(flame(0.62, 0.062, [0xff9d2c, 0xffc043, 0xffdc70])), bare(flame(0.34, 0.098, [0xffe27a, 0xfff2b0, 0xffffff]))]) };
};
/** A violet pearl with a storm in it, in half a shell. */
export const stormPearl = (): Shape => {
  const y = 0.26, bolt = outline([[0.03, 0.1], [-0.07, -0.015], [-0.012, -0.015], [-0.032, -0.11], [0.075, 0.03], [0.014, 0.03], [0.055, 0.1]]);
  return { solid: join(Array.from({ length: 7 }, (_, i) => { const a = (i - 3) * 0.44; return round(petal({ long: 0.43, wide: 0.17, thick: 0.03, belly: 0.75, tip: 0.7, cup: -0.1, bend: 0.2, sides: 8 }), i % 2 ? [0x4b3f86, 0x8478c8, 0xb9b0f0] : [0x56499a, 0x978bdc, 0xccc4fa], [0, 0.015, -0.08 + Math.abs(i - 3) * 0.018], [-0.25, 0, a]); }).concat(round(ball(16, 10), [0x4b3f86, 0x8478c8, 0xb9b0f0], [0, 0.05, 0], O, [0.13, 0.05, 0.1]))),
    glow: join([round(ball(26, 18), [0x8b55ff, 0xb39cfb, 0xd4d3ff], [0, y - 0.03, 0.04], O, 0.165), bare(round(slab(bolt, 0.012, 0.004), [0xffffff, 0xffffff, 0xffffff], [0.012, y - 0.035, 0.2], O, 1.05)), glint([-0.085, y + 0.06, 0.145], [0.025, 0.017, 0.01], [0, -0.4, 0.6])]) };
};
