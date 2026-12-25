// The workbench: a simple wooden table with two drawers, and a plan, a hammer, a candle and a gem on top.
import * as THREE from 'three';
import { COLORS } from '../palette';
import { bare, block, join, leaf, part, put } from '../shapes';
import type { FeatureView } from './scene';

const { woods, stones, teals, golds, pinks } = COLORS, PAPER = 0xfbf3dc, ROLL = 0xeed4a4;
const box = (wide: number, tall: number, deep: number, color: number, x: number, y: number, z: number, cut = 0.015) => part(block(wide, tall, deep, cut), color, x, y, z);
const rod = (radius: number, long: number, sides = 10) => new THREE.CylinderGeometry(radius, radius, long, sides);

const table = () => [
  ...[-0.64, 0.64].flatMap(x => [
    ...[-0.29, 0.29].flatMap(z => [box(0.12, 0.6, 0.12, woods[1], x, 0.3, z), box(0.16, 0.08, 0.16, woods[0], x, 0.04, z)]),
    box(0.07, 0.08, 0.48, woods[0], x, 0.2, 0),
  ]),
  box(1.24, 0.07, 0.07, woods[2], 0, 0.2, 0),
  ...[0, 1, 2, 3].map(i => box(1.56, 0.09, 0.2, i % 2 ? woods[3] : 0xe3b277, 0, 0.645, 0.303 - i * 0.202)),
  box(1.34, 0.17, 0.05, woods[1], 0, 0.52, 0.32),
  ...[-0.32, 0.32].flatMap(x => [box(0.52, 0.13, 0.04, woods[2], x, 0.52, 0.355), part(new THREE.SphereGeometry(0.032, 10, 8), golds[1], x, 0.52, 0.392)]),
];
/** A plan of a small house, held open by its own rolled ends. */
const plan = () => [
  part(block(0.46, 0.012, 0.32, 0.004), PAPER), ...[-0.23, 0.23].map(x => part(rod(0.028, 0.35).rotateX(Math.PI / 2), ROLL, x, 0.02, 0)),
  ...([[0, 0.05, 0.18, 0], [-0.085, 0, 0.1, 1.571], [0.085, 0, 0.1, 1.571], [-0.05, -0.085, 0.13, 0.6], [0.05, -0.085, 0.13, -0.6]] as const)
    .map(([x, z, long, turn]) => bare(part(put(new THREE.BoxGeometry(long, 0.004, 0.018), [x, 0.009, z], [0, turn, 0]), teals[1]))),
].map(g => g.rotateY(0.18).translate(-0.1, 0.7, 0.05));
const hammer = () => [
  part(rod(0.024, 0.36).rotateZ(Math.PI / 2), woods[1]), part(put(block(0.1, 0.09, 0.2, 0.02), [-0.18, 0.01, 0]), stones[1]),
].map(g => g.rotateY(-0.9).translate(0.48, 0.735, 0.08));

export const crafting = {
  shapes: {
    workbench: {
      draw: () => ({
        solid: join([
          ...table(), ...plan(), ...hammer(),
          part(new THREE.CylinderGeometry(0.085, 0.07, 0.03, 12), golds[0], -0.6, 0.705, -0.2), part(rod(0.045, 0.15), stones[4], -0.6, 0.79, -0.2),
          part(put(leaf(0.16, 0.09, 0.5), [0.57, 0.69, -0.24], [1.1, 0.7, 0]), COLORS.leaves[2]),
        ]),
        glow: join([
          part(put(new THREE.OctahedronGeometry(0.035, 1), [-0.6, 0.915, -0.2], [0, 0, 0], [0.9, 1.7, 0.9]), golds[2]),
          part(put(new THREE.OctahedronGeometry(0.085), [-0.58, 0.775, 0.17], [0.3, 0.5, 0.2], [0.9, 1.15, 0.9]), pinks[2]),
        ]),
      }),
    },
  },
} satisfies FeatureView;
