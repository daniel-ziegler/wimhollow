// The shapes of rocks, large and small. A rock is what lies inside a set of planes, with its edges worn round.
// Their light, moss and splits are in one picture, rocks.webp, seen from where the camera always is. "node scripts/rocks/paint.mjs" paints it again
// after a change here or in scripts/rocks/, and also shore.webp, the small stones at the water's edge.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded } from '../../../rules/map';
import painted from './rocks.webp';
import shore from './shore.webp';

/** Half its width, its height above the ground and half its depth. The same seed always gives the same rock. */
export interface Rock { readonly size: readonly [wide: number, high: number, deep: number]; readonly seed: number; readonly turn?: number; /** How much of its top is cut off flat. */ readonly flat?: number; /** Its top lies level, for water to run over. */ readonly level?: boolean; readonly chips: number; /** Steps broken out of its front. */ readonly ledges: number; readonly x?: number; readonly z?: number; /** How high the ground is that it stands on, only for scripts/rocks/. */ readonly y?: number; /** From 0 for none. */ readonly moss?: number; /** Only one side of it is left, as of a boulder that broke in two: which way the broken side faces, before `turn`, and how far from its middle it is. */ readonly half?: readonly [way: number, far: number]; /** How many long splits it has, instead of what its size and seed give. */ readonly splits?: number; /** Layers it was laid down in, as thin level lines all around. */ readonly layers?: number; /** What is different about its paint from LOOK in scripts/rocks/rock.js. */ readonly paint?: { readonly [setting: string]: number } }
type Plane = [x: number, y: number, z: number, far: number];
export interface Cut { readonly planes: readonly Plane[]; readonly ledges: readonly (readonly [side: Plane, shelf: Plane])[] }

const SIDES = 7, SLOPES = 6, SUNK = 0.12;
/** How sharp its edges are, for a rock one tile wide. */
const SHARP = 34;
const along = ([x, y, z]: Plane, d: THREE.Vector3) => x * d.x + y * d.y + z * d.z;

/** The planes of one rock: a broad top that leans a little, sides all around, slopes between them, then chips and ledges. */
export function cut({ size: [w, h, d], seed, turn = 0, flat = 0.5, level, chips, ledges: steps, half }: Rock): Cut {
  const random = seeded(seed), between = (a: number, b: number) => a + (b - a) * random(), planes: Plane[] = [], up = new THREE.Vector3(0, 1, 0);
  const add = (x: number, y: number, z: number, share: number) => {
    const n = new THREE.Vector3(x, y, z).normalize(), far = Math.hypot(n.x * w, n.y * h, n.z * d) * share;
    n.applyAxisAngle(up, turn); planes.push([n.x, n.y, n.z, far]);
  };
  if (level) add(0, 1, 0, 0.8); else add(between(-0.28, 0.12), 1, between(-0.05, 0.3), between(0.8, 0.9) - flat * 0.12);
  for (let i = 0; i < SIDES; i++) { const a = ((i + between(-0.32, 0.32)) / SIDES) * 6.283; add(Math.cos(a) / w, between(-0.08, 0.28) / h, Math.sin(a) / d, between(0.78, 0.97)); }
  for (let i = 0; i < SLOPES; i++) { const a = ((i + between(-0.4, 0.4)) / SLOPES) * 6.283 + 0.5; add(Math.cos(a) / w, between(0.45, 1.5) / h, Math.sin(a) / d, between(0.8, 0.95)); }
  const whole = planes.length;
  planes.push([0, -1, 0, 0.3 * h]);
  for (let i = 0; i < chips; i++) {
    const a = planes[Math.floor(random() * whole)]!, b = planes[Math.floor(random() * whole)]!, n = new THREE.Vector3(a[0] + b[0], a[1] + b[1], a[2] + b[2]);
    if (a === b || n.length() < 0.7) continue;
    n.x += between(-0.3, 0.3); n.y += between(-0.1, 0.3); n.z += between(-0.3, 0.3); n.normalize();
    let far = 0;
    for (let k = 0; k < 200; k++) { const y = random() * 2 - 1, t = random() * 6.283, q = Math.sqrt(1 - y * y), way = new THREE.Vector3(q * Math.cos(t), y, q * Math.sin(t)); far = Math.max(far, way.dot(n) * flatReach({ planes, ledges: [] }, way)); }
    planes.push([n.x, n.y, n.z, far - between(0.03, 0.1) * Math.min(w, h * 1.3)]);
  }
  const ledges = Array.from({ length: steps }, (_, i): [Plane, Plane] => {
    const a = 0.73 + between(-1.1, 1.1) + (i % 2 ? 0.5 : -0.3), side = new THREE.Vector3(Math.sin(a), between(-0.05, 0.2), Math.cos(a)).normalize(), shelf = new THREE.Vector3(between(-0.35, 0.35), 1, between(-0.1, 0.5)).normalize();
    return [[side.x, side.y, side.z, Math.hypot(side.x * w, side.z * d) * between(0.52, 0.72)], [shelf.x, shelf.y, shelf.z, h * between(0.3, 0.62)]];
  });
  if (half) { const n = new THREE.Vector3(Math.cos(half[0]), 0.06, Math.sin(half[0])).normalize().applyAxisAngle(up, turn); planes.push([n.x, n.y, n.z, half[1]]); }
  return { planes, ledges };
}
/** How far it is from the middle to the surface in one direction, before its edges are worn. */
function flatReach({ planes, ledges }: Cut, way: THREE.Vector3) {
  let far = 9;
  for (const p of planes) { const k = along(p, way); if (k > 1e-4) far = Math.min(far, p[3] / k); }
  for (const [side, shelf] of ledges) { const a = along(side, way), b = along(shelf, way); if (a > 1e-3 && b > 1e-3) far = Math.min(far, Math.max(side[3] / a, shelf[3] / b)); }
  return far;
}
export function reach(rock: Cut, way: THREE.Vector3, sharp: number) {
  const far = flatReach(rock, way);
  let low = far * 0.6, high = far;
  for (let i = 0; i < 11; i++) {
    const t = (low + high) / 2;
    let sum = 0;
    for (const p of rock.planes) sum += Math.exp(sharp * (along(p, way) * t - p[3]));
    for (const [side, shelf] of rock.ledges) sum += Math.exp(sharp * Math.min(along(side, way) * t - side[3], along(shelf, way) * t - shelf[3]));
    if (sum < 1) low = t; else high = t;
  }
  return low;
}
export const wideOf = ({ size: [w, , d] }: Rock) => (w + d) / 2;
/** Its surface, standing where it belongs. More detail makes more triangles. */
export function rockShape(rock: Rock, detail: number): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, detail), planes = cut(rock), sharp = SHARP / wideOf(rock), way = new THREE.Vector3();
  ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
  const shape = mergeVertices(ball, 1e-4), at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) { way.fromBufferAttribute(at, i).normalize(); const t = reach(planes, way, sharp); at.setXYZ(i, way.x * t, Math.max(-SUNK, way.y * t), way.z * t); }
  shape.computeVertexNormals();
  return shape.translate(rock.x ?? 0, 0, rock.z ?? 0);
}

