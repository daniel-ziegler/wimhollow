// A simple chest until there is a real one.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { join, part } from '../shapes';
import type { FeatureView } from './scene';

export const chest = {
  shapes: {
    chest: {
      look: s => (s.open ? 'open' : 'shut'),
      draw: look => ({
        solid: join([
          part(new THREE.BoxGeometry(0.8, 0.42, 0.55), COLORS.wood, 0, 0.21),
          part(new THREE.BoxGeometry(0.12, 0.44, 0.57), COLORS.iron, -0.27, 0.21), part(new THREE.BoxGeometry(0.12, 0.44, 0.57), COLORS.iron, 0.27, 0.21),
          look === 'open'
            ? part(new THREE.BoxGeometry(0.82, 0.16, 0.55).rotateX(-1.3), COLORS.woodDark, 0, 0.66, -0.3)
            : part(new THREE.BoxGeometry(0.82, 0.18, 0.59), COLORS.woodDark, 0, 0.5),
        ]),
        glow: look === 'open' ? part(new THREE.BoxGeometry(0.66, 0.04, 0.42), COLORS.glow, 0, 0.43) : part(new THREE.BoxGeometry(0.1, 0.14, 0.04), COLORS.glow, 0, 0.38, 0.31),
      }),
    },
  },
} satisfies FeatureView;
