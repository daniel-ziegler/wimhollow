// What people hold and wear in worlds with gear: weapons, the off-hand, boots and pendants. Weapons stand along y and are held at 0.16, like the Wooden Sword.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { put } from '../shapes';
import { petal } from '../soft';
import type { SickleId } from '../../../rules/crops';
import { DAWN, ROSE } from './dawnsilver';
import type { Shape } from '../items';
import type { Three } from '../soft';
import { ball, bare, flank, golds, join, lathe, O, outline, piece, rod, scales, slab, TAU, teals, woods, wound, type Flat } from './pieces';
import { BIRCHBARK, CHARRED } from './emberwood-greatbow';

const { leaves, plums } = COLORS, EDGE = 0xe4ebf5, CREAM = 0xfff0d4, NUT = 0xd08a45;

/** The Wooden Staff: a crooked branch whose end curls into a crook, around a burl of pale wood that hangs in it. */
export function bloomStaff(): Shape {
  // The heart of its beam is at 1.2, see people.ts.
  const y = 1.2;
  return { solid: join([
    rod([[0.03, -0.3, 0], [-0.03, 0, 0], [0.02, 0.3, 0], [-0.03, 0.62, 0], [-0.06, 0.86, 0], [-0.2, 1.04, 0], [-0.23, 1.25, 0], [-0.1, 1.44, 0], [0.11, 1.43, 0], [0.21, 1.27, 0], [0.17, 1.13, 0]], t => 0.046 - 0.004 * t - 0.022 * Math.max(0, t - 0.6) / 0.4, woods[1], 52), piece(ball(), woods[2], [0.03, -0.31, 0], O, [0.06, 0.05, 0.06]),
    ...wound(0.09, 5, 0.046),
    // A twig that was cut off, and a second one that holds the burl.
    ...stub([0.0, 0.62, 0], -0.95, 0.034), rod([[-0.05, 0.86, 0], [0.03, 0.95, 0.01], [0.02, 1.08, 0]], t => 0.03 - 0.008 * t, woods[1], 10, 7),
    piece(ball(16, 12), CARVED, [0, y, 0], O, [0.115, 0.13, 0.1]), ...[1, -1].flatMap(f => [0.07, 0.036].map(r => bare(piece(new THREE.TorusGeometry(r, 0.007, 5, 20), woods[2], [0, y, f * (r > 0.05 ? 0.078 : 0.094)], O, [1, 1.12, 1])))),
    ...wound(1.075, 2, 0.045, undefined, 0.026),
  ]) };
}

