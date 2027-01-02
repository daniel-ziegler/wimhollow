// What the Pandragon is made of: the head of a red panda cub, a long body that bends, small wings that turn from fur to a dragon's skin, and what it makes of the fruit and the ground around it.
import * as THREE from 'three';
import { bare, fine, join, part, put } from '../shapes';
import { even, eye, MARK, onEgg, softBrow, type Egg } from '../face';
import { blob, over, stroke, tube, type P } from './boss-figure';

type Shape = THREE.BufferGeometry;
const TAU = Math.PI * 2, lerp = THREE.MathUtils.lerp, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const FUR = 0xd96a3c, FUR_DARK = 0xb94c2d, FUR_PALE = 0xe9874f, SOCK = 0x5c3636, SOCK_PALE = 0x744646, CREAM = 0xfff1dc, PAD = 0xf2a0a0, BAND = 0xf6c794;
export const LEAF = 0x5fae45, LEAF_PALE = 0x8fd057, ROSE = 0xf07fa8, ROSE_PALE = 0xffb9cf, YOLK = 0xffd25e;
const SCALE = 0xa8432c, SKIN = 0xf6b76c, BONE = 0xdc8a4b;
const line = (s: Shape) => fine(s, 0.8);

/** A sheet with two sides. `at` says where each spot of it is, both from 0 to 1. */
function cloth(at: (u: number, v: number) => THREE.Vector3, color: number, rows: number, cols: number, thick: number) {
  const spots: THREE.Vector3[] = [], index: number[] = [], out: number[] = [], n = (rows + 1) * (cols + 1);
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) spots.push(at(j / cols, i / rows));
  const get = (i: number, j: number) => spots[Math.max(0, Math.min(rows, i)) * (cols + 1) + Math.max(0, Math.min(cols, j))]!;
  const ways: THREE.Vector3[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) ways.push(get(i, j + 1).clone().sub(get(i, j - 1)).cross(get(i + 1, j).clone().sub(get(i - 1, j))).normalize());
  for (const s of [1, -1]) spots.forEach((p, k) => { const w = ways[k]!; out.push(p.x - w.x * thick * s / 2, p.y - w.y * thick * s / 2, p.z - w.z * thick * s / 2); });
  const id = (i: number, j: number) => i * (cols + 1) + j, quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, b, d, c);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { quad(id(i, j + 1), id(i, j), id(i + 1, j + 1), id(i + 1, j)); quad(n + id(i, j), n + id(i, j + 1), n + id(i + 1, j), n + id(i + 1, j + 1)); }
  for (let j = 0; j < cols; j++) { quad(id(rows, j), n + id(rows, j), id(rows, j + 1), n + id(rows, j + 1)); quad(n + id(0, j), id(0, j), n + id(0, j + 1), id(0, j + 1)); }
  for (let i = 0; i < rows; i++) { quad(id(i, 0), n + id(i, 0), id(i + 1, 0), n + id(i + 1, 0)); quad(n + id(i, cols), id(i, cols), n + id(i + 1, cols), id(i + 1, cols)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.setIndex(index);
  return line(part(g, color));
}
interface Leafy { bend?: number; cup?: number; tip?: number; thick?: number; rows?: number; cols?: number }
/** A leaf, a petal or a lock of fur, from `at` along `way`, its upper side towards `face`. */
export function sheet(at: P, way: P, face: P, long: number, wide: number, color: number, { bend = 0.25, cup = 0.18, tip = 1.4, thick = 0.05, rows = 7, cols = 4 }: Leafy = {}) {
  const w = V(...way).normalize(), s = V(...face).cross(w).normalize(), f = w.clone().cross(s).normalize();
  return cloth((u, v) => { const x = (u - 0.5) * 2, half = wide * Math.sin(Math.PI * Math.min(1, v ** (1 / tip) * 0.97 + 0.03)) ** 0.75; return V(...at).addScaledVector(w, v * long).addScaledVector(s, x * half).addScaledVector(f, -bend * long * v * v + cup * wide * x * x); }, color, rows, cols, thick);
}
/** Colors a shape anew by how far along `way` from `at` each spot of it is, `long` being 1. */
function shade(g: Shape, at: P, way: P, long: number, stops: readonly (readonly [number, number])[]): Shape {
  const p = g.getAttribute('position'), c = g.getAttribute('color'), w = V(...way).normalize(), q = new THREE.Vector3(), tones = stops.map(([t, k]) => [t, new THREE.Color(k)] as const), mix = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, q.fromBufferAttribute(p, i).sub(V(...at)).dot(w) / long)), k = Math.max(1, tones.findIndex(s => s[0] >= t)), a = tones[k - 1]!, b = tones[k]!;
    mix.copy(a[1]).lerp(b[1], Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))); c.setXYZ(i, mix.r, mix.g, mix.b);
  }
  return g;
}
/** A thick lock or spike that swells above its foot and bends back at its tip. `deep` is how far it reaches along the line of its row, `wide` across. */
function spike(at: P, way: P, back: P, long: number, wide: number, deep: number, stops: readonly (readonly [number, number])[], bend = 0.32): Shape {
  const w = V(...way).normalize(), b = V(...back).addScaledVector(w, -V(...back).dot(w)).normalize(), s = w.clone().cross(b), ROWS = 7, SIDES = 8, at3 = V(...at), spots: number[] = [], index: number[] = [];
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS, r = (1 - t) ** 0.72 * (1 + 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.5))) * (1 + 0.5 * Math.max(0, 1 - t * 5) ** 2) + 0.015, m = at3.clone().addScaledVector(w, t * long).addScaledVector(b, bend * long * t * t);
    for (let j = 0; j < SIDES; j++) { const a = j / SIDES * TAU; spots.push(...m.clone().addScaledVector(s, Math.sin(a) * r * wide).addScaledVector(b, Math.cos(a) * r * deep).toArray()); }
  }
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, c = i * SIDES + (j + 1) % SIDES; index.push(a, a + SIDES, c, c, a + SIDES, c + SIDES); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); g.setIndex(index);
  return shade(line(part(g, FUR)), at, way, long, stops);
}
/** A few small locks side by side, pointed like scales, that stand off its fur. `along` is where they point, `out` away from the body. */
function tuft(at: P, along: P, out: P, size: number, root: number, end: number, n = 3): Shape[] {
  const w = V(...along).normalize(), o = V(...out).normalize(), s = o.clone().cross(w);
  return Array.from({ length: n }, (_, i) => {
    const q = n < 2 ? 0 : i / (n - 1) * 2 - 1, far = size * (1 - 0.28 * Math.abs(q)), foot = V(...at).addScaledVector(s, q * size * 0.42).addScaledVector(w, -Math.abs(q) * size * 0.12).toArray() as P, way = w.clone().addScaledVector(s, q * 0.5).addScaledVector(o, 0.34).toArray() as P;
    return shade(sheet(foot, way, o.toArray() as P, far, size * 0.34, root, { bend: 0.22, cup: 0.18, tip: 0.85, rows: 5, cols: 2, thick: 0.06 }), foot, way, far, [[0, root], [0.35, root], [1, end]]);
  });
}
/** Turns +y to `way` and moves it. */
const aim = (g: Shape, at: P, way: P) => { g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...way).normalize())); return g.translate(...at); };
export function flower(at: P, face: P, r: number, color: number, two?: number, n = 6): Shape[] {
  const f = V(...face).normalize(), s = (Math.abs(f.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(f).normalize(), t = f.clone().cross(s), out: Shape[] = [];
  const ring = (k: number, c: number, up: number, off: number) => { for (let i = 0; i < n; i++) { const g = (i + off) / n * TAU, d = s.clone().multiplyScalar(Math.cos(g)).addScaledVector(t, Math.sin(g)); out.push(sheet(at, d.clone().addScaledVector(f, up).toArray(), f.clone().addScaledVector(d, -0.3).toArray(), r * k, r * k * 0.44, c, { bend: 0.12, cup: 0.3, tip: 0.75, thick: r * 0.06, rows: 6 })); } };
  ring(1, color, 0.25, 0); if (two) ring(0.66, two, 0.6, 0.5);
  out.push(blob(V(...at).addScaledVector(f, r * 0.14).toArray(), [r * 0.24, r * 0.24, r * 0.24], YOLK));
  return out;
}

// ---- Its head, around 0, looking along +z ----
const EGG: Egg = { at: [0, 0, 0], size: [1.62, 1.3, 1.24] }, EYE = [0.72, -0.12] as const;
/** One cheek around its own middle, with its tufts and the mark that runs down from the eye, so that it can puff up. */
export const CHEEK_AT = [0.86, -0.56, 0.5] as const;
export const cheekShapes = (s: number): Shape[] => [
  even(blob([s * 0.86, -0.56, 0.5], [0.76, 0.54, 0.65], CREAM), 0.65),
  ...([[-0.12, 0.22, 0.6], [-0.42, 0, 0.72], [-0.72, -0.35, 0.58]] as const).map(([y, w, l]) => sheet([s * 1.35, y - 0.06, 0.3], [s, w - 0.12, -0.12], [0, 0.15, 1], l, 0.27, CREAM, { bend: 0.12, tip: 1 })),
  bare(even(tube([[s * 0.84, -0.34, 1.07], [s * 1.02, -0.56, 1.1], [s * 1.1, -0.8, 0.98]], t => 0.15 * Math.sin(Math.PI * (0.25 + 0.6 * t)), FUR_DARK, 10, 8), 0.85)),
].map(g => put(g, [-s * CHEEK_AT[0], -CHEEK_AT[1], -CHEEK_AT[2]]));
/** The head without its eyes and mouth. leaves: the mane, which small pandas don't have. The big one's cheeks (`cheekShapes`) and muzzle (`muzzle`) move, so those are apart. */
/** The big one's head, and apart from it its leaves and its mohawk, which come along a little late. */
export const headParts = (): [Shape[], Shape[]] => { const mane: Shape[] = []; return [headShapes(true, mane), mane]; };
export function headShapes(leaves = true, mane?: Shape[]): Shape[] {
  const S: Shape[] = [even(blob([0, 0, 0], EGG.size as P, FUR), 0.6)];
  for (const s of [-1, 1]) {
    if (!leaves) S.push(...cheekShapes(s).map(g => put(g, [s * CHEEK_AT[0], CHEEK_AT[1], CHEEK_AT[2]])));
    S.push(...onEgg(EGG, s * 0.62, 0.52, -0.015, [bare(even(blob([0, 0, 0], [0.24, 0.17, 0.05], 0xffcb96, [0, 0, s * -0.3]), 0.85))]));
  }
  if (!leaves) S.push(even(blob([0, -0.52, 1.02], [0.5, 0.36, 0.38], CREAM), 0.7), even(blob([0, -0.36, 1.36], [0.135, 0.09, 0.08], SOCK), 0.5));
  if (leaves) {
    const M = mane ?? S;
    for (const [n, r, z, l, c, off] of [[14, 1, -0.5, 0.95, LEAF, 0], [13, 0.94, -0.74, 1.2, LEAF_PALE, 0.5]] as const) for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU; if (Math.cos(a) > 0.93) continue; M.push(sheet([Math.sin(a) * r * 1.15, Math.cos(a) * r - 0.1, z], [Math.sin(a), Math.cos(a), -0.45], [0, 0, 1], l, 0.3, c, { bend: 0.1 })); }
    // A mohawk of soft locks, pointed like scales, from its forehead over the top to its neck. Towards the back it gets greener, where the spikes take over.
    const ROWS = 9;
    for (let i = 0; i < ROWS; i++) {
      const tone = (q: number, from: number, to: number) => new THREE.Color(from).lerp(new THREE.Color(to), over(q, 0.45, 0.95)).getHex();
      // One lock in the middle, and between two of those one on each side.
      for (const [x, lean, share, later] of [[0, 0, 1, 0], [-0.19, -0.42, 0.78, 0.5], [0.19, 0.42, 0.78, 0.5]] as const) {
        const q = (i + later) / (ROWS - 1); if (q > 1) continue;
        const a = lerp(0.52, -1.3, q), c = Math.cos(a), d = Math.sin(a), l = (0.6 + 0.5 * Math.sin(Math.PI * (0.1 + 0.7 * q))) * share, foot: P = [x, c * 1.24 - Math.abs(x) * 0.12, d * 1.17], up: P = [lean, c + 0.25, d * 0.75 - 0.45];
        const stops = [[0, FUR], [0.3, tone(q, FUR_DARK, 0xa8642c)], [0.62, tone(q, FUR_PALE, LEAF)], [1, tone(q, 0xffc685, LEAF_PALE)]] as const;
        M.push(even(shade(sheet(foot, up, [0, 0.45, 1], l, 0.27 * (0.6 + share * 0.4), FUR, { bend: 0.34, cup: 0.22, tip: 1.05, rows: 6, cols: 4, thick: 0.09 }), foot, up, l, stops), 0.55));
      }
    }
  }
  return S;
}
/** Narrower towards its top, as a red panda's ear is, and still round there. */
const pointed = (g: Shape): Shape => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setXYZ(i, p.getX(i) * (1 - 0.34 * Math.min(1, y) ** 1.3), y * 1.07, p.getZ(i)); } return g; };
/** One big fluffy ear, from its root at 0. */
export const EAR_AT = [1.05, 0.62, -0.1] as const;
export const earShapes = (s: number): Shape[] => [line(pointed(blob([0, 0.1, 0], [0.84, 0.86, 0.26], CREAM))), line(pointed(blob([0, 0.08, -0.13], [0.82, 0.84, 0.2], FUR))), bare(even(pointed(blob([0, 0.08, 0.17], [0.57, 0.6, 0.14], SOCK)), 0.7)),
  ...([[-0.3, 0.5, -0.25], [0, 0.72, 0], [0.3, 0.5, 0.25]] as const).map(([x, l, w]) => sheet([x * 0.9, -0.52, 0.27], [w, 1, 0.05], [0, 0, 1], l, 0.2, CREAM, { bend: 0.02, tip: 1, thick: 0.04 })),
  ...[-0.7, 0.7].map(x => sheet([x * 0.92, -0.25, 0.02], [x * 1.1, 0.35, 0], [0, 0, 1], 0.42, 0.18, CREAM, { bend: 0 }))].map(p => put(put(p, [0, 0.6, 0]), [0, 0, 0], [0.05, s * 0.3, s * -0.62]));
