// The off-hands for doing damage. What is held stands along y, with the grip near 0.1.
import * as THREE from 'three';
import type { Shape } from '../items';
import type { Three } from '../soft';
import { DAWN } from './dawnsilver';
import { flank, join, O, piece, rod, wound, type Flat } from './pieces';
import { placed } from './worn';

const { shade, body, light } = DAWN, WOOD = 0x46506b, PALE = 0xe9eef4;

/** A small straight blade with a ring at its end. */
export function knifeShape(at: Three = O, lean = 0): THREE.BufferGeometry[] {
  const way: Flat = [[0, 0.16], [0, 0.32], [0, 0.56]], swell = (t: number) => Math.min(1, t * 5 + 0.6) * Math.max(0, 1 - t ** 2.2), thick = () => 0.02;
  return placed([piece(flank(way, t => 0.06 * swell(t), thick, -1), light), piece(flank(way, t => 0.06 * swell(t), thick, 1), body), rod([[0, 0.02, 0], [0, 0.17, 0]], 0.022, WOOD, 3, 7), ...wound(0.06, 3, 0.024, PALE, 0.03), piece(new THREE.TorusGeometry(0.04, 0.012, 7, 16), shade, [0, -0.02, 0])], at, [0, 0, lean]);
}
/** Three of them, spread like a fan. */
export const silverKnives = (): Shape => ({ solid: join([...knifeShape([0, 0, 0.03]), ...knifeShape([-0.02, 0, 0], 0.42), ...knifeShape([0.02, 0, -0.03], -0.42)]) });
