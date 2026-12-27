// What people hold and wear in worlds with gear: weapons, the off-hand, boots and pendants. Weapons stand along y and are held at 0.16, like the Thistle Sword.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { leaf, put } from '../shapes';
import { petal } from '../soft';
import type { Shape } from '../items';
import type { Three } from '../soft';
import { ball, bare, flank, golds, join, lathe, O, outline, piece, rod, scales, slab, TAU, teals, woods, wound, type Flat } from './pieces';

const { leaves, plums } = COLORS, AMBER = 0xf5a51f, EDGE = 0xe4ebf5, CREAM = 0xfff0d4, NUT = 0xd08a45, ROSE = 0xf484b2;

/** A crooked staff with a big open blossom around a drop of amber. */
export function bloomStaff(): Shape {
  const y = 1.04, ring = (n: number, lean: number, long: number, wide: number, color: number, turn: number, low: number) => Array.from({ length: n }, (_, i) =>
    piece(petal({ long, wide, thick: 0.022, bend: -0.5, cup: 0.32, belly: 0.55, tip: 1.2, rows: 7, sides: 8 }).translate(0, 0, 0.035).rotateX(lean), color, [0, y + low, 0], [0, (i + turn) / n * TAU, 0]));
  return { solid: join([
    rod([[0.03, -0.3, 0], [-0.03, 0, 0], [0.02, 0.3, 0], [-0.03, 0.62, 0], [0, 0.98, 0]], t => 0.044 - 0.008 * t, woods[1], 18), piece(ball(), woods[2], [0.03, -0.31, 0], O, [0.06, 0.05, 0.06]),
    ...wound(0.09, 5, 0.046),
    rod([[-0.02, 0.6, 0], [0.09, 0.68, 0.02], [0.13, 0.78, 0.01]], t => 0.024 - 0.01 * t, woods[1], 6, 6), piece(leaf(0.17, 0.12, 0.3), leaves[3], [0.125, 0.76, 0.01], [0.2, 0.3, -0.6]),
    ...Array.from({ length: 5 }, (_, i) => piece(petal({ long: 0.24, wide: 0.13, thick: 0.018, bend: 0.3, tip: 1.6 }).rotateX(1.75), i % 2 ? leaves[2] : leaves[1], [0, y - 0.03, 0], [0, i / 5 * TAU, 0])),
    piece(ball(), leaves[1], [0, y - 0.03, 0], O, [0.07, 0.06, 0.07]),
    ...ring(6, 1.02, 0.39, 0.25, ROSE, 0, 0), ...ring(5, 0.5, 0.33, 0.21, 0xfbc4d4, 0.3, 0.01),
    piece(ball(14, 10), AMBER, [0, y + 0.16, 0], O, [0.1, 0.12, 0.1]), bare(piece(ball(8, 6), golds[3], [-0.035, y + 0.22, 0.065], O, 0.022)),
  ]) };
}

/** Pale carved wood, from its light side to its dark one, and what a thistle is of: its thorns, and its petals from the outer ones to the inner. The two swords have the same, see thorn-sword.ts. */
const CARVED = 0xf0d2a0, THORN = plums[1], BLOOM = [plums[2], 0xb079c4, 0xc99ad8] as const;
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
const thorn = (x: number, y: number, a: number, long = 0.13, wide = 0.034) => piece(new THREE.ConeGeometry(wide, long, 6).translate(0, long * 0.35, 0), THORN, [x, y, 0], [0, 0, -a]);

