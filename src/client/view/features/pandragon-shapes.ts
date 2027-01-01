// What the Pandragon is made of: the head of a red panda cub, a long body that bends, small wings that turn from fur to a dragon's skin, and what grows where it hits.
import * as THREE from 'three';
import { bare, fine, join, part, put } from '../shapes';
import { even, eye, MARK, onEgg, softBrow, type Egg } from '../face';
import { ball, blob, over, stroke, tube, type P } from './boss-figure';

type Shape = THREE.BufferGeometry;
const TAU = Math.PI * 2, lerp = THREE.MathUtils.lerp, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const FUR = 0xd96a3c, FUR_DARK = 0xb94c2d, FUR_PALE = 0xe9874f, SOCK = 0x5c3636, SOCK_PALE = 0x744646, CREAM = 0xfff1dc, PAD = 0xf2a0a0, BAND = 0xf6c794;
export const LEAF = 0x5fae45, LEAF_PALE = 0x8fd057, STEM = 0x3b8440, THORN = 0xeed9a6, ROSE = 0xf07fa8, ROSE_PALE = 0xffb9cf, YOLK = 0xffd25e;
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
/** Turns +y to `way` and moves it. */
const aim = (g: Shape, at: P, way: P) => { g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...way).normalize())); return g.translate(...at); };
export function flower(at: P, face: P, r: number, color: number, two?: number, n = 6): Shape[] {
  const f = V(...face).normalize(), s = (Math.abs(f.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).cross(f).normalize(), t = f.clone().cross(s), out: Shape[] = [];
  const ring = (k: number, c: number, up: number, off: number) => { for (let i = 0; i < n; i++) { const g = (i + off) / n * TAU, d = s.clone().multiplyScalar(Math.cos(g)).addScaledVector(t, Math.sin(g)); out.push(sheet(at, d.clone().addScaledVector(f, up).toArray(), f.clone().addScaledVector(d, -0.3).toArray(), r * k, r * k * 0.44, c, { bend: 0.12, cup: 0.3, tip: 0.75, thick: r * 0.06, rows: 6 })); } };
  ring(1, color, 0.25, 0); if (two) ring(0.66, two, 0.6, 0.5);
  out.push(blob(V(...at).addScaledVector(f, r * 0.14).toArray(), [r * 0.24, r * 0.24, r * 0.24], YOLK));
  return out;
}
/** A thorny shoot through points. */
export function vine(points: readonly P[], r: number, color: number, thorns = 8): Shape[] {
  const c = new THREE.CatmullRomCurve3(points.map(p => V(...p))), out = [line(tube(points, t => r * (1 - t * 0.8) + 0.01, color, 14, 7))];
  for (let i = 1; i < thorns; i++) {
    const t = i / thorns, p = c.getPoint(t), w = c.getTangent(t), s = V(0, 1, 0).cross(w).normalize(), u = w.clone().cross(s), rr = r * (1 - t * 0.8);
    const d = s.multiplyScalar(Math.cos(i * 2.4)).addScaledVector(u, Math.sin(i * 2.4)).addScaledVector(w, 0.35).normalize();
    out.push(part(aim(new THREE.ConeGeometry(rr * 0.6, rr * 2.3, 5), p.addScaledVector(d, rr * 1.7).toArray(), d.toArray()), THORN));
  }
  return out;
}

// ---- Its head, around 0, looking along +z ----
const EGG: Egg = { at: [0, 0, 0], size: [1.62, 1.3, 1.24] }, EYE = [0.72, -0.12] as const;
/** The head without its eyes and mouth. leaves: the mane, which small pandas don't have. The big one has a snout that opens (`maw`) instead of theirs. */
export function headShapes(leaves = true): Shape[] {
  const S: Shape[] = [even(blob([0, 0, 0], EGG.size as P, FUR), 0.6)];
  for (const s of [-1, 1]) {
    S.push(even(blob([s * 0.86, -0.56, 0.5], [0.68, 0.5, 0.62], CREAM), 0.65));
    for (const [y, w, l] of [[-0.12, 0.22, 0.6], [-0.42, 0, 0.72], [-0.72, -0.35, 0.58]] as const) S.push(sheet([s * 1.28, y - 0.06, 0.3], [s, w - 0.12, -0.12], [0, 0.15, 1], l, 0.27, CREAM, { bend: 0.12, tip: 1 }));
    // The mark that runs down from each eye.
    S.push(bare(even(tube([[s * 0.86, -0.36, 1.08], [s * 0.98, -0.6, 1.05], [s * 0.94, -0.84, 0.9]], t => 0.13 * Math.sin(Math.PI * (0.25 + 0.6 * t)), FUR_DARK, 10, 8), 0.85)));
    S.push(...onEgg(EGG, s * 0.62, 0.5, -0.015, [bare(even(blob([0, 0, 0], [0.24, 0.17, 0.05], CREAM, [0, 0, s * -0.3]), 0.85))]));
  }
  if (!leaves) S.push(even(blob([0, -0.52, 1.02], [0.5, 0.36, 0.38], CREAM), 0.7), even(blob([0, -0.36, 1.36], [0.135, 0.09, 0.08], SOCK), 0.5));
  if (leaves) {
    for (const [n, r, z, l, c, off] of [[14, 1, -0.5, 0.95, LEAF, 0], [13, 0.94, -0.74, 1.2, LEAF_PALE, 0.5]] as const) for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU; S.push(sheet([Math.sin(a) * r * 1.15, Math.cos(a) * r - 0.1, z], [Math.sin(a), Math.cos(a), -0.45], [0, 0, 1], l, 0.3, c, { bend: 0.1 })); }
    S.push(sheet([0, 1.22, 0.2], [-0.5, 1, 0.1], [0, 0.3, 1], 0.55, 0.17, LEAF_PALE), sheet([0, 1.22, 0.2], [0.6, 1, 0.1], [0, 0.3, 1], 0.45, 0.15, LEAF));
  }
  return S;
}
/** One big fluffy ear, from its root at 0. */
export const EAR_AT = [1.0, 0.72, -0.1] as const;
export const earShapes = (s: number): Shape[] => [line(blob([0, 0.1, 0], [0.82, 0.86, 0.26], CREAM)), line(blob([0, 0.08, -0.13], [0.8, 0.84, 0.2], FUR)), bare(even(blob([0, 0.08, 0.17], [0.56, 0.6, 0.14], SOCK), 0.7)),
  ...([[-0.3, 0.5, -0.25], [0, 0.72, 0], [0.3, 0.5, 0.25]] as const).map(([x, l, w]) => sheet([x * 0.9, -0.52, 0.27], [w, 1, 0.05], [0, 0, 1], l, 0.2, CREAM, { bend: 0.02, tip: 1, thick: 0.04 })),
  ...[-0.7, 0.7].map(x => sheet([x * 0.92, -0.25, 0.02], [x * 1.1, 0.35, 0], [0, 0, 1], 0.42, 0.18, CREAM, { bend: 0 }))].map(p => put(put(p, [0, 0.6, 0]), [0, 0, 0], [0.05, s * 0.3, s * -0.52]));
