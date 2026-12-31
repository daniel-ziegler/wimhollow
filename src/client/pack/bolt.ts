// Lightning between two places in the world: a jagged line that arches over the ground, runs from one end to the other, and lets go where it began.
// It has a real place, so whoever stands in front of it covers it.
import * as THREE from 'three';
import { fades } from '../others';

const POINTS = 72, LAYERS = [1, 0.7, 0.36] as const;
export interface End { x: number; y: number; z: number }
export class Bolt {
  /** Just as wide at a sharp corner as between two. */
  even = false;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly at: THREE.BufferAttribute; private readonly jag: number[] = []; private line: THREE.Vector3[] = [];
  /** `dice`: two numbers from 0 to 1 for each corner, `rough`: how far it strays, `fine`: how many corners each tile has. */
  constructor(colors: readonly string[], dice: readonly number[], private readonly wide: number, private readonly rough: number, private readonly fine: number, private readonly round: boolean, /** How much of it the middle color fills. */ private readonly core: number = LAYERS[2], /** Straight from corner to corner, with sharp points. */ private readonly crisp = false) {
    for (const d of dice) this.jag.push(d * 2 - 1);
    const shape = new THREE.BufferGeometry(), tint = new Float32Array(POINTS * 2 * LAYERS.length * 3), index: number[] = [], c = new THREE.Color();
    this.at = new THREE.BufferAttribute(new Float32Array(tint.length), 3); this.at.setUsage(THREE.DynamicDrawUsage);
    LAYERS.forEach((_, k) => { c.set(colors[k]!); for (let i = 0; i < POINTS; i++) { const n = (k * POINTS + i) * 2; c.toArray(tint, n * 3); c.toArray(tint, n * 3 + 3); if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1); } });
    shape.setAttribute('position', this.at); shape.setAttribute('color', new THREE.BufferAttribute(tint, 3)); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, fades(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9;
  }
  /** Another shape. */
  roll() { this.jag.forEach((_, i) => { this.jag[i] = Math.random() * 2 - 1; }); }
  /** A place on it as it was last shown, 0 to 1. */
  on(t: number): End | null { return this.line[Math.round(t * (this.line.length - 1))] ?? null; }
  /** Shows the part from `tail` to `head`, both 0 to 1. `eye` looks from the camera into the world. points: whether it runs out to a point at its beginning and at its end. */
  show(a: End, b: End, bow: number, tail: number, head: number, eye: THREE.Vector3, fat = 1, points: readonly [boolean, boolean] = [true, true]) {
    const far = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), corners = Math.max(3, Math.min(POINTS - 2, Math.round(far * this.fine))), flat = Math.hypot(b.x - a.x, b.z - a.z) || 1, side = { x: (b.z - a.z) / flat, z: -(b.x - a.x) / flat };
    const spot = (t: number) => {
      const u = t * corners, i = Math.min(corners - 1, Math.floor(u)), f = this.round ? (1 - Math.cos((u - i) * Math.PI)) / 2 : u - i, pick = (n: number) => { const get = (k: number) => (k <= 0 || k >= corners ? 0 : this.jag[k * 2 + n]!); return get(i) + (get(i + 1) - get(i)) * f; };
      const small = (n: number) => { if (this.round || this.crisp) return 0; const v = u * 3, k = Math.floor(v), get = (i: number) => (i <= 0 || i >= corners * 3 ? 0 : this.jag[(i * 2 + n + 61) % this.jag.length]!); return (get(k) + (get(k + 1) - get(k)) * (v - k)) * 0.3; };
      const s = (pick(0) + small(0)) * this.rough, h = (pick(1) + small(1)) * this.rough * 0.7;
      return new THREE.Vector3(a.x + (b.x - a.x) * t + side.x * s, Math.max(0.06, a.y + (b.y - a.y) * t + bow * 4 * t * (1 - t) + h), a.z + (b.z - a.z) * t + side.z * s);
    };
    // A crisp one has a point for each corner that shows, and the rest lie on its end.
    const parts = this.crisp ? [tail, ...Array.from({ length: corners - 1 }, (_, i) => (i + 1) / corners).filter(t => t > tail + 0.01 && t < head - 0.01), head] : null, on = (i: number) => (parts ? (parts[Math.min(i, parts.length - 1)]! - tail) / Math.max(1e-6, head - tail) : i / (POINTS - 1));
    const line = this.line = Array.from({ length: POINTS }, (_, i) => spot(tail + (head - tail) * on(i))), way = new THREE.Vector3(), out = new THREE.Vector3(), side1 = new THREE.Vector3();
    for (let i = 0; i < POINTS; i++) {
      way.subVectors(line[Math.min(POINTS - 1, i + 1)]!, line[Math.max(0, i - 1)]!); out.crossVectors(way, eye).normalize();
      let wider = 1;
      if (this.even && i && line[i]!.distanceToSquared(line[i - 1]!) > 1e-8) wider = 1 / Math.max(0.5, Math.abs(side1.subVectors(line[i]!, line[i - 1]!).cross(eye).normalize().dot(out)));
      const p = line[i]!, t = on(i), w = this.wide * fat * wider * Math.min(1, Math.min(points[0] ? t : 1, points[1] ? 1 - t : 1) * 7 + 0.12) * (points[0] || points[1] ? Math.min(1, (head - tail) * 6) : 1);
      LAYERS.forEach((part, k) => { const n = (k * POINTS + i) * 2, d = w * (k === 2 ? this.core : part); this.at.setXYZ(n, p.x + out.x * d, p.y + out.y * d, p.z + out.z * d); this.at.setXYZ(n + 1, p.x - out.x * d, p.y - out.y * d, p.z - out.z * d); });
    }
    this.at.needsUpdate = true; this.mesh.visible = head > tail + 0.01;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
