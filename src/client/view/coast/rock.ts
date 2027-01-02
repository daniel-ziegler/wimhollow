// The shapes of the shore: rock faces in one piece, the violet columns of the Mushroom Hollow, boulders, a stack and an arch in the sea.
// They follow the approved pictures of the island's edge. Everything of one piece of coast becomes one shape.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { chance, noise } from '../../../rules/forest';
import { cut, reach, type Rock } from '../forest/rocks';
import type { Rim } from './line';

/** What a corner belongs to, for the paint: bare rock, rock with the ground's grass over its rim, a column, its top at the height of the ground, and what glows. */
export const KIND = { rock: 0, turf: 1, column: 2, lid: 3, glow: 4 } as const;
/** How high the sea lies at a place. */
type Level = (x: number, z: number) => number;
const clamp = (v: number) => Math.min(1, Math.max(0, v)), ss = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const RIGHT = { x: 0.743, z: -0.669 }, DOWN = { x: 0.669, z: 0.743 };

/** Gathers corners and triangles. */
export class Shapes {
  private readonly at: number[] = []; private readonly normal: number[] = []; private readonly look: number[] = []; private readonly index: number[] = [];
  /** Where it all meets the water: pairs of points, x and z after each other. */
  readonly wet: number[] = [];
  constructor(private readonly level: Level) {}
  get empty() { return this.index.length === 0; }
  /** look: its tone from 0 for dark to 1 for light, what it is, and how deep in a cleft it lies. */
  add(at: ArrayLike<number>, normal: ArrayLike<number>, look: ArrayLike<number>, index: ArrayLike<number>) { for (const _ of this.adding(at, normal, look, index)); }
  /** The same in small parts. A long rock face took up to 20 ms of one picture. */
  *adding(at: ArrayLike<number>, normal: ArrayLike<number>, look: ArrayLike<number>, index: ArrayLike<number>): Generator<void> {
    const from = this.at.length / 3, over: number[] = [];
    for (let i = 0; i < at.length; i++) { this.at.push(at[i]!); this.normal.push(normal[i]!); this.look.push(look[i]!); if (i % 6000 === 5999) yield; }
    for (let i = 0; i < at.length; i += 3) { over.push(at[i + 1]! - this.level(at[i]!, at[i + 2]!)); if (i % 1500 === 1497) yield; }
    for (let i = 0; i < index.length; i += 3) {
      if (i % 3000 === 2997) yield;
      const cross: number[] = [];
      for (let e = 0; e < 3; e++) {
        const a = index[i + e]!, b = index[i + (e + 1) % 3]!, ya = over[a]!, yb = over[b]!;
        if (ya > 0 !== yb > 0) { const t = ya / (ya - yb); cross.push(at[a * 3]! + (at[b * 3]! - at[a * 3]!) * t, at[a * 3 + 2]! + (at[b * 3 + 2]! - at[a * 3 + 2]!) * t); }
      }
      if (cross.length === 4) this.wet.push(...cross);
    }
    for (let i = 0; i < index.length; i++) this.index.push(index[i]! + from);
  }
  /** The same from a shape of Three.js, all in one look. */
  shape(g: THREE.BufferGeometry, tone: number, kind: number) {
    const at = g.getAttribute('position').array, normal = g.getAttribute('normal').array, look = new Float32Array(at.length);
    for (let i = 0; i < look.length; i += 3) { look[i] = tone; look[i + 1] = kind; }
    this.add(at, normal, look, g.index?.array ?? Array.from({ length: at.length / 3 }, (_, i) => i));
    g.dispose();
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(this.look, 3));
    g.setIndex(this.index); g.computeBoundingSphere();
    return g;
  }
}

