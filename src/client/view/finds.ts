// The rare finds that the crow at the puzzles eats.
import * as THREE from 'three';
import { join, put } from './shapes';
import { blend, cut, mark, petal, slice, soft, surface, times, TONES, toward, tube, turned, veined, type Tones } from './soft';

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

const LUMPS = [[0, 0, 0, 0.3], [-0.24, -0.04, 0.05, 0.19], [0.25, -0.05, -0.02, 0.19], [0.05, 0.22, -0.05, 0.19], [-0.17, 0.17, -0.02, 0.17], [0.21, 0.15, 0.02, 0.15], [-0.05, -0.15, 0.12, 0.2], [0.14, -0.16, 0.12, 0.17], [-0.3, 0.09, -0.06, 0.11], [-0.02, 0.19, 0.13, 0.13], [0.34, 0.06, -0.04, 0.1], [-0.2, -0.17, 0.1, 0.13], [0.1, 0.32, 0, 0.1]] as const;
const FLESH: Tones = [0xf0d0bd, 0xfff2de, 0xfffaee];
/** A knobbly pink truffle with one side cut, so that its pale inside shows, marbled like a rose. */
export function roseTruffle(): THREE.BufferGeometry {
  const far = (p: THREE.Vector3, i: number) => { const [x, y, z, r] = LUMPS[i]!; return Math.hypot(p.x - x, p.y - y, p.z - z) - r; };
  const whole = (p: THREE.Vector3) => { let d = 9; for (let i = 0; i < LUMPS.length; i++) d = blend(d, far(p, i), 0.06); return blend(d, Math.hypot(p.x - 0.07, p.y + 0.05, p.z - 0.17) - 0.2, 0.08); };
  const facing = V(0.3, -0.02, 1).normalize(), middle = V(0.075, -0.05, 0.215), level = facing.dot(middle);
  const body = soft(surface(p => cut(whole(p), facing.dot(p) - level, 0.012), [-0.52, -0.42, -0.42], [0.52, 0.48, 0.42], 0.042), [0x9c3f74, 0xe07fa8, 0xf2aec6], c => {
    // Darker in the seams between its lumps.
    const near = LUMPS.map((_, i) => far(c.p, i)).sort((a, b) => a - b), seam = Math.max(0, 1 - (near[1]! - near[0]!) / 0.07);
    times(c, 1 - 0.2 * seam, 1 - 0.3 * seam, 1 - 0.2 * seam);
  });
  const rose = new THREE.Color(0xe08ba6), rind = new THREE.Color(0xe79ab4);
  const face = soft(slice(whole, middle, facing, 20, 72), FLESH, c => {
    const { x: around, y: out, z } = c.l, r = z / 0.235;
    if (out > 0.93) return toward(c, rind, 0.75);
    let line = 9;
    for (let i = 0; i < 3; i++) { const b = ((around / 6.2832 * (3 + i) + i * 0.37 + 0.1) % 1) - 0.5; line = Math.min(line, Math.abs(r - (0.24 + i * 0.26) * (1 - 0.13 * Math.cos(b * 6.2832)) - 0.13 * b)); }
    toward(c, rose, 0.75 * Math.max(0, Math.min(1, (0.06 - Math.min(line, r - 0.06)) / 0.04)));
  });
  return put(join([body, face]), [0, 0.2, 0], [0, 0, -0.06], 0.5);
}