/** What stands together as one rock of the forest, at size 1. The first ROCKS of rules/solid-rocks.ts are for rocks, and the taller rest for the largest ones. */
const small = (x: number, z: number, wide: number, seed: number, moss = 0.24): Rock => ({ size: [wide, wide * 0.84, wide * 0.88], seed, turn: seed, chips: 5, ledges: 0, x, z, moss });
export const CLUMPS: readonly (readonly Rock[])[] = [
  [{ size: [0.7, 0.68, 0.6], seed: 310, turn: 5.7, chips: 7, ledges: 1, moss: 0.27 }, small(0.5, 0.26, 0.27, 427), small(-0.34, 0.47, 0.19, 453, 0)],
  [{ size: [0.74, 0.6, 0.62], seed: 336, turn: 2.4, flat: 1, chips: 7, ledges: 0, moss: 0.25 }, small(0.52, 0.3, 0.24, 440)],
  [{ size: [0.66, 0.74, 0.6], seed: 323, turn: 4, chips: 7, ledges: 1, moss: 0.3 }, small(-0.36, 0.46, 0.25, 466)],
  [{ size: [0.84, 0.96, 0.7], seed: 315, turn: 0.6, flat: 0.7, chips: 7, ledges: 1, moss: 0.28 }, small(0.52, 0.4, 0.25, 479)],
  [{ size: [0.8, 1, 0.72], seed: 349, turn: 3.2, chips: 7, ledges: 1, moss: 0.27 }, small(-0.4, 0.55, 0.22, 492, 0)],
];
/** Two halves of one boulder that have come a little apart. `way` is where the first half's broken side faces. */
const broken = (rock: Rock, way: number, apart: number): Rock[] => [0, Math.PI].map(turned => {
  const n = new THREE.Vector3(Math.cos(way + turned), 0, Math.sin(way + turned)).applyAxisAngle(new THREE.Vector3(0, 1, 0), rock.turn ?? 0);
  return { ...rock, half: [way + turned, 0.03] as const, x: (rock.x ?? 0) - n.x * apart, z: (rock.z ?? 0) - n.z * apart };
});
/** The great boulders of the brook, each with a character of its own. GREATS in rules/solid-rocks.ts has a line for each, in the same order: how wide it is, and how large it gets. */
export const GREATS: readonly (readonly Rock[])[] = [
  // A broad dome with one long split.
  [{ size: [0.9, 0.78, 0.76], seed: 611, turn: 0.4, flat: 0.2, chips: 3, ledges: 0, moss: 0.2, splits: 1 }],
  // A tall stone that leans.
  [{ size: [0.52, 1.12, 0.5], seed: 624, turn: 1.9, flat: 0.1, chips: 6, ledges: 0, moss: 0.25, splits: 2 }, small(0.5, 0.2, 0.27, 427), small(0.18, 0.55, 0.18, 440, 0)],
  // A long low slab in layers.
  [{ size: [0.98, 0.44, 0.56], seed: 637, turn: 0.75, flat: 1, chips: 4, ledges: 1, moss: 0.17, splits: 1, layers: 4 }],
  // One that broke in two.
  broken({ size: [0.84, 0.86, 0.72], seed: 657, turn: 0.3, chips: 4, ledges: 0, moss: 0.24, splits: 0, paint: { pits: 0, shine: 0.12 } }, 0.35, 0.09),
  // Steps, one above the other.
  [{ size: [0.86, 0.94, 0.8], seed: 663, turn: 2.2, flat: 0.8, chips: 4, ledges: 4, moss: 0.27, splits: 1 }],
  // Three that lean on each other.
  [{ size: [0.52, 0.72, 0.48], seed: 676, turn: 1, chips: 5, ledges: 0, x: -0.28, z: -0.3, moss: 0.26, splits: 1 }, { size: [0.46, 0.5, 0.42], seed: 689, turn: 4, flat: 0.9, chips: 5, ledges: 0, x: 0.42, z: -0.1, moss: 0.1, splits: 0 }, { size: [0.4, 0.38, 0.36], seed: 702, turn: 2.6, chips: 4, ledges: 0, x: -0.1, z: 0.42, moss: 0.3, splits: 1 }],
  // High walls of layers with a flat top.
  [{ size: [0.72, 0.9, 0.66], seed: 715, turn: 5.2, flat: 1, chips: 3, ledges: 1, moss: 0.2, splits: 1, layers: 6 }, small(-0.34, 0.6, 0.2, 466)],
  // A sharp wedge.
  [{ size: [0.84, 0.98, 0.5], seed: 728, turn: 5.6, flat: -0.4, chips: 8, ledges: 0, moss: 0.16, splits: 2, paint: { facet: 0.34 } }],
  // Worn round by the water, without an edge.
  [{ size: [0.78, 0.7, 0.72], seed: 741, turn: 3.3, flat: 0.1, chips: 0, ledges: 0, moss: 0.3, splits: 0, paint: { soft: 12, facet: 0.05, shine: 0.1, pits: 0.16 } }],
  // A large and a small one, side by side.
  [{ size: [0.6, 0.84, 0.58], seed: 754, turn: 2.9, chips: 6, ledges: 1, x: -0.22, z: -0.2, moss: 0.22, splits: 1 }, { size: [0.42, 0.44, 0.4], seed: 767, turn: 0.9, flat: 1, chips: 4, ledges: 0, x: 0.42, z: 0.24, moss: 0.27, splits: 0 }],
  // Very old and full of splits.
  [{ size: [0.86, 0.72, 0.82], seed: 780, turn: 4.4, flat: 0.6, chips: 9, ledges: 0, moss: 0.12, splits: 4 }, small(0.2, 0.86, 0.16, 453)],
  // Low, with moss on its broad back.
  [{ size: [0.9, 0.5, 0.84], seed: 793, turn: 1.4, flat: 0.8, chips: 5, ledges: 2, moss: 0.3, splits: 0 }],
];
/** The clumps that stand in the Mushroom Hollow, where the moss is blue. The same ones again. */
export { HOLLOW_CLUMPS } from '../../../rules/solid-rocks';
export const SHORE: readonly Rock[] = [
  { size: [0.25, 0.23, 0.22], seed: 427, turn: 1, chips: 4, ledges: 0, moss: 0.3 }, { size: [0.26, 0.2, 0.21], seed: 440, turn: 3, chips: 4, ledges: 0, moss: 0 },
  { size: [0.23, 0.22, 0.2], seed: 453, turn: 5, chips: 4, ledges: 0, moss: 0.34 }, { size: [0.25, 0.2, 0.22], seed: 466, turn: 2, chips: 4, ledges: 0, moss: 0.24 },
];

