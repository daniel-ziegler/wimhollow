// The earth that the roots of the giant trunks push up, as soil.ts has it for the oaks. The trunks are painted pictures that know how near every point is, so their roots really dive into it.
import * as THREE from 'three';
import { GRANDS } from '../../../rules/areas-map';
import { bigKey, rootsOf } from '../../../rules/big-trunks';
import { seeded, type Scenery, type WorldMap } from '../../../rules/map';

const { smoothstep: smooth } = THREE.MathUtils;
/** Which shape each trunk was painted from, how large and how far turned (`giants` in scripts/areas/paint/areas.ts). */
const PAINTED: Readonly<Record<string, readonly [size: number, look: number, turn: number]>> = { trunk1: [5, 0, 0.2], trunk2: [5.4, 5, 0.4], trunk3: [5.2, 3, 0.5], trunk4: [5, 8, 1.1] };
const SIDES = 176, RINGS = 16, IN = 1.7; // tiles from the middle where it begins, well inside the trunk

/** How far the foot of a trunk reaches each way, in tiles: `bigWide` in scripts/areas/paint/kit.ts at the ground. */
function footOf([size, look, turn]: readonly [number, number, number]) {
  const q = seeded(500 + look * 31), n = 6 + (look % 3), start = q() * 6;
  const roots = Array.from({ length: n }, (_, i) => [start + ((i + (q() - 0.5) * 0.5) / n) * 6.28319, 0.55 + 0.55 * q(), 0.15 + 0.07 * q()] as const);
  return (way: number) => {
    const a = way + turn;
    const root = Math.max(0, ...roots.map(([b, long, w]) => long * Math.exp(-((Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) / w) ** 1.7))));
    return (0.54 + 0.02 * Math.cos(a * 9 + look) + 0.011 * Math.cos(a * 16) + 0.02 * Math.cos(a * 4 + look * 2) + root) * size;
  };
}