/** Flat, broken-off faces with sharp ridges between them: how far out it is, and a number for the face. */
function chisel(x: number, y: number, seed: number): readonly [number, number] {
  const i = Math.floor(x), j = Math.floor(y);
  let best = 9, own = 0;
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    const dx = x - a - 0.1 - 0.8 * chance(a, b, seed + 1), dy = y - b - 0.1 - 0.8 * chance(a, b, seed + 2), f = chance(a, b, seed + 3) * 0.55 + (chance(a, b, seed + 4) - 0.5) * 1.1 * dx + (chance(a, b, seed + 5) - 0.5) * 0.9 * dy + 1.1 * (dx * dx + dy * dy);
    if (f < best) { best = f; own = chance(a, b, seed + 6); }
  }
  return [best, own];
}
/** Straight lines between heights that lie unevenly far apart. */
function uneven(s: number, apart: number, seed: number) {
  const i = Math.floor(s / apart), at = (k: number) => (k + 0.75 * chance(k, 1, seed)) * apart, k = s < at(i) ? i - 1 : i, a = at(k), b = at(k + 1);
  return chance(k, 2, seed) + (chance(k + 1, 2, seed) - chance(k, 2, seed)) * (s - a) / (b - a);
}
const TURF_ROWS = 5, DOWN_STEP = 0.125;
interface Face { readonly out: number; readonly lean: number; readonly seed: number; /** Whether nobody sees its front, only its rim. */ readonly behind?: boolean; /** How many tiles it comes out at most, where people walk right up to it. */ readonly most?: (rim: Rim) => number; /** For each column, how far it comes out, from 0 for back under the rim to 1. */ readonly full?: readonly number[] }
/** A rock face below a rim, with buttresses, clefts and ledges of very different sizes. Its first and last column only shape the ones beside them. */
export function* face(rims: readonly Rim[], level: Level, into: Shapes, { out, lean, seed, behind, most: atMost, full }: Face) {
  const steps = rims.map(({ x, z }) => (behind ? 4 : Math.ceil((0.5 - level(x, z)) / DOWN_STEP))), rows = TURF_ROWS + Math.max(...steps) + 1, at: number[] = [], shaped: number[] = atMost ? [] : at, look: number[] = [], index: number[] = [];
  for (let c = 0; c < rims.length; c++) {
    if (c % 4 === 3) yield;
    const { s, x, z, nx, nz } = rims[c]!, foot = level(x, z) - 0.5, tall = -foot, high = -0.06 + 0.13 * uneven(s, 1.9, seed + 1), big = out * uneven(s, 2.3, seed), deepest = clamp(tall / 2.4);
    const clefts: number[][] = [], most = full?.[c] ?? 1, limit = atMost?.(rims[c]!);
    for (let k = Math.floor(s / 2.7) - 1; k <= Math.floor(s / 2.7) + 1; k++) if (chance(k, 3, seed) < 0.8) clefts.push([(k + chance(k, 4, seed)) * 2.7, (chance(k, 5, seed) - 0.5) * 0.4, 0.05 + 0.09 * chance(k, 6, seed), 0.2 + 0.4 * chance(k, 7, seed)]);
    /** How far the rim is drawn back at the top. People walk up to where the land ends, so its grass goes on only a little further, and the rock swells out below. */
    let back = 0;
    const surface = (y: number): readonly [far: number, tone: number, cleft: number, full: number] => {
      const f = clamp((y - foot) / tall), [a, own] = chisel(s / 1.7, y / 2.1 + s * 0.13, seed + 10), [b, own2] = chisel(s / 0.62 + y * 0.2, y / 0.8, seed + 20);
      let far = 0.22 + (big + a * 0.55) * (0.35 + 0.65 * deepest) + b * 0.15 + lean * (1 - f) ** 1.3 * deepest, cleft = 0;
      const ledge = (up: number, wide: number, salt: number) => wide * ss(0.42, 0.62, noise(s * 0.8, 7, seed + salt)) * ss(up + 0.05, up - 0.03, y);
      far += (ledge(foot + tall * (0.38 + 0.5 * (noise(s * 0.55, 3, seed) - 0.5) + 0.12 * (own - 0.5)), 0.6, 31) + ledge(foot + tall * (0.72 + 0.4 * (noise(s * 0.7, 9, seed) - 0.5) + 0.14 * (own2 - 0.5)), 0.45, 32)) * deepest;
      for (const [middle, tilt, wide, deep] of clefts as [number, number, number, number][]) { const g = (s - middle - tilt * (y - foot) - 0.12 * Math.sin(y * 3 + middle)) / wide; if (Math.abs(g) < 3) { const k = Math.exp(-g * g) * (0.2 + 0.8 * ss(high, high - 0.8, y)); far -= deep * k; cleft = Math.max(cleft, k); } }
      // Close to what it may be at most, it comes out less and less. Its light still falls as on the full shape (`shaped`).
      const less = limit && far > 0 ? far / (1 + (far / limit) ** 3) ** (1 / 3) : far, drawn = back * ss(high - 1.7, high - 0.1, y), at = (out: number) => (Math.max(out, 0.12) - drawn) * most - 0.3 * (1 - most);
      return [at(less), own * 0.65 + own2 * 0.35, cleft, at(far)];
    };
    back = Math.max(0, surface(high)[0] - 0.16) * (limit ? 0.5 : 0.76) * most;
    const [rim] = surface(high), last = steps[c]!;
    for (let i = 0; i < rows; i++) {
      let y: number, far: number, tone = 0.5, cleft = 0, shape: number;
      if (i < TURF_ROWS) { const w = 1 - i / TURF_ROWS; far = rim - 0.05 - w * (rim + 0.4); shape = far; y = 0.012 + (high - 0.03) * (1 - w) ** 2; }
      else { y = high - Math.min(1, (i - TURF_ROWS) / last) * (behind ? 0.6 : high - foot); [far, tone, cleft, shape] = surface(y); }
      at.push(x + nx * far, y, z + nz * far); look.push(tone, KIND.turf, cleft);
      if (limit) shaped.push(x + nx * shape, y, z + nz * shape);
    }
  }
  yield;
  // It has to face out, whichever way the rim runs.
  const a = rims[0]!, b = rims[1]!, turned = (b.x - a.x) * a.nz - (b.z - a.z) * a.nx > 0;
  for (let c = 0; c < rims.length - 1; c++) for (let i = 0; i < rows - 1; i++) { const p = c * rows + i, q = p + rows; if (turned) index.push(p, p + 1, q, q, p + 1, q + 1); else index.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(shaped, 3)); yield; g.setIndex(index); g.computeVertexNormals();
  yield;
  const strip = (rows - 1) * 6;
  yield* into.adding(at, g.getAttribute('normal').array, look, index.slice(strip, index.length - strip)); g.dispose();
}

