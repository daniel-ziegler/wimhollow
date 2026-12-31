// The Moonwood Harp, the endgame weapon of supporters: a small harp of midnight blue moonwood with caps of nightglass. In a hand, light flows up through its wood, and its strings are light (`inkDream`): what is as pale as EDGE here shines. It stands along y like the others, held at the foot of its pillar, with the box and the strings to one side.
import * as THREE from 'three';
import type { Shape } from '../items';
import { NIGHTGLASS } from '../../makings/nightglass';
import { ball, join, O, piece, rod, wound } from './pieces';

const { DEEP, GLASS, EDGE, WRAP } = NIGHTGLASS, WOOD = 0x3b3a86, DARK = 0x2a2766;
export function moonwoodHarp(): Shape {
  return {
    solid: join([
      rod([[0, -0.2, 0], [-0.02, 0.2, 0], [-0.045, 0.6, 0], [-0.03, 0.95, 0], [0.02, 1.12, 0]], t => 0.05 - 0.008 * Math.sin(t * Math.PI), WOOD, 24, 9),
      // The neck, a wave from the top of the pillar over to the box.
      rod([[0.02, 1.12, 0], [0.13, 1.14, 0], [0.24, 1.02, 0], [0.36, 0.97, 0], [0.49, 1.06, 0]], t => 0.048 + 0.012 * Math.sin(t * Math.PI), WOOD, 24, 9),
      // The box, thick at the foot.
      rod([[-0.01, 0.3, 0], [0.16, 0.5, 0], [0.33, 0.76, 0], [0.49, 1.06, 0]], t => 0.085 - 0.03 * t, DARK, 16, 10), ...[0.25, 0.5, 0.75].map(t => piece(ball(10, 8), DEEP, [0.5 * t - 0.005, 0.3 + 0.72 * t, 0.055], O, [0.03, 0.03, 0.02])),
      piece(ball(), GLASS, [0.01, 1.15, 0], O, 0.065), piece(ball(), GLASS, [0.5, 1.08, 0], O, 0.06), piece(new THREE.OctahedronGeometry(0.05), EDGE, [0.01, 1.25, 0], O, [0.8, 1.4, 0.8]), piece(ball(), GLASS, [0, -0.21, 0], O, [0.06, 0.05, 0.06]), ...wound(0.02, 6, 0.052, WRAP),
      ...[[0.08, 0.44, 1.11], [0.16, 0.54, 1.09], [0.24, 0.65, 1], [0.32, 0.77, 0.96]].map(([x, from, to]) => rod([[x!, from!, 0], [x!, to!, 0]], 0.0145, EDGE, 2, 5)),
    ]),
  };
}
