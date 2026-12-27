// Everything on the chopping table, built from the game's own pieces in its own measure: the table is 3 wide. table.ts makes it smaller.
import * as THREE from 'three';
import { even, eye, MARK, onEgg, spot, ball as faceBall, type Egg } from '../face';
import { bare, fine, join, part, put } from '../shapes';
import { board, mark, petal, rings, soft, strip, times, TONES, toward, tube, turned, veined, type Three, type Tones } from '../soft';

/** Made the first time that somebody chops, and kept. */
const once = <T>(make: () => T) => { let made: T | undefined; return () => made ??= make(); };
const TAU = Math.PI * 2, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), O: Three = [0, 0, 0];
const RUBY: Tones = [0x9c1f3a, 0xe63a3c, 0xff7d5e], STARS: Tones = [0xc98a34, 0xffd873, 0xfff0b8];
const FLESH: Tones = [0xd8646c, 0xf9a49a, 0xffc4b4], HEART: Tones = [0xe0a878, 0xfff0cf, 0xfffbea];

// ---- the star berry, whole and in slices ----
// The outline is the one of starberry() in client/view/crops.ts: it hangs from 0 with its point at -1.
const SIDE = [[0, -1], [0.13, -0.93], [0.3, -0.62], [0.4, -0.32], [0.36, -0.1], [0.18, 0], [0, 0.01]] as const;
const curve = new THREE.CatmullRomCurve3(SIDE.map(([x, y]) => V(x, y, 0)), false, 'centripetal');
const LINE = Array.from({ length: 81 }, (_, i) => curve.getPoint(i / 80));
const wide = (y: number) => { for (let i = 1; i < LINE.length; i++) { const a = LINE[i - 1]!, b = LINE[i]!; if (y <= b.y) return Math.max(0, a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1)); } return 0; };
/** Where the knife goes through, from the leaves to the point. They run between the rows of stars. */
export const CUTS = [-0.075, -0.382, -0.632] as const;
const EDGES = [0.01, ...CUTS, -1];
/** How high the leafy end is, for a berry that lies on its side with that end raised by `tilt`. */
export const restsAt = (tilt: number) => Math.max(...LINE.map(({ x, y }) => x * Math.cos(tilt) - y * Math.sin(tilt)));
/** The berry between two heights, with a pale star inside wherever it is cut open. */
function berryPart(top: number, low: number): THREE.BufferGeometry {
  const rows = Math.max(4, Math.round((top - low) * 20)), parts: THREE.BufferGeometry[] = [];
  parts.push(soft(rings(rows, 28, (t, a) => { const y = low + (top - low) * t, r = wide(y); return V(-Math.cos(a) * r, y, Math.sin(a) * r); }), RUBY));
  for (const [y, up] of [[top, 1], [low, -1]] as const) {
    const r = wide(y);
    if (r < 0.03) continue;
    const at = (a: number, far: number, out = 0.004) => V(Math.sin(a) * far, y + out * up, Math.cos(a) * far), circle = (far: number, out: number) => Array.from({ length: 28 }, (_, i) => at(i / 28 * TAU, far, out));
    const n = V(0, up, 0), middle = (out: number) => V(0, y + out * up, 0);
    parts.push(mark(middle(0.002), circle(r, 0.002), n, RUBY), mark(middle(0.006), circle(r * 0.88, 0.006), n, FLESH));
    parts.push(mark(middle(0.012), Array.from({ length: 10 }, (_, i) => at(i / 10 * TAU, r * (i % 2 ? 0.3 : 0.7), 0.012)), n, HEART));
    parts.push(mark(middle(0.016), Array.from({ length: 10 }, (_, i) => at(i / 10 * TAU, r * (i % 2 ? 0.12 : 0.28), 0.016)), n, STARS));
  }
  // The seeds, where starberry() has them.
  [-0.24, -0.5, -0.74].forEach((y, row) => { if (y < top && y > low) for (let i = 0; i < 5 - row; i++) {
    const a = (i + row % 2 / 2) * TAU / (5 - row), long = 0.15 - row * 0.022, on = (right: number, up: number, out = 0.022) => { const r = wide(y + up) + out, b = a + right / wide(y); return V(Math.sin(b) * r, y + up, Math.cos(b) * r); };
    parts.push(mark(on(0, 0, 0.04), Array.from({ length: 10 }, (_, n) => { const b = n / 10 * TAU, k = n % 2 ? long * 0.45 : long; return on(Math.sin(b) * k, Math.cos(b) * k); }), V(Math.sin(a), -0.3, Math.cos(a)).normalize(), STARS));
  } });
  if (top > 0) parts.push(...Array.from({ length: 6 }, (_, i) => fine(soft(put(petal({ long: 0.36, wide: 0.2, thick: 0.03, bend: 0.5, rows: 4, sides: 5 }), [0, 0.01, 0], [1.35, i / 6 * TAU, 0]), TONES.leaf, veined), 0.7)));
  return join(parts);
}
/** What is left of a berry after so many cuts, from 0 to 3. */
export const LEFT = once(() => [0, 1, 2, 3].map(i => berryPart(EDGES[i]!, -1)));
/** What each cut takes off, measured from its own middle: the leaves, then two slices. The point stays, and is the last piece. */
export const middleOf = (i: number) => (EDGES[i]! + EDGES[i + 1]!) / 2;
export const PIECES = once(() => [0, 1, 2, 3].map(i => berryPart(EDGES[i]!, EDGES[i + 1]!).translate(0, -middleOf(i), 0)));
/** Short dashes over a berry that show where the next cut goes. */
export const GUIDES = once(() => CUTS.map(y => {
  const r = wide(y) + 0.055, dashes: THREE.BufferGeometry[] = [];
  for (let i = -3; i <= 3; i++) { const from = i * 0.34 - 0.1, on = (a: number, dy: number) => V(Math.sin(a) * r, y + dy, Math.cos(a) * r); dashes.push(strip([0, 0.5, 1].map(s => [on(from + 0.2 * s, -0.016), on(from + 0.2 * s, 0.016)] as const), V(0, 0, 1), [0xfff3c0, 0xfff8dc, 0xffffff])); }
  return join(dashes);
}));

