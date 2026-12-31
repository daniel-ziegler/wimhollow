// The shapes of what homes are built of, in plain wood and in the styles of the five furniture packs: walls with and without a window, posts, doors, floors, raised floors, stairs and roofs.
// The looks of the packs are those of the rooms that their furniture was drawn in.
import * as THREE from 'three';
import { STORY } from '../../rules/flights';
import { DECK, type Style } from '../../rules/house';
import { outlineOf, partNamed } from '../../rules/floor-parts';
import type { Form } from '../../rules/wall-forms';
import { COLORS } from './palette';
import { bare, join, part, put } from './shapes';
import { board, soft, type Tones } from './soft';
import { runOf } from './yard';

const { woods, teals, golds, iron } = COLORS;
/** How high a wall is. */
export const TALL = 1.75;
/** How high what is left of one is, where it would hide the room that you are in. */
export const LOW = 0.3;
const QUARTER = Math.PI / 2, BEAM = 0.13;
type Way = 'boards' | 'bricks' | 'upright' | 'slabs' | 'plaster' | 'planks';
interface Look { wall: Way; tones: readonly Tones[]; trim: Tones; bar: Tones; door: Tones; floor: 'boards' | 'flags' | 'checks'; ground: readonly [number, number, number]; base: Tones; roof: readonly number[] }
export const LOOKS: { readonly [S in Style]: Look } = {
  '': { wall: 'boards', tones: [[woods[1], woods[2], woods[3]], [woods[0], woods[1], woods[2]]], trim: [0x40262f, woods[0], woods[1]], bar: [woods[0], woods[1], woods[2]], door: [teals[0], teals[1], teals[2]], floor: 'boards', ground: [woods[1], woods[3], woods[2]], base: [0x6a6283, 0xa59aa0, 0xc9bda6], roof: [0x9c5a3e, 0xa9654a, 0x8d4f3a, 0xb0714a] },
  stone: { wall: 'bricks', tones: [[0x6f6888, 0xaba0a8, 0xd0c5b8]], trim: [0x5e3a35, 0x96583c, 0xbd7c50], bar: [0x1f5768, 0x3f918f, 0x7cc7b4], door: [0x1f5768, 0x3f918f, 0x7cc7b4], floor: 'flags', ground: [0x857a92, 0xcbbdb2, 0xbdb0ac], base: [0x6f6888, 0xaba0a8, 0xd0c5b8], roof: [0xe0573f, 0xd24c3b, 0xec6a49, 0xc94637] },
  leaf: { wall: 'upright', tones: [[0x5a4a3a, 0x9a7a52, 0xbf9e6c]], trim: [0x4a3530, 0x74503a, 0x9a7050], bar: [0x2c6248, 0x559456, 0x86b866], door: [0x2c6248, 0x559456, 0x86b866], floor: 'boards', ground: [0x7a5a40, 0xcda66c, 0xbf9860], base: [0x55604e, 0x8c9470, 0xb0b68a], roof: [0x5c9a52, 0x4d8a4c, 0x74ad5a, 0x86b866] },
  mush: { wall: 'plaster', tones: [[0x7a6a9c, 0xc6b6d2, 0xe0d2e4]], trim: [0x3c2850, 0x64467c, 0x8a68a0], bar: [0x8c3a4c, 0xd0564c, 0xf08a68], door: [0x8c3a4c, 0xd0564c, 0xf08a68], floor: 'boards', ground: [0x5e4250, 0xb0867a, 0xa1786f], base: [0x4c4068, 0x7a6c94, 0x9c90b0], roof: [0xd8503f, 0xcf4840, 0xf6e6cf, 0xdf5a45, 0xd24a40] },
  shore: { wall: 'planks', tones: [[0x7c8ea0, 0xd8d8cc, 0xf2ede0]], trim: [0x1b5262, 0x33808a, 0x62aeac], bar: [0xa8443c, 0xe06c54, 0xf89a78], door: [0xa8443c, 0xe06c54, 0xf89a78], floor: 'boards', ground: [0x8a6848, 0xd3ae7e, 0xc49d6c], base: [0x7a6c70, 0xb4a294, 0xd4c4ac], roof: [0x3f918f, 0x357f82, 0x59b3a4, 0x4a9f9a] },
  spirit: { wall: 'slabs', tones: [[0x8088b0, 0xc4c8d8, 0xe2e4e6]], trim: [0x8a5534, 0xd09a55, 0xf6cf86], bar: [0x242a5a, 0x3f4f92, 0x6d86c4], door: [0x242a5a, 0x3f4f92, 0x6d86c4], floor: 'checks', ground: [0x7a82aa, 0xdedfe2, 0xb9bfd2], base: [0x6a7098, 0xa8aec4, 0xcfd2dc], roof: [0x3f4f92, 0x475a9e, 0x374588, 0x5468aa] },
};
/** From 0 to 1, always the same for the same numbers. */
const roll = (a: number, b: number) => { const k = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return k - Math.floor(k); };
const shade = (color: number, by: number) => new THREE.Color(color).multiplyScalar(by).getHex();
/** One softly painted box. `by` makes it a little lighter or darker. */
const box = (w: number, h: number, d: number, tones: Tones, [x, y, z]: readonly [number, number, number], turn = 0, by = 1, round = 0.018) =>
  soft(put(board(w, h, d, Math.min(round, w / 2.2, h / 2.2, d / 2.2)), [x, y, z], [0, turn, 0]), tones.map(c => shade(c, by)) as unknown as Tones);

