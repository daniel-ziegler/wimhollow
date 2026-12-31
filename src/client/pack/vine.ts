// A smooth beam of light that bends: it can run between two places, wind around somebody, or snake along the ground. It has a real place in the world, so
// whoever stands in front of it covers it.
import * as THREE from 'three';
import { fades } from '../others';

/** Enough for a long beam, and for the short tail of a spark. */
const POINTS = 64, LAYERS = [1, 0.66, 0.3] as const;
export const TAIL = 20;
/** colors: from the edge in. many: for how many of them, one after another. */
export function ribbonShape(colors: readonly string[], points: number, many = 1): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry(), size = points * 2 * LAYERS.length, tint = new Float32Array(size * 3 * many), index: number[] = [], c = new THREE.Color();
  const at = new THREE.BufferAttribute(new Float32Array(tint.length), 3); at.setUsage(THREE.DynamicDrawUsage);
  for (let one = 0; one < many; one++) LAYERS.forEach((_, k) => { c.set(colors[k]!); for (let i = 0; i < points; i++) { const n = one * size + (k * points + i) * 2; c.toArray(tint, n * 3); c.toArray(tint, n * 3 + 3); if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1); } });
  shape.setAttribute('position', at); shape.setAttribute('color', new THREE.BufferAttribute(tint, 3)); shape.setIndex(index);
  return shape;
}
export const ribbonPaint = () => fades(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false }));
const way = new THREE.Vector3(), out = new THREE.Vector3();
let line = new Float64Array(POINTS * 3);
/** Puts one of them into its shape. one: which. For the rest see `Ribbon.show`. */
export function spread(at: THREE.BufferAttribute, one: number, points: number, path: (t: number) => THREE.Vector3, tail: number, head: number, wide: (t: number) => number, eye: THREE.Vector3) {
  if (line.length < points * 3) line = new Float64Array(points * 3);
  const to = at.array as Float32Array, first = one * points * 2 * LAYERS.length * 3;
  for (let i = 0; i < points; i++) { const p = path(tail + (head - tail) * i / (points - 1)); line[i * 3] = p.x; line[i * 3 + 1] = p.y; line[i * 3 + 2] = p.z; }
  for (let i = 0; i < points; i++) {
    const next = Math.min(points - 1, i + 1) * 3, last = Math.max(0, i - 1) * 3, px = line[i * 3]!, py = line[i * 3 + 1]!, pz = line[i * 3 + 2]!;
    way.set(line[next]! - line[last]!, line[next + 1]! - line[last + 1]!, line[next + 2]! - line[last + 2]!); out.crossVectors(way, eye).normalize();
    const t = i / (points - 1), w = Math.max(0, wide(tail + (head - tail) * t)) * Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 9 + 0.01));
    for (let k = 0; k < LAYERS.length; k++) {
      const n = first + (k * points + i) * 6, d = w * LAYERS[k]!, x = out.x * d, y = out.y * d, z = out.z * d;
      to[n] = px + x; to[n + 1] = py + y; to[n + 2] = pz + z; to[n + 3] = px - x; to[n + 4] = py - y; to[n + 5] = pz - z;
    }
  }
}
export class Ribbon {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly at: THREE.BufferAttribute;
  /** `colors`: from the edge in. `points`: how finely it bends. */
  constructor(colors: readonly string[], order = 9, private readonly points = POINTS) {
    const shape = ribbonShape(colors, points); this.at = shape.getAttribute('position') as THREE.BufferAttribute;
    this.mesh = new THREE.Mesh(shape, ribbonPaint());
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** Shows the part of `path` from `tail` to `head`, both 0 to 1. `wide` gives half the width at each place. `eye` looks from the camera into the world. */
  show(path: (t: number) => THREE.Vector3, tail: number, head: number, wide: (t: number) => number, eye: THREE.Vector3) {
    this.mesh.visible = head > tail + 0.005; if (!this.mesh.visible) return;
    spread(this.at, 0, this.points, path, tail, head, wide, eye); this.at.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
