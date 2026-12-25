// The wood of one oak as a single smooth shape: the trunk narrows all the way up through the leaves, and every branch swells out of it.
import * as THREE from 'three';
import { seeded } from '../../rules/map';
import type { Blob } from '../view/forest/shapes';
import { wideAt, type Oak } from './oaks';

const NARROWS = 2.2; // where the trunk begins to narrow toward its tip
interface Limb { path: THREE.Vector3[]; wide: (t: number) => number; soft: number; sides: number; rings: number; parent: number }

/** Smaller of two, but rounded where they are close. */
const soften = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };

export function growWhole(o: Oak, blobs: readonly Blob[]) {
  const random = seeded(o.seed * 3), [, top, ...ring] = blobs, tip = top![1] + 0.2;
  const sway = (y: number) => { const t = Math.max(0, (y - NARROWS) / (tip - NARROWS)); return { x: top![0] * t * t, z: top![2] * t * t }; };
  const thick = (y: number, a: number) => { const t = Math.min(1, Math.max(0, (y - NARROWS) / (tip - NARROWS))); return wideAt(o, Math.min(y, o.tall), a) * (1 - 0.9 * t ** 1.25); };

  const limbs: Limb[] = [];
  ring.forEach(([x, y, z, r], i) => {
    const near = (x * 0.669 + z * 0.743) / Math.hypot(x, z);
    // One that comes straight at you would only look like a knob on the trunk, so none grow there.
    if (near > 0.6) return;
    const from = 2.55 + 1.75 * ((i * 0.618 + 0.35) % 1), s = sway(from), start = new THREE.Vector3(s.x, from, s.z), end = new THREE.Vector3(x, y + r * 0.3, z);
    const curve = new THREE.CubicBezierCurve3(start, new THREE.Vector3(x * 0.42, from + 0.22, z * 0.42), new THREE.Vector3(x * 0.8, (from + end.y) / 2, z * 0.8), end), wide = 0.15 + 0.04 * random(), me = limbs.length;
    limbs.push({ path: curve.getPoints(12), wide: t => wide * (1 - 0.8 * t), soft: 0.32, sides: 14, rings: 34, parent: -1 });
    for (const t of [0.5, 0.74]) {
      const at = curve.getPoint(t), way = curve.getTangent(t).add(new THREE.Vector3(random() - 0.5, 0.25 + random() * 0.4, random() - 0.5).multiplyScalar(1.7)).setLength(r * 0.62), w = wide * (1 - 0.8 * t) * 0.72;
      const twig = new THREE.QuadraticBezierCurve3(at, at.clone().addScaledVector(way, 0.55), at.clone().add(way).add(new THREE.Vector3(0, 0.14, 0)));
      limbs.push({ path: twig.getPoints(5), wide: u => w * (1 - 0.78 * u), soft: 0.16, sides: 9, rings: 12, parent: me });
    }
  });

  const boxes = limbs.map(l => new THREE.Box3().setFromPoints(l.path).expandByScalar(0.5));
  const p = new THREE.Vector3();
  const toTrunk = (at: THREE.Vector3) => { const s = sway(at.y), x = at.x - s.x, z = at.z - s.z; return Math.max(Math.hypot(x, z) - thick(at.y, Math.atan2(z, x)), at.y - tip); };
  const toLimb = (at: THREE.Vector3, l: Limb) => {
    let near = 9;
    for (let i = 1; i < l.path.length; i++) {
      const a = l.path[i - 1]!, b = l.path[i]!, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.y - a.y) * dy + (at.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz)));
      near = Math.min(near, Math.hypot(at.x - a.x - dx * t, at.y - a.y - dy * t, at.z - a.z - dz * t) - l.wide((i - 1 + t) / (l.path.length - 1)));
    }
    return near;
  };
  /** How far a point is from the wood as a whole, below 0 inside it. */
  const field = (at: THREE.Vector3) => { let d = toTrunk(at); limbs.forEach((l, i) => { if (boxes[i]!.containsPoint(at)) d = soften(d, toLimb(at, l), l.soft); }); return d; };
  const slope = (at: THREE.Vector3) => { const e = 0.012, d = field(at); return { d, way: new THREE.Vector3(field(p.set(at.x + e, at.y, at.z)) - d, field(p.set(at.x, at.y + e, at.z)) - d, field(p.set(at.x, at.y, at.z + e)) - d).divideScalar(e) }; };

  const at: number[] = [], normal: number[] = [], uv: number[] = [], calm: number[] = [], sunk: number[] = [], index: number[] = [];
  const tube = (rings: number, sides: number, mine: number, point: (i: number, a: number) => THREE.Vector3, along: (i: number) => number) => {
    const first = at.length / 3;
    for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, spot = point(i, a);
      let way = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      // Every point moves onto the surface of the whole, so that pieces meet in one smooth bend. Where another piece is nearer, it goes just below that one.
      for (let k = 0; k < 4; k++) { const s = slope(spot); way = s.way; if (s.d < -0.3 || spot.y < 0.1) break; spot.addScaledVector(way, -Math.max(-0.08, Math.min(0.08, s.d)) / Math.max(0.3, way.lengthSq())); }
      way.normalize();
      const own = mine < 0 ? toTrunk(spot) : toLimb(spot, limbs[mine]!);
      let other = mine < 0 ? 9 : toTrunk(spot);
      limbs.forEach((l, n) => { if (n !== mine && boxes[n]!.containsPoint(spot)) other = Math.min(other, toLimb(spot, l)); });
      sunk.push(other < own + 0.01 ? 1 : 0);
      if (other < own) spot.addScaledVector(way, -Math.min(0.14, (own - other) * 0.9));
      const near = Math.min(1, Math.max(0, 1 - (other - own) / (mine >= 0 && limbs[mine]!.parent >= 0 ? 0.14 : 0.34))); calm.push(near * near * (3 - 2 * near));
      const scale = along(i);
      at.push(spot.x, spot.y, spot.z); normal.push(way.x, way.y, way.z); uv.push(Math.cos(a) * scale, Math.sin(a) * scale);
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = first + i * sides + j, b = first + i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; index.push(a, c, b, c, d, b); }
  };
  const FOOT = 34, UPPER = 80;
  tube(FOOT + UPPER, 112, -1, (i, a) => {
    const y = i <= FOOT ? -0.12 + (NARROWS + 0.12) * (i / FOOT) ** 1.8 : NARROWS + (tip - NARROWS) * ((i - FOOT) / UPPER), s = sway(y), w = thick(y, a);
    return new THREE.Vector3(Math.cos(a) * w + s.x, y, Math.sin(a) * w + s.z);
  }, () => 1);
  limbs.forEach((l, n) => {
    const curve = new THREE.CatmullRomCurve3(l.path), long = curve.getLength(), side = new THREE.Vector3(), over = new THREE.Vector3();
    tube(l.rings, l.sides, n, (i, a) => {
      const t = i / l.rings, way = curve.getTangent(t), c = curve.getPoint(t), w = l.wide(t);
      side.set(-way.z, 0, way.x).normalize(); over.crossVectors(way, side);
      return c.addScaledVector(side, Math.cos(a) * w).addScaledVector(over, -Math.sin(a) * w);
    }, i => 2 + (i / l.rings) * long); // 2 and more tells the shader that this is a branch, and how far along it a point is
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setAttribute('calm', new THREE.Float32BufferAttribute(calm, 1)); shape.setAttribute('sunk', new THREE.Float32BufferAttribute(sunk, 1)); shape.setIndex(index);
  return shape;
}

/** The soil that the roots push up around the foot, and the grass that grows on its slope. */
export function growMound(o: Oak) {
  const SIDES = 144, RINGS = 26, IN = 0.2, OUT = 0.6, at: number[] = [], calm: number[] = [], uv: number[] = [], index: number[] = [];
  const foot = (a: number) => wideAt(o, 0.17, a), around = Array.from({ length: 72 }, (_, i) => foot((i / 72) * Math.PI * 2));
  /** How far out the heap goes: a rounder shape than the roots, so that it doesn't look like a star. */
  const reach = (a: number) => { let sum = 0, all = 0; around.forEach((w, i) => { const b = (i / 72) * Math.PI * 2, n = Math.exp(4 * (Math.cos(a - b) - 1)); sum += w * n; all += n; }); return Math.max(foot(a) + 0.3, sum / all + OUT + 0.05 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 8)); };
  /** Highest just outside the bark, and lumpy, with the lumps gone where it runs out into the ground. */
  const highAt = (a: number, off: number) => {
    const wide = reach(a) - foot(a), r = foot(a) + off, x = Math.cos(a) * r, z = Math.sin(a) * r, down = Math.min(1, Math.max(0, (off - 0.05) / (wide - 0.05))), slope = (1 - down) ** 2 * (1 + 0.9 * down);
    const lumps = 0.042 * Math.sin(x * 9.1 + 1.3) * Math.sin(z * 8.3 + 0.4) + 0.02 * Math.sin(x * 17 + z * 6) * Math.sin(z * 15 - x * 5 + 2), uneven = 0.035 * Math.cos(a * 3 + 2) + 0.025 * Math.cos(a * 7 + 1);
    return -0.012 + (0.25 + uneven + lumps * (1.5 + down)) * slope - 0.5 * Math.max(0, 0.05 - off) * 0.4;
  };
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SIDES; j++) {
    const a = (j / SIDES) * Math.PI * 2, wide = reach(a) - foot(a), off = -IN + ((IN + wide) * i) / RINGS, r = foot(a) + off;
    at.push(Math.cos(a) * r, highAt(a, off), Math.sin(a) * r); calm.push(1 - Math.max(0, off) / wide); uv.push(0, 0);
  }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES; index.push(a, b, c, c, b, d); }
  // Rows of grass on the slope, thicker further out. The shader cuts the blades out of them. calm is 2 at their foot and 3 at the top, plus 2 for every row that lets more blades grow, and uv says how far around a point is.
  [[0.36, 0.2], [0.52, 0.24], [0.66, 0.28], [0.8, 0.28]].forEach(([share, tall], row) => {
    const first = at.length / 3; let long = row * 23.7, before: [number, number] | null = null;
    for (let j = 0; j <= SIDES * 2; j++) {
      const a = (j / SIDES) * Math.PI, away = (reach(a) - foot(a)) * (share! + 0.07 * Math.sin(a * 11 + row * 2)), r = foot(a) + away, x = Math.cos(a) * r, z = Math.sin(a) * r, y = highAt(a, away) - 0.02;
      if (before) long += Math.hypot(x - before[0], z - before[1]);
      before = [x, z]; at.push(x, y, z, x * 1.02, y + tall!, z * 1.02); calm.push(2 + row * 2, 3 + row * 2); uv.push(long, 0, long, 1);
      if (j) { const b = first + j * 2; index.push(b - 2, b - 1, b, b, b - 1, b + 1); }
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('calm', new THREE.Float32BufferAttribute(calm, 1)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index); shape.computeVertexNormals();
  const n = shape.getAttribute('normal'); for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return shape;
}