// ---- walls ----
const HOLE = { half: 0.28, low: 0.78, high: 1.36 };
interface Bit { a: number; b: number; low: number; high: number; deep: number; tones: Tones; by: number; /** Whether a gap shows at each end: not where it goes on in the next piece of wall. */ open: readonly [boolean, boolean] }
/** Pieces side by side in a row, `each` long, that go on beyond the ends of the wall in the same way. */
function course(long: number, each: number, off: number, low: number, high: number, deep: number, tones: readonly Tones[], seed: number, vary = 0.14): Bit[] {
  const count = Math.max(1, Math.round(long / each)), wide = long / count, bits: Bit[] = [];
  for (let k = off ? -1 : 0; k < count; k++) {
    const a = (k + off) * wide, b = a + wide, n = (k + count) % count;
    bits.push({ a: Math.max(0, a), b: Math.min(long, b), low, high, deep, tones: tones[n % tones.length]!, by: 1 - vary / 2 + vary * roll(seed, n), open: [a > -1e-6, b < long + 1e-6] });
  }
  return bits;
}
/** Takes the hole of a window out. */
function pierced(bits: Bit[], middle: number): Bit[] {
  const l = middle - HOLE.half, r = middle + HOLE.half, { low, high } = HOLE;
  return bits.flatMap(q => {
    if (q.b <= l || q.a >= r || q.high <= low || q.low >= high) return [q];
    const a = Math.max(q.a, l), b = Math.min(q.b, r);
    return [{ ...q, b: l }, { ...q, a: r }, { ...q, a, b, high: low }, { ...q, a, b, low: high }].filter(p => p.b - p.a > 0.02 && p.high - p.low > 0.02);
  });
}
/** low: only its very bottom, where the whole wall would hide the room that you are in (low.ts). */
export function wallShape(style: Style, form: Form, pane: boolean, low = false): THREE.BufferGeometry {
  const { wall, tones, trim, bar, base } = LOOKS[style], { long, at, bend } = runOf(form), top = TALL - BEAM, bits: Bit[] = [], dark = tones.map(([deep]): Tones => [shade(deep, 0.7), shade(deep, 0.8), shade(deep, 0.95)]);
  const rail = (low: number, high: number, deep: number, of = trim) => bits.push({ a: 0, b: long, low, high, deep, tones: of, by: 1, open: [false, false] });
  const feet = (low: number) => { bits.push(...course(long, 0.33, 0, 0, low / 2, 0.2, [base], 1), ...course(long, 0.4, 0.5, low / 2, low, 0.2, [base], 2)); };
  if (low) { const of = wall === 'bricks' || wall === 'slabs' ? tones[0]! : wall === 'plaster' ? trim : base; rail(0, LOW - 0.07, 0.1, dark[0]); bits.push(...course(long, 0.33, 0, 0, (LOW - 0.07) / 2, 0.19, [of], 1), ...course(long, 0.4, 0.5, (LOW - 0.07) / 2, LOW - 0.07, 0.19, [of], 2)); }
  else if (wall === 'bricks') { rail(0, top, 0.1, dark[0]); const rows = 7; for (let i = 0; i < rows; i++) bits.push(...course(long, 0.5, i % 2 ? 0.5 : 0, i * top / rows, (i + 1) * top / rows, 0.17, tones, i + 3)); }
  else if (wall === 'slabs') { rail(0.12, top, 0.12, dark[0]); rail(0, 0.13, 0.2, base); for (let i = 0; i < 2; i++) bits.push(...course(long, 1, i ? 0.5 : 0, i ? 0.87 : 0.13, i ? top : 0.87, 0.16, tones, i + 3, 0.04)); }
  else if (wall === 'plaster') { rail(0.5, top, 0.12, tones[0]); rail(0, 0.5, 0.1, dark[0]); bits.push(...course(long, 0.25, 0, 0, 0.5, 0.17, [trim], 5)); rail(0.5, 0.58, 0.21); }
  else if (wall === 'planks') { feet(0.2); rail(0.2, top, 0.1, dark[0]); const rows = 8, h = (top - 0.2) / rows; for (let i = 0; i < rows; i++) bits.push(...course(long, 1, roll(i, 4) * 0.8 + 0.1, 0.2 + i * h, 0.2 + (i + 1) * h, 0.15, tones, i + 3, 0.07)); }
  else { const high = style ? 0.2 : 0.37; feet(high); rail(high, top, 0.08, dark[0]); bits.push(...course(long, style ? 0.33 : 0.25, 0, high, top, 0.13, tones, 6, style ? 0.16 : 0.05)); if (!style) rail(0.37, 0.46, 0.18); }
  if (low) rail(LOW - 0.07, LOW, 0.21); else rail(top, TALL, 0.23);
  const made: THREE.BufferGeometry[] = [], gap = 0.006, middle = long / 2;
  for (const q of pane && !low ? pierced(bits, middle) : bits) {
    const pieces = bend ? Math.ceil((q.b - q.a) / 0.27) : 1;
    for (let i = 0; i < pieces; i++) {
      const a = q.a + (q.b - q.a) * i / pieces + (i === 0 && q.open[0] ? gap : 0), b = q.a + (q.b - q.a) * (i + 1) / pieces - (i === pieces - 1 && q.open[1] ? gap : 0), [x, z, turn] = at((a + b) / 2);
      // On a curve each reaches a little into the next, so that no gap shows outside.
      made.push(box(b - a + (bend && pieces > 1 ? 0.02 : 0), q.high - q.low - (q.deep > 0.12 && q.deep < 0.2 ? 0.01 : 0), q.deep, q.tones, [x, (q.low + q.high) / 2, z], turn, q.by, pieces > 1 || !q.open[0] || !q.open[1] ? 0.006 : 0.018));
    }
  }
  if (pane && !low) {
    const [x, z, turn] = at(middle), { half, low, high } = HOLE, tall = high - low, y = (low + high) / 2, deep = bend ? 0.32 : 0.24, frame: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) frame.push(box(0.09, tall + 0.06, deep, trim, [s * (half + 0.02), y, 0]));
    frame.push(box(half * 2 + 0.24, 0.09, deep + 0.06, trim, [0, low - 0.02, 0]), box(half * 2 + 0.2, 0.09, deep + 0.02, trim, [0, high + 0.02, 0]), box(0.04, tall, 0.06, bar, [0, y, 0]), box(half * 2, 0.04, 0.06, bar, [0, y + 0.02, 0]));
    frame.push(bare(box(half * 2, tall, 0.02, [0x9fd4e2, 0xbfe6e6, 0xe6f8ea], [0, y, 0])));
    made.push(put(join(frame), [x, 0, z], [0, turn, 0]));
  }
  return join(made);
}
/** Where walls meet or end. */
export function postShape(style: Style, x: number, z: number, low = false): THREE.BufferGeometry {
  const { trim } = LOOKS[style];
  if (low) return join([box(0.24, LOW + 0.03, 0.24, trim, [x, LOW / 2 + 0.015, z]), box(0.28, 0.06, 0.28, trim, [x, LOW + 0.04, z], 0, 0.92)]);
  return join([box(0.24, TALL + 0.04, 0.24, trim, [x, TALL / 2 + 0.02, z]), box(0.3, 0.08, 0.3, trim, [x, TALL + 0.05, z], 0, 0.92)]);
}
/** The end where the other half of a double door is, along x: 1, -1, or 0 for a door by itself. */
export type Half = -1 | 0 | 1;
/** The beam over a door is a look of its own, because it never moves. The one over a double door is stronger, and its two halves meet at a stone with a gem. */
export function doorBeam(style: Style, long: number, half: Half = 0) {
  const { trim, base } = LOOKS[style];
  if (!half) return join([box(long + 0.02, 0.15, 0.28, trim, [0, TALL - 0.055, 0], 0, 0.94)]);
  const mid = half * long / 2;
  return join([box(long + 0.02, 0.2, 0.3, trim, [0, TALL - 0.04, 0], 0, 0.94), box(long * 0.62, 0.07, 0.34, trim, [half * long * 0.19, TALL + 0.09, 0], 0, 1.06),
    // Each half draws half of the stone.
    box(0.14, 0.32, 0.38, base, [mid - half * 0.07, TALL - 0.02, 0], 0, 1.05), bare(put(part(new THREE.OctahedronGeometry(0.075), golds[1]!), [mid, TALL, 0.2], [0, 0, 0], [0.9, 1.15, 0.5])), bare(put(part(new THREE.OctahedronGeometry(0.075), golds[1]!), [mid, TALL, -0.2], [0, 0, 0], [0.9, 1.15, 0.5]))]);
}
/** half: with the other half of a double door at that end, both are one wide gate with its handles in the middle, and each turns at its outer side. */
export function doorShape(style: Style, open: boolean, long: number, low = false, half: Half = 0): THREE.BufferGeometry {
  const { trim, door, base } = LOOKS[style], high = low ? LOW + 0.05 : TALL - (half ? 0.14 : 0.13), metal: Tones = style === '' ? [shade(iron, 0.7), iron, shade(iron, 1.3)] : [shade(door[0], 0.8), door[0], door[1]];
  // From its hinge at 0 to its other side, along x.
  const side = half || 1, hinge = -side * (long / 2 - 0.12), wide = half ? long - 0.125 : long - 0.24, at = (far: number) => side * far, planks = half ? 4 : 3, each = wide / planks;
  const leaf = [...Array.from({ length: planks }, (_, i) => box(each - 0.007, high - 0.07, 0.08, door, [at((i + 0.5) * each), high / 2 + 0.03, 0], 0, i % 2 ? 1.06 : 0.95)), ...(low ? [] : half ? [0.22, high - 0.2] : [0.4, high - 0.32]).map(y => box(wide - 0.04, 0.09, 0.12, metal, [at(wide / 2), y, 0]))];
  if (half && !low) {
    // A slanting board on each half, so that both together make a point at the top, and a long handle.
    const rise = high - 0.52, run = wide - 0.16, lean = Math.atan2(rise, run) * side;
    leaf.push(put(box(Math.hypot(rise, run), 0.085, 0.115, metal, [0, 0, 0]), [at(wide / 2), high / 2 + 0.01, 0], [0, 0, lean]), box(0.07, high - 0.12, 0.125, trim, [at(wide - 0.035), high / 2 + 0.03, 0]));
    for (const z of [-0.085, 0.085]) leaf.push(soft(new THREE.CapsuleGeometry(0.026, 0.24, 4, 10).translate(at(wide - 0.1), 0.86, z), [golds[0], golds[1], golds[2]]), ...[0.74, 0.98].map(y => soft(new THREE.SphereGeometry(0.036, 8, 6).translate(at(wide - 0.1), y, z * 0.9), [golds[0], golds[1], golds[2]])));
  } else if (!low) leaf.push(...[-0.07, 0.07].map(z => soft(new THREE.SphereGeometry(0.045, 10, 8).translate(at(wide - 0.11), 0.8, z), [golds[0], golds[1], golds[2]])));
  return join([...[-1, 1].filter(s => s !== half).map(s => box(half ? 0.16 : 0.13, high, half ? 0.28 : 0.24, trim, [s * (long / 2 - 0.06), high / 2, 0])), box(half ? long : wide, 0.06, 0.24, base, [0, 0.03, 0]),
    // It turns around its hinge, to the front.
    ...leaf.map(p => put(p, [hinge, 0, open ? 0.05 : 0], [0, open ? -side * QUARTER : 0, 0]))]);
}

