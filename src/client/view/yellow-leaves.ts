// A patch of yellow leaves on the ground. They lead from the mushroom cook to the old spirit (rules/stump-spirit.ts).
import type * as THREE from 'three';
import { seeded } from '../../rules/map';
import { join, put } from './shapes';
import { petal, soft, times, veined, type Tones } from './soft';

const YELLOWS: readonly Tones[] = [[0xc98a26, 0xffd23f, 0xfff08a], [0xb8741f, 0xf6b833, 0xffe07a], [0xc99a2c, 0xffe25c, 0xfff6ad]];
const LEAVES = 46;
/** Lies around 0,0, most of them in the middle, where they are a small heap. */
export function yellowLeaves(shape: number): THREE.BufferGeometry {
  const random = seeded(71 + shape * 13);
  return join(Array.from({ length: LEAVES }, (_, i) => {
    const far = 1.25 * (i / LEAVES) ** 0.75, way = i * 2.4 + random() * 0.9, long = 0.4 + 0.16 * random(), high = 0.05 + 0.17 * Math.max(0, 1 - far / 0.8) * random();
    const leaf = soft(petal({ long, wide: long * 0.62, thick: 0.02, bend: -0.25 - 0.3 * random(), cup: 0.2, belly: 0.42, tip: 1.7, rows: 5 }), YELLOWS[i % 3]!, c => { veined(c); times(c, 0.93 + 0.12 * ((i * 7) % 5) / 4); });
    // Nearly flat, each its own way.
    return put(put(leaf, [0, -long / 2, 0], [0, 0, 0]), [Math.cos(way) * far, high, Math.sin(way) * far * 0.85], [-Math.PI / 2 + (random() - 0.5) * 0.7, 0, random() * 6.283]);
  }));
}