/** Pale carved wood, from its light side to its dark one, and what a thistle is of: its thorns, and its petals from the outer ones to the inner. The carved wood is that of the two swords, see thorn-sword.ts. */
const CARVED = 0xf0d2a0, TWINE = 0xe6d9ba, THORN = plums[1], BLOOM = [plums[2], 0xb079c4, 0xc99ad8] as const;
/** A thistle's head, which grows along +y from its stem at 0: a bud of green scales, and petals that open like a brush. `size` is how wide the bud is to each side. */
function thistle(size: number, around = 11): THREE.BufferGeometry[] {
  const petals = ([[around + 2, 0.72, 1.5, 0], [around, 0.42, 1.7, 0.5], [around - 3, 0.14, 1.75, 0.2]] as const).flatMap(([n, lean, long, off], row) => Array.from({ length: n }, (_, i) =>
    piece(petal({ long: size * long, wide: size * 0.5, thick: size * 0.1, bend: -0.25, cup: 0.25, belly: 0.62, tip: 1.1, rows: 5, sides: 6 }).translate(0, 0, size * (0.5 - row * 0.16)).rotateX(lean), BLOOM[row]!, [0, size * 1.25, 0], [0, (i + off) / n * TAU, 0])));
  const cup = Array.from({ length: 3 }, (_, row) => Array.from({ length: 9 }, (_, i) =>
    piece(new THREE.ConeGeometry(size * 0.3, size * 0.78, 4).scale(1, 1, 0.4).translate(0, size * 0.2, 0).rotateX(0.62 - row * 0.4).translate(0, size * (0.35 + row * 0.42), size * [0.78, 0.96, 0.8][row]!), leaves[row === 1 ? 2 : 1], O, [0, (i + row / 2) / 9 * TAU, 0]))).flat();
  return [lathe([[0, 0], [size * 0.5, size * 0.06], [size * 0.92, size * 0.45], [size, size * 0.9], [size * 0.8, size * 1.35], [0, size * 1.45]], leaves[1]), ...cup, ...petals];
}
/** Turned and moved, with the ink lines that its corners remember turned along. */
export const placed = (parts: THREE.BufferGeometry[], at: Three, turn: Three) => parts.map(g => put(g, at, turn));
/** A thorn that points along `a`, in radians from straight up toward +x. */
/** The stump of a twig that was cut off, with its pale end showing. It points `turn` from straight up, toward -x. */
const stub = (at: Three, turn: number, size: number) => [
  piece(new THREE.CylinderGeometry(size * 0.8, size * 1.1, size * 2, 8).translate(0, size * 0.5, 0), woods[1], at, [0, 0, turn]), piece(new THREE.CylinderGeometry(size * 0.66, size * 0.66, 0.012, 8).translate(0, size * 1.5, 0), CARVED, at, [0, 0, turn]),
];
const thorn = (x: number, y: number, a: number, long = 0.13, wide = 0.034) => piece(new THREE.ConeGeometry(wide, long, 6).translate(0, long * 0.35, 0), THORN, [x, y, 0], [0, 0, -a]);

/** The blade that each whetstone gives the sickle, from its back to its edge, and its trim. */
const BLADES: { readonly [S in SickleId]: { back: number; edge: number; line: number | null; thread: number; trim: number } } = {
  harvest_sickle: { back: woods[3], edge: CARVED, line: null, thread: TWINE, trim: woods[2] },
  whet_amber: { back: 0xe08a2a, edge: 0xffcf62, line: 0xfff0bd, thread: golds[2], trim: golds[2] },
  whet_silver: { back: DAWN.body, edge: DAWN.light, line: DAWN.edge, thread: DAWN.light, trim: DAWN.body },
};
/** The Wooden Sickle: a wide hooked blade of carved wood, tied to its grip. With a whetstone the blade is amber, with teeth along its back, or silver, with a moonstone. */
export function harvestSickle(sharp: SickleId = 'harvest_sickle'): Shape {
  const { back, edge, line, thread, trim } = BLADES[sharp];
  const way: Flat = [[0.02, 0.5], [-0.12, 0.72], [-0.13, 0.97], [0.05, 1.17], [0.31, 1.19], [0.52, 1.02]], swell = (t: number) => Math.min(1, t * 6 + 0.45) * Math.max(0, 1 - t ** 3.2), thick = (t: number) => 0.034 * Math.max(0.05, 1 - t ** 4);
  return { solid: join([
    rod([[0.02, -0.06, 0], [-0.012, 0.12, 0], [0.012, 0.32, 0], [0.02, 0.56, 0]], 0.05, woods[1], 12), piece(ball(), trim, [0.02, -0.06, 0], O, [0.066, 0.056, 0.066]),
    ...wound(0.08, 5, 0.053, thread),
    piece(flank(way, t => 0.075 * swell(t), thick, -1), back), piece(flank(way, t => 0.085 * swell(t), thick, 1), edge),
    ...(line === null ? [...stub([-0.17, 0.8, 0], 1.25, 0.034), ...stub([-0.09, 1.13, 0], 0.7, 0.028)] : [bare(rod(way.map(([x, y]) => [x, y, 0] as const), t => 0.045 * Math.max(0.1, 1 - t ** 3), line, 24, 6))]),
    ...(sharp === 'whet_amber' ? [[-0.2, 0.84, 1.45], [-0.16, 1.05, 0.95], [-0.02, 1.22, 0.35]].map(([x, y, a]) => piece(new THREE.ConeGeometry(0.045, 0.16, 5), back, [x!, y!, 0], [0, 0, a!])) : []),
    ...(sharp === 'whet_silver' ? [piece(ball(), 0xc6d3f2, [-0.03, 0.62, 0], O, [0.075, 0.075, 0.07]), ...[-0.9, 0, 0.9].map(a => piece(new THREE.ConeGeometry(0.022, 0.1, 6), DAWN.edge, [-0.03 - Math.cos(a) * 0.12, 0.62 + Math.sin(a) * 0.12, 0], [0, 0, Math.PI / 2 - a]))] : []),
    ...wound(0.45, 5, 0.062, thread, 0.03),
  ]) };
}

