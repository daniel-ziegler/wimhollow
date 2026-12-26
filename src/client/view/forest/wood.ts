// The wood of an oak as a single smooth shape: the trunk narrows all the way up through the leaves, and every branch swells out of it.
import * as THREE from 'three';
import { seeded } from '../../../rules/map';
import { CUT, wideAt } from './trunks';

const NARROWS = 2.1; // where the trunk begins to narrow toward its tip
const BELOW = 0.12; // how far it goes on under the ground
const SIDES = 36;
/** How many round parts a treetop has around its middle, how far apart they are, and how far out. Every treetop has them in about the same places, so that any trunk's branches reach into them. */
export const RING = { count: 7, turn: 0.898, out: 1.4 };
interface Limb { path: THREE.Vector3[]; wide: (t: number) => number; soft: number; sides: number; rings: number; twig: boolean }

/** Smaller of two, but rounded where they are close. */
const soften = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Its corners carry which way they face (normal), where around the trunk they are and how far along a branch (uv), where a branch leaves (calm), and what is inside another part (sunk). crown is how high the middle of the treetop is. */
export function growWood(look: number, crown: number) {
  const random = seeded(31 + look * 7), tip = crown + 1.4;
  const thick = (y: number, a: number) => { const t = Math.min(1, Math.max(0, (y - NARROWS) / (tip - NARROWS))); return wideAt(look, Math.min(y, 4.4), a) * (1 - 0.9 * t ** 1.25); };

  const limbs: Limb[] = [], shift = random();
  for (let i = 0; i < RING.count; i++) {
    const a = i * RING.turn + (random() - 0.5) * 0.24, x = Math.cos(a) * RING.out, z = Math.sin(a) * RING.out;
    // One that comes straight at you would only look like a knob on the trunk, so none grow there.
    if ((x * 0.669 + z * 0.743) / RING.out > 0.6) continue;
    const from = 2.4 + 1.6 * ((i * 0.618 + shift) % 1), end = new THREE.Vector3(x, crown - 0.1 + (random() - 0.5) * 0.4, z);
    const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(0, from, 0), new THREE.Vector3(x * 0.42, from + 0.22, z * 0.42), new THREE.Vector3(x * 0.8, (from + end.y) / 2, z * 0.8), end), wide = 0.15 + 0.04 * random();
    limbs.push({ path: curve.getPoints(7), wide: t => wide * (1 - 0.8 * t), soft: 0.32, sides: 10, rings: 16, twig: false });
    for (const t of [0.5, 0.74]) {
      const at = curve.getPoint(t), way = curve.getTangent(t).add(new THREE.Vector3(random() - 0.5, 0.25 + random() * 0.4, random() - 0.5).multiplyScalar(1.7)).setLength(0.62), w = wide * (1 - 0.8 * t) * 0.72;
      const twig = new THREE.QuadraticBezierCurve3(at, at.clone().addScaledVector(way, 0.55), at.clone().add(way).add(new THREE.Vector3(0, 0.14, 0)));
      limbs.push({ path: twig.getPoints(3), wide: u => w * (1 - 0.78 * u), soft: 0.16, sides: 6, rings: 6, twig: true });
    }
  }

  const boxes = limbs.map(l => new THREE.Box3().setFromPoints(l.path).expandByScalar(0.5)), p = new THREE.Vector3();
  const toTrunk = (at: THREE.Vector3) => Math.max(Math.hypot(at.x, at.z) - thick(at.y, Math.atan2(at.z, at.x)), at.y - tip);
  const toLimb = (at: THREE.Vector3, l: Limb) => {
    let near = 81, along = 0;
    for (let i = 1; i < l.path.length; i++) {
      const a = l.path[i - 1]!, b = l.path[i]!, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((at.x - a.x) * dx + (at.y - a.y) * dy + (at.z - a.z) * dz) / (dx * dx + dy * dy + dz * dz)));
      const x = at.x - a.x - dx * t, y = at.y - a.y - dy * t, z = at.z - a.z - dz * t, far = x * x + y * y + z * z;
      if (far < near) { near = far; along = (i - 1 + t) / (l.path.length - 1); }
    }
    return Math.sqrt(near) - l.wide(along);
  };
  /** How far a point is from the wood as a whole, below 0 inside it. */
  const field = (at: THREE.Vector3) => { let d = toTrunk(at); limbs.forEach((l, i) => { if (boxes[i]!.containsPoint(at)) d = soften(d, toLimb(at, l), l.soft); }); return d; };
  const slope = (at: THREE.Vector3) => { const e = 0.012, d = field(at); return { d, way: new THREE.Vector3(field(p.set(at.x + e, at.y, at.z)) - d, field(p.set(at.x, at.y + e, at.z)) - d, field(p.set(at.x, at.y, at.z + e)) - d).divideScalar(e) }; };

  const at: number[] = [], normal: number[] = [], uv: number[] = [], calm: number[] = [], sunk: number[] = [], index: number[] = [];
  const tube = (rings: number, sides: number, mine: Limb | null, point: (i: number, a: number) => THREE.Vector3, along: (i: number) => number) => {
    const first = at.length / 3;
    for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, spot = point(i, a);
      let way = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), own = 0, other = 9;
      // The trunk below the branches is already where it belongs.
      if (!mine && spot.y < NARROWS - 0.1) way = slope(spot).way.normalize();
      else {
        // Every point moves onto the surface of the whole, so that pieces meet in one smooth bend. Where another piece is nearer, it goes just below that one.
        for (let k = 0; k < 2; k++) { const s = slope(spot); way = s.way; if (s.d < -0.3) break; spot.addScaledVector(way, -Math.max(-0.12, Math.min(0.12, s.d)) / Math.max(0.3, way.lengthSq())); }
        way.normalize();
        own = mine ? toLimb(spot, mine) : toTrunk(spot); if (mine) other = toTrunk(spot);
        limbs.forEach((l, n) => { if (l !== mine && boxes[n]!.containsPoint(spot)) other = Math.min(other, toLimb(spot, l)); });
      }
      sunk.push(other < own + 0.01 ? 1 : 0);
      if (other < own) spot.addScaledVector(way, -Math.min(0.14, (own - other) * 0.9));
      const near = Math.min(1, Math.max(0, 1 - (other - own) / (mine?.twig ? 0.14 : 0.34)));
      const scale = along(i);
      at.push(spot.x, spot.y, spot.z); normal.push(way.x, way.y, way.z); uv.push(Math.cos(a) * scale, Math.sin(a) * scale); calm.push(near * near * (3 - 2 * near));
    }
    ringsOf(first, rings, sides, index);
  };
  const FOOT = 10, UPPER = 18;
  tube(FOOT + UPPER, SIDES, null, (i, a) => {
    const y = i <= FOOT ? -BELOW + (NARROWS + BELOW) * (i / FOOT) ** 1.8 : NARROWS + (tip - NARROWS) * ((i - FOOT) / UPPER), w = thick(y, a);
    return new THREE.Vector3(Math.cos(a) * w, y, Math.sin(a) * w);
  }, () => 1);
  for (const l of limbs) {
    const curve = new THREE.CatmullRomCurve3(l.path), long = curve.getLength(), side = new THREE.Vector3(), over = new THREE.Vector3();
    tube(l.rings, l.sides, l, (i, a) => {
      const t = i / l.rings, way = curve.getTangent(t), c = curve.getPoint(t), w = l.wide(t);
      side.set(-way.z, 0, way.x).normalize(); over.crossVectors(way, side);
      return c.addScaledVector(side, Math.cos(a) * w).addScaledVector(over, -Math.sin(a) * w);
    }, i => 2 + (i / l.rings) * long); // 2 and more tells the shader that this is a branch, and how far along it a point is
  }
  return shapeOf({ at, normal, uv, calm, sunk, index });
}

/** The foot of the same trunk, for a stump. */
export function growFoot(look: number) {
  const ROWS = 7, at: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j < SIDES; j++) {
    const y = -BELOW + (CUT + BELOW) * (i / ROWS) ** 1.6, a = (j / SIDES) * Math.PI * 2, r = wideAt(look, y, a);
    at.push(Math.cos(a) * r, y, Math.sin(a) * r); uv.push(Math.cos(a), Math.sin(a));
  }
  ringsOf(0, ROWS, SIDES, index);
  const none = at.map(() => 0), shape = shapeOf({ at, normal: none, uv, calm: none.slice(0, at.length / 3), sunk: none.slice(0, at.length / 3), index });
  shape.computeVertexNormals();
  return shape;
}

function ringsOf(first: number, rings: number, sides: number, index: number[]) {
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = first + i * sides + j, b = first + i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; index.push(a, c, b, c, d, b); }
}
function shapeOf({ at, normal, uv, calm, sunk, index }: Record<'at' | 'normal' | 'uv' | 'calm' | 'sunk' | 'index', number[]>) {
  const shape = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['calm', calm, 1], ['sunk', sunk, 1]] as const) shape.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  shape.setIndex(index);
  return shape;
}