interface Heap { readonly shape: THREE.BufferGeometry; readonly rim: Float32Array; readonly high: Float32Array; readonly most: number; readonly covers: readonly (readonly [x: number, z: number, r: number])[] }
function grow(key: string): Heap {
  const own = PAINTED[key]!, foot = footOf(own), s = own[1] * 1.7, way = (j: number) => (j / SIDES) * Math.PI * 2;
  const feet = Array.from({ length: SIDES }, (_, j) => foot(way(j))), edge = Array.from({ length: SIDES * 2 }, (_, j) => { const a = way(j / 2), r = foot(a); return [Math.cos(a) * r, Math.sin(a) * r] as const; });
  // Rounder than the roots, so that it isn't a star, and uneven. It goes a little past every root's tip, which ends under it.
  const rim = Float32Array.from(feet, (r, j) => {
    let sum = 0, all = 0;
    feet.forEach((w, i) => { const n = Math.exp(9 * (Math.cos(way(j - i)) - 1)); sum += w * n; all += n; });
    let tip = 0; for (let i = -7; i <= 7; i++) tip = Math.max(tip, feet[(j + i + SIDES) % SIDES]! + 0.75 - 0.012 * i * i);
    const a = way(j); return Math.max(r + 0.7, tip, sum / all + 1.5 + 0.22 * Math.sin(a * 5 + s) + 0.16 * Math.sin(a * 8 + s * 2) + 0.1 * Math.sin(a * 17 + s));
  });
  /** How high it is and how close to the bark, for a share of the way out to its rim. */
  const at = (j: number, t: number) => {
    const a = way(j), r = IN + (rim[j]! - IN) * t, x = Math.cos(a) * r, z = Math.sin(a) * r;
    let off = 0; if (r > feet[j]!) { off = 99; for (const [ex, ez] of edge) off = Math.min(off, (ex - x) ** 2 + (ez - z) ** 2); off = Math.sqrt(off); }
    const down = 1 - smooth(t, 0.5, 1), lumps = 0.05 * Math.sin(x * 3.1 + s) * Math.sin(z * 2.7 + 1 + s) + 0.035 * Math.sin(x * 6.3 + z * 2 + s) * Math.sin(z * 5.9 - x * 2 + 2) + 0.015 * Math.sin(x * 13 + z * 4) * Math.sin(z * 12 - x * 5 + s);
    const high = -0.02 + down * (0.09 + 0.16 * (1 - smooth(r, 2.2, 5.6)) + 0.13 * Math.exp(-((off / 0.55) ** 2)) + lumps);
    return { x, z, high, near: (0.96 + 0.04 * Math.exp(-((off / 0.4) ** 2))) * (1 - 0.95 * smooth(t, 0.66, 1)) };
  };
  const points: number[] = [], soil: number[] = [], index: number[] = [], high = new Float32Array((RINGS + 1) * SIDES);
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SIDES; j++) { const p = at(j, i / RINGS); points.push(p.x, p.high, p.z); soil.push(p.near, 1); high[i * SIDES + j] = p.high; }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES; index.push(a, b, c, c, b, d); }
  // Its middle, which shows when the trunk opens around someone.
  { const middle = points.length / 3; points.push(0, high[0]!, 0); soil.push(at(0, 0).near, 1); for (let j = 0; j < SIDES; j++) index.push(middle, (j + 1) % SIDES, j); }
  // Rows of grass that come up its slope, as in growSoil.
  ([[0.77, 0.24], [0.84, 0.3], [0.91, 0.34], [0.97, 0.34]] as const).forEach(([share, tall], row) => {
    const first = points.length / 3; let long = row * 23.7 + s * 3, before: readonly [number, number] | null = null;
    for (let j = 0; j <= SIDES; j++) {
      const a = way(j), { x, z, high: y } = at(j % SIDES, Math.min(1, share + 0.035 * Math.sin(a * 23 + row * 2)));
      if (before) long += Math.hypot(x - before[0], z - before[1]);
      before = [x, z]; points.push(x, y - 0.02, z, x * 1.004, y + tall, z * 1.004); soil.push(2 + row * 2, long, 3 + row * 2, long);
      if (j) { const b = first + j * 2; index.push(b - 2, b - 1, b, b, b - 1, b + 1); }
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); shape.setAttribute('aSoil', new THREE.Float32BufferAttribute(soil, 2)); shape.setIndex(index); shape.computeVertexNormals();
  // Only its own grass grows on it, up to where it runs out.
  const covers: [number, number, number][] = [[0, 0, Math.min(...rim) * 0.8]], most = Math.max(...rim);
  for (let z = -most; z < most; z += 0.8) for (let x = -most; x < most; x += 0.8) { const r = Math.hypot(x, z), j = (Math.round((Math.atan2(z, x) / Math.PI / 2) * SIDES) + SIDES) % SIDES; if (r > covers[0]![2] - 0.4 && r < rim[j]! * 0.84 - 0.3) covers.push([x, z, 0.62]); }
  return { shape, rim, high, most, covers };
}
const grown = new Map<string, Heap>();
const heapOf = (key: string) => { let heap = grown.get(key); if (!heap) grown.set(key, heap = grow(key)); return heap; };
const keyOf = (s: Scenery) => (s.kind === 'grand' && GRANDS[s.look!]!.key in PAINTED ? GRANDS[s.look!]!.key : null);
/** Where no other plants grow around a giant trunk, at size 1. */
export const heapCovers = (key: string) => (key in PAINTED ? heapOf(key).covers : null);

const CELL = 16, trunks = new WeakMap<WorldMap, Map<number, Scenery[]>>();
/** How high the earth around a giant trunk is at a spot, or 0. Only for looks. */
export function heapHigh(map: WorldMap, x: number, z: number): number {
  if (!map.wild?.area) return 0;
  let known = trunks.get(map);
  if (!known) {
    trunks.set(map, known = new Map());
    for (const s of map.scenery) if (keyOf(s)) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const cell = (Math.floor(s.z / CELL) + b) * 4096 + Math.floor(s.x / CELL) + a, here = known.get(cell); if (here) here.push(s); else known.set(cell, [s]); }
  }
  let most = 0;
  for (const s of known.get(Math.floor(z / CELL) * 4096 + Math.floor(x / CELL)) ?? []) {
    const dx = (x - s.x) / s.size, dz = (z - s.z) / s.size, r = Math.hypot(dx, dz), { rim, high, most: far } = heapOf(keyOf(s)!);
    if (r >= far) continue;
    const a = ((Math.atan2(dz, dx) / Math.PI / 2 + 1) % 1) * SIDES, j = Math.floor(a) % SIDES, k = (j + 1) % SIDES, u = a - Math.floor(a), wide = rim[j]! + (rim[k]! - rim[j]!) * u;
    if (r >= wide) continue;
    const t = Math.max(0, (r - IN) / (wide - IN)) * RINGS, i = Math.min(RINGS - 1, Math.floor(t)), v = t - i, on = (ring: number) => high[ring * SIDES + j]! * (1 - u) + high[ring * SIDES + k]! * u;
    most = Math.max(most, (on(i) * (1 - v) + on(i + 1) * v) * s.size);
  }
  return most;
}