export const eyeShapes = (mood: 'open' | 'cross' | 'sleepy' | 'shut'): Shape[] => [-1, 1].flatMap(s => {
  const [x, y] = [s * EYE[0], EYE[1]], bit = (points: P[]) => bare(tube(points, () => 0.035, MARK, 10, 6));
  if (mood === 'shut') return onEgg(EGG, x, y, 0.02, [bit([[s * 0.3, 0.2, 0], [s * -0.12, 0, 0.05], [s * 0.3, -0.2, 0]])]);
  if (mood === 'sleepy') return [...onEgg(EGG, x, y, 0, eye(0.56, 0.6)), ...onEgg(EGG, x, y + 0.25, 0.045, [bare(even(blob([0, 0, 0], [0.38, 0.22, 0.13], FUR, [0, 0, s * 0.1]), 0.65)), bit([[-0.35, -0.08 - s * 0.04, 0.12], [0, -0.17, 0.16], [0.35, -0.08 + s * 0.04, 0.12]])])];
  return onEgg(EGG, x, y, 0, [...eye(0.57, 0.67), ...(mood === 'cross' ? [put(softBrow(0.42, 0.66, s, FUR_DARK, true), [0, 0.03, 0.05])] : [])]);
});
export const mouthShut = (): Shape[] => [stroke([[-0.22, -0.58, 1.33], [-0.1, -0.64, 1.38], [0, -0.56, 1.4], [0.1, -0.64, 1.38], [0.22, -0.58, 1.33]], 0.03, MARK)];
/** The big one's muzzle around its own middle: small and soft, with a small smile. To blow or to call it makes a small round mouth, never more than that. */
export const MUZZLE_AT = [0, -0.56, 0.9] as const;
export const muzzle = () => ({
  skin: join([even(blob([0, 0, 0], [0.52, 0.35, 0.5], CREAM), 0.7), even(blob([0, 0.2, 0.42], [0.145, 0.095, 0.085], SOCK), 0.5)]),
  // A line down from the nose that parts to both sides, and the tip of a tongue.
  smile: join([stroke([[0, 0.12, 0.475], [0, 0.05, 0.505], [0, -0.005, 0.508]], 0.026, MARK), ...[-1, 1].map(q => stroke([[0, 0, 0.508], [q * 0.07, -0.05, 0.5], [q * 0.145, -0.04, 0.482], [q * 0.2, 0.015, 0.46]], 0.03, MARK)), bare(even(blob([0, -0.06, 0.48], [0.055, 0.05, 0.04], ROSE), 0.7))]),
  round: join([bare(even(part(put(new THREE.TorusGeometry(0.13, 0.026, 8, 20), [0, 0, 0.02]), MARK), 0.7)), bare(even(blob([0, 0, 0], [0.13, 0.13, 0.035], 0x6d2a3d), 0.9)), bare(even(blob([0, -0.06, 0.02], [0.075, 0.05, 0.03], ROSE), 0.8))]),
});
/** The wreath that opens on its head in the last stage. */
export const wreath = (): Shape[] => ([[-0.88, 0.98, 0.34, ROSE_PALE], [-0.5, 1.2, 0.4, ROSE], [0.52, 1.2, 0.36, 0xffffff], [0.9, 0.97, 0.36, ROSE_PALE]] as const).flatMap(([x, y, k, c]) => flower([x, y, 0.38], [x * 0.5, 0.75, 0.8], k, c));

