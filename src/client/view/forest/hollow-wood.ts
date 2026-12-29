// The wood of a Hollow tree as one smooth piece, so that roots and branches swell out of the trunk as on the oaks. bark.ts paints it, in the Hollow's own colors.
import * as THREE from 'three';
import { blend, surface } from '../soft';

export interface Limb { path: THREE.Vector3[]; wide: number[]; kind: 'trunk' | 'root' | 'branch'; /** How round the bend is where it joins the rest. */ soft: number }
export const limb = (curve: THREE.Curve<THREE.Vector3>, steps: number, wide: (t: number) => number, kind: Limb['kind'], soft: number): Limb =>
  ({ path: Array.from({ length: steps + 1 }, (_, i) => curve.getPointAt(i / steps)), wide: Array.from({ length: steps + 1 }, (_, i) => wide(i / steps)), kind, soft });

/** Corners with which way they face, where around the limb they are (see `bark`), and as a color: how close a branch leaves, 1, and how much the leaves above shade it. */
export interface Wood { at: THREE.BufferAttribute; normal: THREE.BufferAttribute; around: number[]; color: number[]; index: THREE.BufferAttribute }

const STEP = 0.085, REACH = 0.375; // REACH is a number that the grid can hold exactly

/** The first limb is the trunk. plates: the middle and width of each round of leaves. */
export function growHollowWood(limbs: readonly Limb[], plates: readonly (readonly [THREE.Vector3, number])[]): Wood {
  const near = { t: 0, i: 0 };
  const toPart = (x: number, y: number, z: number, l: Limb, i: number) => {
    const a = l.path[i - 1]!, b = l.path[i]!, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz)));
    near.t = t;
    return Math.hypot(x - a.x - dx * t, y - a.y - dy * t, z - a.z - dz * t) - (l.wide[i - 1]! + (l.wide[i]! - l.wide[i - 1]!) * t);
  };
  // How far each point of a grid is from the wood. Each short part only reaches the points close to it, which is much faster than asking all parts for every point.
  const all = new THREE.Box3(), room = REACH + 0.5;
  for (const l of limbs) all.union(new THREE.Box3().setFromPoints(l.path));
  const min = [all.min.x - room, -0.24, all.min.z - room] as const, max = [all.max.x + room, all.max.y + room, all.max.z + room] as const;
  const [X, Y, Z] = [0, 1, 2].map(i => Math.ceil((max[i]! - min[i]!) / STEP) + 1) as [number, number, number], whole = new Float32Array(X * Y * Z).fill(REACH), one = new Float32Array(X * Y * Z).fill(REACH);
  for (const l of limbs) {
    const touched: number[] = [];
    for (let n = 1; n < l.path.length; n++) {
      const a = l.path[n - 1]!, b = l.path[n]!, w0 = l.wide[n - 1]!, w1 = l.wide[n]!, far = Math.max(w0, w1) + REACH;
      const [i0, j0, k0] = (['x', 'y', 'z'] as const).map((e, i) => Math.max(0, Math.floor((Math.min(a[e], b[e]) - far - min[i]!) / STEP))) as [number, number, number], [i1, j1, k1] = (['x', 'y', 'z'] as const).map((e, i) => Math.min([X, Y, Z][i]! - 1, Math.ceil((Math.max(a[e], b[e]) + far - min[i]!) / STEP))) as [number, number, number];
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, long = dx * dx + dy * dy + dz * dz, most = far * far;
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        // As toPart does it, but written out here, because it runs some million times while the page opens.
        const px = min[0] + i * STEP - a.x, py = min[1] + j * STEP - a.y, pz = min[2] + k * STEP - a.z, on = (px * dx + py * dy + pz * dz) / long, t = on < 0 ? 0 : on > 1 ? 1 : on, ox = px - dx * t, oy = py - dy * t, oz = pz - dz * t, away = ox * ox + oy * oy + oz * oz;
        if (away > most) continue;
        const d = Math.sqrt(away) - (w0 + (w1 - w0) * t), id = i + X * (j + Y * k);
        if (d < one[id]!) { if (one[id] === REACH) touched.push(id); one[id] = d; }
      }
    }
    for (const id of touched) { whole[id] = blend(whole[id]!, one[id]!, l.soft); one[id] = REACH; }
  }
  const field = (p: THREE.Vector3) => {
    const x = Math.min(X - 1.001, Math.max(0, (p.x - min[0]) / STEP)), y = Math.min(Y - 1.001, Math.max(0, (p.y - min[1]) / STEP)), z = Math.min(Z - 1.001, Math.max(0, (p.z - min[2]) / STEP)), i = Math.floor(x + 1e-6), j = Math.floor(y + 1e-6), k = Math.floor(z + 1e-6), u = x - i, v = y - j, w = z - k, o = i + X * (j + Y * k);
    const row = (n: number) => whole[n]! * (1 - u) + whole[n + 1]! * u, side = (n: number) => row(n) * (1 - v) + row(n + X) * v;
    return side(o) * (1 - w) + side(o + X * Y) * w;
  };
  const shape = surface(field, min, max, STEP), at = shape.getAttribute('position') as THREE.BufferAttribute, normal = shape.getAttribute('normal') as THREE.BufferAttribute, around: number[] = [], color: number[] = [];
  const boxes = limbs.map((l, k) => new THREE.Box3().setFromPoints(l.path).expandByScalar(k ? 0.5 : 0.8)), p = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3(), along = new THREE.Vector3(), off = new THREE.Vector3();
  const to = (l: Limb) => { let best = 99, part = 1, t = 0; for (let i = 1; i < l.path.length; i++) { const d = toPart(p.x, p.y, p.z, l, i); if (d < best) { best = d; part = i; t = near.t; } } near.i = part; near.t = t; return best; };
  for (let n = 0; n < at.count; n++) {
    p.fromBufferAttribute(at, n);
    let mine = limbs[0]!, best = to(mine), { i, t } = near, other = 99;
    // Roots are part of the trunk here, so its grain runs on down into them.
    limbs.forEach((l, k) => { if (!k || l.kind === 'root' || !boxes[k]!.containsPoint(p)) return; const d = to(l); if (d < best) { other = best; best = d; mine = l; ({ i, t } = near); } else other = Math.min(other, d); });
    const a = mine.path[i - 1]!, b = mine.path[i]!;
    off.copy(p).sub(a).addScaledVector(along.copy(b).sub(a), -t);
    if (mine.kind === 'trunk') { const far = Math.hypot(off.x, off.z) || 1; around.push(off.x / far, off.z / far); }
    else { const long = along.length(); along.normalize(); side.set(-along.z, 0, along.x).normalize(); over.crossVectors(along, side); const x = off.dot(side), y = off.dot(over), k = (2 + (i - 1 + t) * long) / (Math.hypot(x, y) || 1); around.push(x * k, y * k); }
    let shade = 0;
    for (const [o, wide] of plates) { const up = o.y + 0.15 - p.y; if (up > -0.1 && up < 2.4) shade = Math.max(shade, (1 - THREE.MathUtils.smoothstep(Math.hypot(p.x - o.x, p.z - o.z), wide * 0.55, wide * 1.35)) * (1 - THREE.MathUtils.smoothstep(up, 0.5, 2.4))); }
    color.push(other > 90 ? 0.001 : THREE.MathUtils.smoothstep(1 - (other - best) / 0.3, 0, 1) * 0.98 + 0.001, 1, shade);
  }
  return { at, normal, around, color, index: shape.index! };
}