/** A wide hooked blade of carved wood with thorns along its back, which grows out of a thistle. */
export function harvestSickle(): Shape {
  const way: Flat = [[0.02, 0.5], [-0.12, 0.72], [-0.13, 0.97], [0.05, 1.17], [0.31, 1.19], [0.52, 1.02]], swell = (t: number) => Math.min(1, t * 6 + 0.45) * Math.max(0, 1 - t ** 3.2), thick = (t: number) => 0.034 * Math.max(0.05, 1 - t ** 4);
  return { solid: join([
    rod([[0.02, -0.06, 0], [-0.012, 0.12, 0], [0.012, 0.32, 0], [0.02, 0.56, 0]], 0.05, woods[1], 12), piece(ball(), woods[2], [0.02, -0.06, 0], O, [0.066, 0.056, 0.066]),
    ...wound(0.08, 5, 0.053),
    piece(flank(way, t => 0.075 * swell(t), thick, -1), woods[3]), piece(flank(way, t => 0.085 * swell(t), thick, 1), CARVED),
    ...([[-0.215, 0.79, -1.35], [-0.2, 1.01, -1.1], [-0.045, 1.215, -0.55], [0.185, 1.285, 0.1]] as const).map(([x, y, a]) => thorn(x, y, a, 0.14, 0.038)),
    ...placed(thistle(0.082, 9), [0.03, 0.42, 0], [0, 0, 0.32]),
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

/** An acorn cut in half: a scaly cup over a smooth nut, with a drop of amber in the middle. It faces +z, and its middle is at 0.27. */
export function acornShield(): Shape {
  const y = 0.27;
  return { solid: join([
    lathe([[0, -0.31], [0.018, -0.3], [0.04, -0.262], [0.13, -0.19], [0.215, -0.06], [0.23, 0.06], [0.21, 0.12], [0, 0.12]], NUT, [0, y, 0], O, [1, 1, 0.38], 26),
    ...[-1, 1].map(s => bare(rod([[s * 0.09, y + 0.05, 0.083], [s * 0.1, y - 0.06, 0.077], [s * 0.062, y - 0.19, 0.047]], 0.007, woods[1], 6, 5))),
    lathe([[0, 0.06], [0.245, 0.06], [0.262, 0.1], [0.235, 0.18], [0.14, 0.25], [0, 0.27]], woods[0], [0, y, 0], O, [1, 1, 0.46], 26),
    ...scales(0.258, 0.17, 0.12, [woods[1], 0x9a5d46], 3, 16).map(g => g.translate(0, y + 0.085, 0)),
    piece(new THREE.CylinderGeometry(0.03, 0.04, 0.08, 9), woods[0], [0.005, y + 0.29, 0], [0, 0, -0.15]),
    piece(new THREE.TorusGeometry(0.07, 0.02, 8, 20), golds[1], [0, y - 0.045, 0.084]), piece(ball(14, 10), AMBER, [0, y - 0.045, 0.084], O, [0.062, 0.062, 0.04]),
    bare(piece(ball(8, 6), golds[3], [-0.02, y - 0.022, 0.12], O, [0.017, 0.017, 0.008])),
  ]) };
}

/** A bow of two bent switches with thorns on their backs and a thistle at each end of the grip. Its string is on the side of -x. Whoever holds it has a string that moves instead, see features/bow.ts. */
export function willowBow(string = true): Shape {
  const y = 0.16, limb = (s: 1 | -1) => [
    rod([[0.03, y, 0], [0.045, y + s * 0.16, 0], [-0.015, y + s * 0.36, 0], [-0.125, y + s * 0.53, 0], [-0.17, y + s * 0.58, 0], [-0.165, y + s * 0.66, 0]], t => 0.046 - 0.026 * t, woods[2], 22),
    piece(ball(), THORN, [-0.165, y + s * 0.67, 0], O, 0.03),
    ...([[0.03, 0.33, 1.05, 0.13], [-0.045, 0.45, 0.85, 0.11]] as const).map(([x, up, a, long]) => thorn(x, y + s * up, s > 0 ? a : Math.PI - a, long, 0.032)),
    ...placed(thistle(0.056, 8), [0.045, y + s * 0.09, 0.012], [0, 0, s > 0 ? -0.5 : Math.PI + 0.5]),
  ];
  return { solid: join([
    ...limb(1), ...limb(-1), ...Array.from({ length: 5 }, (_, i) => piece(new THREE.TorusGeometry(0.05, 0.015, 6, 14), i % 2 ? leaves[2] : leaves[1], [0.034, y - 0.064 + i * 0.032, 0], [1.571, 0, 0])),
    ...(string ? [rod([[-0.17, y + 0.58, 0], [-0.17, y - 0.58, 0]], 0.009, CREAM, 2, 5)] : []),
  ]) };
}
/** An arrow along y, from its feathers at 0 to its tip at 0.78. color: all of it in one, for one that shines. */
export function willowArrow(color?: number): THREE.BufferGeometry {
  const { corals } = COLORS, c = (own: number) => color ?? own;
  return join([
    rod([[0, 0, 0], [0, 0.66, 0]], 0.018, c(woods[3]), 1, 6), piece(new THREE.ConeGeometry(0.048, 0.15, 4), c(EDGE), [0, 0.705, 0], O, [1, 1, 0.55]),
    ...Array.from({ length: 3 }, (_, i) => { const a = i / 3 * TAU; return piece(new THREE.BoxGeometry(0.075, 0.17, 0.012), c(i ? CREAM : corals[2]), [Math.sin(a) * 0.045, 0.11, Math.cos(a) * 0.045], [0, a + Math.PI / 2, 0]); }),
  ]);
}
/** A quiver of pale carved wood that stands in a thistle's green cup, with a band of thorns and arrows in it. It stands on y = 0, and its mouth is at 0.56. */
export function thistleQuiver(): Shape {
  const top = 0.56, cup = Array.from({ length: 3 }, (_, row) => Array.from({ length: 8 }, (_, i) =>
    piece(new THREE.ConeGeometry(0.042, 0.13, 4).scale(1, 1, 0.4).rotateX(0.3).translate(0, 0.09 + row * 0.065, 0.088 + row * 0.006), leaves[row === 1 ? 2 : 1], O, [0, (i + row / 2) / 8 * TAU, 0]))).flat();
  const arrows = ([[0, 0, 0.3, 0, 0], [0.05, 0.02, 0.25, 0.1, -0.13], [-0.05, 0.025, 0.27, 0.08, 0.14], [0.01, -0.05, 0.22, -0.14, -0.03]] as const).map(([x, z, up, a, b]) => willowArrow().rotateX(Math.PI).translate(0, up + 0.04, 0).rotateX(a).rotateZ(b).translate(x, top, z));
  return { solid: join([
    lathe([[0, 0], [0.06, 0.005], [0.085, 0.05], [0.095, 0.2], [0.112, top - 0.02], [0.118, top], [0.092, top], [0.08, top - 0.09], [0, top - 0.09]], CARVED), ...cup,
    piece(new THREE.TorusGeometry(0.114, 0.02, 7, 20), BLOOM[0], [0, top - 0.015, 0], [Math.PI / 2, 0, 0]), piece(new THREE.TorusGeometry(0.106, 0.013, 6, 20), woods[1], [0, 0.4, 0], [Math.PI / 2, 0, 0]),
    ...Array.from({ length: 6 }, (_, i) => piece(new THREE.ConeGeometry(0.017, 0.06, 6).rotateX(Math.PI / 2).translate(0, 0.4, 0.13), THORN, O, [0, (i + 0.5) / 6 * TAU, 0])),
    ...arrows,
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
export function lifePendant(): Shape {
  const side = (s: 1 | -1) => [flank([[0, 0.17], [s * 0.05, 0.215], [s * 0.1, 0.285]], t => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.8, () => 0.016, 1, 10), flank([[0, 0.17], [s * 0.05, 0.215], [s * 0.1, 0.285]], t => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.8, () => 0.016, -1, 10)].map((g, i) => piece(g, i ? 0x83ea3e : 0xcbff94, [0, 0, 0.03]));
  return pendant(0x1d4a4a, 0x83ea3e, [...side(1), ...side(-1), rod([[0.012, 0.07, 0.03], [-0.006, 0.12, 0.03], [0, 0.18, 0.03]], 0.014, 0x83ea3e, 6, 6)].map(g => put(g, [0, -0.035, 0], O, [1.3, 1.3, 1])));
}