/** A giant thistle on a thick branch. It lies on its side, and its petals are what strikes. */
export function acornMaul(): Shape {
  return { solid: join([
    rod([[0.015, -0.16, 0], [-0.015, 0.14, 0], [0.015, 0.5, 0], [0, 0.9, 0], [0, 1.22, 0]], t => 0.055 + 0.008 * t, woods[2], 16), piece(ball(), woods[1], [0.015, -0.17, 0], O, [0.076, 0.06, 0.076]),
    ...wound(0.07, 6, 0.06), ...wound(0.7, 3, 0.064),
    thorn(0.05, 0.5, 1.05), thorn(-0.055, 0.6, -1.05),
    ...placed(thistle(0.235, 13), [-0.24, 1.0, 0], [0, 0, -Math.PI / 2]),
    piece(ball(), woods[1], [-0.25, 1.0, 0], O, [0.07, 0.085, 0.085]),
  ]) };
}

/** An acorn cut in half: a scaly cup over a smooth nut, with a wooden boss in the middle. It faces +z, and its middle is at 0.27. */
export function acornShield(): Shape {
  const y = 0.27;
  return { solid: join([
    lathe([[0, -0.31], [0.018, -0.3], [0.04, -0.262], [0.13, -0.19], [0.215, -0.06], [0.23, 0.06], [0.21, 0.12], [0, 0.12]], NUT, [0, y, 0], O, [1, 1, 0.38], 26),
    ...[-1, 1].map(s => bare(rod([[s * 0.09, y + 0.05, 0.083], [s * 0.1, y - 0.06, 0.077], [s * 0.062, y - 0.19, 0.047]], 0.007, woods[1], 6, 5))),
    lathe([[0, 0.06], [0.245, 0.06], [0.262, 0.1], [0.235, 0.18], [0.14, 0.25], [0, 0.27]], woods[0], [0, y, 0], O, [1, 1, 0.46], 26),
    ...scales(0.258, 0.17, 0.12, [woods[1], 0x9a5d46], 3, 16).map(g => g.translate(0, y + 0.085, 0)),
    piece(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 9), woods[0], [0.005, y + 0.29, 0], [0, 0, -0.15]),
    piece(new THREE.TorusGeometry(0.07, 0.02, 8, 20), woods[1], [0, y - 0.045, 0.084]), piece(ball(14, 10), CARVED, [0, y - 0.045, 0.084], O, [0.062, 0.062, 0.04]),
    // The strap behind it, which the hand goes through.
    rod([[0, y - 0.1, -0.05], [0, y - 0.055, -0.135], [0, y + 0.055, -0.135], [0, y + 0.1, -0.05]], 0.018, woods[1], 8),
  ]) };
}