// ---- floors ----
type P = readonly [number, number];
interface Slab { x0: number; x1: number; z0: number; z1: number; color: number }
/** What lies on a square of this size, from 0 on. It goes on in the next one. */
function pattern(style: Style, side = 1): Slab[] {
  const { floor, ground: [, main, other] } = LOOKS[style], g = 0.0025 / side, all: Slab[] = [];
  const add = (x0: number, x1: number, z0: number, z1: number, color: number) => all.push({ x0: x0 * side, x1: x1 * side, z0: z0 * side, z1: z1 * side, color });
  if (floor === 'checks') for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) add(i / 2 + g, (i + 1) / 2 - g, k / 2 + g, (k + 1) / 2 - g, (i + k) % 2 ? other : main);
  // In every row one stone goes on beyond the edge.
  else if (floor === 'flags') for (const [z0, z1, cuts, a, b] of [[0, 0.5, [0.3, 0.86], 1, 0.94], [0.5, 1, [0.12, 0.6], 0.97, 1.04]] as const) {
    add(cuts[0] + g, cuts[1] - g, z0 + g, z1 - g, shade(main, a)); add(0, cuts[0] - g, z0 + g, z1 - g, shade(other, b)); add(cuts[1] + g, 1, z0 + g, z1 - g, shade(other, b));
  } else if (!style) for (let i = 0; i < 4; i++) { const joint = i % 2 ? 0.59 : 0.41; add(i / 4 + g, (i + 1) / 4 - g, 0.005, joint, i % 2 ? main : other); add(i / 4 + g, (i + 1) / 4 - g, joint, 0.995, i % 2 ? other : main); }
  else for (let i = 0; i < 5; i++) { const joint = [0.3, 0.75, 0.12, 0.55, 0.9][i]!, a = shade(i % 2 ? other : main, 0.97 + 0.07 * roll(i, 8)); add(i / 5 + g, (i + 1) / 5 - g, 0, joint - g, a); add(i / 5 + g, (i + 1) / 5 - g, joint + g, 1, shade(a, 0.97)); }
  return all;
}
/** A flat piece with this outline, whose top is `top` high. */
const flat = (line: readonly P[], color: number, top = 0.05) => part(new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, z))), { depth: 0.05, bevelEnabled: false }).rotateX(QUARTER), color, 0, top, 0);
/** Without an ink line where a board is cut in two at the edge of a tile, which lies this far from the middle, because its other half goes on there. */
function seamless(shape: THREE.BufferGeometry, edge: number): THREE.BufferGeometry {
  const at = shape.getAttribute('position'), out = shape.getAttribute('aOut'), way = new THREE.Vector3(), cut = (v: number) => Math.abs(Math.abs(v) - edge) < 1e-4;
  shape.computeBoundingBox(); const middle = shape.boundingBox!.getCenter(new THREE.Vector3());
  for (let i = 0; i < at.count; i++) {
    way.fromBufferAttribute(out, i); const x = at.getX(i), z = at.getZ(i), long = way.length(), sideways = cut(x), along = cut(z);
    if (!sideways && !along) continue;
    // There the line goes under the board. Along the other edges it stays.
    way.set(sideways ? 0 : way.x, 0, along ? 0 : way.z); if (way.lengthSq() > 1e-6) way.setLength(long);
    // Which way is in follows from the board's own middle.
    out.setXYZ(i, way.x + (sideways ? Math.sign(middle.x - x) * 0.4 : 0), -0.5, way.z + (along ? Math.sign(middle.z - z) * 0.4 : 0));
  }
  return shape;
}
const joined = (parts: THREE.BufferGeometry[]) => (parts.length ? join(parts) : new THREE.BufferGeometry());
const straightFloor = (style: Style) => pattern(style).map(({ x0, x1, z0, z1, color }) => part(new THREE.BoxGeometry(x1 - x0, 0.05, z1 - z0), color, (x0 + x1) / 2 - 0.5, 0.025, (z0 + z1) / 2 - 0.5));
export const floorShape = (style: Style) => join(straightFloor(style));
/** One that ends at a slanting or curved wall. Its pattern is the one of the floor beside it, so beside a turned one it is turned too. */
export function cutFloor(style: Style, word: string): THREE.BufferGeometry {
  const piece = partNamed(word), half = Math.SQRT1_2;
  if (piece.lay) {
    const all = outlineOf(piece)?.map(([a, b]): P => [a - 0.5, b - 0.5]);
    return joined(all ? [-0.5, 0.5].filter((_, n) => piece.halves![n]).flatMap(cx => {
      const cz = piece.lay === 1 ? cx : -cx;
      return pattern(style, Math.SQRT2).flatMap(({ x0, x1, z0, z1, color }) => {
        // The inverse of how slantedFloor() turns its boards.
        const u = (cx - cz) * half + half, v = (cx + cz) * half + half, line = within(within(within(within(all, half, -half, x0 + u - 2 * half), -half, half, 2 * half - x1 - u), half, half, z0 + v - 2 * half), -half, -half, 2 * half - z1 - v);
        return line.length > 2 && areaOf(line) > 1e-4 ? [seamless(flat(line, color, 0.057), 0.5)] : [];
      });
    }) : []);
  }
  return joined(pattern(style).flatMap(({ x0, x1, z0, z1, color }) => { const line = outlineOf(piece, x0, x1, z0, z1); return line ? [flat(line.map(([a, b]): P => [a - 0.5, b - 0.5]), color)] : []; }));
}
const areaOf = (line: readonly P[]) => Math.abs(line.reduce((sum, [x, z], i) => { const [a, b] = line.at(i - 1)!; return sum + a * z - x * b; }, 0)) / 2;
/** What is left of an outline where dx * x + dz * z is above `from`. */
function within(line: readonly P[], dx: number, dz: number, from = 0): P[] {
  return line.flatMap((b, i): P[] => {
    const a = line.at(i - 1)!, da = a[0] * dx + a[1] * dz - from, db = b[0] * dx + b[1] * dz - from, t = da / (da - db);
    return [...(da * db < -1e-12 ? [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as P] : []), ...(db >= -1e-9 ? [b] : [])];
  });
}
/**
 * A floor turned by 45 degrees, around its middle. corners: in which of its four tiles it lies (wholeCorners in rules/floor-parts.ts).
 * It is a little higher than the others, so that it lies on top where a straight one reaches under it.
 */
