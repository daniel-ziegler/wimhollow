// A single yellow leaf on the ground. They lead from the mushroom cook to the old spirit (rules/stump-spirit.ts).
import type * as THREE from 'three';
import { join, put } from './shapes';
import { petal, soft, tube, veined, type Tones } from './soft';

/** Its colors, how long it is, how far it is turned and how it tips to one side. */
const LEAVES: readonly (readonly [Tones, long: number, turn: number, tips: number])[] = [[[0xc98a26, 0xffd23f, 0xfff08a], 0.86, 0.5, 0.16], [[0xb8741f, 0xf9bf35, 0xffe07a], 0.78, 2.3, -0.2], [[0xc99a2c, 0xffe25c, 0xfff6ad], 0.92, 4.1, 0.1]];
export function yellowLeaf(shape: number): THREE.BufferGeometry {
  const [tones, long, turn, tips] = LEAVES[shape % LEAVES.length]!;
  const blade = soft(petal({ long, wide: long * 0.66, thick: 0.03, bend: -0.3, cup: 0.22, belly: 0.4, tip: 1.8, rows: 10, sides: 8 }), tones, veined);
  const stem = soft(tube([[0, 0.05, 0], [0.01, -0.09, 0.01], [0.05, -0.22, 0.03]], t => 0.022 - 0.006 * t, 6, 6), [0x9a6420, 0xd99a34, 0xf2c263]);
  // It lies on the grass, one side a little higher. The forest keeps blades away from it (`placed` in forest/forest.ts).
  return put(put(put(join([blade, stem]), [0, -long / 2, 0]), [0, 0.12, 0], [-Math.PI / 2 + 0.12, tips, 0]), [0, 0, 0], [0, turn, 0]);
}