/** The picture has a square for each clump, first the forest's, then the Hollow's, and then the great boulders. Each shows this many tiles from its middle to its edge. */
export const ACROSS_SHEET = 4, DOWN_SHEET = 5, HALF = 1.06, MIDDLE_UP = 0.12;
/** Where the great boulders begin in it. */
export const GREATS_FROM = 8;
/** Where a corner of a clump is in the picture. right and up are those of the screen. */
export const onSheet = (square: number, at: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3) =>
  [((square % ACROSS_SHEET) + 0.5 + at.dot(right) / HALF / 2) / ACROSS_SHEET, 1 - (Math.floor(square / ACROSS_SHEET) + 0.5 - (at.dot(up) - MIDDLE_UP) / HALF / 2) / DOWN_SHEET] as const;

const spot = (r: number, g: number, b: number, a: number) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t as THREE.Texture; };
/** The pictures for a shader. Until they are here, rocks are plain gray and there are no stones along the shore. */
export function rockPictures() {
  const all = { uRocks: { value: spot(156, 145, 143, 255) }, uShore: { value: spot(0, 0, 0, 0) } };
  const fetch = (into: { value: THREE.Texture }, url: string) => new THREE.TextureLoader().load(url, t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = into === all.uShore; t.needsUpdate = true;
    into.value.dispose(); into.value = t;
  });
  fetch(all.uRocks, painted); fetch(all.uShore, shore);
  return all;
}