/** The Wooden Bow: two bent switches, tied together at the grip. Its string is on the side of -x. Whoever holds it has a string that moves instead, see features/bow.ts. */
export function willowBow(string = true): Shape {
  const y = 0.16, limb = (s: 1 | -1) => [
    rod([[0.03, y, 0], [0.045, y + s * 0.16, 0], [-0.015, y + s * 0.36, 0], [-0.125, y + s * 0.53, 0], [-0.17, y + s * 0.58, 0], [-0.165, y + s * 0.66, 0]], t => 0.046 - 0.026 * t, woods[2], 22),
    piece(ball(), woods[1], [-0.165, y + s * 0.67, 0], O, 0.03),
    // Carved smooth and pale on its belly, and bound where it bends.
    rod([[0.015, y + s * 0.2, 0], [-0.02, y + s * 0.34, 0], [-0.1, y + s * 0.48, 0]], t => 0.034 * Math.sin(Math.PI * (0.15 + t * 0.7)), CARVED, 12),
    ...(s > 0 ? stub([0.02, y + 0.36, 0], -1.0, 0.026) : []),
    ...[0.52, 0.55].map(up => piece(new THREE.TorusGeometry(0.03, 0.012, 6, 12), TWINE, [-0.118 - (up - 0.52) * 0.9, y + s * up, 0], [1.571, s * 0.6, 0])),
  ];
  return { solid: join([
    ...limb(1), ...limb(-1), ...Array.from({ length: 5 }, (_, i) => piece(new THREE.TorusGeometry(0.05, 0.015, 6, 14), TWINE, [0.034, y - 0.064 + i * 0.032, 0], [1.571, 0, 0])),
    ...(string ? [rod([[-0.17, y + 0.58, 0], [-0.17, y - 0.58, 0]], 0.009, CREAM, 2, 5)] : []),
  ]) };
}
/** An arrow along y, from its feathers at 0 to its tip at 0.78. color: all of it in one, for one that shines. rose: a bolt of the Rose Quartz Crossbow. */
export function willowArrow(color?: number, rose = false): THREE.BufferGeometry {
  const { corals } = COLORS, c = (own: number) => color ?? own;
  return join([
    rod([[0, 0, 0], [0, 0.66, 0]], 0.018, c(rose ? 0xd2932f : woods[3]), 1, 6), piece(new THREE.ConeGeometry(rose ? 0.058 : 0.048, rose ? 0.19 : 0.15, 4), c(rose ? ROSE.main : EDGE), [0, rose ? 0.685 : 0.705, 0], O, [1, 1, rose ? 0.8 : 0.55]),
    ...Array.from({ length: 3 }, (_, i) => { const a = i / 3 * TAU; return piece(new THREE.BoxGeometry(0.075, 0.17, 0.012), c(i ? CREAM : rose ? ROSE.deep : corals[2]), [Math.sin(a) * 0.045, 0.11, Math.cos(a) * 0.045], [0, a + Math.PI / 2, 0]); }),
  ]);
}
/** How long an arrow of the greatbow is, in tiles: at full draw its head is still in front of the bow. */
export const GREAT_LONG = 1.3;
/** An arrow of the Emberwood Greatbow, far longer and heavier than others: a shaft of charred ember wood with bands of birch bark, a broad head with two barbs, cut like a leaf, and long white feathers with black ends. color: of its head and feathers, for one with an element. light: all of it is pale, as it flies. */
export function greatArrow(color?: number, light = false): THREE.BufferGeometry {
  const more = GREAT_LONG - 0.8, up = (points: Flat): Flat => points.map(([x, y]) => [x, y + more] as const), dark = light ? 0xe4eaff : CHARRED.COAL, pale = light ? 0xffffff : BIRCHBARK.PALE;
  const head = outline(up([[0, 0.8], [0.05, 0.7], [0.082, 0.575], [0.1, 0.5], [0.05, 0.53], [0.02, 0.555], [-0.02, 0.555], [-0.05, 0.53], [-0.1, 0.5], [-0.082, 0.575], [-0.05, 0.7]])), inner = outline(up([[0, 0.755], [0.034, 0.68], [0.05, 0.575], [0, 0.6], [-0.05, 0.575], [-0.034, 0.68]]));
  const vane = outline([[0.012, 0.02], [0.085, -0.045], [0.092, 0.1], [0.062, 0.2], [0.012, 0.29]]), end = outline([[0.05, -0.02], [0.088, -0.05], [0.095, 0.05], [0.06, 0.04]]);
  return join([
    rod([[0, 0, 0], [0, 0.6 + more, 0]], 0.021, dark, 1, 7), ...[0.33, 0.36, 0.52 + more].map(y => piece(new THREE.CylinderGeometry(0.027, 0.027, 0.016, 8), pale, [0, y, 0])),
    // Two blades across each other, so that it is broad from every side.
    ...[0, 1].flatMap(i => [piece(slab(head, 0.014, 0.004), color ?? pale, O, [0, i * Math.PI / 2, 0]), bare(piece(slab(inner, 0.03, 0.002), color ? pale : dark, O, [0, i * Math.PI / 2, 0]))]),
    ...[0, 1, 2].flatMap(i => { const turn: Three = [0, i / 3 * TAU, 0]; return [piece(slab(vane, 0.01, 0.002), color ?? pale, O, turn), bare(piece(slab(end, 0.016, 0.002), dark, O, turn))]; }),
  ]);
}
/** A quiver of the bow's wood with a pale carved band, bound with twine, a cut twig at its side and arrows in it. It stands on y = 0, and its mouth is at 0.56. */
export function woodenQuiver(): Shape {
  const top = 0.56, bound = (y: number, r: number) => [0, 1, 2].map(i => piece(new THREE.TorusGeometry(r + i * 0.001, 0.013, 6, 20), TWINE, [0, y + i * 0.024, 0], [Math.PI / 2, 0, 0]));
  const arrows = ([[0, 0, 0.3, 0, 0], [0.05, 0.02, 0.25, 0.1, -0.13], [-0.05, 0.025, 0.27, 0.08, 0.14], [0.01, -0.05, 0.22, -0.14, -0.03]] as const).map(([x, z, up, a, b]) => willowArrow().rotateX(Math.PI).translate(0, up + 0.04, 0).rotateX(a).rotateZ(b).translate(x, top, z));
  return { solid: join([
    lathe([[0, 0], [0.07, 0.005], [0.092, 0.05], [0.098, 0.2], [0.112, top - 0.02], [0.118, top], [0.092, top], [0.08, top - 0.09], [0, top - 0.09]], woods[2]),
    lathe([[0.1, 0.2], [0.11, 0.21], [0.115, 0.36], [0.104, 0.37]], CARVED), ...bound(0.11, 0.096), ...bound(0.4, 0.106),
    piece(new THREE.TorusGeometry(0.112, 0.02, 7, 20), woods[1], [0, top - 0.01, 0], [Math.PI / 2, 0, 0]), ...stub([0.09, 0.28, 0.02], -1.0, 0.026), ...arrows,
  ]) };
}
/** Four heart-shaped leaves around 0, facing +z. */
const clover = (size: number, color: number): THREE.BufferGeometry[] => Array.from({ length: 4 }, (_, i) => {
  const a = i * TAU / 4 + TAU / 8, heart = new THREE.Shape();
  heart.moveTo(0, 0.04); heart.bezierCurveTo(0.75, 0.42, 0.72, 1.15, 0.3, 1.1); heart.quadraticCurveTo(0.08, 1.08, 0, 0.88); heart.quadraticCurveTo(-0.08, 1.08, -0.3, 1.1); heart.bezierCurveTo(-0.72, 1.15, -0.75, 0.42, 0, 0.04);
  return piece(slab(heart, 0.2, 0.05, 8), color, O, [0, 0, a], size);
});
/** Teal boots with thick cuffs of fur and a four-leaf clover on each. */
export function cloverBoots(): Shape {
  return { solid: join([-1, 1].flatMap(s => {
    const set = (g: THREE.BufferGeometry) => put(g, [s * 0.15, 0, 0], [0, s * 0.14, 0]);
    return [
      piece(ball(), teals[1], [0, 0.09, 0.09], O, [0.108, 0.095, 0.19]), piece(new THREE.CylinderGeometry(0.1, 0.092, 0.27, 14), teals[1], [0, 0.22, -0.02]), piece(new THREE.CylinderGeometry(1, 1, 0.038, 18), woods[0], [0, 0.019, 0.06], O, [0.118, 1, 0.225]),
      ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return piece(ball(10, 8), i % 2 ? CREAM : 0xf3dcc0, [Math.sin(a) * 0.088, 0.36 + (i % 2) * 0.012, Math.cos(a) * 0.088 - 0.02], O, [0.056, 0.068, 0.056]); }),
      ...clover(0.072, leaves[3]).map(g => put(g, [-0.056, 0.2, 0.066], [0, -0.62, 0])),
    ].map(set);
  })) };
}

