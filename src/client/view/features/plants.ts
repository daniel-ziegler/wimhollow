// A gem plant in each stage: seed, sprout, leafy, and ready with glow gems on top.
import * as THREE from 'three';
import { gems } from '../items';
import { COLORS } from '../palette';
import { boulder, join, leaf, part, put } from '../shapes';
import type { FeatureView } from './scene';

const { leaves, woods, stones } = COLORS;

export const plants = {
  shapes: {
    gem_plant: {
      look: s => String(Math.min(3, Math.max(0, Math.floor(Number(s.stage))))),
      draw(look) {
        const stage = Number(look), long = [0, 0.22, 0.42, 0.5][stage]!, count = [0, 3, 6, 8][stage]!, tall = [0, 0.12, 0.26, 0.34][stage]!;
        return {
          solid: join([
            part(put(new THREE.SphereGeometry(1, 14, 8, 0, 6.2832, 0, 1.6), [0, 0, 0], [0, 0, 0], [0.36, 0.1, 0.36]), woods[0]), ...[0.4, 2.2, 4.1, 5.3].map((a, i) => part(boulder(0.07, i), stones[2 + (i % 2)]!, Math.sin(a) * 0.35, 0.03, Math.cos(a) * 0.35)),
            ...(stage ? [part(new THREE.CylinderGeometry(0.03, 0.045, tall, 9), leaves[1], 0, 0.06 + tall / 2)] : []),
            ...Array.from({ length: count }, (_, i) => part(put(leaf(long * (i % 2 ? 0.8 : 1), long * 0.5, 0.7).rotateX(i % 2 ? 0.35 : 0.8), [0, 0.08 + (i % 2) * tall * 0.6, 0], [0, i * 6.283 / count + 0.3, 0]), leaves[1 + (i % 3)]!)),
          ]),
          ...(stage === 0 && { glow: part(put(new THREE.OctahedronGeometry(0.1), [0, 0.15, 0], [0.2, 0.5, 0.2], [0.85, 1.25, 0.85]), COLORS.gem) }),
          ...(stage === 3 && { glow: join(gems(1.15, 0, tall + 0.02)) }),
        };
      },
    },
  },
} satisfies FeatureView;
