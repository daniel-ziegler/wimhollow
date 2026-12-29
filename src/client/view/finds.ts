// The rare finds that the crow at the puzzles eats.
import * as THREE from 'three';
import { join, put } from './shapes';
import { mark, petal, soft, times, TONES, toward, tube, turned, veined } from './soft';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A fat, shiny acorn of gold, leaning on its side a little, with a scaly cap and one oak leaf. */
export function goldenAcorn(): THREE.BufferGeometry {
  const amber = new THREE.Color(0xffc070), nut = soft(turned([[0, -0.6], [0.022, -0.585], [0.036, -0.545], [0.09, -0.49], [0.205, -0.38], [0.28, -0.21], [0.295, -0.03], [0.27, 0.1], [0.2, 0.18], [0, 0.2]], 16, 22), [0xd48f35, 0xf9c955, 0xffe594], c => {
    toward(c, amber, 0.25 * Math.max(0, Math.min(1, (c.p.x - 0.1) / 0.18)));
    if (c.p.y < -0.53) times(c, 0.86, 0.72, 0.55);
  });
  const scales = Array.from({ length: 5 }, (_, row) => {
    const n = [15, 13, 11, 8, 5][row]!, u = 0.12 + row * 0.19, wide = 0.31 * Math.cos(u * Math.PI / 2) ** 0.85, y = 0.05 + 0.27 * Math.sin(u * Math.PI / 2);
    return Array.from({ length: n }, (_, i) => soft(petal({ long: 0.125, wide: 6.6 * wide / n * 1.14, thick: 0.026, bend: 0.1, cup: -0.2, belly: 0.4, tip: 0.75, rows: 4 }).rotateZ(Math.PI)
      .rotateX(-u * 1.25 + 0.02).translate(0, y + 0.045, wide - 0.005).rotateY((i + (row % 2) / 2) / n * 6.2832), [0x6b4238, 0xb87d50, 0xd9a672], c => times(c, (0.93 + 0.13 * ((i * 7 + row * 3) % 5) / 4) * (0.74 + 0.32 * Math.min(1, c.l.y * 1.2)))));
  }).flat();
  const shine = V(-0.115, -0.24, 0.29), glint = mark(shine, Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.2832, y = Math.sin(a) * 0.1; return V(-0.115 + Math.cos(a) * 0.026 - y * 0.3, -0.24 + y, 0.283 + y * 0.45 - Math.abs(y) * 0.15); }), V(0, 0, 1), [0xffedc0, 0xfffbe6, 0xffffff]);
  const whole = join([nut, glint, soft(turned([[0, 0.02], [0.26, 0.02], [0.31, 0.05], [0.3, 0.13], [0.24, 0.235], [0.12, 0.3], [0, 0.315]], 8, 18), [0x5a3a3c, 0x8a5a44, 0xa66e4c]), ...scales,
    soft(tube([[0, 0.29, 0], [0, 0.37, 0], [0.025, 0.43, 0], [0.075, 0.485, 0]], t => 0.04 - 0.008 * t + 0.05 * Math.max(0, t - 0.75), 5), TONES.bark),
    soft(put(petal({ long: 0.44, wide: 0.25, thick: 0.016, bend: -0.45, cup: 0.12, belly: 0.55, tip: 1, lobes: 3.4, rows: 16, sides: 8 }), [0.01, 0.36, 0], [0.35, 0.25, 1]), TONES.leaf, veined)]);
  return put(whole, [-0.03, 0.24, 0], [0.16, 0, 0.62], 0.46);
}