// ---- the table ----
const wobble = (a: number) => 1 + 0.025 * Math.sin(a * 5 + 1) + 0.018 * Math.sin(a * 9) + 0.03 * Math.cos(a * 2 + 0.6);
export const TOP = 0.62, HALF = [1.5, 0.9] as const;
const RING: Tones = [0xa8704a, 0xe2b07c, 0xf4cf9c], DEEP: Tones = [0x8f5a40, 0xc48c5e, 0xdca878];
/** A great stump with roots, cut flat for a table. */
export function stumpSide() {
  const roots = (a: number) => Math.max(0, Math.cos(a * 7 + 0.4)) ** 2;
  return soft(rings(12, 84, (t, a) => {
    const y = -0.02 + t * TOP, flare = 0.3 * (1 - t) ** 2.4 * (0.35 + roots(a)), groove = 0.02 * Math.sin(a * 34) * (1 - 0.5 * t), k = t === 0 ? 0 : t === 1 ? 0.96 : 1;
    return V(Math.cos(a) * (HALF[0] + flare + groove) * wobble(a) * k, y, Math.sin(a) * (HALF[1] + flare + groove) * wobble(a) * k);
  }), [0x4f3238, 0x96604a, 0xb57f5a], c => { const a = Math.atan2(c.p.z / HALF[1], c.p.x / HALF[0]); times(c, 0.9 + 0.13 * Math.sin(a * 34 + 1.4)); if (c.p.y < 0.12) times(c, 0.85); });
}
/** Its cut top, by itself, because shadows fall onto it. */
export function stumpTop() {
  const disc = (k: number, y: number, tones: Tones) => mark(V(0, y, 0), Array.from({ length: 64 }, (_, i) => { const a = i / 64 * TAU; return V(Math.cos(a) * HALF[0] * wobble(a) * k, y, Math.sin(a) * HALF[1] * wobble(a) * k); }), V(0, 1, 0), tones);
  const top: THREE.BufferGeometry[] = [];
  [0.965, 0.92, 0.79, 0.77, 0.6, 0.585, 0.42, 0.405, 0.25, 0.235].forEach((k, i) => top.push(disc(k, TOP + 0.001 + i * 0.0012, i === 0 ? TONES.bark : i % 2 ? RING : DEEP)));
  const crack = (a: number, from: number, to: number) => strip(Array.from({ length: 5 }, (_, i) => { const s = i / 4, r = from + (to - from) * s, b = a + 0.03 * Math.sin(s * 7), w = 0.014 * s; return [V(Math.cos(b - w) * HALF[0] * r, TOP + 0.016, Math.sin(b - w) * HALF[1] * r), V(Math.cos(b + w) * HALF[0] * r, TOP + 0.016, Math.sin(b + w) * HALF[1] * r)] as const; }), V(0, 1, 0), DEEP);
  top.push(crack(0.42, 0.55, 0.95), crack(2.5, 0.6, 0.95), crack(-0.35, 0.7, 0.95));
  return join(top);
}
export const PLATE = { x: -0.42, wide: 1.62, deep: 1.04, thick: 0.075 } as const;
/** The chopping board, with a handle and a groove around its edge. */
export function choppingBoard() {
  const { wide: w, deep: d, thick } = PLATE, y = thick / 2 + 0.002, tones: Tones = [0x9a6242, 0xe9bf88, 0xffdfae], groove: Tones = [0x9a6748, 0xc4905f, 0xd8a672], parts: THREE.BufferGeometry[] = [soft(board(w, thick, d, 0.034), tones)];
  const frame = (k: number) => Array.from({ length: 41 }, (_, i) => { const a = i / 40 * TAU, p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.28; return V(p(Math.cos(a)) * (w / 2 - 0.075 + k), y, p(Math.sin(a)) * (d / 2 - 0.075 + k)); }), inner = frame(-0.009), outer = frame(0.009);
  parts.push(strip(inner.map((p, i) => [p, outer[i]!] as const), V(0, 1, 0), groove));
  for (const [z, from, to] of [[-0.3, -0.62, 0.1], [-0.12, -0.2, 0.64], [0.07, -0.6, -0.05], [0.2, 0.05, 0.6], [0.34, -0.5, 0.35]] as const)
    parts.push(strip(Array.from({ length: 9 }, (_, i) => { const s = i / 8, x = from + (to - from) * s, z2 = z + 0.02 * Math.sin(s * 5 + z * 20), k = 0.0065 * Math.sin(Math.PI * s); return [V(x, y, z2 - k), V(x, y, z2 + k)] as const; }), V(0, 1, 0), [0xb07a52, 0xd8a874, 0xe8bd8a]));
  return join(parts);
}
export const BOWL = { x: 0.93, z: 0.06, high: 0.31, wide: 0.44 } as const;
/** A round wooden bowl in teal glaze, with little gold stars. It stands on 0. */
export function bowl() {
  const { high, wide: w } = BOWL, out: (readonly [number, number])[] = [[0, 0], [0.17, 0], [0.185, 0.035], [0.3, 0.09], [w - 0.03, 0.2], [w, high - 0.015], [w - 0.015, high], [w - 0.05, high - 0.02], [w - 0.09, 0.2], [0.24, 0.08], [0, 0.05]];
  const cream = new THREE.Color(0xfff0d0), glaze = turned(out, 40, 44);
  const parts = [soft(glaze, TONES.teal, c => { const r = Math.hypot(c.p.x, c.p.z), inside = c.n.y > 0.15 && c.p.y > 0.045 && r < w - 0.03; if (inside) toward(c, cream, 0.75); if (c.p.y > high - 0.028) toward(c, new THREE.Color(0xf6c552), 0.85); })];
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.12, on = (r: number, u: number) => { const b = a + r / 0.38, y = 0.16 + u, far = 0.378 + (u) * 0.62 + 0.012; return V(Math.sin(b) * far, y, Math.cos(b) * far); }; parts.push(mark(on(0, 0), Array.from({ length: 10 }, (_, n) => { const b = n / 10 * TAU, k = n % 2 ? 0.017 : 0.04; return on(Math.sin(b) * k, Math.cos(b) * k); }), V(Math.sin(a), 0, Math.cos(a)), STARS)); }
  return join(parts);
}

