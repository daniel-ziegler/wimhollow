// The softer look of the things people gather and of small furniture: rounder shapes, four tones that blend into each other instead of clean steps,
// and an outline that is only a shade darker than the part it goes around. The light itself is in ink.ts, for any part that has these tones.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bare, creased, outward } from './shapes';

export type Three = readonly [number, number, number];
/** From the deepest shade to the light. The second tone lies between the first and the third by itself. */
export type Tones = readonly [deep: number, main: number, pale: number];
type Place = (along: number, around: number) => THREE.Vector3;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** What `paint` may change about one corner. p: where it is. l: where it is on its own part, for petals from -1 to 1 across and 0 to 1 along. */
export interface Corner { p: THREE.Vector3; n: THREE.Vector3; l: THREE.Vector3; deep: THREE.Color; main: THREE.Color; pale: THREE.Color }
/** Darkens or colors all tones of a corner alike. */
export const times = ({ deep, main, pale }: Corner, r: number, g = r, b = r) => { for (const c of [deep, main, pale]) { c.r *= r; c.g *= g; c.b *= b; } };
export const toward = ({ deep, main, pale }: Corner, color: THREE.Color, share: number) => { for (const c of [deep, main, pale]) c.lerp(color, share); };

/** Gives a shape its tones and its outline. */
export function soft(shape: THREE.BufferGeometry, [deep, main, pale]: Tones, paint?: (corner: Corner) => void): THREE.BufferGeometry {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), l = shape.getAttribute('aLocal'), count = at.count;
  const lists = [deep, main, pale].map(color => ({ color: new THREE.Color(color), out: new Float32Array(count * 3) }));
  const corner: Corner = { p: V(0, 0, 0), n: V(0, 0, 0), l: V(0, 0, 0), deep: new THREE.Color(), main: new THREE.Color(), pale: new THREE.Color() };
  for (let i = 0; i < count; i++) {
    const tones = [corner.deep, corner.main, corner.pale];
    tones.forEach((c, k) => c.copy(lists[k]!.color));
    if (paint) { corner.p.fromBufferAttribute(at, i); corner.n.fromBufferAttribute(n, i); if (l) corner.l.fromBufferAttribute(l, i); paint(corner); }
    // A deep tone of zero means that a part has none, see SOFT in ink.ts.
    tones.forEach((c, k) => c.toArray(lists[k]!.out, i * 3));
    lists[0]!.out[i * 3] = Math.max(0.002, lists[0]!.out[i * 3]!);
  }
  shape.deleteAttribute('uv'); shape.deleteAttribute('aLocal');
  ['aDeep', 'color', 'aPale'].forEach((name, k) => shape.setAttribute(name, new THREE.BufferAttribute(lists[k]!.out, 3)));
  if (!shape.getAttribute('aOut')) shape.setAttribute('aOut', n.clone());
  return shape;
}

/** For what stands right at a lamp: its light never makes this so bright that the colors turn white. Call it on a finished shape. */
export function calm(shape: THREE.BufferGeometry): THREE.BufferGeometry { const pale = shape.getAttribute('aPale'); for (let i = 0; i < pale.count; i++) pale.setY(i, pale.getY(i) + 2); return shape; }

