// The storage chest: a flat wooden crate with rope handles, so nobody takes it for the puzzle's chest.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { block, join, part, put } from '../shapes';
import type { FeatureView } from './scene';

const { woods, golds, teals } = COLORS;

/** The crate itself. The builder's wand shows it before it stands. */
export const chestShape = () => join([
  ...[0.12, 0.33].map((y, i) => part(block(0.8, 0.21, 0.6), woods[i ? 3 : 2], 0, y)),
  ...[-0.36, 0.36].flatMap(x => [-0.27, 0.27].map(z => part(block(0.11, 0.46, 0.11), woods[1], x, 0.23, z))),
  part(block(0.9, 0.1, 0.7), woods[2], 0, 0.49), part(block(0.16, 0.12, 0.72), teals[2], 0, 0.49),
  ...[-0.43, 0.43].map(x => part(put(new THREE.TorusGeometry(0.09, 0.025, 8, 14), [x, 0.3, 0], [0, Math.PI / 2, 0]), golds[2])),
]);

export const storage = {
  shapes: {
    storage_chest: {
      draw: () => ({
        solid: chestShape(),
        glow: part(block(0.15, 0.16, 0.06), golds[1], 0, 0.38, 0.33),
      }),
    },
    // Drawn with the other items that lie in the world, in gathering.ts.
    loot: { look: () => null, draw: () => ({}) },
  },
} satisfies FeatureView;
