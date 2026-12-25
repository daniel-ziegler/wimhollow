// The chest: a wooden box with a round lid, iron bands and a gold lock.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { block, join, part, put } from '../shapes';
import type { FeatureView } from './scene';

const { woods, iron, golds } = COLORS;
/** Half a barrel, with its hinge at 0,0,0 along the back. */
const half = (r: number, wide: number, color: number, x = 0) => part(new THREE.CylinderGeometry(r, r, wide, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.8, 1), color, x, 0, 0.29);

export const chest = {
  shapes: {
    chest: {
      look: s => (s.open ? 'open' : 'shut'),
      draw: look => {
        const lid = join([half(0.29, 0.84, woods[2]), half(0.31, 0.1, iron, -0.27), half(0.31, 0.1, iron, 0.27)]);
        lid.rotateX(look === 'open' ? -1.75 : 0).translate(0, 0.44, -0.29);
        return {
          solid: join([
            ...[0.11, 0.32].map((y, i) => part(block(0.82, 0.21, 0.56), woods[i ? 2 : 1], 0, y)), ...[-0.27, 0.27].map(x => part(block(0.1, 0.44, 0.6), iron, x, 0.22)),
            ...[-0.38, 0.38].flatMap(x => [-0.25, 0.25].map(z => part(new THREE.SphereGeometry(0.055, 10, 8), golds[0], x, 0.05, z))), lid,
          ]),
          glow: look === 'open' ? join([part(new THREE.BoxGeometry(0.68, 0.05, 0.42), golds[2], 0, 0.43), ...[-0.18, 0.02, 0.2].map((x, i) => part(put(new THREE.OctahedronGeometry(0.07), [x, 0.5, 0.05 - i * 0.05], [0.4, i, 0]), golds[3]))])
            : join([part(block(0.16, 0.18, 0.06), golds[1], 0, 0.4, 0.31), part(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8).rotateX(Math.PI / 2), iron, 0, 0.41, 0.345)]),
        };
      },
    },
  },
} satisfies FeatureView;
