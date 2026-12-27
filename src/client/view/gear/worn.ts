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
const placed = (parts: THREE.BufferGeometry[], at: Three, turn: Three) => parts.map(g => put(g, at, turn));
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

/** A round light in a cage of reeds, with a leaf for a roof and a ring to hold it by. The ring is at 0.6. */
export function glowLantern(): Shape {
  const at = (t: number) => { const a = (t - 0.5) * 2.5; return [Math.cos(a) * 0.17, 0.225 + Math.sin(a) * 0.17] as const; };
  return {
    solid: join([
      ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + 0.5; return rod(Array.from({ length: 6 }, (_, k) => { const [r, h] = at(k / 5); return [Math.sin(a) * (r + 0.008), h, Math.cos(a) * (r + 0.008)] as const; }), 0.015, woods[2], 8, 6); }),
      piece(new THREE.CylinderGeometry(0.085, 0.1, 0.05, 16), woods[1], [0, 0.045, 0]), piece(new THREE.CylinderGeometry(0.075, 0.09, 0.05, 16), golds[1], [0, 0.4, 0]),
      ...Array.from({ length: 5 }, (_, i) => piece(petal({ long: 0.2, wide: 0.17, thick: 0.016, bend: 0.5, cup: -0.1, tip: 1.6 }).rotateX(1.72), i % 2 ? teals[2] : teals[1], [0, 0.44, 0], [0, i / 5 * TAU, 0])),
      piece(ball(), teals[1], [0, 0.44, 0], O, [0.055, 0.045, 0.055]), piece(new THREE.TorusGeometry(0.075, 0.016, 8, 22), golds[1], [0, 0.545, 0]),
    ]),
    glow: join([piece(ball(20, 14), 0xffd66e, [0, 0.225, 0], O, [0.16, 0.165, 0.16])]),
  };
}

/** A tomato of cloth, full of pins, on a gold band for the wrist. */
export function pincushion(): Shape {
  const y = 0.2, wide = 0.23, tall = 0.17, { corals, violets } = COLORS, heads = [golds[2], teals[3], CREAM, ROSE, violets[2]];
  // Six threads pull it in from top to bottom, as on a sewn one.
  const body = ball(36, 16), at = body.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i), k = 1 - 0.13 * (0.5 + 0.5 * Math.cos(Math.atan2(x, z) * 6)) ** 5; at.setXYZ(i, x * k, at.getY(i), z * k); }
  body.computeVertexNormals();
  const pin = (up: number, around: number, color: number, long = 0.15) => {
    const way = new THREE.Vector3(Math.sin(around) * Math.cos(up), Math.sin(up), Math.cos(around) * Math.cos(up)), from = way.clone().multiply(new THREE.Vector3(wide, tall, wide)), to = from.clone().addScaledVector(way, long);
    return [rod([[from.x, y + from.y, from.z], [to.x, y + to.y, to.z]], 0.011, EDGE, 1, 5), piece(ball(12, 9), color, [to.x, y + to.y, to.z], O, 0.042)];
  };
  return { solid: join([
    piece(body, corals[2], [0, y, 0], O, [wide, tall, wide]),
    ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return bare(rod(Array.from({ length: 7 }, (_, k) => { const up = -0.3 + k * 0.27; return [Math.sin(a) * Math.cos(up) * wide * 0.89, y + Math.sin(up) * tall * 1.02, Math.cos(a) * Math.cos(up) * wide * 0.89] as const; }), 0.008, corals[0], 8, 5)); }),
    ...Array.from({ length: 6 }, (_, i) => piece(petal({ long: 0.16, wide: 0.075, thick: 0.014, bend: -0.7, tip: 1.8 }).rotateX(1.25), i % 2 ? leaves[2] : leaves[1], [0, y + tall * 0.97, 0], [0, (i + 0.5) / 6 * TAU, 0])),
    rod([[0, y + tall * 0.9, 0], [0.01, y + tall + 0.06, 0.005]], 0.017, leaves[1], 3, 6),
    ...pin(0.75, 0.55, heads[0]!), ...pin(0.45, -0.35, heads[1]!, 0.17), ...pin(0.85, 2.2, heads[2]!), ...pin(0.35, 1.5, heads[3]!, 0.14), ...pin(0.5, 3.5, heads[4]!), ...pin(0.9, -1.4, heads[0]!, 0.16), ...pin(0.12, 0.35, heads[2]!, 0.12), ...pin(0.3, -1.9, heads[3]!),
    piece(new THREE.CylinderGeometry(0.15, 0.135, 0.06, 22), teals[1], [0, 0.045, 0]), piece(new THREE.TorusGeometry(0.143, 0.014, 7, 24).rotateX(Math.PI / 2), golds[1], [0, 0.018, 0]),
  ]) };
}

