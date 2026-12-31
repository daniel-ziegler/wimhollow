// A smooth beam of light that bends: it can run between two places, wind around somebody, or snake along the ground. It has a real place in the world, so
// whoever stands in front of it covers it.
import * as THREE from 'three';
import { fades } from '../others';

/** Enough for a long beam, and for the short tail of a spark. */
const POINTS = 64, LAYERS = [1, 0.66, 0.3] as const;
export const TAIL = 20;
export class Ribbon {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly at: THREE.BufferAttribute;
  /** `colors`: from the edge in. `points`: how finely it bends. */
  constructor(colors: readonly string[], order = 9, private readonly points = POINTS) {
    const POINTS = this.points;
    const shape = new THREE.BufferGeometry(), tint = new Float32Array(POINTS * 2 * LAYERS.length * 3), index: number[] = [], c = new THREE.Color();
    this.at = new THREE.BufferAttribute(new Float32Array(tint.length), 3); this.at.setUsage(THREE.DynamicDrawUsage);
    LAYERS.forEach((_, k) => { c.set(colors[k]!); for (let i = 0; i < POINTS; i++) { const n = (k * POINTS + i) * 2; c.toArray(tint, n * 3); c.toArray(tint, n * 3 + 3); if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1); } });
    shape.setAttribute('position', this.at); shape.setAttribute('color', new THREE.BufferAttribute(tint, 3)); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, fades(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  /** Shows the part of `path` from `tail` to `head`, both 0 to 1. `wide` gives half the width at each place. `eye` looks from the camera into the world. */
  show(path: (t: number) => THREE.Vector3, tail: number, head: number, wide: (t: number) => number, eye: THREE.Vector3) {
    this.mesh.visible = head > tail + 0.005; if (!this.mesh.visible) return;
    const POINTS = this.points;
    const line = Array.from({ length: POINTS }, (_, i) => path(tail + (head - tail) * i / (POINTS - 1))), way = new THREE.Vector3(), out = new THREE.Vector3();
    for (let i = 0; i < POINTS; i++) {
      way.subVectors(line[Math.min(POINTS - 1, i + 1)]!, line[Math.max(0, i - 1)]!); out.crossVectors(way, eye).normalize();
      const p = line[i]!, t = i / (POINTS - 1), w = Math.max(0, wide(tail + (head - tail) * t)) * Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 9 + 0.01));
      LAYERS.forEach((part, k) => { const n = (k * POINTS + i) * 2, d = w * part; this.at.setXYZ(n, p.x + out.x * d, p.y + out.y * d, p.z + out.z * d); this.at.setXYZ(n + 1, p.x - out.x * d, p.y - out.y * d, p.z - out.z * d); });
    }
    this.at.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