const CELL = 0.92, ROW = CELL * 0.866, REACH = 2;
/** The middle of one column. They stand in an uneven net over the whole land. */
const middleOf = (i: number, j: number) => [(i + (j & 1) * 0.5) * CELL + (chance(i, j, 881) - 0.5) * CELL * 0.52, j * ROW + (chance(i, j, 882) - 0.5) * CELL * 0.52] as const;
/** The columns in a square of the land, each cut off at a height that it shares with some of its neighbors. `mine` says how many of them stand here, from 0 to 1, and 0 where they belong to another piece of the coast, and `land` how far inside the edge it is. */
export function* columns(west: number, north: number, east: number, south: number, mine: (x: number, z: number) => number, land: (x: number, z: number) => number, level: Level, into: Shapes) {
  for (let j = Math.floor(north / ROW); j <= south / ROW; j++) {
    yield;
    for (let i = Math.floor(west / CELL) - 1; i <= east / CELL; i++) {
      const [cx, cz] = middleOf(i, j), d = -land(cx, cz);
      if (d < -2 || d > 3.6) continue;
      const many = mine(cx, cz);
      // Where few stand, those at the rim are left out, because the rock has its own.
      if (many <= 0 || (many < 1 && (d < 0.12 || chance(i, j, 886) > many * 1.15))) continue;
      const sea = level(cx, cz), wide = 0.6 + 2.1 * ss(0.3, 0.72, noise(cx * 0.28, cz * 0.3, 883)), t = clamp((d + 0.15) / wide), group = noise(cx * 0.75, cz * 0.8, 884), own = chance(i, j, 885), lid = d < 0.12;
      let y = lid ? 0.015 + 0.05 * own : Math.min(-0.22 - 0.4 * own, sea * t ** 0.85 * 1.02 - (group - 0.5) * 2.4 + (own - 0.5) * 0.5);
      // One that ends under water isn't seen, and only its foam would lie there.
      if (y < sea + 0.06 || (t >= 1 && own < 0.7)) continue;
      if (t >= 1) y = sea + 0.1 + own * 0.7;
      if (many < 1) y = Math.min(y, sea + 0.25 + own * 0.4 + (-0.5 - sea) * many * many);
      // The part of the ground that is nearer to it than to any other.
      let around: (readonly [number, number])[] = [[cx - 2, cz - 2], [cx + 2, cz - 2], [cx + 2, cz + 2], [cx - 2, cz + 2]];
      for (let b = -REACH; b <= REACH; b++) for (let a = -REACH; a <= REACH; a++) {
        if (!a && !b) continue;
        const [ox, oz] = middleOf(i + a, j + b), mx = (ox + cx) / 2, mz = (oz + cz) / 2, nx = ox - cx, nz = oz - cz, side = (p: readonly [number, number]) => (p[0] - mx) * nx + (p[1] - mz) * nz, kept: (readonly [number, number])[] = [];
        around.forEach((p, k) => { const e = around[(k + 1) % around.length]!, fp = side(p), fe = side(e); if (fp <= 0) kept.push(p); if (fp < 0 !== fe < 0) { const w = fp / (fp - fe); kept.push([p[0] + (e[0] - p[0]) * w, p[1] + (e[1] - p[1]) * w]); } });
        around = kept;
      }
      const at: number[] = [], normal: number[] = [], look: number[] = [], index: number[] = [], kind = lid ? KIND.lid : KIND.column, base = 0.2 + 0.6 * own;
      const corner = (k: number, share: number) => { const p = around[k % around.length]!; return [cx + (p[0] - cx) * share, cz + (p[1] - cz) * share] as const; };
      const band = (share: number, inner: number, low: number, up: number, tone: number, cleft = 0) => {
        for (let k = 0; k < around.length; k++) {
          const a = corner(k, share), b = corner(k + 1, share), c = corner(k, inner), e = corner(k + 1, inner), ux = b[0] - a[0], uz = b[1] - a[1], long = Math.hypot(ux, uz);
          if (long < 0.02) continue;
          let nx = uz / long, nz = -ux / long; if (nx * (a[0] - cx) + nz * (a[1] - cz) < 0) { nx = -nx; nz = -nz; }
          if (nx * DOWN.x + nz * DOWN.z < (lid ? -0.9 : -0.3)) continue; // the camera never sees it
          const slope = share > inner ? 0.75 : 0, flat = Math.sqrt(1 - slope * slope), n = at.length / 3;
          at.push(a[0], low, a[1], b[0], low, b[1], c[0], up, c[1], e[0], up, e[1]);
          for (let q = 0; q < 4; q++) { normal.push(nx * flat, slope, nz * flat); look.push(tone, kind, cleft); }
          // Turned so that its front looks out.
          if (ux * nz - uz * nx < 0) index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); else index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
        }
      };
      // It breaks across every now and then.
      let low = sea - 0.4, share = 0.965, k = 0;
      const upTo = y - 0.07;
      while (low < upTo) {
        let up = Math.min(upTo, low + 0.7 + chance(i, j, 890 + k)); if (upTo - up < 0.3) up = upTo;
        share = lid ? 0.999 : 0.955 + 0.025 * chance(i, j, 900 + k); // no gap shows between those right at the rim
        band(share, share, low, up, base + 0.16 * (chance(i, j, 910 + k) - 0.5));
        if (up < upTo) { band(share, share - 0.035, up, up + 0.035, base * 0.4, 0.6); up += 0.035; }
        low = up; k++;
      }
      band(share, share - 0.13, upTo, y, base + 0.2);
      const n = at.length / 3; at.push(cx, y + 0.01, cz); normal.push(0, 1, 0); look.push(base + 0.16, kind, 0);
      for (let q = 0; q < around.length; q++) { const p = corner(q, share - 0.13); at.push(p[0], y, p[1]); normal.push(0, 1, 0); look.push(base + 0.16, kind, 0); }
      const turn = (around[1]![0] - around[0]![0]) * (cz - around[0]![1]) - (around[1]![1] - around[0]![1]) * (cx - around[0]![0]) > 0;
      for (let q = 0; q < around.length; q++) { const p = n + 1 + q, e = n + 1 + (q + 1) % around.length; if (turn) index.push(n, e, p); else index.push(n, p, e); }
      into.add(at, normal, look, index);
      if (!lid && y > sea + 0.6 && chance(i, j, 920) < 0.05) for (const [a, b, size] of [[0, 0, 0.19], [0.2, 0.05, 0.11], [-0.16, 0.12, 0.09]] as const) {
        const x = cx + a, z = cz + b, up = y + size * 1.5;
        into.shape(new THREE.CylinderGeometry(size * 0.17, size * 0.22, size * 1.6, 7, 1, true).translate(x, y + size * 0.75, z), 0.95, KIND.glow);
        into.shape(new THREE.SphereGeometry(size, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 0.8, 1).translate(x, up, z), 0.4, KIND.glow);
      }
    }
  }
}

