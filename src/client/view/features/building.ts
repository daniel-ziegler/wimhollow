// Simple building pieces, one tile each. Walls and doors run along x until they are turned.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { join, part } from '../shapes';
import type { FeatureView } from './scene';
import { lantern } from '../items';

export const building = {
  shapes: {
    ember_lantern: {
      look: s => (s.lit ? 'lit' : 'out'),
      draw: look => lantern(look === 'lit', 1.7),
    },
    wall: {
      draw: () => ({ solid: join([
        part(new THREE.BoxGeometry(1, 1.3, 0.16), COLORS.wood, 0, 0.65),
        ...[-0.45, 0.45].map(x => part(new THREE.BoxGeometry(0.12, 1.4, 0.22), COLORS.woodDark, x, 0.7)),
      ]) }),
    },
    floor: { draw: () => ({ solid: join([-0.33, 0, 0.33].map((x, i) => part(new THREE.BoxGeometry(0.32, 0.05, 1), i % 2 ? COLORS.woodDark : COLORS.bridge, x, 0.025))) }) },
    door: {
      look: s => (s.open ? 'open' : 'shut'),
      draw: look => ({ solid: join([
        ...[-0.45, 0.45].map(x => part(new THREE.BoxGeometry(0.12, 1.5, 0.22), COLORS.woodDark, x, 0.75)),
        part(new THREE.BoxGeometry(1.02, 0.12, 0.22), COLORS.woodDark, 0, 1.5),
        look === 'open' ? part(new THREE.BoxGeometry(0.08, 1.35, 0.78), COLORS.roof, -0.36, 0.68, 0.42) : part(new THREE.BoxGeometry(0.78, 1.35, 0.08), COLORS.roof, 0, 0.68),
      ]) }),
    },
  },
} satisfies FeatureView;