/** Rings of points, closed into a smooth shape. */
export function rings(rows: number, sides: number, point: Place, local: Place = point): THREE.BufferGeometry {
  const at: number[] = [], own: number[] = [], index: number[] = [], middle = V(0, 0, 0);
  for (let i = 0; i <= rows; i++) for (let j = 0; j < sides; j++) {
    const a = j / sides * Math.PI * 2, p = point(i / rows, a);
    at.push(p.x, p.y, p.z); middle.add(p);
    const l = local(i / rows, a);
    own.push(l.x, l.y, l.z);
  }
  middle.divideScalar(at.length / 3);
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b + sides, b, a, a + sides, b + sides); }
  // Whichever way round the points come, the outside is outside.
  let volume = 0;
  const corner = (k: number) => V(at[index[k]! * 3]!, at[index[k]! * 3 + 1]!, at[index[k]! * 3 + 2]!).sub(middle);
  for (let i = 0; i < index.length; i += 3) volume += corner(i).dot(corner(i + 1).cross(corner(i + 2)));
  if (volume < 0) index.reverse();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aLocal', new THREE.Float32BufferAttribute(own, 3)); g.setIndex(index);
  g.computeVertexNormals();
  // Each end is many corners at one point, which face the same way.
  const n = g.getAttribute('normal'), sum = V(0, 0, 0), one = V(0, 0, 0);
  for (const row of [0, rows]) {
    sum.set(0, 0, 0);
    for (let j = 0; j < sides; j++) sum.add(one.fromBufferAttribute(n, (row ? row - 1 : 1) * sides + j));
    sum.normalize();
    for (let j = 0; j < sides; j++) n.setXYZ(row * sides + j, sum.x, sum.y, sum.z);
  }
  return g;
}
/** A round shape from its outline, from below to the top. */
export function turned(points: readonly (readonly [number, number])[], rows = 14, sides = 20): THREE.BufferGeometry {
  const line = outlineOf(points);
  return rings(rows, sides, (t, a) => { const { x, y } = line(t); return V(-Math.cos(a) * x, y, Math.sin(a) * x); });
}
export function outlineOf(points: readonly (readonly [number, number])[]) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)), false, 'centripetal');
  return (t: number) => { const p = curve.getPoint(t); p.x = Math.max(0, p.x); return p; };
}
interface PetalShape { long: number; wide: number; thick?: number; /** How far it leans back, or forward. */ bend?: number; cup?: number; /** Above 1 it ends in a point. */ tip?: number; /** How far along it is widest. */ belly?: number; /** Waves along the edge, as of an oak leaf. */ lobes?: number; curl?: number; rows?: number; sides?: number }
/** A petal, scale or leaf along +y from 0,0,0, facing +z. */
export function petal({ long, wide, thick = 0.02, bend = 0, cup = 0, tip = 1.4, belly = 0.45, lobes = 0, curl = 0, rows = 6, sides = 6 }: PetalShape): THREE.BufferGeometry {
  const half = (t: number) => {
    let k = t < belly ? Math.sin(t / belly * Math.PI / 2) ** 0.7 : Math.max(0, Math.cos((t - belly) / (1 - belly) * Math.PI / 2)) ** (tip / 1.4);
    if (lobes) k *= 1 + 0.2 * Math.cos(t * Math.PI * 2 * lobes + 2.4) * Math.min(1, t * 4);
    return k * wide / 2;
  };
  // The corners keep close to its two edges, so that the light doesn't bend around the whole petal.
  const near = (a: number) => a - 0.28 * Math.sin(2 * a);
  return rings(rows, sides, (t, around) => {
    const a = near(around), k = Math.cos(a), w = half(t), b = bend * t * t + curl * t ** 5;
    return V(k * w, t * long * Math.cos(b * 0.5), -Math.sin(a) * thick * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, t * 0.96 + 0.02)))) + cup * k * k * w + long * t * Math.sin(b) * 0.7);
  }, (t, around) => { const a = near(around); return V(Math.cos(a), t, -Math.sin(a)); });
}
/** A round stem along points, `thick(t)` wide. */
export function tube(points: readonly Three[], thick: (t: number) => number, rows = 8, sides = 7): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p))), { normals, binormals } = curve.computeFrenetFrames(rows, false);
  return rings(rows + 2, sides, (s, a) => {
    // The first and last ring close it.
    const i = Math.round(s * (rows + 2)), k = Math.min(rows, Math.max(0, i - 1)), t = k / rows, r = i === 0 || i === rows + 2 ? 0 : thick(t);
    return curve.getPoint(t).addScaledVector(normals[k]!, Math.cos(a) * r).addScaledVector(binormals[k]!, -Math.sin(a) * r);
  }, (s, a) => V(Math.cos(a), s, Math.sin(a)));
}
/** A board with worn edges. */
export const board = (wide: number, tall: number, deep: number, round = 0.022): THREE.BufferGeometry => new RoundedBoxGeometry(wide, tall, deep, 1, round);
export const hoop = (wide: number, thick: number) => new THREE.TorusGeometry(wide, thick, 7, 24);

