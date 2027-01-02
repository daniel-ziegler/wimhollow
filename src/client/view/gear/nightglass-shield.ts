// The Nightglass Shield: a tall pane of night glass, cut with broad facets and set in a dark frame. It faces +z like the other shields, and its middle is SHIELD_MIDDLE up.
// Its cracks are shapes of their own, because each hit lights one more of them (view/features/nightglass-shield.ts).
import * as THREE from 'three';
import type { Shape } from '../items';
import { NIGHTGLASS } from './daggers';
import { ball, bare, join, O, piece, rod } from './pieces';
import { SHIELD_MIDDLE } from './second-tier';

const { DEEP, GLASS, EDGE, GRIP, WRAP } = NIGHTGLASS, Y = SHIELD_MIDDLE;
/** Its outline from the top around to the right and down, as far as the point: broad shoulders, and a long tip. */
const RIM = [[0, 0.33], [0.17, 0.29], [0.27, 0.2], [0.265, -0.02], [0.17, -0.24], [0, -0.4]] as const;
/** The facets meet in a ridge around a smaller pane in the middle. */
const PANE = [[0, 0.17], [0.09, 0.15], [0.135, 0.09], [0.13, -0.02], [0.085, -0.12], [0, -0.2]] as const;
type Flat = readonly (readonly [number, number])[];
const all = (half: Flat): [number, number][] => [...half.map(([x, y]) => [x, y] as [number, number]), ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y] as [number, number])];
/** How far the glass stands out at the rim and at the pane. */
const LOW = 0.025, HIGH = 0.085;
/** Every other facet between the rim and the pane, so that they can be of two tones. */
function facets(which: 0 | 1) {
  const out = all(RIM), inner = all(PANE), at: number[] = [];
  out.forEach(([x, y], i) => {
    if (i % 2 !== which) return;
    const j = (i + 1) % out.length, a = [x, Y + y, LOW], b = [out[j]![0], Y + out[j]![1], LOW], c = [inner[j]![0], Y + inner[j]![1], HIGH], d = [inner[i]![0], Y + inner[i]![1], HIGH];
    for (const p of [a, c, b, a, d, c]) at.push(...p);
  });
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.computeVertexNormals(); return g;
}
const flatOf = (half: Flat, deep: number, z: number) => new THREE.ExtrudeGeometry(new THREE.Shape(all(half).map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false }).translate(0, Y, z);
const line = (half: Flat, z: number) => { const points = all(half).map(([x, y]) => [x, Y + y, z] as const); return [...points, points[0]!]; };
/** A rod along straight pieces, with corners that stay sharp. */
const edged = (points: readonly (readonly [number, number, number])[], thick: number, color: number) => points.slice(1).map((p, i) => rod([points[i]!, p], thick, color, 1, 6));