export const eyeShapes = (mood: 'open' | 'cross' | 'sleepy' | 'shut'): Shape[] => [-1, 1].flatMap(s => {
  const [x, y] = [s * EYE[0], EYE[1]], bit = (points: P[]) => bare(tube(points, () => 0.035, MARK, 10, 6));
  if (mood === 'shut') return onEgg(EGG, x, y, 0.02, [bit([[s * 0.3, 0.2, 0], [s * -0.12, 0, 0.05], [s * 0.3, -0.2, 0]])]);
  if (mood === 'sleepy') return [...onEgg(EGG, x, y, 0, eye(0.5, 0.56)), ...onEgg(EGG, x, y + 0.25, 0.045, [bare(even(blob([0, 0, 0], [0.38, 0.22, 0.13], FUR, [0, 0, s * 0.1]), 0.65)), bit([[-0.35, -0.08 - s * 0.04, 0.12], [0, -0.17, 0.16], [0.35, -0.08 + s * 0.04, 0.12]])])];
  return onEgg(EGG, x, y, 0, [...eye(0.5, 0.6), ...(mood === 'cross' ? [put(softBrow(0.46, 0.6, s, FUR_DARK, true), [0, 0.02, 0.05])] : [])]);
});
export const mouthShut = (): Shape[] => [stroke([[-0.22, -0.58, 1.33], [-0.1, -0.64, 1.38], [0, -0.56, 1.4], [0.1, -0.64, 1.38], [0.22, -0.58, 1.33]], 0.03, MARK)];
/** The big one's snout: a cub's small muzzle with a cute mouth while it is shut, and a dragon's jaws once they open. The two halves meet at y = 0 and turn around 0. */
const SNOUT = { up: [0.5, 0.42, 0.52], down: [0.46, 0.2, 0.48] } as const, GUM = 0xc4566a, THROAT = 0x6d2a3d, FANG = 0xfffaf0;
/** Half a ball, the upper or the lower one, closed with a floor that is a little hollow. */
const half = ([x, y, z]: readonly [number, number, number], s: number, color: number) => {
  const dome = new THREE.SphereGeometry(1, 24, 9, 0, TAU, 0, Math.PI / 2), floor = put(new THREE.SphereGeometry(1, 24, 5, 0, TAU, 0, Math.PI / 2), [0, 0.012, 0], [0, 0, 0], [0.94, 0.3, 0.94]), gum = put(new THREE.TorusGeometry(0.91, 0.07, 6, 28), [0, 0.0, 0], [Math.PI / 2, 0, 0]), to: P = s > 0 ? [0, 0, 0] : [Math.PI, 0, 0], size: P = [x, y, z];
  for (const g of [floor]) { const i = g.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } }
  const lay = (g: Shape) => put(put(g, [0, 0, 0], to), [0, 0, 0], [0, 0, 0], size);
  return { skin: [even(line(part(lay(dome), color)), 0.7)], inside: [bare(even(part(lay(floor), THROAT), 0.8)), bare(even(part(lay(gum), GUM), 0.6))] };
};
/** Teeth along the edge of one half: how far around from the front, how long, how thick. */
const teeth = ([x, , z]: readonly [number, number, number], s: number, all: readonly (readonly [number, number, number])[]) => all.flatMap(([way, long, r]) => [-1, 1].map(q => part(aim(new THREE.ConeGeometry(r, long, 7), [Math.sin(way) * q * x * 0.86, -s * long * 0.42, Math.cos(way) * z * 0.86], [-q * Math.sin(way) * 0.12, -s, 0.1]), FANG)));
export const maw = () => {
  const up = half(SNOUT.up, 1, CREAM), down = half(SNOUT.down, -1, CREAM);
  return {
    up: join(up.skin), roof: join(up.inside), down: join(down.skin), floor: join(down.inside),
    // Two long fangs above and two below, and small teeth between and behind them.
    fangs: join(teeth(SNOUT.up, 1, [[0.62, 0.42, 0.075], [0.2, 0.16, 0.05], [1.02, 0.2, 0.055], [1.38, 0.17, 0.055]])), under: join(teeth(SNOUT.down, -1, [[0.42, 0.32, 0.065], [0.12, 0.13, 0.045], [0.84, 0.18, 0.05], [1.22, 0.16, 0.05]])),
    nose: join([even(blob([0, 0, 0], [0.145, 0.095, 0.085], SOCK), 0.5)]),
    // A small smile: a line down from the nose that parts to both sides, and the tip of a tongue.
    smile: join([stroke([[0, 0.12, 0.505], [0, 0.05, 0.522], [0, -0.005, 0.522]], 0.026, MARK), ...[-1, 1].map(q => stroke([[0, 0.0, 0.522], [q * 0.07, -0.045, 0.515], [q * 0.15, -0.035, 0.495], [q * 0.215, 0.02, 0.468], [q * 0.25, 0.085, 0.44]], 0.032, MARK)), bare(even(blob([0, -0.05, 0.49], [0.062, 0.055, 0.045], ROSE), 0.7))]),
    tongue: join([bare(even(line(tube([[0, 0.02, -0.1], [0, 0.07, 0.14], [0, 0.06, 0.34], [0, 0.14, 0.5]], t => 0.13 * (1 - t * 0.72), ROSE, 12, 10)), 0.7))]),
    throat: join([bare(even(blob([0, 0, 0], [0.6, 0.5, 0.34], THROAT), 0.9))]),
  };
};
/** The wreath that opens on its head in the last stage. */
export const wreath = (): Shape[] => ([[-0.62, 1.12, 0.36, ROSE_PALE], [-0.2, 1.3, 0.44, ROSE], [0.26, 1.3, 0.38, 0xffffff], [0.66, 1.1, 0.4, ROSE_PALE]] as const).flatMap(([x, y, k, c]) => flower([x, y, 0.38], [x * 0.5, 0.75, 0.8], k, c));

