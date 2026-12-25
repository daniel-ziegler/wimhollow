// A gem plant in three stages, and one that is ready to pick.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { join, part } from '../shapes';
import type { FeatureView } from './scene';

export const plants = {
  shapes: {
    gem_plant: {
      look: s => String(Math.min(3, Math.max(0, Math.floor(Number(s.stage))))),
      draw(look) {
        const stage = Number(look), tall = [0.12, 0.3, 0.55, 0.7][stage]!, spots = [[0, 0], [-0.2, 0.1], [0.17, 0.16]] as const;
        return {
          solid: join([
            part(new THREE.CylinderGeometry(0.3, 0.34, 0.07, 9), COLORS.boots, 0, 0.035),
            ...spots.slice(0, Math.max(1, stage)).flatMap(([x, z], i) => [
              part(new THREE.CylinderGeometry(0.025, 0.035, tall * (1 - i * 0.15), 5), COLORS.leaf, x, tall * (1 - i * 0.15) / 2, z),
              part(new THREE.ConeGeometry(0.1, 0.22, 5).rotateZ(1), COLORS.leaf, x - 0.09, tall * 0.5, z)]),
          ]),
          ...(stage === 3 && { glow: join(spots.map(([x, z], i) => part(new THREE.OctahedronGeometry(0.13), COLORS.gem, x, tall * (1 - i * 0.15) + 0.1, z))) }),
        };
      },
    },
  },
} satisfies FeatureView;
