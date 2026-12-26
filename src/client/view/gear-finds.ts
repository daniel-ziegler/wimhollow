// What people pick up in worlds with gear: reeds, amber and moon moss.
import * as THREE from 'three';
import { join, put } from './shapes';
import { faceted, mark, petal, rings, soft, times, toward, tube, turned, veined, TONES, type Three, type Tones } from './soft';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const STRAW: Tones = [0x9a7a4a, 0xe2c884, 0xf6e6b0], PLUSH: Tones = [0x6b3238, 0xc06a44, 0xe79a5e];
/** Three cattails of different height with broad leaves. The warm heads stand out from the grass. */
export function reed(): THREE.BufferGeometry {
  const stalks = ([[0, 0, 0.92, 0.05, 1], [0.15, 0.05, 0.68, 0.2, 0.86], [-0.14, 0.06, 0.56, -0.24, 0.78]] as const).flatMap(([x, z, tall, lean, size]) => {
    const pose = (g: THREE.BufferGeometry) => put(g, [x, 0, z], [0, 0, -lean]);
    return [
      pose(soft(tube([[0, 0, 0], [0.01, tall * 0.5, 0], [0, tall, 0], [0, tall + 0.36 * size, 0]], t => 0.034 - 0.016 * t, 6), STRAW)),
      pose(put(soft(turned([[0, 0], [0.075, 0.03], [0.092, 0.15], [0.08, 0.27], [0, 0.31]], 10, 12), PLUSH, c => times(c, 0.9 + 0.12 * Math.sin(c.p.y * 90))), [0, tall, 0], [0, 0, 0], size)),
    ];
  });
  const leaves = ([[0.06, 0.62, [0.15, 0.9, -0.5]], [-0.05, 0.7, [0.1, -0.5, 0.42]], [0.02, 0.46, [0.5, 0.1, -0.15]]] as const).map(([x, long, turn]) =>
    soft(put(petal({ long, wide: 0.13, thick: 0.018, bend: -0.45, cup: 0.25, belly: 0.4, tip: 1.8 }), [x, 0, 0.03], turn), TONES.leaf, veined));
  return put(join([...stalks, ...leaves]), [0, 0, 0], [0, 0, 0], 0.72);
}

const HONEY: Tones = [0xb0522c, 0xf6a632, 0xffdc7c];
const LIGHT = new THREE.Color(0xffe7a0);
/** Two lumps of amber with flat sides, and a small leaf that was caught in the big one. */
export function amber(): THREE.BufferGeometry {
  const lump = (wide: number, tall: number, at: Three, turn: Three) => put(soft(faceted(turned([[0, 0], [wide * 0.72, 0.01], [wide, tall * 0.42], [wide * 0.62, tall * 0.86], [0, tall]], 3, 6)), HONEY, c => {
    // Each side has a tone of its own, so that the edges show in the shade of the oaks too.
    const side = Math.round(c.n.x * 2) * 5 + Math.round(c.n.z * 2) * 3 + Math.round(c.n.y * 2) * 7, tone = (((side % 4) + 4) % 4) / 3;
    if (c.n.y > 0.45) toward(c, LIGHT, 0.55); else { times(c, 0.74 + tone * 0.32, 0.62 + tone * 0.42, 0.6 + tone * 0.4); }
  }), at, turn);
  const middle = V(0.02, 0.2, 0.235), edge = [[0, 0.11], [0.045, 0.05], [0.05, -0.02], [0, -0.09], [-0.05, -0.02], [-0.045, 0.05]].map(([x, y]) => V(0.02 + x! * 0.85 + y! * 0.5, 0.2 + y! * 0.85, 0.235));
  return put(join([lump(0.26, 0.42, [0, 0, 0], [0.1, 0.26, -0.18]), lump(0.15, 0.24, [0.29, 0, 0.09], [0, 0.7, 0.24]), mark(middle, edge, V(0, 0, 1), [0x7d3a2c, 0x9c4a2c, 0xb8602f])]), [-0.05, 0, 0], [0, 0, 0], 0.86);
}

const CUSHION: Tones = [0x4c4a8e, 0x8b84d2, 0xb9b8f0], MOON: Tones = [0xb7a8d8, 0xfff3cf, 0xffffff];
/** A violet cushion of moss. The little moons on it shine. */
export function moonMoss() {
  const mounds = ([[0, 0, 0.3, 0.2], [0.25, 0.08, 0.19, 0.13], [-0.24, 0.1, 0.2, 0.14]] as const).map(([x, z, wide, tall]) => put(soft(rings(9, 18, (t, a) => {
    const e = t * Math.PI / 2, r = Math.cos(e) * wide * (1 + 0.07 * Math.sin(a * 5 + x * 9));
    return V(-Math.cos(a) * r, Math.sin(e) * tall, Math.sin(a) * r);
  }), CUSHION, c => times(c, 0.93 + 0.12 * Math.sin(c.p.x * 70) * Math.sin(c.p.z * 64 + c.p.y * 40))), [x, 0, z]));
  const moons = ([[0, 0.3, 0.02, 0.085], [0.17, 0.2, 0.14, 0.06], [-0.16, 0.24, 0.12, 0.068], [0.33, 0.16, 0.12, 0.045], [-0.32, 0.18, 0.14, 0.05]] as const);
  const stems = moons.map(([x, y, z]) => soft(tube([[x * 0.85, 0.05, z], [x, y, z]], () => 0.016, 2, 6), CUSHION));
  const pale = new THREE.Color(0xc9f3ea);
  return { solid: join([...mounds, ...stems]), glow: join(moons.map(([x, y, z, r]) => soft(new THREE.SphereGeometry(r, 14, 10).translate(x, y + r * 0.6, z), MOON, c => toward(c, pale, 0.35 * Math.max(0, -c.n.x))))) };
}
