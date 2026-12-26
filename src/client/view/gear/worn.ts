// What people hold and wear in worlds with gear: weapons, the off-hand, boots and pendants. Weapons stand along y and are held at 0.16, like the Thorn Sword.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { leaf, put } from '../shapes';
import { petal } from '../soft';
import type { Shape } from '../items';
import { ball, bare, flank, golds, join, lathe, O, outline, piece, rod, scales, slab, TAU, teals, woods, wound, type Flat } from './pieces';

const { leaves, stones } = COLORS, AMBER = 0xf5a51f, STEEL = 0xaab4cf, EDGE = 0xe4ebf5, CREAM = 0xfff0d4, NUT = 0xd08a45, ROSE = 0xf484b2;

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

/** A wide hooked blade of ground stone, set into a branch with a gem fruit. */
export function harvestSickle(): Shape {
  const way: Flat = [[0.02, 0.5], [-0.12, 0.72], [-0.13, 0.97], [0.05, 1.17], [0.31, 1.19], [0.52, 1.02]], swell = (t: number) => Math.min(1, t * 6 + 0.45) * Math.max(0, 1 - t ** 3.2), thick = (t: number) => 0.034 * Math.max(0.05, 1 - t ** 4);
  return { solid: join([
    rod([[0.02, -0.06, 0], [-0.012, 0.12, 0], [0.012, 0.32, 0], [0.02, 0.56, 0]], 0.05, woods[1], 12), piece(ball(), woods[2], [0.02, -0.06, 0], O, [0.066, 0.056, 0.066]),
    ...wound(0.08, 5, 0.053),
    piece(flank(way, t => 0.075 * swell(t), thick, -1), STEEL), piece(flank(way, t => 0.085 * swell(t), thick, 1), EDGE),
    piece(new THREE.CylinderGeometry(0.075, 0.07, 0.1, 12), golds[1], [0.02, 0.5, 0]),
    ...[1, -1].map(f => piece(new THREE.OctahedronGeometry(0.062), ROSE, [0.02, 0.5, f * 0.07], O, [0.85, 1.05, 0.55])),
    piece(leaf(0.16, 0.1, 0.4), leaves[3], [0.05, 0.42, 0.04], [0.5, 0.6, -1.9]),
  ]) };
}

/** A giant acorn on a thick branch, with a ring of stone around its middle. */
export function acornMaul(): Shape {
  const y = 1.0, side = -Math.PI / 2, r = 0.25;
  const cup = [lathe([[0, 0], [r * 1.06, 0], [r * 1.12, 0.045], [r * 0.98, 0.12], [r * 0.55, 0.2], [0, 0.21]], woods[0]), ...scales(r * 1.1, 0.2, r * 1.1, [woods[1], 0x9a5d46], 3, 11), piece(new THREE.CylinderGeometry(0.035, 0.045, 0.09, 8), woods[0], [0, 0.25, 0])];
  const nut = lathe([[0, -0.4], [0.024, -0.39], [0.045, -0.35], [0.13, -0.285], [r * 0.86, -0.17], [r, -0.02], [r * 0.95, 0.03], [0, 0.03]], NUT), ring = piece(new THREE.CylinderGeometry(r * 1.09, r * 1.05, 0.08, 20), stones[4], [0, -0.05, 0]);
  const lay = (g: THREE.BufferGeometry) => g.rotateZ(-side).translate(-0.02, y, 0), turnOut = (g: THREE.BufferGeometry) => { const o = g.getAttribute('aOut'); for (let i = 0; i < o.count; i++) { const [x, u] = [o.getX(i), o.getY(i)]; o.setXY(i, -u, x); } return g; };
  return { solid: join([
    rod([[0.015, -0.16, 0], [-0.015, 0.14, 0], [0.015, 0.5, 0], [0, 0.9, 0], [0, 1.27, 0]], t => 0.055 + 0.008 * t, woods[2], 16), piece(ball(), woods[1], [0.015, -0.17, 0], O, [0.076, 0.06, 0.076]),
    ...wound(0.07, 6, 0.06),
    ...[...cup, nut, ring].map(g => turnOut(lay(g))),
    piece(leaf(0.2, 0.13, 0.3), leaves[3], [0.03, 0.8, 0.05], [0.7, 0.5, -1.3]),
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
  return pendant(0x3b2a6b, 0xaa84f4, [piece(slab(bolt, 0.03, 0.006), 0xd4d3ff, [0.004, -0.045, 0.02], O, [1.32, 1.3, 1])]);
}
export function lifePendant(): Shape {
  const side = (s: 1 | -1) => [flank([[0, 0.17], [s * 0.05, 0.215], [s * 0.1, 0.285]], t => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.8, () => 0.016, 1, 10), flank([[0, 0.17], [s * 0.05, 0.215], [s * 0.1, 0.285]], t => 0.036 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.8, () => 0.016, -1, 10)].map((g, i) => piece(g, i ? 0x83ea3e : 0xcbff94, [0, 0, 0.03]));
  return pendant(0x1d4a4a, 0x83ea3e, [...side(1), ...side(-1), rod([[0.012, 0.07, 0.03], [-0.006, 0.12, 0.03], [0, 0.18, 0.03]], 0.014, 0x83ea3e, 6, 6)].map(g => put(g, [0, -0.035, 0], O, [1.3, 1.3, 1])));
}
