// A little more shading for a whole outfit: every place that something else on the figure covers gets darker, softly, such as under a collar, below the hood and at the hem.
// It is worked out once from the shapes themselves and kept in their colors, so it costs nothing while the game draws. `formed` adds one more tone to the light on round parts.
import * as THREE from 'three';
import { JOINTS, PARTS } from '../explorer';
import { PLAIN_FACE, type Shapes } from './designs';

/** How dark a fully covered place gets, how far something still covers, and the size of the small cubes that the figure is measured in. */
const SHADE = { deep: 0.95, reach: 8, cube: 0.6 };
const WAYS = Array.from({ length: 110 }, (_, i) => { const y = 1 - (i + 0.5) / 55, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r] as const; });
/** The skin, cheeks, eyes and nose stay plain. */
const PLAIN = (['skin', 'blush', 'eye', 'nose'] as const).map(p => new THREE.Color(PLAIN_FACE[p]));

/** Which of the small cubes the figure goes through. */
class Cubes {
  private readonly lo: THREE.Vector3;
  private readonly size: readonly [number, number, number];
  private readonly full: Uint8Array;
  constructor(shapes: Shapes) {
    const box = new THREE.Box3(), { cube } = SHADE;
    for (const name of PARTS) { shapes[name].computeBoundingBox(); box.union(shapes[name].boundingBox!.clone().translate(new THREE.Vector3(...JOINTS[name]))); }
    this.lo = box.min.subScalar(2);
    const n = box.max.clone().sub(this.lo).divideScalar(cube).ceil().addScalar(4);
    this.size = [n.x, n.y, n.z]; this.full = new Uint8Array(n.x * n.y * n.z);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (const name of PARTS) {
      const p = shapes[name].getAttribute('position') as THREE.BufferAttribute, index = shapes[name].index, corner = (to: THREE.Vector3, i: number) => to.fromBufferAttribute(p, index ? index.getX(i) : i).add(joint.set(...JOINTS[name]));
      for (let i = 0, count = index ? index.count : p.count; i < count; i += 3) {
        corner(a, i); corner(b, i + 1); corner(c, i + 2);
        const m = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / cube * 1.3));
        for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const s = u / m, t = v / m, r = 1 - s - t; this.full[this.cell(a.x * r + b.x * s + c.x * t, a.y * r + b.y * s + c.y * t, a.z * r + b.z * s + c.z * t)] = 1; }
      }
    }
  }
  private cell(x: number, y: number, z: number) { const { lo, size: [w, h] } = this, { cube } = SHADE; return Math.floor((x - lo.x) / cube) + w * (Math.floor((y - lo.y) / cube) + h * Math.floor((z - lo.z) / cube)); }
  /** Null outside of all of them. */
  at(x: number, y: number, z: number): boolean | null {
    const { lo, size: [w, h, d] } = this, { cube } = SHADE;
    return x > lo.x && y > lo.y && z > lo.z && x < lo.x + w * cube && y < lo.y + h * cube && z < lo.z + d * cube ? this.full[this.cell(x, y, z)] === 1 : null;
  }
}
const joint = new THREE.Vector3();

/** How covered a place is that looks along `n`, from 0 to 1. The ground covers too. */
function covered(cubes: Cubes, x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  const { cube, reach } = SHADE;
  let sum = 0, most = 0;
  for (const [a, b, c] of WAYS) {
    const facing = a * nx + b * ny + c * nz;
    if (facing < 0.15) continue;
    most += facing;
    for (let s = cube; s < reach; s += cube) {
      if (y + b * s < 0) { sum += facing * 0.5 * (1 - s / reach); break; }
      const full = cubes.at(x + a * s, y + b * s, z + c * s);
      if (full === null) break;
      if (full) { sum += facing * (1 - s / reach); break; }
    }
  }
  return Math.min(1, Math.max(0, sum / most - 0.06) * 1.25);
}

/** Darkens the colors of an outfit where it is covered. It takes a while, so it stops now and then for whoever runs it to go on later. */
export function* shading(shapes: Shapes): Generator<void, Shapes> {
  yield;
  const cubes = new Cubes(shapes), { cube, deep } = SHADE;
  let count = 0;
  for (const name of PARTS) {
    const at = JOINTS[name], p = shapes[name].getAttribute('position').array, n = shapes[name].getAttribute('normal').array, color = shapes[name].getAttribute('color').array, known = new Map<string, number>();
    for (let i = 0; i < p.length; i += 3) {
      if (PLAIN.some(c => Math.abs(color[i]! - c.r) + Math.abs(color[i + 1]! - c.g) + Math.abs(color[i + 2]! - c.b) < 0.01)) continue;
      const [x, y, z, nx, ny, nz] = [p[i]!, p[i + 1]!, p[i + 2]!, n[i]!, n[i + 1]!, n[i + 2]!], key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)},${nx.toFixed(1)},${ny.toFixed(1)},${nz.toFixed(1)}`;
      let k = known.get(key);
      if (k === undefined) {
        known.set(key, k = covered(cubes, x + at[0] + nx * cube * 1.5, y + at[1] + ny * cube * 1.5, z + at[2] + nz * cube * 1.5, nx, ny, nz));
        if (++count % 40 === 0) yield;
      }
      color[i]! *= 1 - deep * 0.82 * k; color[i + 1]! *= 1 - deep * 0.8 * k; color[i + 2]! *= 1 - deep * 0.68 * k;
    }
  }
  return shapes;
}
/** The light on round parts, with a tone more on the side away from the sun and softer steps. For the paint of a figure in an outfit. */
export function formed(shader: string): string {
  const from = '(.12 + .55*smoothstep(-.02, .06, d) + .33*smoothstep(.5, .6, d))';
  if (!shader.includes(from)) throw new Error('The light in ink.ts has changed');
  return shader.replace(from, '(.01 + .13*smoothstep(-.62, -.3, d) + .5*smoothstep(-.06, .14, d) + .36*smoothstep(.42, .74, d))');
}