/** A flame around 0 that faces +z, `size` wide to each side. */
const flame = (size: number, color: number, front: number) => piece(slab(outline([[0, 0], [0.8, 0.25], [0.95, 0.95], [0.55, 1.35], [0.4, 1.1], [0.1, 2.1], [-0.35, 1.45], [-0.6, 1.6], [-0.95, 0.85], [-0.75, 0.2]], true), 0.3, 0.05, 8), color, [0, 0, front], O, size);
/** Clogs carved out of ember wood, with toes that curl up, a flame on the side and a cuff of orange feathers. */
export function emberClogs(): Shape {
  const BARK = 0x6a3a38, WOOD = 0xa8472f, GLOW = 0xffb070, FLAME = 0xf0702a, long = [0.17, 0.155, 0.135];
  return { solid: join([-1, 1].flatMap(s => {
    const set = (g: THREE.BufferGeometry) => put(g, [s * 0.15, 0, 0], [0, s * 0.14, 0]);
    return [
      piece(ball(), WOOD, [0, 0.1, 0.08], O, [0.112, 0.1, 0.195]), rod([[0, 0.1, 0.2], [0, 0.13, 0.29], [0, 0.2, 0.315]], t => 0.062 - 0.042 * t, WOOD, 10, 10),
      piece(new THREE.CylinderGeometry(0.1, 0.098, 0.2, 14), WOOD, [0, 0.2, -0.02]), piece(new THREE.CylinderGeometry(0.108, 0.104, 0.034, 16), BARK, [0, 0.262, -0.02]),
      // The sole, on two carved bars.
      piece(new THREE.CylinderGeometry(1, 1, 0.03, 18), BARK, [0, 0.03, 0.06], O, [0.116, 1, 0.215]), ...[-0.07, 0.16].map(z => piece(new THREE.BoxGeometry(0.17, 0.034, 0.06), BARK, [0, 0.012, z])),
      ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return piece(petal({ long: long[i % 3]!, wide: 0.075, thick: 0.016, bend: 0.5, cup: 0.25, belly: 0.55, tip: 1.2, rows: 5, sides: 6 }).rotateX(0.4), i % 3 === 1 ? GLOW : FLAME, [Math.sin(a) * 0.088, 0.262, Math.cos(a) * 0.088 - 0.02], [0, a, 0]); }),
      // It still glows, as a flame on the side.
      ...[flame(0.062, FLAME, 0), bare(flame(0.036, 0xffd35a, 0.018))].map(g => put(g, [-0.074, 0.135, 0.062], [0, -0.62, 0])),
    ].map(set);
  })) };
}

