// Concept art: the wood of a Hollow tree as one smooth piece, so that roots and branches swell out of the trunk as on the oaks.
import * as THREE from 'three';
import { blend, surface } from '../soft';

export interface Limb { path: THREE.Vector3[]; wide: number[]; kind: 'trunk' | 'root' | 'branch'; soft: number }
export const limb = (curve: THREE.Curve<THREE.Vector3>, steps: number, wide: (t: number) => number, kind: Limb['kind'], soft: number): Limb =>
  ({ path: Array.from({ length: steps + 1 }, (_, i) => curve.getPointAt(i / steps)), wide: Array.from({ length: steps + 1 }, (_, i) => wide(i / steps)), kind, soft });

export function growHollowWood(limbs: readonly Limb[], plates: readonly (readonly [THREE.Vector3, number])[], STEP = 0.045) {
  const boxes = limbs.map(l => new THREE.Box3().setFromPoints(l.path).expandByScalar(Math.max(...l.wide) + 0.35)), all = boxes.reduce((a, b) => a.clone().union(b)), near = { d: 0, t: 0, i: 0 };
  const to = (p: THREE.Vector3, l: Limb) => {
    near.d = 99;
    for (let i = 1; i < l.path.length; i++) {
      const a = l.path[i - 1]!, b = l.path[i]!, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy + (p.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz)));
      const d = Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t, p.z - a.z - dz * t) - (l.wide[i - 1]! + (l.wide[i]! - l.wide[i - 1]!) * t);
      if (d < near.d) { near.d = d; near.t = t; near.i = i; }
    }
    return near.d;
  };
  const field = (p: THREE.Vector3) => { let d = 9; limbs.forEach((l, i) => { if (boxes[i]!.containsPoint(p)) { const e = to(p, l); d = d > 8 ? e : blend(d, e, l.soft); } }); return d; };
  const shape = surface(field, [all.min.x, -0.2, all.min.z], [all.max.x, all.max.y, all.max.z], STEP);
  const at = shape.getAttribute('position'), n: number[] = [], uv: number[] = [], color: number[] = [], p = new THREE.Vector3(), q = new THREE.Vector3(), side = new THREE.Vector3(), over = new THREE.Vector3(), way = new THREE.Vector3(), e = 0.02;
  for (let v = 0; v < at.count; v++) {
    p.fromBufferAttribute(at, v);
    const g = (x: number, y: number, z: number) => field(q.set(p.x + x, p.y + y, p.z + z)) - field(q.set(p.x - x, p.y - y, p.z - z));
    way.set(g(e, 0, 0), g(0, e, 0), g(0, 0, e)).normalize(); n.push(way.x, way.y, way.z);
    let best = 99, other = 99, mine = limbs[0]!, i = 1, t = 0;
    limbs.forEach((l, k) => { if (!boxes[k]!.containsPoint(p)) return; const d = to(p, l); if (d < best) { if (mine.kind !== 'root' || l.kind === 'branch') other = best; best = d; mine = l; i = near.i; t = near.t; } else if (l.kind !== 'root') other = Math.min(other, d); });
    if (mine.kind === 'root') { mine = limbs[0]!; to(p, mine); i = near.i; t = near.t; other = 99; }
    const a = mine.path[i - 1]!, b = mine.path[i]!, c = q.copy(a).lerp(b, t), off = p.clone().sub(c);
    if (mine.kind === 'trunk') { const far = Math.hypot(off.x, off.z) || 1; uv.push(off.x / far, off.z / far); }
    else { const along = b.clone().sub(a).normalize(); side.set(-along.z, 0, along.x).normalize(); over.crossVectors(along, side); const x = off.dot(side), y = off.dot(over), far = Math.hypot(x, y) || 1, s = 2 + (i - 1 + t) * a.distanceTo(b); uv.push((x / far) * s, (y / far) * s); }
    const calm = other > 90 ? 0 : THREE.MathUtils.smoothstep(1 - (other - best) / 0.3, 0, 1);
    // The leaves above throw soft shade on the wood below them.
    let shade = 0;
    for (const [o, wide] of plates) { const up = o.y + 0.15 - p.y; if (up > -0.1 && up < 2.4) shade = Math.max(shade, (1 - THREE.MathUtils.smoothstep(Math.hypot(p.x - o.x, p.z - o.z), wide * 0.55, wide * 1.35)) * (1 - THREE.MathUtils.smoothstep(up, 0.5, 2.4))); }
    color.push(calm * 0.98 + 0.001, 1, shade);
  }
  return { at, n, uv, color, index: shape.index! };
}