// ---- the knives ----
export type KnifeId = 'flint' | 'amber' | 'leaf' | 'long';
const grip = (from: number, long: number, thick: number, tones: Tones, ends: Tones) => [
  soft(put(turned([[0, 0], [thick * 0.8, 0], [thick, long * 0.12], [thick * 0.78, long * 0.45], [thick * 1.08, long * 0.86], [thick * 0.8, long], [0, long * 1.01]], 14, 14), [from, 0.075, 0], [0, 0, -Math.PI / 2]), tones),
  soft(put(turned([[0, -0.015], [thick * 1.25, -0.012], [thick * 1.3, 0.012], [thick * 1.05, 0.03], [0, 0.03]], 8, 14), [from, 0.075, 0], [0, 0, -Math.PI / 2]), ends),
];
const plate = (points: readonly (readonly [number, number])[], thick: number, color: number, z = 0) => part(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false }).translate(0, 0, z - thick / 2), color);
/** Every knife lies along x with its edge on 0, its tip to the left and its grip to the right. `reach` is how much blade there is. */
export const KNIVES: Record<KnifeId, { reach: number; shape: () => THREE.BufferGeometry }> = {
  flint: { reach: 0.52, shape: () => {
    // Chipped stone, tied to a branch.
    const edge = [[-0.3, 0.07], [-0.22, 0.012], [-0.12, 0.02], [-0.04, 0], [0.06, 0.014], [0.15, 0], [0.24, 0.02], [0.26, 0.13], [0.16, 0.2], [0, 0.215], [-0.16, 0.185]] as const, ridge = [[-0.24, 0.085], [-0.1, 0.075], [0.04, 0.07], [0.2, 0.08], [0.23, 0.14], [0.05, 0.175], [-0.12, 0.155]] as const;
    return join([plate(edge, 0.045, 0x8d86a8), plate(ridge, 0.062, 0xaaa3bf), plate([[-0.1, 0.075], [0.04, 0.07], [0.05, 0.175], [-0.12, 0.155]], 0.066, 0xc6c0d2),
      soft(put(tube([[0.2, 0.1, 0], [0.34, 0.11, 0], [0.47, 0.095, 0], [0.62, 0.115, 0]], t => 0.05 - 0.008 * t, 8, 9), O), TONES.bark), ...[0.215, 0.25, 0.285].map(x => soft(put(new THREE.TorusGeometry(0.062, 0.017, 6, 14), [x, 0.1, 0], [0, Math.PI / 2, 0.15]), TONES.cream)),
      soft(put(petal({ long: 0.13, wide: 0.075, thick: 0.014, bend: -0.4 }), [0.55, 0.13, 0.02], [0.2, 0, -0.6]), TONES.leaf, veined)]);
  } },
  amber: { reach: 0.62, shape: () => join([
    plate([[-0.38, 0.09], [-0.27, 0.02], [-0.1, 0], [0.24, 0], [0.24, 0.17], [0.02, 0.205], [-0.2, 0.18]], 0.036, 0xf2a83a), plate([[-0.3, 0.1], [-0.08, 0.075], [0.24, 0.07], [0.24, 0.17], [0.02, 0.205], [-0.2, 0.18]], 0.05, 0xffc862), plate([[-0.14, 0.125], [0.05, 0.115], [0.08, 0.185], [0.02, 0.2], [-0.12, 0.185]], 0.054, 0xffe9a6),
    ...grip(0.25, 0.34, 0.052, TONES.wood, TONES.gold), soft(put(faceBall(12, 9), [0.61, 0.075, 0], O, 0.045), TONES.gold)]) },
  leaf: { reach: 0.72, shape: () => join([...leafBlade(0.74, 0.21), ...curls(0.27), ...grip(0.27, 0.32, 0.05, TONES.teal, TONES.gold), soft(put(turned([[0, 0], [0.05, 0.01], [0.058, 0.04], [0.03, 0.085], [0, 0.1]], 8, 12), [0.59, 0.075, 0], [0, 0, -Math.PI / 2]), TONES.wood)]) },
  long: { reach: 1.75, shape: () => join([...leafBlade(1.78, 0.25), ...curls(0.27), ...grip(0.27, 0.4, 0.055, [0x5a2f6a, 0x9a6cc4, 0xc9a4e8], TONES.gold), soft(put(new THREE.OctahedronGeometry(0.062, 0).toNonIndexed(), [0.71, 0.075, 0]), [0x2f8f98, 0x7fe0dc, 0xe0fffa])]) },
};
/** The haunted sword is the long leaf the other way around: its grip to the left, its tip to the right, and the same side toward you. */
export function sword() {
  const shape = KNIVES.long.shape(), order = shape.index!.array;
  for (const name of ['position', 'normal', 'aOut']) { const list = shape.getAttribute(name).array; for (let i = 0; i < list.length; i += 3) list[i] = -list[i]!; }
  for (let i = 0; i < order.length; i += 3) { const v = order[i + 1]!; order[i + 1] = order[i + 2]!; order[i + 2] = v; }
  return shape;
}
/** A silver leaf, like the blade of the Leafblade in the style pictures. */
function leafBlade(long: number, tall: number) {
  const at = (t: number, up: number): readonly [number, number] => [0.26 - long * t, up], back = (t: number) => tall * (0.62 + 0.38 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)) * (1 - Math.max(0, (t - 0.62) / 0.38) ** 2.2), low = (t: number) => 0.07 * Math.max(0, (t - 0.8) / 0.2) ** 2;
  const ts = Array.from({ length: 17 }, (_, i) => i / 16), rib = (t: number) => (back(t) + low(t)) * 0.47;
  const outline = [...ts.map(t => at(t, low(t))), ...ts.slice(0, -1).reverse().map(t => at(t, back(t)))], upper = [...ts.map(t => at(t, rib(t))), ...ts.slice(0, -1).reverse().map(t => at(t, back(t)))];
  const veins = Math.round(long * 7), out: THREE.BufferGeometry[] = [plate(outline, 0.026, 0xe9f7f2), plate(upper, 0.034, 0xa9d6d2)];
  const line = (a: readonly [number, number], b: readonly [number, number], w: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = w / Math.hypot(dx, dy); out.push(strip([[V(a[0] - dy * k, a[1] + dx * k, 0.02), V(a[0] + dy * k, a[1] - dx * k, 0.02)], [V(b[0], b[1] + w * 0.3, 0.02), V(b[0], b[1] - w * 0.3, 0.02)]], V(0, 0, 1), [0x1f5768, 0x2f7f83, 0x3f9a96])); };
  line(at(0, rib(0)), at(0.97, rib(0.97)), 0.008);
  for (let i = 1; i <= veins; i++) { const t = i / (veins + 1) * 0.86; line(at(t, rib(t)), at(t + 0.075 / long, back(t + 0.075 / long) * 0.86), 0.0045); line(at(t, rib(t)), at(t + 0.065 / long, rib(t) * 0.35), 0.0045); }
  return out;
}
/** Fern curls where the blade meets the grip. */
const curls = (x: number) => [1, -0.55].map(s => soft(tube(Array.from({ length: 12 }, (_, i): Three => { const t = i / 11, a = t * 5.4, r = 0.085 * (1 - t * 0.72); return [x + 0.03 - Math.sin(a) * r, 0.075 + s * (0.155 - Math.cos(a) * r - 0.045), 0]; }), t => 0.017 - 0.005 * t, 26, 7), TONES.gold));