// ---- Its body ----
/** How long it is, from the neck to the tip of the tail, and the share of that at which the tail begins. */
export const LONG = 15.4, TAIL = 0.54;
const bump = (t: number, a: number, w: number) => Math.exp(-(((t - a) / w) ** 2));
/** How thick it is there. */
export const thickAt = (t: number) => 1.08 * (t < TAIL ? 0.88 + 0.2 * bump(t, 0.3, 0.2) - 0.2 * bump(t, TAIL, 0.07) : 0.68 + 0.3 * bump(t, TAIL + (1 - TAIL) * 0.55, 0.16) - 0.62 * Math.max(0, (t - 0.9) / 0.1) ** 1.6);
/** The whole body as if it were straight: from 0 along +z, its back up. The figure bends it. */
export function bodyShapes(): Shape[] {
  const S: Shape[] = [], RINGS = 8;
  const run = (a: number, b: number, color: number, more = 0, rows = 8) => line(tube([0, 1 / 3, 2 / 3, 1].map(q => [0, 0, lerp(a, b, q) * LONG] as P), q => thickAt(lerp(a, b, q)) + more * Math.sin(Math.PI * q) ** 0.5, color, rows, 18));
  S.push(blob([0, 0, 0.05], [thickAt(0), thickAt(0), 0.6], FUR), run(0, TAIL + 0.01, FUR, 0, 40));
  for (let i = 0; i < RINGS; i++) S.push(run(lerp(TAIL, 1, i / RINGS), Math.min(1, lerp(TAIL, 1, (i + 1) / RINGS) + 0.004), i === RINGS - 1 ? SOCK : i % 2 ? BAND : FUR_DARK, 0.1));
  S.push(blob([0, 0, LONG], [thickAt(1), thickAt(1), 0.3], SOCK));
  // Dark plates on its belly.
  for (let i = 0; i < 10; i++) { const t = 0.03 + i / 10 * (TAIL - 0.05), r = thickAt(t); S.push(bare(part(put(ball(14, 10), [0, -r * 0.82, t * LONG], [0, 0, 0], [r * 0.78, r * 0.34, LONG * TAIL / 10 * 0.62]), i % 2 ? SOCK_PALE : SOCK))); }
  // Soft scales down its back, from the leaves to where its flanks are fur again.
  for (let i = 0; i < 22; i++) for (const k of i % 2 ? [-1.5, -0.5, 0.5, 1.5] : [-2, -1, 0, 1, 2]) {
    const t = 0.035 + i / 22 * (TAIL - 0.05), way = k * 0.36, r = thickAt(t), out = Math.abs(k) / 2, size = 0.3 * (1 - out * 0.22);
    // They get smaller and closer to the fur towards the sides.
    S.push(fine(part(put(new THREE.SphereGeometry(1, 9, 3, 0, TAU, 0, Math.PI / 2), [Math.sin(way) * r * 0.985, Math.cos(way) * r * 0.985, t * LONG + 0.05], [-0.16, 0, -way], [size * 0.78, 0.1 * (1 - out * 0.45), size * 1.15]), new THREE.Color(SCALE).lerp(new THREE.Color(FUR), out * 0.75 + (i % 2) * 0.1).getHex()), 0.5));
  }
  // Leaves along its back.
  for (let i = 0; i < 15; i++) { const t = 0.05 + i / 15 * 0.56; S.push(sheet([0, thickAt(t) * 0.96, t * LONG], [0, 1, 0.55], [1, 0, 0], 0.85 - i * 0.015, 0.26, i % 2 ? LEAF_PALE : LEAF, { bend: 0.12 })); }
  return S;
}
/** Half of a leg, a whole one from its root along +y. */
export const LIMB = 1.35;
export const limb = (r: number, color = SOCK): Shape[] => [line(tube([[0, 0, 0], [0, LIMB * 0.5, 0], [0, LIMB, 0]], t => r * (1.08 - 0.16 * t), color, 6, 14)), line(blob([0, 0, 0], [r * 1.08, r * 1.08, r * 1.08], color)), line(blob([0, LIMB, 0], [r * 0.92, r * 0.92, r * 0.92], color))];
/** Four round toes, the two in the middle a little further out: how far aside, how high, how far out, and how far each turns out. */
const TOES = [[-0.84, -0.4, 0.62, -0.42], [-0.31, -0.3, 1.0, -0.12], [0.31, -0.3, 1.0, 0.12], [0.84, -0.4, 0.62, 0.42]] as const;
/** A paw like a red panda cub's: a soft round foot, four plump toes that stand apart, each with a short claw, and pads below. Its toes point along +z, and it stands as low as `sole`. */
export const paw = (r: number, sole: number): Shape[] => {
  const S: Shape[] = [line(blob([0, 0, -0.05 * r], [r * 0.98, r * 0.88, r * 0.98], SOCK))];
  for (const [x, y, z, out] of TOES) {
    const way = V(Math.sin(out), 0, Math.cos(out)), at = (far: number, up: number): P => [x * r + way.x * far * r, (y + up) * r, z * r + way.z * far * r];
    S.push(line(put(blob([0, 0, 0], [r * 0.34, r * 0.38, r * 0.5], SOCK_PALE), at(0, 0), [0, out, 0])), part(aim(new THREE.ConeGeometry(r * 0.12, r * 0.4, 8), at(0.56, -0.12), [way.x, -0.45, way.z]), CREAM), bare(even(blob(at(0.08, -0.33), [r * 0.2, r * 0.1, r * 0.24], PAD), 0.7)));
  }
  S.push(bare(even(blob([0, -r * 0.8, r * 0.12], [r * 0.46, r * 0.14, r * 0.36], PAD), 0.7)));
  for (const g of S) g.translate(0, r * 0.88 - sole, 0);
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
/** What shoots out of the ground: thorny vines around the middle, about a tile and a half high and wide, some with a flower. */
export const thorns = (blooms = false): Shape[] => [...(blooms ? flower([0, 1.35, 0], [0.35, 0.8, 0.45], 0.42, ROSE, ROSE_PALE, 6) : []), ...[0, 1, 2, 3, 4].flatMap(i => { const a = i / 5 * TAU + i * 0.3, x = Math.sin(a), z = Math.cos(a), h = 1.1 + (i * 7 % 3) * 0.22; return vine([[x * 0.16, -0.12, z * 0.16], [x * 0.34, h * 0.5, z * 0.34], [x * 0.3, h * 0.9, z * 0.3], [x * 0.68, h * 1.12, z * 0.68]], 0.12, i % 2 ? STEM : 0x4a9647, 6); })];
/** The flower that keeps people safe, one tile from its middle to its edge, flat on the ground. */
export const safeFlower = (): Shape[] => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return bare(sheet([Math.sin(a) * 0.14, 0.03 + (i % 2) * 0.012, Math.cos(a) * 0.14], [Math.sin(a), 0.03, Math.cos(a)], [0, 1, 0], 0.84, 0.33, i % 2 ? ROSE_PALE : ROSE, { bend: 0, cup: 0.02, tip: 0.6, thick: 0.02 })); }).concat(bare(blob([0, 0.05, 0], [0.18, 0.05, 0.18], YOLK)));
