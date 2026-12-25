// Building pieces, one tile each. Walls and doors run along x until they are turned.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { bare, block, join, part } from '../shapes';
import type { FeatureView } from './scene';
import { lantern } from '../items';

const { woods, stones, teals, golds, iron } = COLORS;
/** A low wall of rough stones, as under the cottage. */
const base = () => [
  ...[-0.33, 0.02, 0.35].map((x, i) => part(block([0.32, 0.36, 0.28][i]!, 0.19, 0.2), stones[[2, 3, 1][i]!]!, x, 0.095)),
  ...[-0.24, 0.17].map((x, i) => part(block([0.44, 0.38][i]!, 0.17, 0.2), stones[[3, 2][i]!]!, x, 0.275)), part(block(0.13, 0.17, 0.2), stones[1]!, 0.42, 0.275),
];
const posts = (tall: number) => [-0.45, 0.45].map(x => part(block(0.12, tall, 0.22), woods[1], x, tall / 2));

export const building = {
  shapes: {
    ember_lantern: {
      look: s => (s.lit ? 'lit' : 'out'),
      draw: look => lantern(look === 'lit', 1.7),
    },
    wall: {
      draw: () => ({ solid: join([
        ...base(), ...[-0.32, -0.107, 0.107, 0.32].map((x, i) => part(block(0.205, 0.94, 0.13, 0.015), woods[i % 2 ? 2 : 1], x, 0.83)),
        part(block(0.9, 0.1, 0.18), woods[0], 0, 0.41), part(block(1, 0.12, 0.24), woods[0], 0, 1.34), ...posts(1.42),
      ]) }),
    },
    floor: { draw: () => ({ solid: join([-0.375, -0.125, 0.125, 0.375].flatMap((x, i) => [
      part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.58 : 0.4), woods[i % 2 ? 2 : 3], x, 0.025, i % 2 ? -0.205 : -0.295), part(new THREE.BoxGeometry(0.245, 0.05, i % 2 ? 0.4 : 0.58), woods[i % 2 ? 3 : 2], x, 0.025, i % 2 ? 0.295 : 0.205),
      ...[-0.45, 0.45].map(z => bare(part(new THREE.CylinderGeometry(0.016, 0.016, 0.056, 6), woods[0], x, 0.026, z)))])) }) },
    door: {
      look: s => (s.open ? 'open' : 'shut'),
      draw: look => {
        const leaf = join([...[-0.25, 0, 0.25].map((x, i) => part(block(0.245, 1.3, 0.08, 0.015), teals[i === 1 ? 2 : 1], x, 0.68)), ...[0.32, 1.05].map(y => part(block(0.72, 0.09, 0.12, 0.015), iron, 0, y)), part(new THREE.SphereGeometry(0.045, 10, 8), golds[1], 0.27, 0.68, 0.07), part(new THREE.SphereGeometry(0.045, 10, 8), golds[1], 0.27, 0.68, -0.07)]);
        if (look === 'open') leaf.translate(0.38, 0, 0).rotateY(-Math.PI / 2).translate(-0.38, 0, 0.05);
        return { solid: join([...posts(1.5), part(block(1.02, 0.14, 0.26), woods[0], 0, 1.5), part(block(0.8, 0.06, 0.26), stones[2], 0, 0.03), leaf]) };
      },
    },
  },
} satisfies FeatureView;
