// The smooth line through a chain of points, exactly as Three.js's CatmullRomCurve3 draws it, for something that asks for many places on it in every picture. That one works each piece out again for every place, and leaves garbage each time.
import * as THREE from 'three';

const before = new THREE.Vector3(), after = new THREE.Vector3(), NEAR = 0.0001;

export class ChainCurve {
  readonly points: readonly THREE.Vector3[];
  /** For each piece between two points four numbers along x, four along y and four along z. */
  private readonly pieces: Float64Array;
  constructor(count: number) { this.points = Array.from({ length: count }, () => new THREE.Vector3()); this.pieces = new Float64Array((count - 1) * 12); }

  /** Call once the points have moved, and before `at`. */
  bend() {
    const { points, pieces } = this, last = points.length - 1;
    for (let i = 0; i < last; i++) {
      const b = points[i]!, c = points[i + 1]!, a = i ? points[i - 1]! : before.subVectors(b, c).add(b), d = i + 2 <= last ? points[i + 2]! : after.subVectors(c, b).add(c);
      let u = Math.pow(a.distanceToSquared(b), 0.25), v = Math.pow(b.distanceToSquared(c), 0.25), w = Math.pow(c.distanceToSquared(d), 0.25);
      if (v < 1e-4) v = 1; if (u < 1e-4) u = v; if (w < 1e-4) w = v;
      piece(pieces, i * 12, a.x, b.x, c.x, d.x, u, v, w); piece(pieces, i * 12 + 4, a.y, b.y, c.y, d.y, u, v, w); piece(pieces, i * 12 + 8, a.z, b.z, c.z, d.z, u, v, w);
    }
  }
  /** t: from 0 at the first point to 1 at the last. */
  at(t: number, out: THREE.Vector3): THREE.Vector3 {
    const { pieces } = this, last = this.points.length - 1, p = last * t, i = Math.min(last - 1, Math.floor(p)), s = p - i, k = i * 12, s2 = s * s, s3 = s2 * s;
    return out.set(pieces[k]! + pieces[k + 1]! * s + pieces[k + 2]! * s2 + pieces[k + 3]! * s3, pieces[k + 4]! + pieces[k + 5]! * s + pieces[k + 6]! * s2 + pieces[k + 7]! * s3, pieces[k + 8]! + pieces[k + 9]! * s + pieces[k + 10]! * s2 + pieces[k + 11]! * s3);
  }
  /** Which way it goes there, as long as 1. */
  way(t: number, out: THREE.Vector3): THREE.Vector3 { this.at(Math.max(0, t - NEAR), before); return this.at(Math.min(1, t + NEAR), out).sub(before).normalize(); }
}
function piece(to: Float64Array, k: number, a: number, b: number, c: number, d: number, u: number, v: number, w: number) {
  const from = ((b - a) / u - (c - a) / (u + v) + (c - b) / v) * v, till = ((c - b) / v - (d - b) / (v + w) + (d - c) / w) * v;
  to[k] = b; to[k + 1] = from; to[k + 2] = -3 * b + 3 * c - 2 * from - till; to[k + 3] = 2 * b - 2 * c + from + till;
}
