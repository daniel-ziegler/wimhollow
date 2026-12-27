// The canoe and its paddle, of birch wood. In the softer look, like other small furniture.
import * as THREE from 'three';
import { join, put } from './shapes';
import { board, petal, soft, times, TONES, tube, type Three, type Tones } from './soft';

const HULL: Tones = [0x9a6a52, 0xe3bd8c, 0xf6dfb4], INSIDE: Tones = [0x5d3b39, 0xa9714f, 0xc99463], TRIM: Tones = [0x2f5f68, 0x5aa79c, 0x93d3bd];
/** Half its length and half its width, in tiles. */
const LONG = 1.62, WIDE = 0.47;
const wideAt = (u: number) => WIDE * Math.max(0.02, (1 - Math.abs(u) ** 2.3) ** 0.72), rimAt = (u: number) => 0.31 + 0.27 * Math.abs(u) ** 3.4, keelAt = (u: number) => -0.1 + 0.2 * Math.abs(u) ** 6;
/** One side of its skin, from rim to rim. thin: how far inside the other one it lies. */
function skin(thin: number, inner: boolean) {
  const rows = 44, sides = 18, shape = new THREE.PlaneGeometry(1, 1, sides, rows), at = shape.getAttribute('position');
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) {
    const u = (j / rows * 2 - 1) * (1 - thin * 0.4), a = Math.PI * i / sides, wide = Math.max(0.004, wideAt(u) - thin), low = keelAt(u) + thin * 1.2;
    at.setXYZ(j * (sides + 1) + i, Math.cos(a) * wide * (inner ? -1 : 1), low + (rimAt(u) - low) * (1 - Math.sin(a) ** 0.7), u * LONG);
  }
  shape.computeVertexNormals();
  return shape;
}
const rim = (side: number, out = 0.012, up = 0): Three[] => Array.from({ length: 25 }, (_, i) => { const u = i / 12 - 1; return [side * (wideAt(u) + out), rimAt(u) + up, u * LONG]; });

export function canoe(): THREE.BufferGeometry {
  return join([
    // Strips of wood, one above the other, and darker where it meets the water.
    soft(skin(0, false), HULL, c => { const y = (c.p.y - keelAt(c.p.z / LONG)) / 0.44, strip = y * 4.6; times(c, (Math.abs(strip - Math.round(strip)) < 0.13 ? 0.8 : 1) * (y < 0.3 ? 0.86 : 1)); }),
    soft(skin(0.045, true), INSIDE, c => { const rib = c.p.z * 4.2; times(c, Math.abs(rib - Math.round(rib)) < 0.16 ? 1.16 : 0.94); }),
    ...[-1, 1].flatMap(s => [soft(tube(rim(s), () => 0.034, 40, 7), TONES.bark), soft(tube(rim(s, 0.012, -0.085), () => 0.017, 40, 6), TRIM)]),
    // Seats, and twine around both ends.
    ...[-0.62, 0.72].map(z => soft(put(board(wideAt(z / LONG) * 2 - 0.04, 0.045, 0.2), [0, 0.22, z]), TONES.wood)),
    ...[-1, 1].flatMap(s => [0.86, 0.9, 0.94].map(u => soft(put(new THREE.TorusGeometry(0.052 + wideAt(u) * 0.86, 0.015, 6, 16), [0, rimAt(u) - 0.01, s * u * LONG], [s * 0.35, 0, 0], [1, 0.62, 1]), TONES.cream))),
  ]);
}
/** Upright, with the blade down. 0,0,0 is where the lower hand holds it. */
export const paddle = () => join([
  soft(tube([[0, 0.52, 0], [0, 0, 0], [0, -0.42, 0]], () => 0.022, 8, 8), TONES.wood),
  soft(put(new THREE.CapsuleGeometry(0.03, 0.12, 5, 10), [0, 0.54, 0], [0, 0, Math.PI / 2]), TONES.bark),
  soft(put(petal({ long: 0.46, wide: 0.115, thick: 0.02, tip: 0.7, belly: 0.62 }), [0, -0.36, 0], [Math.PI, 0, 0]), TONES.wood),
]);
