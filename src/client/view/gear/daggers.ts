// The Nightglass Daggers, an endgame weapon. One shape for both hands, held at the grip like every other weapon and standing along y.
import type { Shape } from '../items';
import { half } from '../thorn-sword';
import * as THREE from 'three';
import { ball, bare, join, O, piece, rod, wound } from './pieces';
import { placed } from './worn';

/** Black violet glass with one pale cutting edge. */
export const NIGHTGLASS = { DEEP: 0x2f2a78, GLASS: 0x5247b8, EDGE: 0xcfc8ff, GRIP: 0x3b3047, WRAP: 0xb9a4e6 };
const { DEEP, GLASS, EDGE, GRIP, WRAP } = NIGHTGLASS;

/** Broad above the guard with a full belly on the cutting side, so that nobody takes it for a short sword. Chipped once on the back, as glass breaks. */
const dagger = (): THREE.BufferGeometry[] => {
  const cuts = [[0.05, 0.3], [0.13, 0.4], [0.15, 0.52], [0.125, 0.68], [0.075, 0.84], [0, 0.99]] as const, back = [[0.05, 0.3], [0.085, 0.37], [0.06, 0.43], [0.095, 0.5], [0.075, 0.66], [0.035, 0.84], [0, 0.99]] as const;
  return [
    piece(half(1, cuts, 0.036), GLASS), piece(half(-1, back, 0.036), DEEP),
    // The edge catches the light, on both faces.
    ...[1, -1].map(f => bare(rod([[0.125, 0.41, f * 0.006], [0.14, 0.52, f * 0.006], [0.115, 0.68, f * 0.006], [0.068, 0.84, f * 0.006], [0.005, 0.965, f * 0.004]], t => 0.014 * (1 - t * 0.5), EDGE, 12, 5))),
    ...[1, -1].map(s => rod([[0, 0.28, 0], [s * 0.08, 0.27, 0], [s * 0.13, 0.33 - (s < 0 ? 0.08 : 0), 0]], t => 0.034 * (1 - t * 0.6), WRAP, 8)),
    rod([[0, 0, 0], [0, 0.27, 0]], 0.04, GRIP, 6), ...wound(0.05, 5, 0.043, WRAP), piece(ball(), GLASS, [0, -0.03, 0], O, [0.055, 0.05, 0.055]),
    piece(new THREE.OctahedronGeometry(0.045), EDGE, [0, 0.29, 0], O, [1, 1.2, 0.9]),
  ];
};
/** One of them, as a hand holds it. */
export const nightglassDagger = () => join(dagger());
/** Both, crossed, as they lie in the bag or on the ground. */
export const nightglassDaggers = (): Shape => ({ solid: join([...placed(dagger(), [-0.2, 0, 0.05], [0, 0, -0.5]), ...placed(dagger(), [0.2, 0, -0.05], [0, Math.PI, -0.5])]) });