// ---- Its body ----
/** How long it is, from the neck to the tip of the tail, and the share of that at which the tail begins. */
export const LONG = 15.4, TAIL = 0.54;
const bump = (t: number, a: number, w: number) => Math.exp(-(((t - a) / w) ** 2));
/** How thick it is there. */
export const thickAt = (t: number) => 1.08 * (t < TAIL ? 0.88 + 0.2 * bump(t, 0.3, 0.2) - 0.2 * bump(t, TAIL, 0.07) : 0.68 + 0.3 * bump(t, TAIL + (1 - TAIL) * 0.55, 0.16) - 0.62 * Math.max(0, (t - 0.9) / 0.1) ** 1.6);
/** The spikes on its back: where each one is, and how big. They are largest between its shoulders. */
const SPIKES = 13, SPIKE = [[0, SCALE], [0.14, 0xa8522c], [0.34, 0x9c8a38], [0.56, LEAF], [1, LEAF_PALE]] as const;
const spikeAt = (i: number) => ({ t: 0.045 + i / SPIKES * 0.53, size: 1.12 - 0.5 * (i / SPIKES) ** 1.3 });
/** Where it has tufts: how far along, how far down from its back, how big, and the colors of root and tip. */
const TUFTS = [[0.13, 1.25, 0.78, FUR, FUR_PALE, 3], [0.26, 1.5, 0.66, FUR, FUR_PALE, 3], [0.4, 1.3, 0.78, FUR, FUR_PALE, 3], [0.025, Math.PI, 0.7, CREAM, 0xffffff, 5]] as const;
/** The whole body as if it were straight: from 0 along +z, its back up. The figure bends it. */
export function bodyShapes(): Shape[] {
  const S: Shape[] = [], RINGS = 8;
  const run = (a: number, b: number, color: number, more = 0, rows = 8) => line(tube([0, 1 / 3, 2 / 3, 1].map(q => [0, 0, lerp(a, b, q) * LONG] as P), q => thickAt(lerp(a, b, q)) + more * Math.sin(Math.PI * q) ** 0.5, color, rows, 18));
  S.push(blob([0, 0, 0.05], [thickAt(0), thickAt(0), 0.6], FUR), run(0, TAIL + 0.01, FUR, 0, 40));
  for (let i = 0; i < RINGS; i++) S.push(run(lerp(TAIL, 1, i / RINGS), Math.min(1, lerp(TAIL, 1, (i + 1) / RINGS) + 0.004), i === RINGS - 1 ? SOCK : i % 2 ? BAND : FUR_DARK, 0.1));
  S.push(blob([0, 0, LONG], [thickAt(1), thickAt(1), 0.3], SOCK));
  // Its dark, soft belly.
  S.push(bare(part(tube([0, 1 / 3, 2 / 3, 1].map(q => [0, -0.36, lerp(0.02, TAIL - 0.03, q) * LONG] as P), q => thickAt(lerp(0.02, TAIL - 0.03, q)) * 0.74 * Math.sin(Math.PI * (0.06 + 0.88 * q)) ** 0.3, SOCK, 40, 16), SOCK)));
  // Soft scales down its back, from the leaves to where its flanks are fur again.
  for (let i = 0; i < 22; i++) for (const k of i % 2 ? [-1.5, -0.5, 0.5, 1.5] : [-2, -1, 0, 1, 2]) {
    const t = 0.035 + i / 22 * (TAIL - 0.05), way = k * 0.36, r = thickAt(t), out = Math.abs(k) / 2, size = 0.3 * (1 - out * 0.22);
    // They get smaller and closer to the fur towards the sides.
    S.push(fine(part(put(new THREE.SphereGeometry(1, 9, 3, 0, TAU, 0, Math.PI / 2), [Math.sin(way) * r * 0.985, Math.cos(way) * r * 0.985, t * LONG + 0.05], [-0.16, 0, -way], [size * 0.78, 0.1 * (1 - out * 0.45), size * 1.15]), new THREE.Color(SCALE).lerp(new THREE.Color(FUR), out * 0.75 + (i % 2) * 0.1).getHex()), 0.5));
  }
  // Spikes along its back that grow out of the scales: those close to a foot stand up against it, and the spike has their color down there.
  for (let i = 0; i < SPIKES; i++) {
    const { t, size } = spikeAt(i), y = thickAt(t) * 0.97, z = t * LONG, wide = 0.18 * size, deep = 0.27 * size;
    S.push(spike([0, y - 0.06, z], [0, 1, 0.3], [0, 0, 1], 0.86 * size, wide, deep, SPIKE));
    // Two rows of round scales that lean on its foot, as if its back rose there, the upper ones over the lower.
    for (const [n, off, far, high, lean] of [[8, 0, 1.95, 0.05, 0.75], [6, 0.5, 1.3, 0.17, 1.15]] as const) for (let j = 0; j < n; j++) {
      const a = (j + off) / n * TAU, x = Math.sin(a) * wide * far * 1.25, e = Math.cos(a) * deep * far, o = V(Math.sin(a) * Math.sin(lean), Math.cos(lean), Math.cos(a) * Math.sin(lean)), k = 0.17 * size * (far > 1.5 ? 1.1 : 0.95);
      const g = put(new THREE.SphereGeometry(1, 7, 2, 0, TAU, 0, Math.PI / 2), [0, 0, 0], [0, 0, 0], [k, k * 0.42, k * 1.25]).rotateY(a + Math.PI);
      S.push(fine(part(aim(g, [x, Math.sqrt(Math.max(0.1, y * y - x * x)) + high * size, z + e], o.toArray() as P), new THREE.Color(SCALE).lerp(new THREE.Color(far > 1.5 ? FUR : 0x9a7a35), far > 1.5 ? 0.12 : 0.3).getHex()), 0.5));
    }
  }
  // Tufts here and there: on its shoulders, flanks and hips, a soft one on its chest, and some on its tail that reach over the next ring.
  const ringed = (i: number) => lerp(TAIL, 1, (i + 1) / RINGS) - 0.008;
  for (const [t, way, size, root, end, n] of [...TUFTS, [ringed(1), 0.5, 0.5, BAND, CREAM, 3], [ringed(2), 1.5, 0.5, FUR_DARK, FUR, 3], [ringed(4), 0.9, 0.5, FUR_DARK, FUR, 3], [ringed(5), 2, 0.5, BAND, CREAM, 3], [ringed(6), 0, 0.5, FUR_DARK, FUR, 3]] as const) for (const s of way === 0 || way === Math.PI ? [1] : [-1, 1]) {
    const r = thickAt(t) + (t > TAIL ? 0.06 : -0.02), o: P = [Math.sin(way) * s, Math.cos(way), 0]; S.push(...tuft([o[0] * r, o[1] * r, t * LONG], [0, way === Math.PI ? 0 : t < TAIL ? -0.9 : -0.25, 1], o, size, root, end, n));
  }
  return S;
}
/** How long each half of a leg is. They are short, and a leg never gets longer than `REACH`, however far it stretches. */
export const LIMB = 0.95, REACH = 2.5;
const shaft = (a: number, b: number, color: number): Shape[] => [line(tube([[0, 0, 0], [0, LIMB * 0.5, 0], [0, LIMB, 0]], t => lerp(a, b, t), color, 6, 16)), line(blob([0, 0, 0], [a, a, a], color)), line(blob([0, LIMB, 0], [b, b, b], color))];
/** Tufts all around a leg that hang down over what is below. */
const cuff = (y: number, r: number, long: number, color: number, n = 11): Shape[] => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, x = Math.sin(a), z = Math.cos(a); return sheet([x * r * 0.86, y, z * r * 0.86], [x * 0.28, 1, z * 0.28], [x, 0, z], long * (i % 2 ? 1 : 0.8), r * 0.36, color, { bend: 0.12, tip: 1.1, cup: 0.1, rows: 5 }); });
export const thigh = (): Shape[] => [...shaft(0.84, 0.78, FUR), ...cuff(LIMB * 0.72, 0.8, 0.62, FUR)];
export const shin = (): Shape[] => shaft(0.68, 0.62, SOCK);
/** Four round toes, the two in the middle a little further out: how far aside, how high, how far out, and how far each turns out. */
const TOES = [[-0.7, -0.5, 0.58, -0.4], [-0.25, -0.44, 0.84, -0.12], [0.25, -0.44, 0.84, 0.12], [0.7, -0.5, 0.58, 0.4]] as const;
/** A paw like a red panda cub's: a soft round mitten with four short toes at its front, the tip of a claw on each, and pads below. Its toes point along +z, and it stands as low as `sole`. */
export const paw = (r: number, sole: number): Shape[] => {
  const S: Shape[] = [line(blob([0, 0, 0.06 * r], [r, r * 0.86, r * 1.04], SOCK))];
  for (const [x, y, z, out] of TOES) {
    const way = V(Math.sin(out), 0, Math.cos(out)), at = (far: number, up: number): P => [x * r + way.x * far * r, (y + up) * r, z * r + way.z * far * r];
    S.push(line(put(blob([0, 0, 0], [r * 0.33, r * 0.34, r * 0.36], SOCK_PALE), at(0, 0), [0, out, 0])), part(aim(new THREE.ConeGeometry(r * 0.075, r * 0.13, 8), at(0.4, -0.08), [way.x, -0.5, way.z]), CREAM), bare(even(blob(at(0.06, -0.27), [r * 0.18, r * 0.1, r * 0.2], PAD), 0.7)));
  }
  S.push(bare(even(blob([0, -r * 0.76, r * 0.05], [r * 0.46, r * 0.14, r * 0.36], PAD), 0.7)));
  for (const g of S) g.translate(0, r * 0.86 - sole, 0);
  return S;
};
/** A small wing for one side, from its shoulder at 0: fluffy there, then bone and skin. Its front is along +z. */
export function wing(s: number): Shape[] {
  const q = (x: number, y: number, z = 0): P => [s * x, y, z], el = [0.75, 0.55] as const, wr = [1.35, 1.25] as const, tips = [[2.25, 1.75], [2.5, 0.75], [2, -0.05], [1.15, -0.35], [0.2, -0.25]] as const, S: Shape[] = [];
  const tip = (u: number) => { const f = Math.min(3.999, u * 4), i = Math.floor(f), t = f - i, a = tips[i]!, b = tips[i + 1]!, m = Math.sin(Math.PI * t) * 0.2; return [lerp(a[0], b[0], t) * (1 - m) + wr[0] * m * 0.8, lerp(a[1], b[1], t) * (1 - m) + wr[1] * m * 0.8] as const; };
  const from = (u: number) => { const t = over(u, 0.45, 1); return t < 0.5 ? [lerp(wr[0], el[0], t * 2), lerp(wr[1], el[1], t * 2)] as const : [lerp(el[0], 0, t * 2 - 1), lerp(el[1], 0, t * 2 - 1)] as const; };
  S.push(cloth((u, v) => { const a = from(u), b = tip(u); return V(...q(lerp(a[0], b[0], v), lerp(a[1], b[1], v), 0.14 * Math.sin(Math.PI * v) * Math.abs(Math.sin(u * 4 * Math.PI)) - v * 0.1)); }, SKIN, 6, 32, 0.05));
  tips.slice(0, 4).forEach((e, i) => { const a = i < 3 ? wr : el; S.push(line(tube([0, 0.33, 0.66, 1].map(t => q(lerp(a[0], e[0], t), lerp(a[1], e[1], t), 0.07 + 0.03 * Math.sin(Math.PI * t) - 0.1 * t)), t => 0.075 * (1 - t * 0.7), i ? BONE : FUR_DARK, 8, 6))); });
  S.push(line(tube([q(0, 0), q(...el, 0.05), q(...wr, 0.05)], t => 0.2 - 0.1 * t, FUR, 12, 10)), part(aim(new THREE.ConeGeometry(0.075, 0.34, 6), q(wr[0] + 0.02, wr[1] + 0.2, 0.06), [s * 0.25, 1, 0.1]), CREAM));
  for (let i = 0; i < 9; i++) { const t = i / 9, a = t < 0.55 ? [el[0] * t / 0.55, el[1] * t / 0.55] as const : [lerp(el[0], wr[0], (t - 0.55) / 0.45), lerp(el[1], wr[1], (t - 0.55) / 0.45)] as const, l = 0.72 - t * 0.42; S.push(sheet(q(a[0], a[1], 0.12), [s * 0.55, -1, 0.12], [0, 0.1, 1], l, 0.2 - t * 0.08, i % 2 ? FUR_PALE : FUR, { tip: 1.1, bend: 0.05 }), sheet(q(a[0], a[1] + 0.08, 0.02), [s * 0.5, 0.9, 0], [0, 0, 1], l * 0.55, 0.15 - t * 0.06, FUR, { tip: 1.1, bend: 0 })); }
  return S;
}