/** Balls with every point once, by their detail. */
const balls = new Map<number, THREE.BufferGeometry>();
function ball(detail: number) {
  let made = balls.get(detail);
  if (!made) { const g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); balls.set(detail, made = mergeVertices(g, 1e-5)); g.dispose(); }
  return made;
}
/** One rock, turned and set down. Its lowest part goes on under the water. A large one takes longer than a picture may, so it is made a few points at a time. */
function* stone(rock: Rock, x: number, y: number, z: number, lean = 0, detail = 9, deep = 0.35): Generator<void, THREE.BufferGeometry> {
  const planes = cut(rock), sharp = 34 / ((rock.size[0] + rock.size[2]) / 2), g = ball(detail).clone(), at = g.getAttribute('position'), way = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) { if (i % 64 === 0) yield; way.fromBufferAttribute(at, i).normalize(); const t = reach(planes, way, sharp); at.setXYZ(i, way.x * t, Math.max(-deep * rock.size[1], way.y * t), way.z * t); }
  yield;
  // Leaning to one side, as the screen shows it.
  if (lean) g.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(DOWN.x, 0, DOWN.z), lean));
  g.translate(x, y, z);
  const joined = mergeVertices(g, 1e-3); g.dispose(); joined.computeVertexNormals();
  return joined;
}
/** Boulders in the water, one large with smaller ones that broke off. */
export function* boulder(x: number, z: number, wide: number, seed: number, level: Level, into: Shapes) {
  const rock: Rock = { size: [wide * (0.95 + 0.3 * chance(seed, 1, 931)), wide * (0.8 + 0.35 * chance(seed, 2, 931)), wide * (0.8 + 0.2 * chance(seed, 3, 931))], seed: seed % 9000 + 11, turn: chance(seed, 4, 931) * 6, chips: 6, ledges: wide > 0.7 ? 1 : 0 };
  into.shape(yield* stone(rock, x, level(x, z), z, 0, wide > 0.6 ? 9 : 6), 0.35 + 0.35 * chance(seed, 5, 931), KIND.rock);
}
/** One rock of a given size, half as wide and deep as that, which stands on the ground. */
export function* block({ x, z, turn, size, seed }: { x: number; z: number; turn: number; size: readonly [number, number, number]; seed: number }, into: Shapes) {
  into.shape(yield* stone({ size, seed: seed % 9000 + 11, turn, chips: 7, ledges: size[1] > 0.9 ? 2 : 0, flat: 0.45 }, x, -0.04, z, 0, size[1] > 0.7 ? 12 : 7, 0.2), 0.35 + 0.3 * chance(seed, 5, 937), KIND.rock);
}
/** A long broken rock that comes out of the ground along a rim: half as long as `long`, and only as deep as what stops people there. */
export function* outcrop({ x, z, nx, nz }: Rim, long: number, seed: number, into: Shapes) {
  const deep = Math.min(0.62, 0.26 + long * 0.42), rock: Rock = { size: [long, (0.32 + 0.44 * Math.min(1, long)) * (0.75 + 0.6 * chance(seed, 2, 934)), deep], seed: seed % 9000 + 11, turn: Math.atan2(-nx, -nz) + (chance(seed, 4, 934) - 0.5) * 0.3, chips: 7, ledges: long > 0.6 ? 2 : 0, flat: 0.7 };
  into.shape(yield* stone(rock, x, -0.04, z, 0, long > 0.6 ? 10 : 6), 0.3 + 0.4 * chance(seed, 5, 934), KIND.rock);
}
/** What is left of the island out in the water, with the same grass on top. */
export function* stack(x: number, z: number, seed: number, level: Level, into: Shapes) {
  const N = 104, wide = 1.75, deep = 1.35, ring = (i: number) => { const a = -i / N * Math.PI * 2 - Math.PI / 2, k = 1 + 0.12 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 + seed * 2); const u = Math.cos(a) * wide * k, v = Math.sin(a) * deep * k; return [x + RIGHT.x * u + DOWN.x * v, z + RIGHT.z * u + DOWN.z * v] as const; };
  // It begins and ends at its back, which nobody sees.
  const rims: Rim[] = Array.from({ length: N + 3 }, (_, i) => { const [a, b] = ring(i - 1), [c, d] = ring(i - 2), [e, f] = ring(i), long = Math.hypot(e - c, f - d); let nx = (f - d) / long, nz = -(e - c) / long; if (nx * (a - x) + nz * (b - z) < 0) { nx = -nx; nz = -nz; } return { s: seed * 40 + i * 0.1, x: a, z: b, nx, nz }; });
  yield* face(rims, level, into, { out: 0.55, lean: 0.9, seed });
  const top = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), at = top.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const u = at.getX(i) * wide * 0.99, v = at.getZ(i) * deep * 0.99; at.setXYZ(i, x + RIGHT.x * u + DOWN.x * v, 0.01, z + RIGHT.z * u + DOWN.z * v); }
  top.computeVertexNormals(); into.shape(top, 0.5, KIND.turf);
}
/** Two legs and what is left of the roof between them. The numbers are those of the approved picture. */
export function* arch(x: number, z: number, level: Level, into: Shapes) {
  const blocks: readonly (readonly [u: number, up: number, v: number, size: readonly [number, number, number], seed: number, lean: number])[] = [
    [-2.4, -0.7, 0.2, [1.35, 4.3, 1.15], 41, 0.1], [-1.8, 1.6, 0.1, [1.25, 2.7, 1], 48, 0.34], [2.4, -0.7, -0.1, [1.1, 4, 1.05], 43, -0.12], [1.7, 1.5, -0.1, [1.1, 2.4, 0.95], 52, -0.42],
    [0, 2.75, 0, [2.75, 1.65, 1.05], 45, 0.04], [-3.6, -0.4, 0.8, [0.85, 1.5, 0.8], 46, 0], [3.3, -0.4, 0.4, [0.7, 1.2, 0.7], 47, 0]];
  for (const [u, up, v, size, seed, lean] of blocks) {
    yield;
    const a = x + RIGHT.x * u + DOWN.x * v, b = z + RIGHT.z * u + DOWN.z * v;
    into.shape(yield* stone({ size, seed, turn: 0.733, chips: 5, ledges: 0, flat: 0.3 }, a, level(x, z) + up, b, lean, 16, up > 1 ? 1 : 0.2), 0.5, KIND.rock);
  }
}