/** A dagger that forks like a swallow's tail, in a swallow's colors. */
export function swallowtail(): Shape {
  const { corals, violets } = COLORS, swell = (t: number) => Math.min(1, 0.55 + t * 2) * Math.max(0, 1 - t ** 2.4), thick = (t: number) => 0.032 * Math.max(0.05, 1 - t ** 4);
  const fork = (s: 1 | -1) => { const way: Flat = [[s * 0.03, 0.24], [s * 0.07, 0.4], [s * 0.105, 0.58], [s * 0.2, 0.86]]; return [piece(flank(way, t => 0.078 * swell(t), thick, s), violets[0]), piece(flank(way, t => 0.05 * swell(t), thick, s === 1 ? -1 : 1), CREAM)]; };
  return { solid: join([
    ...fork(1), ...fork(-1),
    rod([[0, -0.09, 0], [0, 0.22, 0]], 0.04, woods[1], 6), piece(ball(), golds[1], [0, -0.1, 0], O, [0.055, 0.05, 0.055]), ...wound(0.0, 5, 0.043),
    // Two small wings are the guard, and the throat of the bird is where they meet.
    ...([1, -1] as const).map(s => piece(petal({ long: 0.21, wide: 0.1, thick: 0.026, bend: 0.45, tip: 1.6 }).rotateX(0.2), violets[1], [s * 0.02, 0.23, 0], [0, s * Math.PI / 2, 0])).map((g, i) => put(g, O, [0, 0, i ? 0.2 : -0.2])),
    piece(ball(16, 11), corals[2], [0, 0.245, 0], O, [0.066, 0.06, 0.055]), bare(piece(ball(8, 6), golds[3], [-0.018, 0.268, 0.047], O, [0.015, 0.012, 0.008])),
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
/** A quiver made of a big spool, with arrows in the middle and the thread that they hang on wound around it. */
export function spoolQuiver(): Shape {
  const { corals } = COLORS, arrows = [[0, 0.02, 0.05, 0], [0.055, -0.03, -0.1, 1], [-0.055, -0.02, 0.12, 2], [0.01, -0.055, 0, 3]] as const;
  return { solid: join([
    piece(new THREE.CylinderGeometry(0.105, 0.105, 0.44, 18), woods[1], [0, 0.26, 0]),
    ...[0.04, 0.48].flatMap(h => [piece(new THREE.CylinderGeometry(0.175, 0.175, 0.055, 22), woods[2], [0, h, 0]), piece(new THREE.TorusGeometry(0.172, 0.014, 6, 24), golds[1], [0, h, 0], [1.571, 0, 0])]),
    ...Array.from({ length: 9 }, (_, i) => piece(new THREE.TorusGeometry(0.124 + 0.014 * Math.sin((i + 0.5) / 9 * Math.PI), 0.024, 7, 20), i % 3 === 1 ? teals[2] : teals[1], [0, 0.09 + i * 0.042, 0], [1.571 + (i % 2 ? 0.06 : -0.06), 0, 0])),
    ...arrows.flatMap(([x, z, lean, i]) => [rod([[x, 0.45, z], [x - lean * 0.3, 0.8, z]], 0.014, woods[3], 1, 6), ...[0, 1, 2].map(k => { const a = k / 3 * TAU + i; return piece(new THREE.BoxGeometry(0.07, 0.16, 0.014), k ? CREAM : [corals[2], golds[2], ROSE, teals[3]][i]!, [x - lean * 0.28 + Math.sin(a) * 0.04, 0.74, z + Math.cos(a) * 0.04], [0, a + 1.571, lean * 0.3]); })]),
    rod([[0.12, 0.2, 0.06], [0.2, 0.08, 0.09], [0.17, -0.04, 0.08], [0.23, -0.1, 0.07]], 0.012, teals[2], 12, 6),
  ]) };
}

/** The curled tip of a young fern, on a wound grip. It unrolls when it is thrown. */
export function fiddlehead(): Shape {
  const { corals } = COLORS, turns = 1.75, middle = [0.02, 0.62] as const, wide = 0.21;
  const curl = (t: number) => { const a = Math.PI - t * turns * TAU, r = wide * (1 - t * 0.86); return [middle[0] + Math.cos(a) * r, middle[1] + Math.sin(a) * r, 0.02 * Math.sin(t * 9)] as const; };
  const way = [[0.02, -0.1, 0], [-0.02, 0.12, 0], [-0.1, 0.36, 0], ...Array.from({ length: 26 }, (_, i) => curl(i / 25))] as const;
  return { solid: join([
    rod(way, t => 0.05 * (1 - t * 0.5), 0xd8793f, 70, 9),
    // Small leaves along its outside, still rolled up.
    ...Array.from({ length: 11 }, (_, i) => { const t = i / 14, [x, y, z] = curl(t), a = Math.PI - t * turns * TAU, k = 1 - t * 0.6; return piece(ball(10, 7), i % 2 ? leaves[3] : teals[2], [x + Math.cos(a) * 0.05 * k, y + Math.sin(a) * 0.05 * k, z], [0, 0, a], [0.05 * k, 0.034 * k, 0.05 * k]); }),
    piece(ball(14, 10), golds[2], [curl(1)[0], curl(1)[1], 0], O, 0.042),
    piece(new THREE.CylinderGeometry(0.063, 0.06, 0.05, 14), teals[1], [-0.05, 0.235, 0], [0, 0, 0.25]), piece(ball(), golds[1], [0.02, -0.11, 0], O, [0.063, 0.05, 0.063]), ...wound(0.0, 5, 0.053),
    piece(leaf(0.15, 0.09, 0.35), corals[3], [-0.06, 0.26, 0.04], [0.4, 0.4, -1.2]),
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