// ---- The small ones that bring it snacks ----
/** A small red panda on its hind legs, holding a bamboo bun over its head with both arms. One tile high. */
export function snackPanda(full = true): Shape[] {
  const k = 0.2, head = [...headShapes(false), ...[-1, 1].flatMap(s => earShapes(s).map(p => put(p, [s * EAR_AT[0], EAR_AT[1], EAR_AT[2]]))), ...eyeShapes('open'), ...mouthShut()].map(p => put(p, [0, 0.62, 0.06], [0, 0, 0], k));
  return [...head, blob([0, 0.27, 0], [0.2, 0.24, 0.18], FUR), bare(even(blob([0, 0.25, 0.07], [0.14, 0.18, 0.13], SOCK), 0.4)),
    ...[-1, 1].flatMap(s => [tube([[s * 0.15, 0.38, 0.02], [s * 0.4, 0.62, 0.05], [s * 0.24, 0.98, 0.06]], () => 0.055, SOCK, 8, 7), blob([s * 0.1, 0.05, 0.05], [0.085, 0.06, 0.12], SOCK)]),
    ...[0, 1, 2, 3, 4].map(i => tube([[0, 0.16 + i * 0.045, -0.15 - i * 0.085], [0, 0.19 + i * 0.05, -0.19 - i * 0.085], [0, 0.21 + i * 0.05, -0.245 - i * 0.085]], () => 0.085 + 0.012 * Math.sin(i), i === 4 ? SOCK : i % 2 ? BAND : FUR_DARK, 3, 9)),
    ...(full ? bun().map(p => put(p, [0, 1.08, 0.06])) : [])];
}
/** A steamed bun on a leaf. */
export const bun = (): Shape[] => [sheet([-0.32, -0.05, 0], [1, 0.05, 0], [0, 1, 0], 0.66, 0.2, LEAF, { bend: -0.1, tip: 1 }), blob([0, 0.08, 0], [0.23, 0.16, 0.23], CREAM), blob([0, 0.24, 0], [0.05, 0.04, 0.05], ROSE)];
/** The ripe fruit that falls when it drums: a peach, a persimmon and a plum. juice: what they leave on the ground. */
export const FRUITS = [{ skin: 0xffa98a, blush: 0xf0705f, flesh: 0xffd98c, juice: 0xffb35e }, { skin: 0xff9a3c, blush: 0xf0742a, flesh: 0xffc25a, juice: 0xff9f3a }, { skin: 0xa95fc4, blush: 0x7e3fa0, flesh: 0xffd36e, juice: 0xd05a9a }] as const;
/** One of them, a little over two tiles high, around its middle. */
export function fruit(n: number): Shape[] {
  const { skin, blush } = FRUITS[n]!, flat = n === 1 ? 0.8 : 0.98, body = shade(even(blob([0, 0, 0], [1.05, flat, 1.05], skin), 0.5), [0, -0.9, 0], [0.5, 1, 0.3], 1.9, [[0, blush], [0.55, skin], [1, skin]]);
  const top = flat * 0.94, leaves = n === 1 ? [0, 1, 2, 3].map(i => { const a = i / 4 * TAU + 0.4; return sheet([0, top, 0], [Math.sin(a), 0.12, Math.cos(a)], [0, 1, 0], 0.72, 0.27, i % 2 ? LEAF : LEAF_PALE, { bend: 0.2, cup: 0.1, tip: 1 }); }) : [sheet([0, top + 0.1, 0], [1, 0.35, 0.3], [0, 1, 0], 1, 0.3, LEAF, { bend: 0.3, tip: 1 }), sheet([0, top + 0.1, 0], [-0.7, 0.5, 0.4], [0, 1, 0], 0.7, 0.23, LEAF_PALE, { bend: 0.3, tip: 1 })];
  return [body, line(tube([[0, top - 0.1, 0], [0.03, top + 0.18, 0], [0.12, top + 0.4, 0.03]], t => 0.085 - 0.03 * t, 0x7a4a2e, 6, 6)), ...leaves];
}
/** A piece of it that flies off. */
export const slice = (n: number): Shape[] => { const { skin, flesh } = FRUITS[n]!; return [blob([0, 0, 0], [0.3, 0.2, 0.2], skin), even(blob([0, 0.07, 0.03], [0.26, 0.17, 0.18], flesh), 0.6)]; };
/** A torn piece of turf: a slab of grass with soil and a root or two hanging from it. No two kinds have the same outline. Its upper side is at 0. n: which of SODS. */
export const SODS = 3;
export function sod(n: number): Shape[] {
  // Every corner goes in or out by its own share, the same for the grass and the soil below it.
  const corners = 6 + n, reach = (a: number) => 0.8 + 0.2 * Math.sin(a * 2 + n * 2.1) + 0.13 * Math.sin(a * 5 + n * 4.7), long = n === 1 ? 1.25 : 1;
  const slab = (top: number, bottom: number, high: number, y: number, color: number) => {
    const shape = new THREE.CylinderGeometry(top, bottom, high, corners * 2, 1), at = shape.attributes.position!;
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i), k = reach(Math.atan2(x, z)); at.setXYZ(i, x * k * long, at.getY(i) + y + (at.getY(i) < 0 ? 0.1 * Math.sin(Math.atan2(x, z) * 3 + n) : 0), z * k); }
    shape.computeVertexNormals(); return part(shape, color);
  };
  const out: Shape[] = [slab(0.94, 0.5, 0.5, -0.33, 0x7b5334), even(slab(0.95, 1, 0.17, -0.06, 0x62b043), 0.6), line(tube([[0.2, -0.5, 0], [0.34, -0.75, 0.06], [0.28, -0.95, 0.1]], t => 0.045 - 0.03 * t, 0xa9814f, 5, 5))];
  for (let i = 0; i < 4 + n; i++) { const a = i * 2.4 + n, r = 0.18 + 0.13 * i * 0.9, x = Math.sin(a) * r, z = Math.cos(a) * r; out.push(sheet([x, 0, z], [x * 0.9 + 0.1, 1, z * 0.9], [x, 0.2, z + 0.1], 0.36 + (i % 3) * 0.12, 0.09, i % 2 ? 0x74bd4b : 0x96cf58, { bend: 0.35, cup: 0, tip: 0.8, rows: 3, cols: 1, thick: 0.03 })); }
  return out;
}