/** The outline of a pendant, `k` times its full size. */
const drop = (k: number) => {
  const s = new THREE.Shape(), r = 0.215 * k, y = 0.225, tip = y + 0.32 * k;
  s.moveTo(0, tip); s.bezierCurveTo(r * 0.3, y + r * 1.15, r, y + r * 0.7, r, y); s.absarc(0, y, r, 0, -Math.PI, true); s.bezierCurveTo(-r, y + r * 0.7, -r * 0.3, y + r * 1.15, 0, tip);
  return s;
};
/** All pendants are the same drop of gold on a cord, as the Fire Pendant's. What shines inside is their element. */
const pendant = (behind: number, gem: number, sign: THREE.BufferGeometry[]): Shape => {
  const rim = drop(1);
  rim.holes.push(new THREE.Path(drop(0.74).getPoints(14).reverse()));
  return {
    solid: join([
      piece(slab(rim, 0.05, 0.014, 18), golds[1]), piece(slab(drop(0.78), 0.02, 0), behind, [0, 0, -0.012]),
      piece(new THREE.TorusGeometry(0.036, 0.015, 8, 18), golds[1], [0, 0.57, 0]), piece(ball(12, 8), gem, [0, 0.49, 0.035], O, [0.026, 0.026, 0.018]),
      rod([[-0.21, 0.8, 0], [-0.215, 0.73, 0], [-0.14, 0.635, 0], [0, 0.585, 0.012], [0.14, 0.635, 0], [0.215, 0.73, 0], [0.21, 0.8, 0]], 0.022, woods[1], 24),
    ]),
    glow: join(sign),
  };
};
export function lightningPendant(): Shape {
  const bolt = outline([[0.035, 0.36], [-0.085, 0.185], [-0.012, 0.185], [-0.045, 0.055], [0.09, 0.245], [0.012, 0.245], [0.07, 0.36]]);
  return pendant(0x24508a, 0x86d6fa, [piece(slab(bolt, 0.03, 0.006), 0xe0fcff, [0.004, -0.045, 0.02], O, [1.32, 1.3, 1])]);
}
/** Those that hold spirit energy (rules/spirit.ts): a quick spark, a calm drop, and a feather. */
export function yellowPendant(): Shape {
  const spark = outline([[0, 0.345], [0.035, 0.235], [0.125, 0.2], [0.035, 0.165], [0, 0.055], [-0.035, 0.165], [-0.125, 0.2], [-0.035, 0.235]]);
  return pendant(0x6b4a12, 0xffd23f, [piece(slab(spark, 0.03, 0.006), 0xffe06a, [0, -0.03, 0.02], O, [1.15, 1.15, 1])]);
}
export function bluePendant(): Shape {
  return pendant(0x17346e, 0x63b6ff, [piece(slab(drop(0.56), 0.03, 0.006), 0x6cc0ff, [0, 0.02, 0.02])]);
}
export function whitePendant(): Shape {
  const plume = outline([[-0.1, 0.045], [-0.075, 0.13], [-0.1, 0.17], [-0.07, 0.235], [-0.085, 0.265], [-0.01, 0.345], [0.1, 0.39], [0.105, 0.29], [0.075, 0.275], [0.08, 0.215], [0.035, 0.195], [0.03, 0.14], [-0.045, 0.115]]);
  return pendant(0x4a5a8c, 0xeef3ff, [piece(slab(plume, 0.03, 0.006), 0xf6f9ff, [0, -0.005, 0.02]), rod([[-0.1, 0.045, 0.045], [-0.03, 0.17, 0.05], [0.07, 0.33, 0.045]], 0.011, 0x8fa2d6, 8, 6)]);
}
/** The pendants with a power (rules/powers.ts), each with a sign of what Shift does: two quick arrowheads, a whirl that pulls in, a small flag, a raised fist of stone, a spring, and an eye that is half shut. */
const sign = (dark: number, light: number, flats: readonly (readonly [readonly (readonly [number, number])[], number, number?])[]): Shape => pendant(dark, light, flats.map(([points, color, z = 0.02]) => piece(slab(outline(points as [number, number][]), 0.03, 0.006), color, [0, -0.02, z], O, [1.15, 1.15, 1])));
const chevron = (y: number): [number, number][] => [[-0.1, y], [0, y + 0.1], [0.1, y], [0.1, y + 0.055], [0, y + 0.16], [-0.1, y + 0.055]];
export const rushPendant = (): Shape => sign(0x7a2f12, 0xff9a3c, [[chevron(0.06), 0xffb257], [chevron(0.17), 0xffe08a]]);
export const gatherPendant = (): Shape => sign(0x2c2a6b, 0x9c8cff, [0, 1, 2].map(i => { const a = i * TAU / 3, at = (r: number, t: number): [number, number] => [r * Math.sin(a + t), 0.2 + r * Math.cos(a + t)]; return [[at(0.03, 0), at(0.085, -0.45), at(0.135, -0.1), at(0.13, 0.5), at(0.075, 0.55)], i ? 0xb9adff : 0xe4deff] as const; }));
export const bannerPendant = (): Shape => sign(0x6b1830, 0xff7d8f, [[[[-0.085, 0.05], [-0.055, 0.05], [-0.055, 0.36], [-0.085, 0.36]], 0xffe3b0], [[[-0.05, 0.19], [0.11, 0.17], [0.065, 0.255], [0.11, 0.34], [-0.05, 0.345]], 0xff8d9c]]);
export const giantPendant = (): Shape => sign(0x3d4a2a, 0xb8d468, [[[[-0.06, 0.05], [0.06, 0.05], [0.055, 0.14], [0.1, 0.18], [0.1, 0.3], [0.065, 0.335], [-0.075, 0.335], [-0.1, 0.3], [-0.1, 0.19], [-0.055, 0.14]], 0xd6ea92], [[[-0.02, 0.19], [0.1, 0.19], [0.1, 0.22], [-0.02, 0.22]], 0x7f9c3e, 0.036]]);
export const leapPendant = (): Shape => sign(0x12545c, 0x5fe0d4, [[[[-0.11, 0.06], [-0.07, 0.05], [0, 0.22], [0.045, 0.19], [0.06, 0.35], [-0.075, 0.27], [-0.035, 0.245]], 0xa8fff2]]);
export const vanishPendant = (): Shape => sign(0x2a2440, 0x9a8fc4, [[[[-0.12, 0.225], [-0.06, 0.16], [0, 0.14], [0.06, 0.16], [0.12, 0.225], [0.06, 0.2], [0, 0.19], [-0.06, 0.2]], 0xd9d2f2], [[[-0.075, 0.135], [-0.055, 0.125], [-0.085, 0.075], [-0.105, 0.09]], 0xb5abd9], [[[-0.012, 0.12], [0.012, 0.12], [0.01, 0.055], [-0.01, 0.055]], 0xb5abd9], [[[0.075, 0.135], [0.055, 0.125], [0.085, 0.075], [0.105, 0.09]], 0xb5abd9]]);
export function lifePendant(): Shape {
  const side = (s: 1 | -1) => [flank([[0, 0.17], [s * 0.05, 0.215], [s * 0.1, 0.285]], t => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.8, () => 0.016, 1, 10), flank([[0, 0.17], [s * 0.05, 0.215], [s * 0.1, 0.285]], t => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.8, () => 0.016, -1, 10)].map((g, i) => piece(g, i ? 0x83ea3e : 0xcbff94, [0, 0, 0.03]));
  return pendant(0x1d4a4a, 0x83ea3e, [...side(1), ...side(-1), rod([[0.012, 0.07, 0.03], [-0.006, 0.12, 0.03], [0, 0.18, 0.03]], 0.014, 0x83ea3e, 6, 6)].map(g => put(g, [0, -0.035, 0], O, [1.3, 1.3, 1])));
}
