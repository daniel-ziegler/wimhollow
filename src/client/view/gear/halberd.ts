// The Nightglass Halberd, an endgame weapon for both hands. It stands along y like the others, and is held near its lower end.
import * as THREE from 'three';
import type { Shape } from '../items';
import { half } from '../thorn-sword';
import { NIGHTGLASS } from './daggers';
import { ball, bare, join, O, piece, rod, TAU, wound } from './pieces';

const { DEEP, GLASS, EDGE, GRIP, WRAP } = NIGHTGLASS;
/** Where the head sits on the shaft. */
const HEAD = 1.78;
/** The blade of the axe, cut from one broad pane of glass: narrow at the shaft, and its edge a long curve that runs out into two horns. */
const pane = () => {
  const s = new THREE.Shape();
  s.moveTo(0.03, -0.12); s.quadraticCurveTo(0.2, -0.12, 0.33, -0.4); s.quadraticCurveTo(0.62, -0.02, 0.4, 0.38); s.quadraticCurveTo(0.24, 0.14, 0.03, 0.13); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.022, bevelSegments: 2, curveSegments: 14 }).translate(0, 0, -0.025);
};
export function nightglassHalberd(): Shape {
  const edge = Array.from({ length: 11 }, (_, i) => { const t = i / 10, u = 1 - t; return [u * u * 0.33 + 2 * u * t * 0.62 + t * t * 0.4 + 0.012, HEAD + u * u * -0.4 + 2 * u * t * -0.02 + t * t * 0.38, 0] as const; });
  return { solid: join([
    rod([[0, -0.12, 0], [0, 0.9, 0], [0, HEAD + 0.12, 0]], 0.045, GRIP, 14), piece(ball(), GLASS, [0, -0.14, 0], O, [0.07, 0.06, 0.07]), piece(new THREE.ConeGeometry(0.045, 0.13, 6), EDGE, [0, -0.23, 0], [Math.PI, 0, 0]),
    ...wound(0.1, 6, 0.05, WRAP), ...wound(0.56, 4, 0.05, WRAP),
    piece(pane(), GLASS, [0, HEAD, 0]), bare(rod(edge, t => 0.034 * Math.sin(Math.PI * (0.08 + 0.84 * t)), EDGE, 22, 6)),
    // The hook on its back, which bends down and in again.
    rod([[-0.02, HEAD + 0.05, 0], [-0.24, HEAD + 0.13, 0], [-0.42, HEAD + 0.02, 0], [-0.44, HEAD - 0.2, 0], [-0.33, HEAD - 0.33, 0]], t => 0.066 * (1 - t * 0.82), DEEP, 20, 7),
    bare(rod([[-0.24, HEAD + 0.185, 0], [-0.46, HEAD + 0.06, 0], [-0.495, HEAD - 0.17, 0]], t => 0.02 * (1 - t * 0.6), EDGE, 12, 5)),
    // The spike, and what holds it all together.
    piece(half(1, [[0.05, 0], [0.085, 0.1], [0.05, 0.27], [0, 0.46]], 0.04), GLASS, [0, HEAD + 0.12, 0]), piece(half(-1, [[0.05, 0], [0.085, 0.1], [0.05, 0.27], [0, 0.46]], 0.04), DEEP, [0, HEAD + 0.12, 0]),
    piece(new THREE.CylinderGeometry(0.075, 0.066, 0.3, 8), GRIP, [0, HEAD, 0]), ...[-0.14, 0.14].map(y => piece(new THREE.TorusGeometry(0.074, 0.02, 6, 16), WRAP, [0, HEAD + y, 0], [TAU / 4, 0, 0])),
    ...[1, -1].map(f => piece(new THREE.OctahedronGeometry(0.06), EDGE, [0, HEAD, f * 0.07], O, [1, 1.3, 0.5])),
  ]) };
}
