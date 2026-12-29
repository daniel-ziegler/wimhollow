// The Snare imp's net of vines, with a burr at the end of each cord. In tiles, and as wide as 1 around its middle, where it is open.
import * as THREE from 'three';
import { tube } from '../model';
import { COLORS } from '../palette';
import { boulder, fine, join, part, put } from '../shapes';

const VINE = 0xf7e3b5, DARK = 0xd9b678, BURR = 0x2f9488, TIP = 0x9be0bd, CORDS = 10;
type Three = [number, number, number];
/** at: where a point is that lies `out` from the middle, from 0 to 1, this way around. thick: of its cords, in tiles. */
function web(at: (out: number, way: number) => Three, thick: number, burr: number) {
  const way = (i: number) => (i / CORDS) * Math.PI * 2, parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < CORDS; i++) {
    parts.push(fine(part(tube([0.02, 0.25, 0.5, 0.75, 1].map(out => at(out, way(i))), () => thick, 9, 5), VINE)));
    const [x, y, z] = at(1, way(i));
    parts.push(part(put(new THREE.IcosahedronGeometry(burr, 0), [x, y, z]), i % 2 ? BURR : TIP));
  }
  // The cords between hang through a little.
  for (const out of [0.36, 0.68, 1]) for (let i = 0; i < CORDS; i++) parts.push(fine(part(tube([at(out, way(i)), at(out * 0.93, way(i + 0.5)), at(out, way(i + 1))], () => thick * 0.85, 5, 5), out === 0.68 ? DARK : VINE)));
  return join(parts);
}
/** Open, as it flies: a shallow bowl. */
export const netShape = () => web((out, way) => [Math.sin(way) * out, 0.22 * (1 - out * out), Math.cos(way) * out], 0.034, 0.09);
/** Over somebody, down to the ground. 1.4 high. */
export const drapeShape = () => web((out, way) => { const r = 0.62 * Math.min(1, 1.25 * out ** 0.75) * (1 + 0.05 * Math.sin(way * 5)); return [Math.sin(way) * r, 1.42 * (1 - out ** 2.4) + 0.04, Math.cos(way) * r]; }, 0.026, 0.075);
/** What it throws in between: a rock as big as its head can carry, 0.23 to each side. */
export const rockShape = () => part(boulder(0.23, 5), COLORS.stones[2]!);
/** Rolled up in a hand. */
export const bundleShape = () => join([
  ...[0, 1, 2].map(i => part(put(new THREE.TorusGeometry(0.12, 0.034, 6, 14), [0, -0.1 + i * 0.012, 0], [0.5 * i, 0.9 * i, 0]), i === 1 ? DARK : VINE)),
  ...[0, 1, 2].map(i => part(put(new THREE.IcosahedronGeometry(0.05, 0), [Math.sin(i * 2.1) * 0.1, -0.25 - i * 0.03, Math.cos(i * 2.1) * 0.1]), i % 2 ? BURR : TIP)),
]);
