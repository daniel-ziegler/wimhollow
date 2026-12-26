// The rare finds that the crow at the puzzles eats. Also drawn for the bag, as ui/items/<id>.webp.
import * as THREE from 'three';
import { ball, piece, spot } from './face';
import { COLORS } from './palette';
import { join, leaf, part, put } from './shapes';

const { golds, woods, pinks, leaves } = COLORS, CREAM = 0xfbeed2;
const turned = (points: readonly (readonly [number, number])[], sides: number) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);

/** A fat acorn of gold, leaning on its side a little, with a scaly cap and one oak leaf. */
export function goldenAcorn(): THREE.BufferGeometry {
  const nut = turned([[0, 0], [0.025, 0.02], [0.05, 0.05], [0.125, 0.12], [0.155, 0.22], [0.15, 0.3], [0, 0.31]], 9);
  const cap = turned([[0.15, 0.28], [0.19, 0.29], [0.185, 0.35], [0.12, 0.42], [0, 0.45]], 9);
  const scales = [0, 1].flatMap(row => Array.from({ length: 9 - row * 2 }, (_, i) => {
    const a = (i + row / 2) * 6.283 / (9 - row * 2), r = row ? 0.13 : 0.18;
    return piece(ball(7, 5), row ? woods[2] : woods[1], [Math.sin(a) * r, 0.315 + row * 0.06, Math.cos(a) * r], [0, a, 0], [0.056, 0.036, 0.026]);
  }));
  const whole = join([part(nut, golds[1]), part(cap, woods[1]), ...scales, part(new THREE.CylinderGeometry(0.022, 0.028, 0.12, 7), woods[0], 0.01, 0.49), spot(golds[3], [0.05, 0.17, 0.125], [0.024, 0.05, 0.02]),
    part(put(leaf(0.26, 0.15, 0.4), [0.02, 0.44, 0], [0.9, 1.1, 0]), leaves[3])]);
  // On its side, with the nut toward you and down to the right.
  return put(whole.translate(0, -0.24, 0), [0, 0.2, 0], [-0.5, 0, 0.75]);
}
/** A knobbly pink truffle with one side cut, so that its pale marbling shows. */
export function roseTruffle(): THREE.BufferGeometry {
  const lumps = ([[0, 0.17, 0, 0.19], [-0.13, 0.13, 0.02, 0.13], [0.14, 0.12, -0.03, 0.125], [0.03, 0.27, -0.05, 0.12], [-0.08, 0.24, -0.06, 0.1], [0.1, 0.23, 0.02, 0.09]] as const)
    .map(([x, y, z, r], i) => part(new THREE.IcosahedronGeometry(r, 1), pinks[i === 0 || i === 3 ? 1 : i % 2 ? 0 : 2], x, y, z));
  const face = part(put(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 16).rotateX(Math.PI / 2), [0.02, 0.165, 0.175], [-0.25, 0.1, 0]), CREAM);
  // Its marbling: a branching vein and a few specks.
  const veins = ([[-0.045, 0.02, 0.9, 0.05], [0.005, 0.05, -0.35, 0.042], [0.05, 0.005, 0.7, 0.045], [-0.015, -0.03, -0.5, 0.05], [0.05, -0.055, 0.2, 0.024], [-0.065, -0.05, 1.2, 0.02]] as const).map(([x, y, turn, long]) =>
    put(put(spot(pinks[1], [0, 0, 0], [long, 0.0095, 0.008]), [x, y, 0.017], [0, 0, turn]), [0.02, 0.165, 0.175], [-0.25, 0.1, 0]));
  return join([...lumps, face, ...veins]);
}