const slantedFloor = (style: Style, corners: string) => pattern(style, Math.SQRT2).flatMap(({ x0, x1, z0, z1, color }) => {
  const half = Math.SQRT1_2, line = ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).map(([a, b]): P => { const u = a - half, v = b - half; return [(u + v) * half, (v - u) * half]; });
  const parts = corners === '1111' ? [line] : ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).flatMap(([sx, sz], n) => (corners[n] === '1' ? [within(within(line, sx, 0), 0, sz)] : [])).filter(p => p.length > 2);
  return parts.map(p => (corners === '1111' ? flat(p, color, 0.057) : seamless(flat(p, color, 0.057), 0)));
});
export const turnedFloor = (style: Style, corners = '1111') => joined(slantedFloor(style, corners));
/** A raised floor. Its boards lie at 0, and the stones under them reach down to the ground. */
export function deckShape(style: Style, slanted: boolean): THREE.BufferGeometry {
  const { base } = LOOKS[style], long = slanted ? Math.SQRT2 : 1, turn = slanted ? QUARTER / 2 : 0, skirt: THREE.BufferGeometry[] = [box(long, DECK - 0.01, long, [shade(base[0], 0.7), base[0], base[0]], [0, -DECK / 2 - 0.005, 0], 0, 1, 0.004)];
  for (let side = 0; side < 4; side++) for (let row = 0; row < 2; row++) for (const { a, b, by, open } of course(long, 0.5, row ? 0.5 : 0, 0, 1, 1, [base], row + 1)) {
    const l = a + (open[0] ? 0.005 : 0), r = b - (open[1] ? 0.005 : 0);
    skirt.push(put(box(r - l, DECK / 2 - 0.01, 0.12, base, [(l + r) / 2 - long / 2, -DECK * (0.75 - row / 2), long / 2], 0, by), [0, 0, 0], [0, side * QUARTER, 0]));
  }
  return join([put(join(skirt), [0, 0, 0], [0, turn, 0]), ...(slanted ? slantedFloor(style, '1111') : straightFloor(style))]);
}
/** A floor of an upper story: the same boards, and what holds them, which is the ceiling of the room below. */
export function slabShape(style: Style, slanted: boolean): THREE.BufferGeometry {
  const { trim } = LOOKS[style], long = slanted ? Math.SQRT2 : 1;
  return join([put(box(long + 0.02, 0.1, long + 0.02, trim, [0, -0.02, 0]), [0, 0, 0], [0, slanted ? QUARTER / 2 : 0, 0]), ...(slanted ? slantedFloor(style, '1111') : straightFloor(style))]);
}
/** The large stairs, up toward -z from the ground to the next story, with a rail on each side. */
export function flightShape(style: Style, slanted: boolean): THREE.BufferGeometry {
  const { base, trim, tones, ground: [deep, main], floor } = LOOKS[style], long = slanted ? 2 * Math.SQRT2 : 3, wide = (slanted ? Math.SQRT2 : 1) - 0.1, parts: THREE.BufferGeometry[] = [], steps = 9, each = long / steps, tread: Tones = floor === 'boards' ? [deep, main, shade(main, 1.12)] : [base[1], main, shade(main, 1.05)], body = tones[0]!;
  for (let i = 0; i < steps; i++) {
    const front = long / 2 - i * each, high = (i + 1) * STORY / steps;
    parts.push(box(wide - 0.06, high - 0.05, each + 0.004, body, [0, (high - 0.05) / 2, front - each / 2], 0, 0.9 + (i % 3) * 0.06), box(wide, 0.06, each + 0.04, tread, [0, high - 0.025, front - each / 2 + 0.02]));
  }
  // The rails follow the steps, on posts.
  const lean = Math.atan2(STORY, long), rail = 0.5, length = Math.hypot(STORY, long);
  for (const s of [-1, 1]) {
    const x = s * (wide / 2 + 0.005);
    parts.push(put(box(0.08, 0.075, length, trim, [0, 0, 0]), [x, STORY / 2 + rail + 0.05, 0], [lean, 0, 0]));
    for (let i = 0; i <= 4; i++) { const z = long / 2 - 0.06 - (long - 0.12) * i / 4, foot = Math.max(0, (long / 2 - z) / long * STORY - 0.1), top = (long / 2 - z) / long * STORY + rail + (i % 4 ? 0.04 : 0.16); parts.push(box(i % 4 ? 0.06 : 0.1, top - foot, i % 4 ? 0.06 : 0.1, trim, [x, (foot + top) / 2, z])); }
  }
  return put(join(parts), [0, 0, 0], [0, slanted ? QUARTER / 2 : 0, 0]);
}
/** Three steps up toward -z, from the ground to a raised floor. */
export function stairsShape(style: Style, slanted: boolean): THREE.BufferGeometry {
  const { base, trim, ground: [deep, main], floor } = LOOKS[style], long = slanted ? Math.SQRT2 : 1, wide = long - 0.06, parts: THREE.BufferGeometry[] = [], steps = 3, tread: Tones = floor === 'boards' ? [deep, main, shade(main, 1.12)] : [base[1], main, shade(main, 1.05)];
  for (let i = 0; i < steps; i++) {
    const front = long * (0.5 - i / steps), high = (i + 1) * DECK / steps;
    parts.push(box(wide - 0.08, high - 0.05, front + long / 2, base, [0, (high - 0.05) / 2, (front - long / 2) / 2], 0, 0.94 + i * 0.05), box(wide, 0.06, long / steps + 0.05, tread, [0, high - 0.02, front - long / steps / 2 + 0.02]));
  }
  for (const s of [-1, 1]) parts.push(box(0.07, DECK - 0.04, 0.1, trim, [s * (wide / 2 - 0.02), (DECK - 0.04) / 2, -long / 2 + 0.06]));
  return put(join(parts), [0, 0, 0], [0, slanted ? QUARTER / 2 : 0, 0]);
}

