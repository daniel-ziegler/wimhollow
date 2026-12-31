// The Silver Crossbow, for both hands: a stock of dark wood with limbs of silver across its end, in the metal of the second tier. Its files and its id are from when it was an endgame weapon of ember wood. It points along y, and its upper side is +z.
// Its bolts are shapes of their own, because each shot takes one away (view/features/emberwood-crossbow.ts).
import * as THREE from 'three';
import type { Shape } from '../items';
import { DAWN } from './dawnsilver';
import { ball, bare, join, O, piece, rod, TAU, wound } from './pieces';

const { shade: DEEP, body: GLASS, light, edge: EDGE } = DAWN, WRAP = 0xe9eef4;
/** The dark wood of every silver weapon, and the lighter wood where it was cut. */
const BARK = 0x353d55, WOOD = 0x46506b, CUT = 0x7f8aa8, MOON = 0xc6d3f2;
/** Where the limbs cross the stock, where the string is held, and how far the limbs reach to each side. */
const FRONT = 0.78, NUT = 0.36, WIDE = 0.44, TOP = 0.085;

/** One of the five small bolts, or the big one in the groove. They stand in a row down the stock. */
export function boltShape(which: number): THREE.BufferGeometry {
  if (which < 0) return join([rod([[0, NUT, TOP + 0.02], [0, FRONT + 0.08, TOP + 0.02]], 0.026, WOOD, 2, 7), piece(new THREE.ConeGeometry(0.062, 0.2, 4), GLASS, [0, FRONT + 0.17, TOP + 0.02]), bare(rod([[0, FRONT + 0.1, TOP + 0.062], [0, FRONT + 0.26, TOP + 0.024]], 0.009, EDGE, 2, 5))]);
  const y = 0.7 - which * 0.068, side = which % 2 ? 1 : -1;
  return join([rod([[side * 0.03, y - 0.05, 0.07], [side * 0.105, y - 0.05, 0.2]], 0.024, WOOD, 2, 6), piece(new THREE.ConeGeometry(0.045, 0.12, 4), GLASS, [side * 0.135, y - 0.05, 0.25], [1.05, 0, side * -0.5]), bare(piece(ball(8, 6), EDGE, [side * 0.128, y - 0.05, 0.262], O, 0.016))]);
}

export function emberwoodCrossbow(): Shape {
  const limb = (s: 1 | -1) => {
    const way = [[s * 0.03, FRONT, 0.03], [s * 0.2, FRONT + 0.035, 0.03], [s * 0.35, FRONT - 0.03, 0.03], [s * WIDE, FRONT - 0.17, 0.03]] as const;
    return [rod(way, t => 0.062 * (1 - t * 0.55), GLASS, 14, 6), bare(rod(way.map(([x, y, z]) => [x, y + 0.045, z + 0.02] as const), t => 0.014 * (1 - t * 0.5), EDGE, 12, 5)),
      piece(ball(10, 8), DEEP, [s * WIDE, FRONT - 0.18, 0.03], O, 0.042),
      // The string, held back at the nut.
      rod([[s * WIDE, FRONT - 0.18, 0.03], [0, NUT, TOP]], 0.011, 0xfff0d8, 2, 5)];
  };
  return { solid: join([
    // The stock: thin where the hand goes around it, and broad at the shoulder.
    rod([[0, -0.3, -0.06], [0, -0.12, -0.035], [0, 0.12, 0], [0, 0.4, 0.015], [0, FRONT + 0.03, 0.015]], t => (t < 0.3 ? 0.095 - t * 0.12 : 0.06 + 0.012 * Math.sin((t - 0.3) * 4)), WOOD, 20, 8),
    piece(ball(12, 9), BARK, [0, -0.31, -0.062], O, [0.085, 0.045, 0.1]), piece(new THREE.BoxGeometry(0.062, FRONT - NUT + 0.1, 0.03), CUT, [0, (FRONT + NUT) / 2 + 0.02, 0.075]),
    ...wound(0.09, 4, 0.062, WRAP), rod([[0, 0.17, -0.05], [0, 0.12, -0.13], [0, 0.03, -0.11]], 0.016, BARK, 8),
    ...limb(1), ...limb(-1), piece(new THREE.BoxGeometry(0.15, 0.13, 0.12), BARK, [0, FRONT, 0.02]), piece(ball(12, 9), MOON, [0, FRONT + 0.01, 0.085], O, [0.055, 0.055, 0.035]), piece(new THREE.OctahedronGeometry(0.05), light, [0, FRONT + 0.075, 0.02], O, [1, 1, 0.7]),
    piece(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 10), BARK, [0, NUT, 0.075], [0, 0, TAU / 4]),
    // The foot in front, to stand in while it is wound.
    rod([[-0.05, FRONT + 0.06, 0.015], [-0.055, FRONT + 0.15, 0.015], [0, FRONT + 0.19, 0.015], [0.055, FRONT + 0.15, 0.015], [0.05, FRONT + 0.06, 0.015]], 0.014, BARK, 14, 6),
  ]) };
}
