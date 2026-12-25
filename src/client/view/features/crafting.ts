// A simple workbench until there is a real one.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { join, part } from '../shapes';
import type { FeatureView } from './scene';

export const crafting = {
  shapes: {
    workbench: {
      draw: () => ({
        solid: join([
          part(new THREE.BoxGeometry(1.1, 0.12, 0.65), COLORS.wood, 0, 0.62),
          ...[-0.45, 0.45].flatMap(x => [-0.22, 0.22].map(z => part(new THREE.BoxGeometry(0.1, 0.58, 0.1), COLORS.woodDark, x, 0.29, z))),
          part(new THREE.BoxGeometry(0.26, 0.13, 0.13), COLORS.iron, 0.25, 0.75), part(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 5).rotateZ(1.4), COLORS.woodDark, 0, 0.72, 0.05),
        ]),
      }),
    },
  },
} satisfies FeatureView;