const STEP_UP = 2.2; // nobody stands higher on a root than this, also where one stops nobody
const roots = new Map<string, ReturnType<typeof rootsOf>>(), bigs = new WeakMap<WorldMap, Map<number, Scenery[]>>();
/** How high the root of a giant trunk or stump is at a spot, or 0 beside them. Only for looks. */
export function bigRootHigh(map: WorldMap, x: number, z: number): number {
  if (!map.wild?.area) return 0;
  let known = bigs.get(map);
  if (!known) {
    bigs.set(map, known = new Map());
    for (const s of map.scenery) if (bigKey(s)) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const cell = (Math.floor(s.z / CELL) + b) * 4096 + Math.floor(s.x / CELL) + a, here = known.get(cell); if (here) here.push(s); else known.set(cell, [s]); }
  }
  let most = 0;
  for (const s of known.get(Math.floor(z / CELL) * 4096 + Math.floor(x / CELL)) ?? []) {
    const dx = (x - s.x) / s.size, dz = (z - s.z) / s.size, r = Math.hypot(dx, dz);
    if (r > 9.5) continue;
    const key = bigKey(s)!, own = roots.get(key) ?? rootsOf(key), a = Math.atan2(dz, dx);
    roots.set(key, own);
    let long = 0;
    for (const [way, l, w] of own.roots) long = Math.max(long, l * Math.exp(-((Math.abs(Math.atan2(Math.sin(a - way), Math.cos(a - way))) / w) ** 1.7)));
    if (own.reach(long, 0) <= r) continue;
    let low = 0, high = STEP_UP;
    for (let i = 0; i < 7; i++) { const y = (low + high) / 2; if (own.reach(long, y) > r) low = y; else high = y; }
    most = Math.max(most, low * s.size);
  }
  return most;
}

const PLACE = new THREE.Matrix4();
export class Heaps {
  readonly group = new THREE.Group();
  private readonly kinds: { all: Scenery[]; mesh: THREE.InstancedMesh }[] = [];
  private at = { x: 1e9, z: 1e9, wide: 0, tall: 0 };
  constructor(scenery: readonly Scenery[], paint: THREE.Material) {
    for (const key of Object.keys(PAINTED)) {
      const all = scenery.filter(s => keyOf(s) === key);
      if (!all.length) continue;
      const mesh = new THREE.InstancedMesh(heapOf(key).shape, paint, Math.min(24, all.length));
      mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = -2; this.kinds.push({ all, mesh }); this.group.add(mesh);
    }
  }
  /** Those in the picture. */
  frame(x: number, z: number, wide: number, tall: number) {
    const { at } = this;
    if (Math.abs(at.x - x) + Math.abs(at.z - z) < 1 && at.wide === wide && at.tall === tall) return;
    this.at = { x, z, wide, tall };
    const far = Math.hypot(wide, tall / 0.6) / 2 + 11;
    for (const { all, mesh } of this.kinds) {
      mesh.count = 0;
      for (const s of all) if (mesh.count < mesh.instanceMatrix.count && Math.hypot(s.x - x, s.z - z) < far) mesh.setMatrixAt(mesh.count++, PLACE.makeScale(s.size, s.size, s.size).setPosition(s.x, 0, s.z));
      mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() { for (const { mesh } of this.kinds) mesh.dispose(); }
}
