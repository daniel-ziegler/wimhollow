// The gem seed and the gem fruit that grows from it: in a bag, lying in the grass, half buried, and on a grown plant. Always the same shapes, so people
// recognize them. The seed is brown and has nothing pink about it, so that nobody takes it for the fruit.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { join, put } from './shapes';
import { faceted, mark, outlineOf, petal, rings, soft, strip, times, TONES, toward, tube, veined, type Three } from './soft';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The corners of the gem: six sides below, six around and six above, with a flat top. */
function gemCorners() {
  const planes = [new THREE.Plane(V(0, 1, 0), -0.33)], corners: THREE.Vector3[] = [], at = V(0, 0, 0), cross = V(0, 0, 0);
  for (const [up, far, shift] of [[-0.62, 0.335, 0], [0.12, 0.372, 0.5], [0.72, 0.335, 0]] as const)
    for (let i = 0; i < 6; i++) { const a = (i + shift) / 6 * 6.2832 + 0.28; planes.push(new THREE.Plane(V(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)), -far)); }
  // Every point where three sides meet and that no other side cuts off.
  planes.forEach((a, i) => planes.slice(i + 1).forEach((b, j) => planes.slice(i + j + 2).forEach(c => {
    const all = a.normal.dot(cross.crossVectors(b.normal, c.normal));
    if (Math.abs(all) < 1e-4) return;
    at.copy(cross).multiplyScalar(-a.constant).addScaledVector(cross.crossVectors(c.normal, a.normal), -b.constant).addScaledVector(cross.crossVectors(a.normal, b.normal), -c.constant).divideScalar(all);
    if (planes.every(p => p.distanceToPoint(at) < 1e-4) && corners.every(p => p.distanceTo(at) > 1e-3)) corners.push(at.clone());
  })));
  return corners;
}
let cutGem: THREE.BufferGeometry | null = null;
/** A pink gem with clear sides, about as tall as `size`. */
export function roseGem(size: number, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]): THREE.BufferGeometry {
  if (!cutGem) {
    const pale = new THREE.Color(0xffb3cf);
    const gem = soft(faceted(new ConvexGeometry(gemCorners())), [0xc04684, 0xf07fae, 0xfcbdd2], c => { times(c, 0.95 + 0.2 * (c.p.y + 0.2) - 0.12 * c.p.x); toward(c, pale, 0.25 * Math.max(0, 1 - Math.hypot(c.p.x - 0.13, c.p.y + 0.2) / 0.5)); });
    // A glint on the side that the light falls on.
    const side = V(Math.sin(-0.24) * 0.993, 0.12, Math.cos(-0.24) * 0.993).normalize(), middle = side.clone().multiplyScalar(0.375).add(V(-0.07, 0.05, 0)), across = V(0, 1, 0).cross(side).normalize(), up = side.clone().cross(across);
    middle.addScaledVector(side, 0.378 - middle.dot(side));
    const glint = mark(middle, Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.2832, x = Math.cos(a) * 0.028, y = Math.sin(a) * 0.085; return middle.clone().addScaledVector(across, x * 0.9 - y * 0.42).addScaledVector(up, y * 0.9 + x * 0.42); }), side, [0xffe6ee, 0xffffff, 0xffffff]);
    cutGem = put(join([gem, glint]), [0, 0.12, 0], [0, 0, 0], 1.12);
  }
  return put(cutGem.clone(), at, turn, size);
}

/** A curved shell that hugs something round, like a husk or a closed petal. Its foot is at 0,0,0 and it faces +z. */
export function shell(radius: number, tall: number, wide: number, open: number): THREE.BufferGeometry {
  const shape = new THREE.SphereGeometry(1, 8, 8), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2, narrow = Math.sqrt(Math.max(0, 1 - t ** 2.2)) * (0.35 + 0.65 * Math.min(1, t * 3));
    const around = p.getX(i) * wide * narrow, out = radius * (Math.sin(Math.PI * (0.06 + t * 0.52)) + open * t ** 2.6) + p.getZ(i) * 0.016;
    p.setXYZ(i, Math.sin(around) * out, t * tall, Math.cos(around) * out);
  }
  return shape;
}

/** A plain striped seed with a point, standing on its round end. */
export function gemSeed(size: number, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]): THREE.BufferGeometry {
  const side = outlineOf([[0, 0], [0.13, 0.008], [0.255, 0.075], [0.325, 0.22], [0.315, 0.4], [0.235, 0.6], [0.125, 0.78], [0.045, 0.9], [0, 0.935]]);
  // Its point leans a little to one side.
  const on = (t: number, a: number, out = 0) => { const { x, y } = side(t), r = x + out; return V(Math.sin(a) * r + 0.13 * Math.max(0, y - 0.35) ** 2, y, Math.cos(a) * r * 0.84); };
  const seed = soft(rings(16, 24, (t, a) => on(t, a)), [0xa3663f, 0xe3b073, 0xf5d3a0]);
  const stripes = Array.from({ length: 9 }, (_, i) => {
    const a = i / 9 * 6.2832 + 0.2, rows = 10, from = 0.3 + (i * 5 % 3) * 0.02;
    return strip(Array.from({ length: rows + 1 }, (_, k) => {
      const s = k / rows, t = from + (0.97 - from) * s, wide = 0.19 * Math.min(1, s * 3.2) ** 0.8 * (1 - s * 0.55), lean = 0.12 * s;
      return [on(t, a + lean - wide, 0.004), on(t, a + lean + wide, 0.004)] as const;
    }), V(Math.sin(a), 0, Math.cos(a)), [0x5a3322, 0x97623f, 0xb58258]);
  });
  return put(join([seed, ...stripes]), at, turn, size * 0.41);
}

/** What a gem plant gives: a rose gem that hangs from a short stem, with a crown of leaves like a berry. */
export function gemFruit(size: number, at: Three = [0, 0, 0], turn: Three = [0, 0, 0]) {
  const crown = join([
    ...Array.from({ length: 6 }, (_, i) => soft(put(petal({ long: 0.4 + (i % 3) * 0.03, wide: 0.23, thick: 0.022, bend: -0.6 - (i % 2) * 0.2, cup: -0.12, belly: 0.42, tip: 1.6, curl: 0.5, sides: 8 }).rotateX(1.18).translate(0, 0, 0.02), [0, 0.49, 0], [0, i * 1.047 + 0.25, 0]), TONES.teal, veined)),
    soft(tube([[0, 0.47, 0], [0.005, 0.59, 0], [0.034, 0.68, 0], [0.1, 0.745, 0.01]], t => 0.042 - 0.009 * t + 0.09 * Math.max(0, t - 0.8), 6), TONES.teal),
  ]);
  return { solid: put(crown, at, turn, size), glow: put(roseGem(1), at, turn, size) };
}
