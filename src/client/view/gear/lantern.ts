// The Moonwood Lantern, the endgame weapon of healers: a crook of pale moonwood, and in it hangs a lantern with panes of nightglass and the light of the moon inside. It stands along y like the others.
import * as THREE from 'three';
import type { Shape } from '../items';
import { NIGHTGLASS } from './daggers';
import { ball, bare, join, O, piece, rod, TAU, wound } from './pieces';

const { DEEP, GLASS, EDGE, WRAP } = NIGHTGLASS, WOOD = 0xcfc8dc, DARK = 0x9a90b4, LIGHT = 0xfff3c4, CORE = 0xffffff, LEAF = 0xa8c9b4;
/** Where the middle of the lantern hangs, along the crook and in front of it. */
export const HANGS = { y: 0.72, x: 0.17 };
export function moonwoodLantern(): Shape {
  const { x, y } = HANGS, sides = 6, wide = 0.155, tall = 0.27, corner = (i: number, r: number) => [x + Math.sin(i / sides * TAU) * r, Math.cos(i / sides * TAU) * r] as const;
  return { solid: join([
    // The crook grows up beside the lantern, bends over it, and ends in a small curl.
    rod([[0, -0.2, 0], [-0.015, 0.2, 0], [-0.03, 0.62, 0], [-0.04, 0.98, 0], [0.05, 1.19, 0], [0.2, 1.18, 0], [0.24, 1.06, 0], [0.17, 1.0, 0]], t => 0.046 * (1 - t * 0.55), WOOD, 34, 9),
    piece(ball(), DARK, [0, -0.21, 0], O, [0.06, 0.05, 0.06]), ...wound(0.0, 5, 0.048, WRAP),
    ...[[-0.075, 0.55, 0.9], [-0.085, 0.9, 0.5], [0.0, 1.21, -0.6]].map(([a, b, turn]) => piece(ball(), LEAF, [a!, b!, 0], [0, 0, turn!], [0.032, 0.085, 0.014])),
    // The ring it hangs from.
    piece(new THREE.TorusGeometry(0.035, 0.012, 6, 14), DEEP, [x, y + tall / 2 + 0.115, 0]),
    // Roof and floor of dark glass.
    piece(new THREE.ConeGeometry(wide * 1.32, 0.12, sides), GLASS, [x, y + tall / 2 + 0.045, 0]), piece(new THREE.CylinderGeometry(wide * 1.1, wide * 0.8, 0.045, sides), DEEP, [x, y - tall / 2 - 0.012, 0]), piece(new THREE.OctahedronGeometry(0.036), EDGE, [x, y - tall / 2 - 0.06, 0], O, [1, 1.5, 1]),
    ...Array.from({ length: sides }, (_, i) => { const [a, c] = corner(i, wide); return rod([[a, y - tall / 2, c], [x + (a - x) * 1.08, y, c * 1.08], [a, y + tall / 2, c]], 0.016, GLASS, 6, 5); }),
    // The light in it.
    bare(piece(ball(), LIGHT, [x, y, 0], O, [wide * 0.86, tall * 0.43, wide * 0.86])), bare(piece(ball(), CORE, [x, y - 0.01, 0.05], O, [wide * 0.5, tall * 0.28, wide * 0.6])), bare(piece(ball(), CORE, [x, y - 0.01, -0.05], O, [wide * 0.5, tall * 0.28, wide * 0.6])),
  ]) };
}