type Field = (p: THREE.Vector3) => number;
/** The smaller or larger of two distances, with the seam between them rounded by `k`. */
export const blend = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const cut = (a: number, b: number, k: number) => -blend(-a, -b, k);
/** The smooth surface where `field` is 0, made of pieces about `step` wide. */
export function surface(field: Field, min: Three, max: Three, step: number): THREE.BufferGeometry {
  const [X, Y, Z] = [0, 1, 2].map(i => Math.ceil((max[i]! - min[i]!) / step) + 1) as [number, number, number], p = V(0, 0, 0), id = (i: number, j: number, k: number) => i + X * (j + Y * k);
  const f = new Float32Array(X * Y * Z), cell = new Int32Array(X * Y * Z).fill(-1), at: number[] = [], index: number[] = [], v = new Float32Array(8);
  for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) f[id(i, j, k)] = field(p.set(min[0] + i * step, min[1] + j * step, min[2] + k * step));
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let out = 0, x = 0, y = 0, z = 0, crossed = 0;
    for (let q = 0; q < 8; q++) { v[q] = f[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]!; if (v[q]! > 0) out++; }
    if (out === 0 || out === 8) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) if (!(q & b) && (v[q]! > 0) !== (v[q | b]! > 0)) {
      const t = v[q]! / (v[q]! - v[q | b]!);
      x += (q & 1) + (b === 1 ? t : 0); y += (q >> 1 & 1) + (b === 2 ? t : 0); z += (q >> 2) + (b === 4 ? t : 0); crossed++;
    }
    cell[id(i, j, k)] = at.length / 3;
    at.push(min[0] + (i + x / crossed) * step, min[1] + (j + y / crossed) * step, min[2] + (k + z / crossed) * step);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const o = f[id(i, j, k)]! > 0, c = (di: number, dj: number, dk: number) => cell[id(i - di, j - dj, k - dk)]!;
    if (o !== f[id(i + 1, j, k)]! > 0) quad(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), o);
    if (o !== f[id(i, j + 1, k)]! > 0) quad(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), o);
    if (o !== f[id(i, j, k + 1)]! > 0) quad(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), o);
  }
  const normal: number[] = [], e = step * 0.6, slope = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => field(p.set(x + dx, y + dy, z + dz)) - field(p.set(x - dx, y - dy, z - dz));
  for (let i = 0; i < at.length; i += 3) {
    const x = at[i]!, y = at[i + 1]!, z = at[i + 2]!, n = V(slope(x, y, z, e, 0, 0), slope(x, y, z, 0, e, 0), slope(x, y, z, 0, 0, e)).normalize();
    normal.push(n.x, n.y, n.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setIndex(index);
  return g;
}
/** The flat side that a cut leaves, reaching from `middle` to where `field` ends. l: how far around, from 0 to 2 pi, how far out, from 0 to 1, and how many tiles that is. */
export function slice(field: Field, middle: THREE.Vector3, facing: THREE.Vector3, rows: number, sides: number): THREE.BufferGeometry {
  const across = V(0, 1, 0).cross(facing).normalize(), up = facing.clone().cross(across), at: number[] = [], normal: number[] = [], own: number[] = [], index: number[] = [];
  for (let j = 0; j < sides; j++) {
    const a = j / sides * Math.PI * 2, way = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
    let far = 0;
    while (far < 0.6 && field(middle.clone().addScaledVector(way, far)) < 0) far += 0.004;
    for (let i = 0; i <= rows; i++) { const p = middle.clone().addScaledVector(way, far * i / rows).addScaledVector(facing, 0.003); at.push(p.x, p.y, p.z); normal.push(facing.x, facing.y, facing.z); own.push(a, i / rows, far * i / rows); }
  }
  for (let j = 0; j < sides; j++) for (let i = 0; i < rows; i++) { const a = j * (rows + 1) + i, b = ((j + 1) % sides) * (rows + 1) + i; index.push(a, a + 1, b + 1); if (i) index.push(a, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('aLocal', new THREE.Float32BufferAttribute(own, 3)); g.setIndex(index);
  return g;
}
/** Flat sides that meet in clear edges, as on a gem. */
export function faceted(shape: THREE.BufferGeometry): THREE.BufferGeometry {
  const plain = shape.index ? shape.toNonIndexed() : shape;
  plain.computeVertexNormals();
  plain.setAttribute('aOut', outward(plain));
  return creased(plain);
}
/** A flat mark that lies on a surface, which faces `out` there: its middle and the points around it. */
export function mark(middle: THREE.Vector3, edge: readonly THREE.Vector3[], out: THREE.Vector3, tones: Tones): THREE.BufferGeometry {
  return lying([middle, ...edge], edge.flatMap((_, i) => [0, i + 1, (i + 1) % edge.length + 1]), out, tones);
}
/** A strip on a surface, from pairs of points. */
export function strip(pairs: readonly (readonly [THREE.Vector3, THREE.Vector3])[], out: THREE.Vector3, tones: Tones): THREE.BufferGeometry {
  return lying(pairs.flat(), pairs.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2]), out, tones);
}
function lying(points: readonly THREE.Vector3[], index: number[], out: THREE.Vector3, tones: Tones) {
  const g = new THREE.BufferGeometry().setFromPoints(points as THREE.Vector3[]);
  g.setIndex(index); g.computeVertexNormals();
  if (V(0, 0, 0).fromBufferAttribute(g.getAttribute('normal'), 0).dot(out) < 0) { g.setIndex(index.reverse()); g.computeVertexNormals(); }
  return bare(soft(g, tones));
}
/** Tones that several things share. */
export const TONES = {
  leaf: [0x2c6a4c, 0x74b257, 0xa9cf6c], teal: [0x245a66, 0x5fb09c, 0x98d8bd], bark: [0x5a3a3c, 0xa66e4c, 0xc79466], wood: [0x7d4e3f, 0xcb9563, 0xe8bf8a],
  gold: [0xb4702f, 0xf6c552, 0xffe594], iron: [0x38335c, 0x6d6797, 0x9d98c0], cream: [0xd9cfc6, 0xfff6e4, 0xffffff], coral: [0xb8434a, 0xf57a5e, 0xffa583],
} as const satisfies Record<string, Tones>;
/** Paint for a leaf: one half a little lighter than the other, a pale rib, and darker at its foot. */
export const veined = (c: Corner) => {
  const { x, y, z } = c.l;
  times(c, (Math.abs(x) < 0.1 ? (z > 0 ? 1.14 : 1) : x > 0 ? 1.08 : 0.94) * (0.88 + 0.12 * Math.min(1, y / 0.35)));
};