// ---- the ghost ----
const HEAD: Egg = { at: [0, 0.02, 0], size: [0.34, 0.33, 0.3] };
/** A small, calm ghost with a toadstool for a cook's hat. It looks along +z, and its middle is at 0. */
export function ghost(arms = false) {
  const body = rings(26, 40, (t, a) => {
    const y = 0.36 - t * 0.98, low = Math.max(0, (t - 0.45) / 0.55), r = t < 0.38 ? 0.34 * Math.sin(Math.min(1, t / 0.38) * Math.PI / 2) ** 0.75 : 0.34 + 0.05 * Math.sin((t - 0.38) * 3) - 0.13 * low ** 2;
    const fold = 1 + 0.11 * low * Math.cos(a * 6), end = t === 1 ? 0.0 : 1;
    return V(Math.cos(a) * r * fold * end + 0.12 * low ** 2, y - 0.05 * low * Math.cos(a * 6 + 0.4) + (end ? 0 : 0.14), Math.sin(a) * r * 0.9 * fold * end - 0.1 * low ** 2);
  });
  const cool = new THREE.Color(0x7cc8d8), arm = (s: number) => soft(put(turned([[0, 0], [0.055, 0.01], [0.075, 0.09], [0.06, 0.2], [0, 0.24]], 10, 14), [s * 0.29, -0.16, 0.12], [1.15, s * 0.5, 0]), [0x8ecad8, 0xd4f1ef, 0xffffff]);
  const face = [-1, 1].flatMap(s => [...onEgg(HEAD, s * 0.115, 0.01, 0.012, eye(0.1, 0.135)), ...onEgg(HEAD, s * 0.205, -0.085, 0.012, [spot(0xf5a3ba, O, [0.044, 0.027, 0.014])])]);
  const mouth = onEgg(HEAD, 0, -0.08, 0.022, [bare(soft(tube([[-0.032, 0.008, 0], [0, -0.01, 0.004], [0.032, 0.008, 0]], () => 0.0085, 6, 5), [MARK, MARK, MARK]))]);
  return join([soft(even(body, 0.35), [0x86c6d6, 0xd0f0ee, 0xfbffff], c => { toward(c, cool, 0.6 * Math.max(0, Math.min(1, (-0.12 - c.p.y) / 0.45))); }), ...(arms ? [arm(1), arm(-1)] : []), ...face, ...mouth]);
}
/** One of its arms, from the shoulder at 0: a short, round stub that turns at the shoulder. */
export const ghostArm = () => soft(turned([[0, -0.06], [0.07, -0.04], [0.098, 0.04], [0.094, 0.12], [0.088, 0.18], [0.066, 0.235], [0.03, 0.26], [0, 0.265]], 20, 18), [0x8ecad8, 0xd8f3f1, 0xffffff]);
export function hat() {
  const spots = [[0.2, 0.55, 0.07], [1.5, 0.6, 0.055], [2.8, 0.5, 0.065], [4.1, 0.62, 0.06], [5.3, 0.55, 0.05], [0.9, 0.12, 0.062], [5.7, 0.95, 0.045], [0.75, 0.98, 0.045]] as const;
  const dome = (a: number, up: number): Three => { const e = Math.PI / 2 * (1 - up * 0.8); return [Math.sin(a) * Math.cos(e) * 0.27, 0.085 + Math.sin(e) * 0.19, Math.cos(a) * Math.cos(e) * 0.27]; };
  return join([soft(turned([[0, 0.05], [0.22, 0.03], [0.285, 0.055], [0.27, 0.12], [0.18, 0.235], [0, 0.285]], 16, 28), TONES.coral), soft(turned([[0, -0.06], [0.13, -0.06], [0.145, 0], [0.12, 0.07], [0, 0.07]], 8, 20), TONES.cream),
    ...spots.map(([a, up, size]) => { const [x, y, z] = dome(a, up); return bare(soft(put(faceBall(12, 8), [x, y, z], O, [size * 0.75, size * 0.55, size * 0.75]), TONES.cream)); })]);
}
/** A stub of a candle. What burns is by itself, because it flickers. */
export const candle = (high: number) => soft(turned([[0, 0], [0.085, 0], [0.09, 0.02], [0.062, 0.03], [0.058, high * 0.7], [0.066, high], [0.03, high - 0.012], [0, high - 0.015]], 16, 16), [0xc7a3c9, 0xf3e3ea, 0xffffff]);
export const flame = () => join([soft(rings(10, 12, (t, a) => { const r = 0.045 * Math.sin(Math.PI * t ** 0.6) ** 0.85; return V(Math.cos(a) * r, 0.17 * t, Math.sin(a) * r); }), [0x59b8e8, 0x8fe0ff, 0xd6f7ff]), bare(soft(rings(8, 10, (t, a) => { const r = 0.024 * Math.sin(Math.PI * t ** 0.6) ** 0.85; return V(Math.cos(a) * r, 0.012 + 0.09 * t, 0.028 + Math.sin(a) * r); }), [0xeefbff, 0xffffff, 0xffffff]))]);
/** Small mushrooms that grow from the haunted stump. */
export function toadstools() {
  const one = (x: number, y: number, z: number, size: number, lean: number) => put(join([soft(turned([[0, 0], [0.05, 0], [0.036, 0.09], [0.03, 0.17], [0, 0.18]], 8, 10), TONES.cream), soft(turned([[0, 0.14], [0.11, 0.13], [0.135, 0.155], [0.1, 0.225], [0, 0.27]], 10, 18), [0x4b3a8a, 0x8b78d8, 0xc3b4ff])]), [x, y, z], [0, 0, lean], size);
  return join([one(-1.42, 0.02, 0.62, 1.35, 0.25), one(-1.6, 0, 0.42, 0.95, 0.4), one(-1.2, 0.0, 0.86, 0.8, 0.1), one(1.52, 0.02, 0.62, 1.15, -0.25), one(1.36, 0, 0.82, 0.8, -0.1)]);
}
/** A little star, for sparkles. */
export const sparkle = () => join([1, -1].map(s => mark(V(0, 0, s * 0.012), Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, k = i % 2 ? 0.42 : 1; return V(Math.sin(a) * k, Math.cos(a) * k, 0); }), V(0, 0, s), [0xffdf86, 0xfff3c0, 0xffffff])));
export const juice = () => soft(faceBall(8, 6), RUBY);
export const leaflet = () => soft(petal({ long: 1, wide: 0.55, thick: 0.05, bend: 0.4, rows: 4, sides: 5 }), TONES.leaf, veined);
