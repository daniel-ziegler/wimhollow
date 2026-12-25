// The workbench: a thick top on sturdy legs, with a hammer, a cloth and a pot of tools.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { block, join, leaf, part, put } from '../shapes';
import type { FeatureView } from './scene';

const { woods, stones, teals, corals, leaves, iron } = COLORS;

export const crafting = {
  shapes: {
    workbench: {
      draw: () => ({
        solid: join([
          ...[-0.22, 0, 0.22].map((z, i) => part(block(1.16, 0.11, 0.215, 0.02), woods[i === 1 ? 3 : 2], 0, 0.62, z)),
          ...[-0.45, 0.45].flatMap(x => [-0.22, 0.22].map(z => part(block(0.12, 0.58, 0.12), woods[1], x, 0.29, z))), part(block(0.8, 0.08, 0.1), woods[0], 0, 0.2, 0.22), part(block(1, 0.1, 0.5), woods[1], 0, 0.22, -0.02),
          part(put(block(0.3, 0.03, 0.72, 0.01), [-0.3, 0.69, 0]), teals[2]), part(put(block(0.3, 0.2, 0.025, 0.01), [-0.3, 0.6, 0.355]), teals[1]),
          part(put(new THREE.CylinderGeometry(0.025, 0.03, 0.4, 9), [0.1, 0.71, 0.08], [0, 0, 1.45]), woods[0]), part(put(block(0.1, 0.22, 0.1), [0.3, 0.73, 0.1], [1.571, 0, 0]), iron),
          part(new THREE.CylinderGeometry(0.1, 0.08, 0.2, 12), corals[1], 0.38, 0.78, -0.18), part(put(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 7), [0.36, 0.95, -0.18], [0.1, 0, 0.2]), woods[3]), part(put(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 7), [0.41, 0.95, -0.2], [-0.1, 0, -0.25]), stones[3]), part(put(leaf(0.24, 0.1, 0.2), [0.4, 0.84, -0.15], [0.3, 0.6, 0]), leaves[3]),
        ]),
      }),
    },
  },
} satisfies FeatureView;
