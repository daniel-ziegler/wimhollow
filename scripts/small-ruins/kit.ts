// @ts-nocheck
// Small helpers for the parts of the small ruins.
import * as THREE from 'three';
import { seeded } from '../../src/rules/map';
import { noise, chance } from '../../src/rules/forest';
import { Batch } from '../../src/client/view/ink';
import { part, join, bare } from '../../src/client/view/shapes';
import { soft, times } from '../../src/client/view/soft';
export { noise, chance, seeded, Batch, part, join, bare };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CAM = THREE.MathUtils.degToRad(42), RX = Math.cos(CAM), RZ = -Math.sin(CAM), DX = Math.sin(CAM), DZ = Math.cos(CAM);
/** r: tiles right on the screen from the middle, u: tiles toward the viewer. */
export const at = (r, u) => [r * RX + u * DX, r * RZ + u * DZ];
const gone = color => new THREE.Color(color), smooth = THREE.MathUtils.smoothstep;
export const green = (color, light = 1) => { const c = gone(color); return [c.clone().multiplyScalar(.34).lerp(gone(0x16464a), .36).getHex(), c.getHex(), c.clone().multiplyScalar(1.16).lerp(gone(0xfff2c0), .16 * light).getHex()]; };
/** A round part in clean steps, in tones of your own. */
export function round(shape, tones) {
  const g = part(shape, tones[1]); g.computeBoundingBox(); const { min, max } = g.boundingBox, [d, m, p] = tones.map(gone);
  const s = soft(g, [d.lerp(m, .42).getHex(), m.getHex(), p.lerp(m, .35).getHex()], c => { const k = .86 + .16 * smooth((c.p.y - min.y) / (max.y - min.y), 0, .6); times(c, k, k, k ** .8); }), pale = s.getAttribute('aPale').array;
  for (let i = 0; i < pale.length; i += 3) pale[i] = Math.min(1.4, pale[i]) + 4; return s;
}
export const ball = (n = 18) => new THREE.SphereGeometry(1, n, Math.round(n * .7));