export function nightglassShield(): Shape {
  return { solid: join([
    piece(flatOf(RIM, 0.05, -0.025), GLASS), piece(flatOf(PANE, 0.012, -0.036), DEEP), piece(facets(0), GLASS), piece(facets(1), NIGHTGLASS.FACET), piece(flatOf(PANE, 0.012, HIGH - 0.01), GLASS),
    ...edged(line(RIM, 0.01), 0.026, GRIP), ...edged(line(PANE, HIGH), 0.006, EDGE).map(bare),
    // Studs where the frame has its corners, and the light that glass catches on one side.
    ...all(RIM).map(([x, y]) => piece(ball(10, 8), WRAP, [x, Y + y, 0.024], O, 0.026)),
    ...[[[-0.2, 0.17], [-0.16, 0.05]], [[-0.17, 0.2], [-0.15, 0.15]]].map(([a, b]) => bare(rod([[a![0]!, Y + a![1]!, 0.056], [b![0]!, Y + b![1]!, 0.07]], 0.007, 0xf1eeff, 1, 5))),
    rod([[0, Y - 0.09, -0.02], [0, Y - 0.05, -0.07], [0, Y + 0.05, -0.07], [0, Y + 0.09, -0.02]], 0.018, WRAP, 8),
  ]) };
}
/** Its ghost, as thin as light: the pane, and its edge with the ridge around the middle. It faces +z around its own middle, or with `held` where the shield itself is, for onShield in people.ts. */
export const ghostPane = (held = false) => new THREE.ShapeGeometry(new THREE.Shape(all(RIM).map(([x, y]) => new THREE.Vector2(x, y)))).translate(0, held ? Y : 0, 0);
export function ghostEdge(held = false): THREE.BufferGeometry {
  const ring = (half: Flat, thick: number) => { const out = all(half), shape = new THREE.Shape(out.map(([x, y]) => new THREE.Vector2(x, y))), less = 1 - thick; shape.holes.push(new THREE.Path(out.map(([x, y]) => new THREE.Vector2(x * less, y * less)))); return new THREE.ShapeGeometry(shape).toNonIndexed().getAttribute('position').array as Float32Array; };
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...ring(RIM, 0.13), ...ring(PANE, 0.14)], 3)).translate(0, held ? Y : 0, 0);
}
/** The large one around the shield while they fight. It is bowed like a bell, so that something of it shows from the side too. The glow is strongest at the rim, runs out softly beyond it, and is thin over the middle. In the measures of the shield itself, for onShield. */
export function auraShape(): { pane: THREE.BufferGeometry; edge: THREE.BufferGeometry } {
  const out = all(RIM), inner = all(PANE), BACK = -0.1, FRONT = 0.07, pane: number[] = [], light: number[] = [], edge: number[] = [], lit = (...all: number[]) => { for (const a of all) light.push(1, 1, 1, a); };
  const at = ([x, y]: readonly [number, number], z: number, less = 1) => [x * less, Y + y * less, z] as const, quad = (to: number[], a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]) => to.push(...a, ...b, ...c, ...a, ...c, ...d);
  out.forEach((p, i) => {
    const j = (i + 1) % out.length, q = out[j]!, a = inner[i]!, b = inner[j]!;
    quad(pane, at(p, BACK), at(q, BACK), at(b, FRONT), at(a, FRONT)); lit(1, 1, 0.3, 1, 0.3, 0.3); pane.push(...at(a, FRONT), ...at(b, FRONT), 0, Y, FRONT + 0.03); lit(0.3, 0.3, 0.1);
    quad(pane, at(p, BACK, 1.22), at(q, BACK, 1.22), at(q, BACK), at(p, BACK)); lit(0, 0, 1, 0, 1, 1);
    quad(edge, at(p, BACK), at(q, BACK), at(q, BACK + 0.012, 0.94), at(p, BACK + 0.012, 0.94)); quad(edge, at(a, FRONT), at(b, FRONT), at(b, FRONT, 0.93), at(a, FRONT, 0.93));
    // A thin rib at every third corner, from the rim to the ridge around the middle.
    if (i % 3) return;
    const long = Math.hypot(p[0], p[1]) || 1, sx = -p[1] / long * 0.004, sy = p[0] / long * 0.004;
    quad(edge, at([p[0] + sx, p[1] + sy], BACK), at([p[0] - sx, p[1] - sy], BACK), at([a[0] - sx, a[1] - sy], FRONT), at([a[0] + sx, a[1] + sy], FRONT));
  });
  const made = (from: number[]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(from, 3));
  return { pane: made(pane).setAttribute('color', new THREE.Float32BufferAttribute(light, 4)), edge: made(edge) };
}
/** The way of each crack over the glass, from the middle out. They come in this order, each on another side. */
const WAYS: readonly (readonly (readonly [number, number])[])[] = [
  [[0.01, 0.0], [0.06, 0.06], [0.05, 0.12], [0.14, 0.17], [0.2, 0.24]],
  [[-0.01, -0.01], [-0.05, -0.08], [-0.03, -0.14], [-0.1, -0.2], [-0.12, -0.28]],
  [[0.0, 0.01], [-0.06, 0.05], [-0.12, 0.03], [-0.17, 0.08], [-0.25, 0.07]],
  [[0.02, -0.01], [0.07, -0.05], [0.13, -0.04], [0.17, -0.11], [0.22, -0.13]],
  [[-0.01, 0.02], [-0.02, 0.09], [-0.07, 0.15], [-0.05, 0.22], [-0.1, 0.29]],
];
/** One crack with its branch, a little in front of the glass and again behind it, because light goes through glass and its owner mostly sees the back. thick: times as wide, for the light around it. */
export function crack(i: number, thick = 1): THREE.BufferGeometry {
  const way = WAYS[i]!, out = (x: number, y: number) => 0.012 + LOW + (HIGH - LOW) * Math.min(1, Math.max(0, (0.27 - Math.hypot(x, y * 0.8)) / 0.13)), points = way.map(([x, y]) => new THREE.Vector3(x, Y + y, out(x, y)));
  const [bx, by] = way[2]!, [cx, cy] = way[3]!, side = i % 2 ? 1 : -1, ex = bx + (cy - by) * side * 0.9 + (cx - bx) * 0.7, ey = by - (cx - bx) * side * 0.9 + (cy - by) * 0.7;
  const stick = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => new THREE.CylinderGeometry(r1 * thick, r0 * thick, a.distanceTo(b), 6, 1).translate(0, a.distanceTo(b) / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(a.x, a.y, a.z);
  const parts = [...points.slice(1).map((p, n) => stick(points[n]!, p, 0.021 - n * 0.0034, 0.0176 - n * 0.0034)), stick(points[2]!, new THREE.Vector3(ex, Y + ey, out(ex, ey)), 0.012, 0.004)];
  const at: number[] = []; for (const g of parts) at.push(...(g.toNonIndexed().getAttribute('position').array as Float32Array));
  const front = at.length; for (let n = 0; n < front; n += 9) for (const k of [0, 6, 3]) at.push(at[n + k]!, at[n + k + 1]!, -0.045 - (at[n + k + 2]! - LOW) * 0.2);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