// ---- roofs ----
/** How steep a roof is, how far it reaches out over the walls, and how high it is right over them: so high that not even a post reaches through it. */
const SLOPE = 0.62, EAVES = 0.24, FOOT = TALL + 0.31;
/** Something with this outline from above, whose top and bottom are this high. */
function plate(line: readonly P[], top: (x: number, z: number) => number, under: (x: number, z: number) => number, color: number): THREE.BufferGeometry {
  const at: number[] = [], add = (p: P, high: (x: number, z: number) => number) => at.push(p[0], high(p[0], p[1]), p[1]);
  const area = line.reduce((sum, [x, z], i) => { const [a, b] = line.at(i - 1)!; return sum + a * z - x * b; }, 0), all = area > 0 ? [...line].reverse() : line;
  all.forEach((b, i) => {
    const a = all.at(i - 1)!;
    if (i > 1) { add(all[0]!, top); add(a, top); add(b, top); add(all[0]!, under); add(b, under); add(a, under); }
    add(a, under); add(b, under); add(b, top); add(a, under); add(b, top); add(a, top);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return part(g, color);
}
/** One tile of a roof, from the word that rules/roofs.ts gives it. */
export function roofShape(style: Style, word: string): THREE.BufferGeometry {
  const { roof, trim, tones } = LOOKS[style], long = word.endsWith('t') ? Math.SQRT2 : 1, half = long / 2, away = [...word.slice(0, 9)].map(c => parseInt(c, 36) / 2 * long), parts: THREE.BufferGeometry[] = [], gable = word[13] === 'g', ROW = long / (long > 1 ? 6 : 4);
  // On the sides without a neighbor it reaches out: down along a slope, and level past a gable.
  const [left, right, back, front] = [...word.slice(9, 13)].map(Number) as [number, number, number, number], out = { left: left === 1, right: right === 1, back: back === 1, front: front === 1 };
  const point = (i: number): [number, number, number] => {
    const col = i % 3, row = Math.floor(i / 3); let x = (col - 1) * half, z = (row - 1) * half, far = 0;
    if (col === 0 && out.left) { x -= EAVES; if (!gable) far = 1; } if (col === 2 && out.right) { x += EAVES; if (!gable) far = 1; } if (row === 0 && out.back) { z -= EAVES; far = 1; } if (row === 2 && out.front) { z += EAVES; far = 1; }
    return [x, away[i]! - far * EAVES, z];
  };
  const middle = point(4), slopes: { line: P[]; high: (x: number, z: number) => number; gx: number; gz: number }[] = [];
  for (const [a, m, b] of [[0, 1, 2], [2, 5, 8], [8, 7, 6], [6, 3, 0]] as const) {
    const sides = [[a, m], [m, b]].map(([p, q]) => {
      const A = point(p!), B = point(q!), ax = A[0] - middle[0], az = A[2] - middle[2], bx = B[0] - middle[0], bz = B[2] - middle[2], ah = A[1] - middle[1], bh = B[1] - middle[1], whole = ax * bz - az * bx;
      return { line: [[middle[0], middle[2]], [A[0], A[2]], [B[0], B[2]]] as P[], gx: (ah * bz - az * bh) / whole, gz: (ax * bh - ah * bx) / whole };
    });
    const [l, r] = sides as [typeof sides[0], typeof sides[0]], one = Math.hypot(l.gx - r.gx, l.gz - r.gz) < 1e-6;
    for (const { line, gx, gz } of one ? [{ ...l, line: [...l.line, r.line[2]!] }] : sides) slopes.push({ line, gx, gz, high: (x, z) => FOOT + SLOPE * (middle[1] + gx * (x - middle[0]) + gz * (z - middle[2])) });
  }
  for (const { line, gx, gz, high } of slopes) {
    parts.push(plate(line, (x, z) => high(x, z) - 0.02, (x, z) => high(x, z) - 0.09, trim[1]), bare(plate(line, (x, z) => high(x, z), (x, z) => high(x, z) - 0.03, shade(roof[0]!, 0.42))));
    const steep = Math.hypot(gx, gz), dx = steep > 1e-6 ? -gx / steep : 0, dz = steep > 1e-6 ? -gz / steep : 1, us = line.map(([x, z]) => x * dx + z * dz), vs = line.map(([x, z]) => x * dz - z * dx);
    // Rows of tiles, each lying a little on the row below it. They are counted from the middle of the tile, so they go on in the next one.
    for (let u = Math.floor(Math.min(...us) / ROW); u * ROW < Math.max(...us) - 1e-6; u++) for (let v = Math.floor(Math.min(...vs) / ROW) - 1; v * ROW < Math.max(...vs) - 1e-6; v++) {
      const from = v * ROW + (u % 2 ? ROW / 2 : 0) + 0.007, low = u * ROW;
      let tile = within(within(line, dx, dz, low), -dx, -dz, -low - ROW + 0.014);
      tile = within(within(tile, dz, -dx, from), -dz, dx, -from - ROW + 0.014);
      if (tile.length < 3) continue;
      const lies = (x: number, z: number) => high(x, z) + 0.012 + 0.04 * (x * dx + z * dz - low) / ROW;
      parts.push(bare(plate(tile, lies, (x, z) => high(x, z) - 0.03, shade(roof[Math.floor(roll(((u % 4) + 4) % 4 + (gx ? 5 : 0), ((v % 4) + 4) % 4) * roof.length)]!, 0.96 + 0.08 * roll(u, v)))));
    }
  }
  // The wall under a gable goes up to the roof.
  if (gable) for (const [is, side] of [[left, -1], [right, 1]] as const) if (is) for (const [k, { line, high }] of slopes.entries()) {
    const at = side * (half - 0.001), a = Math.min(...line.map(p => p[1])), b = Math.max(...line.map(p => p[1])), boards = 2;
    if (line.filter(p => Math.sign(p[0]) === side && Math.abs(p[0]) > half - 0.01).length < 2) continue;
    for (let i = 0; i < boards; i++) {
      const from = Math.max(-half, a + (b - a) * i / boards), to = Math.min(half, a + (b - a) * (i + 1) / boards), of = tones[(i + k) % tones.length]!;
      if (to - from > 0.02) parts.push(plate([[at - 0.07, from + 0.004], [at + 0.07, from + 0.004], [at + 0.07, to - 0.004], [at - 0.07, to - 0.004]], (_x, z) => high(at, z) - 0.05, () => TALL - 0.01, shade(of[1], 0.95 + 0.08 * roll(i, k))));
    }
    parts.push(plate([[at - 0.1, -half], [at + 0.1, -half], [at + 0.1, half], [at - 0.1, half]], () => TALL + 0.05, () => TALL - 0.03, trim[1]));
  }
  return long > 1 ? put(join(parts), [0, 0, 0], [0, QUARTER / 2, 0]) : join(parts);
}
