// The shapes of what homes are built of, in plain wood and in the styles of the five furniture packs: walls with and without a window, posts, doors, floors, raised floors, stairs and roofs.
// The looks of the packs are those of the rooms that their furniture was drawn in.
import * as THREE from 'three';
import { LANDING, STORY } from '../../rules/flights';
import { cutsIn, type CutSeen, fallsTo } from '../../rules/roofs';
import { DECK, isArched, WINDOWS, type Cut, type Style } from '../../rules/house';
import { outlineOf, partNamed, WHOLE } from '../../rules/floor-parts';
import { DIAGONAL, formOf, type Form } from '../../rules/wall-forms';
import { COLORS } from './palette';
import { bare, fine, join, part, put } from './shapes';
import { board, soft, type Tones } from './soft';
import { runOf } from './yard';
import { isOther, otherLeaf } from './doors';
import { archLeaf, archShape, archWindow } from './arched';
import { onRoof, strawOn, strawRidge, strawUnder } from './house-roof';

const { woods, teals, golds, iron } = COLORS;
/** How high a wall is. A story is a hair higher (STORY in rules/flights.ts), and what hangs on walls goes by it too (hungAt in rules/furniture.ts). */
export const TALL = 2.19;
/** How high a door is with its beam. The wall goes on over it. */
export const DOOR = 1.84;
/** How high what is left of one is, where it would hide the room that you are in. */
export const LOW = 0.3;
const QUARTER = Math.PI / 2, BEAM = 0.13;
type Way = 'boards' | 'bricks' | 'upright' | 'slabs' | 'plaster' | 'planks' | 'logs' | 'timber' | 'field' | 'stucco';
export interface Look { style?: Style; wall: Way; tones: readonly Tones[]; trim: Tones; bar: Tones; door: Tones; floor: 'boards' | 'flags' | 'checks' | 'tiles'; ground: readonly [number, number, number]; base: Tones; roof: readonly number[] }
/** The stone of houses: warm, so that it doesn't turn blue in the shade. */
const STONE: Tones = [0x85786a, 0xb8a992, 0xdccfb4];
export const LOOKS: { readonly [S in Style]: Look } = {
  '': { wall: 'boards', tones: [[woods[1], woods[2], woods[3]], [woods[0], woods[1], woods[2]]], trim: [0x40262f, woods[0], woods[1]], bar: [woods[0], woods[1], woods[2]], door: [teals[0], teals[1], teals[2]], floor: 'boards', ground: [woods[1], woods[3], woods[2]], base: STONE, roof: [0x9c5a3e, 0xa9654a, 0x8d4f3a, 0xb0714a] },
  stone: { wall: 'bricks', tones: [STONE], trim: [0x5e3a35, 0x96583c, 0xbd7c50], bar: [0x1f5768, 0x3f918f, 0x7cc7b4], door: [0x1f5768, 0x3f918f, 0x7cc7b4], floor: 'flags', ground: [0x8c7f72, 0xd2c5ac, 0xc2b49c], base: STONE, roof: [0xe0573f, 0xd24c3b, 0xec6a49, 0xc94637] },
  leaf: { wall: 'upright', tones: [[0x5a4a3a, 0x9a7a52, 0xbf9e6c]], trim: [0x4a3530, 0x74503a, 0x9a7050], bar: [0x2c6248, 0x559456, 0x86b866], door: [0x2c6248, 0x559456, 0x86b866], floor: 'boards', ground: [0x7a5a40, 0xcda66c, 0xbf9860], base: [0x5e6048, 0x8c9470, 0xb0b68a], roof: [0x5c9a52, 0x4d8a4c, 0x74ad5a, 0x86b866] },
  mush: { wall: 'plaster', tones: [[0x7a6a9c, 0xc6b6d2, 0xe0d2e4]], trim: [0x3c2850, 0x64467c, 0x8a68a0], bar: [0x8c3a4c, 0xd0564c, 0xf08a68], door: [0x8c3a4c, 0xd0564c, 0xf08a68], floor: 'boards', ground: [0x5e4250, 0xb0867a, 0xa1786f], base: [0x4c4068, 0x7a6c94, 0x9c90b0], roof: [0xd8503f, 0xcf4840, 0xf6e6cf, 0xdf5a45, 0xd24a40] },
  shore: { wall: 'planks', tones: [[0x7c8ea0, 0xd8d8cc, 0xf2ede0]], trim: [0x1b5262, 0x33808a, 0x62aeac], bar: [0xa8443c, 0xe06c54, 0xf89a78], door: [0xa8443c, 0xe06c54, 0xf89a78], floor: 'boards', ground: [0x8a6848, 0xd3ae7e, 0xc49d6c], base: [0x7a6c70, 0xb4a294, 0xd4c4ac], roof: [0x3f918f, 0x357f82, 0x59b3a4, 0x4a9f9a] },
  spirit: { wall: 'slabs', tones: [[0x8088b0, 0xc4c8d8, 0xe2e4e6]], trim: [0x8a5534, 0xd09a55, 0xf6cf86], bar: [0x242a5a, 0x3f4f92, 0x6d86c4], door: [0x242a5a, 0x3f4f92, 0x6d86c4], floor: 'checks', ground: [0x7a82aa, 0xdedfe2, 0xb9bfd2], base: [0x6a7098, 0xa8aec4, 0xcfd2dc], roof: [0x3f4f92, 0x475a9e, 0x374588, 0x5468aa] },
  // The plain ones, which everyone has.
  thatch: { wall: 'stucco', tones: [[0xb8a588, 0xf0e2c4, 0xfcf4e0]], trim: [0x4a3026, 0x73503a, 0x9c7452], bar: [0x4a3026, 0x73503a, 0x9c7452], door: [0x1c5560, 0x35808a, 0x68b0aa], floor: 'boards', ground: [0x80603f, 0xc49a68, 0xb48a5a], base: STONE, roof: [0xd9a94f, 0xcf9c45, 0xe8c06c, 0xc8923c] },
  oak: { wall: 'upright', tones: [[0x8f6238, 0xcf9c5e, 0xecc489], [0x875a33, 0xc49054, 0xe2b87c]], trim: [0x5a3c2a, 0x8a6040, 0xb4845a], bar: [0x9c6a3e, 0xc48f58, 0xe2b87c], door: [0x75492a, 0xa9743f, 0xd09c62], floor: 'boards', ground: [0x8f6238, 0xd9ab6d, 0xcb9b5e], base: STONE, roof: [0xb98450, 0xad7845, 0xc4915c, 0xa26e3f] },
  birch: { wall: 'planks', tones: [[0xa08e78, 0xe0d0b2, 0xf6ebd4]], trim: [0x4a3026, 0x73503a, 0x9c7452], bar: [0xa08e78, 0xe6d8bc, 0xf8f0dc], door: [0x9a7f5e, 0xd4b88e, 0xeed9b6], floor: 'boards', ground: [0xa08e78, 0xead9ba, 0xdecbaa], base: [0x8a8276, 0xc4bbaa, 0xe4dcca], roof: [0xa89a86, 0x9c8e7a, 0xb4a692, 0x938672] },
  walnut: { wall: 'logs', tones: [[0x3a2620, 0x6e4a38, 0x94684e], [0x35221d, 0x644232, 0x8a5f47]], trim: [0x2c1c1a, 0x4c3228, 0x6e4a38], bar: [0x4c3228, 0x6e4a38, 0x94684e], door: [0x35221d, 0x5c3c2e, 0x855b44], floor: 'boards', ground: [0x3f2a22, 0x7a5340, 0x6b4737], base: [0x6a6058, 0x968a7c, 0xbcb09e], roof: [0x5a4a46, 0x4e403d, 0x665450, 0x453836] },
  cedar: { wall: 'boards', tones: [[0x7a3f2c, 0xb86a48, 0xda9068], [0x713827, 0xac5f3f, 0xce845c]], trim: [0x4f2a22, 0x7a4430, 0xa66446], bar: [0x7a4430, 0xa66446, 0xce845c], door: [0x5c3024, 0x8e4e36, 0xb87452], floor: 'boards', ground: [0x713827, 0xc07850, 0xb16a45], base: STONE, roof: [0x6f7a5a, 0x64704f, 0x7c8866, 0x5a6548] },
  sage: { wall: 'planks', tones: [[0x5c7058, 0x9ab08c, 0xc2d2b0]], trim: [0xa89c84, 0xe8dfc8, 0xfaf4e4], bar: [0xa89c84, 0xf0e8d4, 0xfcf8ec], door: [0x46604c, 0x74947a, 0xa0ba9e], floor: 'boards', ground: [0x8a7258, 0xccb08a, 0xbea07a], base: STONE, roof: [0x7a6a5c, 0x6e5f52, 0x867668, 0x64564a] },
  cream: { wall: 'timber', tones: [[0xb8a588, 0xf0e2c4, 0xfcf4e0]], trim: [0x4a3026, 0x73503a, 0x9c7452], bar: [0x8a6040, 0xb4845a, 0xd2a478], door: [0x5a3c2a, 0x9a6c48, 0xc49464], floor: 'boards', ground: [0x80603f, 0xc49a68, 0xb48a5a], base: STONE, roof: [0xc27a50, 0xb56e47, 0xcf8a60, 0xa8643f] },
  clay: { wall: 'bricks', tones: [[0x8a4632, 0xc4714f, 0xe29a74], [0x80402e, 0xb66546, 0xd48c68]], trim: [0x6a4a38, 0xa47c5c, 0xcaa480], bar: [0xb8a588, 0xf0e2c4, 0xfcf4e0], door: [0x4c4a3c, 0x7c7a5c, 0xa8a680], floor: 'flags', ground: [0x8a4632, 0xd08a62, 0xc27a54], base: [0x85786a, 0xb8a992, 0xdccfb4], roof: [0x8e5240, 0x824937, 0x9c5f4b, 0x764130] },
  gray: { wall: 'field', tones: [[0x77726a, 0xaaa396, 0xd0c9ba], [0x6c675f, 0x9a9386, 0xc2baaa], [0x837c70, 0xbab2a2, 0xdcd5c6]], trim: [0x8a8172, 0xc4baa8, 0xe2d9c6], bar: [0x5e4634, 0x8c6a4c, 0xb48e68], door: [0x3c4c56, 0x5e7682, 0x8ca2ac], floor: 'flags', ground: [0x77726a, 0xc0b8a8, 0xb0a898], base: [0x6c675f, 0x9a9386, 0xc2baaa], roof: [0x6a6a6e, 0x5f5f64, 0x77777a, 0x56565a] },
};
/** The styles whose posts and beams are blocks of stone: without the grain of timber, and with dark seams between the blocks. */
const STONY = new Set<Tones>([LOOKS.gray.trim]);
/** How high the seams are, and how far they stand out on each side. */
const SEAM = 0.018, PROUD = 0.004, BLOCK = 0.44;
const seamOf = ([deep]: Tones, by = 0.72): Tones => [shade(deep, by), shade(deep, by), shade(deep, by)];
/** A style and a design in one word, such as 'oak.glass', and for a window also its own style, such as 'oak.round.cream' (skinOf in rules/house.ts). */
const lookOf = (skin: string) => { const [style, cut = '', frame = style] = skin.split('.') as [Style, Cut?, Style?]; return { ...LOOKS[style], style, cut, frame }; };
/** How many rows of bricks or logs, of large slabs and of planks a wall has. */
const BRICKS = 9, SLABS = 3, PLANKS = 10;
/** From 0 to 1, always the same for the same numbers. */
export const roll = (a: number, b: number) => { const k = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return k - Math.floor(k); };
export const shade = (color: number, by: number) => new THREE.Color(color).multiplyScalar(by).getHex();
/** One softly painted box. `by` makes it a little lighter or darker. */
export const box = (w: number, h: number, d: number, tones: Tones, [x, y, z]: readonly [number, number, number], turn = 0, by = 1, round = 0.018) =>
  soft(put(board(w, h, d, Math.min(round, w / 2.2, h / 2.2, d / 2.2)), [x, y, z], [0, turn, 0]), tones.map(c => shade(c, by)) as unknown as Tones);

/**
 * Marks a part as timber, whose grain the paint of walls draws (`grained` in ink.ts). Call it while the part still lies along x or stands along y: the grain then turns with it.
 * from and long: where it begins on a longer beam, whose lines fade out at its ends, where the next one begins. seed: another number for other lines.
 */
function timber(shape: THREE.BufferGeometry, along: 'x' | 'y', seed: number, from = 9, long = 99): THREE.BufferGeometry {
  const at = shape.getAttribute('position'), grain = new Float32Array(at.count * 4);
  for (let i = 0; i < at.count; i++) { const x = at.getX(i), y = at.getY(i); grain.set(along === 'x' ? [x + from, y + seed, at.getZ(i), long] : [y + from, x + seed, at.getZ(i), long], i * 4); }
  return shape.setAttribute('aGrain', new THREE.BufferAttribute(grain, 4));
}
/** A box of timber, with its grain along its longer side. */
const beamBox = (w: number, h: number, d: number, tones: Tones, at: readonly [number, number, number], turn = 0, by = 1, seed = at[0] * 7 + at[1] * 3) => {
  const beam = box(w, h, d, tones, [0, 0, 0], 0, by);
  if (!STONY.has(tones)) return put(timber(beam, h > w ? 'y' : 'x', seed), [...at], [0, turn, 0]);
  const up = h > w, long = up ? h : w, blocks = Math.round(long / BLOCK), cuts = Array.from({ length: Math.max(0, blocks - 1) }, (_, i) => (i + 1) * long / blocks - long / 2);
  return put(join([beam, ...cuts.map(c => bare(box(up ? w + 2 * PROUD : SEAM, up ? SEAM : h + 2 * PROUD, d + 2 * PROUD, seamOf(tones), up ? [0, c, 0] : [c, 0, 0], 0, 1, 0.004)))]), [...at], [0, turn, 0]);
};

// ---- walls ----
interface Hole { /** How far beside the middle. */ at: number; half: number; low: number; high: number; /** Its bars, upright and level, as shares of it. */ bars: readonly number[]; rungs: readonly number[] }
const HOLES: { readonly [C in (typeof WINDOWS)[number]]: readonly Hole[] } = {
  '': [{ at: 0, half: 0.28, low: 0.96, high: 1.66, bars: [0], rungs: [0.03] }],
  wide: [{ at: 0, half: 0.37, low: 1.04, high: 1.66, bars: [-0.34, 0.34], rungs: [] }],
  tall: [{ at: 0, half: 0.21, low: 0.5, high: 1.76, bars: [0], rungs: [-0.35, 0.35] }],
  twin: [-1, 1].map(s => ({ at: s * 0.195, half: 0.115, low: 0.88, high: 1.7, bars: [], rungs: [0.1] })),
  round: [{ at: 0, half: 0.27, low: 1.02, high: 1.56, bars: [0], rungs: [0] }],
  shut: [{ at: 0, half: 0.19, low: 0.96, high: 1.66, bars: [0], rungs: [0.03] }],
  cottage: [{ at: 0, half: 0.235, low: 0.9, high: 1.68, bars: [0], rungs: [-0.33, 0.33] }],
  arched: [{ at: 0, half: 0.28, low: 0.88, high: 1.73, bars: [], rungs: [] }],
  lattice: [{ at: 0, half: 0.3, low: 0.96, high: 1.66, bars: [], rungs: [] }],
};
export const PANE: Tones = [0x9fd4e2, 0xbfe6e6, 0xe6f8ea];
interface Bit { a: number; b: number; low: number; high: number; deep: number; tones: Tones; by: number; /** Whether a gap shows at each end: not where it goes on in the next piece of wall. */ open: readonly [boolean, boolean]; /** Without edges or an outline of its own, for walls whose pieces are parted by seams. */ flat?: boolean }
/** Pieces that lie flush, with one dark line between them. Edges of their own catch the light, and their outline then shows only here and there. */
function seamed(rows: readonly Bit[], deep: number, ink: Tones, bent: boolean): Bit[] {
  const line = (q: Bit, more: Partial<Bit>): Bit => ({ ...q, tones: ink, by: 1, flat: true, deep: deep + 2 * PROUD, ...more }), up = { deep: deep + (bent ? 0.03 : 2 * PROUD) };
  return rows.flatMap(q => [{ ...q, deep, flat: true }, ...(q.low > 0.01 ? [line(q, { low: q.low - SEAM / 2, high: q.low + SEAM / 2 })] : []), ...(q.open[0] ? [line(q, { b: q.a + SEAM / 2, ...up })] : []), ...(q.open[1] ? [line(q, { a: q.b - SEAM / 2, ...up })] : [])]);
}
/** Plaster has no edges of its own: it goes on around windows and into the next piece of wall as one smooth face on each side. */
interface Smooth { low: number; high: number; deep: number; tones: Tones }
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
function pierced(bits: Bit[], middle: number, { half, low, high }: Hole): Bit[] {
  const l = middle - half, r = middle + half;
  return bits.flatMap(q => {
    if (q.b <= l || q.a >= r || q.high <= low || q.low >= high) return [q];
    const a = Math.max(q.a, l), b = Math.min(q.b, r);
    return [{ ...q, b: l }, { ...q, a: r }, { ...q, a, b, high: low }, { ...q, a, b, low: high }].filter(p => p.b - p.a > (q.flat ? 0.002 : 0.02) && p.high - p.low > (q.flat ? 0.002 : 0.02));
  });
}
/** The faces of plaster, with the holes of windows left out. All corners meet, so that nothing shows between them. */
function smooth({ low, high, deep, tones }: Smooth, long: number, at: (far: number) => readonly [number, number, number], bent: boolean, holes: readonly Hole[]): THREE.BufferGeometry {
  const inside = holes.map(h => ({ l: long / 2 + h.at - h.half, r: long / 2 + h.at + h.half, low: h.low, high: h.high })), steps = bent ? Math.ceil(long / 0.09) : 1, sorted = (all: number[], from: number, to: number) => [...new Set(all.map(v => Math.min(to, Math.max(from, v))))].sort((a, b) => a - b);
  const xs = sorted([...Array.from({ length: steps + 1 }, (_, i) => i * long / steps), ...inside.flatMap(h => [h.l, h.r])], 0, long), ys = sorted([low, high, ...inside.flatMap(h => [h.low, h.high])], low, high), spots: number[] = [], normals: number[] = [];
  for (const side of [1, -1]) {
    const corner = (far: number, y: number) => { const [x, z, turn] = at(far), nx = Math.sin(turn) * side, nz = Math.cos(turn) * side; spots.push(x + nx * deep / 2, y, z + nz * deep / 2); normals.push(nx, 0, nz); };
    for (let i = 1; i < xs.length; i++) for (let k = 1; k < ys.length; k++) {
      const a = xs[i - 1]!, b = xs[i]!, c = ys[k - 1]!, d = ys[k]!, mx = (a + b) / 2, my = (c + d) / 2;
      if (inside.some(h => mx > h.l && mx < h.r && my > h.low && my < h.high)) continue;
      const [l, r] = side > 0 ? [a, b] : [b, a];
      corner(l, c); corner(r, c); corner(r, d); corner(l, c); corner(r, d); corner(l, d);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return bare(soft(g, tones));
}
/** What stands in the hole, around its middle: frame, bars and glass. */
function windowShape({ half, low, high, bars, rungs }: Hole, cut: Cut, deep: number, look: Look): THREE.BufferGeometry[] {
  const { trim, bar, door, tones, wall } = look, plain = wall === 'stucco' || wall === 'plaster' || wall === 'timber', thick = wall === 'stucco' ? 0.14 : 0.12;
  if (cut === 'arched') return archWindow({ half, low, high }, deep, look, plain ? thick : 0.13);
  const tall = high - low, y = (low + high) / 2, frame: THREE.BufferGeometry[] = [bare(box(half * 2, tall, 0.02, PANE, [0, y, 0]))];
  for (const x of bars) frame.push(fine(box(0.052, tall, 0.06, bar, [x * half, y, 0]), 0.4));
  for (const k of rungs) frame.push(fine(box(half * 2, 0.052, 0.058, bar, [0, y + k * tall / 2, 0]), 0.4));
  if (cut === 'round') {
    // A round hole in a board that fills the corners.
    const board = new THREE.Shape([[-half, -half], [half, -half], [half, half], [-half, half]].map(([x, z]) => new THREE.Vector2(x, z))), hole = new THREE.Path(); hole.absarc(0, 0, half - 0.03, 0, Math.PI * 2, true); board.holes.push(hole);
    const flat = new THREE.ExtrudeGeometry(board, { depth: plain ? thick : 0.15, bevelEnabled: false, curveSegments: 20 }).translate(0, y, plain ? -thick / 2 : -0.075); flat.computeVertexNormals();
    const corners = soft(flat, tones[0]!);
    return [...frame, plain ? bare(corners) : corners, soft(new THREE.TorusGeometry(half - 0.01, 0.045, 8, 28).scale(1, 1, deep / 0.09 * 0.95).translate(0, y, 0), trim)];
  }
  const side = cut === 'twin' ? 0.06 : 0.09;
  for (const s of [-1, 1]) frame.push(beamBox(side, tall + 0.06, deep, trim, [s * (half + side / 4), y, 0]));
  frame.push(beamBox(half * 2 + (cut === 'twin' ? 0.1 : 0.24), 0.09, deep + 0.06, trim, [0, low - 0.02, 0]), beamBox(half * 2 + (cut === 'twin' ? 0.1 : 0.2), 0.09, deep + 0.02, trim, [0, high + 0.02, 0]));
  // Bars that cross each other at a slant.
  if (cut === 'lattice') for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) {
    const ends = within(within(within(within([[-2, s * -2 + k * 0.2], [2, s * 2 + k * 0.2], [2, s * 2 + k * 0.2 + 1e-4], [-2, s * -2 + k * 0.2 + 1e-4]], 1, 0, -half), -1, 0, -half), 0, 1, -tall / 2), 0, -1, -tall / 2);
    if (ends.length < 3) continue;
    const a = ends.reduce((p, q) => (q[0] < p[0] ? q : p)), b = ends.reduce((p, q) => (q[0] > p[0] ? q : p)), long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long > 0.06) frame.push(put(box(long, 0.022, 0.045, bar, [0, 0, 0]), [(a[0] + b[0]) / 2, y + (a[1] + b[1]) / 2, 0], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]));
  }
  // Wide shutters of planks with a slanting board.
  if (cut === 'cottage') for (const s of [-1, 1]) for (const z of [-1, 1]) {
    const x = s * (half + 0.135), out = z * (deep / 2 - 0.01), w = 0.2, t = tall + 0.06;
    for (let i = 0; i < 3; i++) frame.push(box(w / 3 - 0.004, t, 0.03, door, [x + (i - 1) * w / 3, y, out], 0, i % 2 ? 1.06 : 0.97));
    for (const k of [-1, 1]) frame.push(box(w, 0.055, 0.05, door, [x, y + k * t * 0.36, out], 0, 0.86));
    frame.push(put(box(Math.hypot(w * 0.8, t * 0.6), 0.05, 0.044, door, [0, 0, 0], 0, 0.86), [x, y, out], [0, 0, s * Math.atan2(t * 0.6, w * 0.8)]));
  }
  if (cut === 'shut') for (const s of [-1, 1]) for (const z of [-1, 1]) frame.push(box(0.17, tall + 0.04, 0.035, door, [s * (half + 0.125), y, z * (deep / 2 - 0.01)]), ...[-0.2, -0.07, 0.06, 0.19].map(k => box(0.12, 0.05, 0.05, door, [s * (half + 0.125), y + k, z * (deep / 2 - 0.005)], 0, 1.12)));
  return frame;
}
const holesOf = (cut: Cut, bend: unknown) => HOLES[cut as (typeof WINDOWS)[number]].map(h => (bend ? { ...h, at: h.at * 0.8, half: Math.min(h.half, 0.28) } : h));
/** The wall's own look with the wood of its window. */
const framed = (look: ReturnType<typeof lookOf>): Look => { const { trim, bar, door } = LOOKS[look.frame]; return { ...look, trim, bar, door }; };
/** The hole of a window as one solid piece. */
function filled({ half, low, high }: Hole, cut: Cut, deep: number, tones: Tones): THREE.BufferGeometry[] {
  const disc = (y: number) => soft(new THREE.CylinderGeometry(half, half, deep, 24).rotateX(QUARTER).translate(0, y, 0), tones);
  return cut === 'round' ? [disc((low + high) / 2)] : cut === 'arched' ? [disc(high - half), box(half * 2, high - half - low, deep, tones, [0, (high - half + low) / 2, 0])] : [box(half * 2, high - low, deep, tones, [0, (low + high) / 2, 0])];
}
/** Only the window, a little thicker than in its wall, to show what goes in or comes out. */
export function windowAlone(skin: string, form: Form): THREE.BufferGeometry {
  const look = lookOf(skin), { long, at, bend } = runOf(form), deep = bend ? 0.33 : 0.25;
  return join(holesOf(look.cut, bend).map(h => { const [x, z, turn] = at(long / 2 + h.at); return put(join([...windowShape(h, look.cut, deep, framed(look)), ...filled(h, look.cut, deep - 0.01, look.bar)]), [x, 0, z], [0, turn, 0]); }));
}
/** low: only its very bottom, where the whole wall would hide the room that you are in (low.ts). over: only what goes on over a door that is this long, along x. */
export function wallShape(skin: string, form: Form, pane: boolean, low = false, over = 0): THREE.BufferGeometry {
  const look = lookOf(skin), { style, cut, wall, tones, trim, base } = look, { long, at, bend } = over ? { long: over, at: (far: number): [number, number, number] => [far - over / 2, 0, 0], bend: 0 } : runOf(form), top = TALL - BEAM, bits: Bit[] = [], faces: Smooth[] = [], dark = tones.map(([deep]): Tones => [shade(deep, 0.7), shade(deep, 0.8), shade(deep, 0.95)]);
  const rail = (low: number, high: number, deep: number, of = trim) => bits.push({ a: 0, b: long, low, high, deep, tones: of, by: 1, open: [false, false] });
  const plaster = (low: number, deep: number) => faces.push({ low, high: top, deep, tones: tones[0]! });
  const feet = (low: number) => { bits.push(...course(long, 0.33, 0, 0, low / 2, 0.2, [base], 1), ...course(long, 0.4, 0.5, low / 2, low, 0.2, [base], 2)); };
  const ink = seamOf(tones[0]!, wall === 'slabs' ? 0.86 : 0.72), flush = (rows: readonly Bit[], deep: number) => bits.push(...seamed(rows, deep, ink, !!bend));
  if (low && (wall === 'logs' || wall === 'slabs')) flush(course(long, wall === 'logs' ? 1 : 0.5, 0, 0, LOW - 0.07, 0.19, [tones[0]!], 1, 0.04), 0.19);
  else if (low) { const of = wall === 'bricks' || wall === 'slabs' || wall === 'field' || wall === 'logs' ? tones[0]! : wall === 'plaster' || wall === 'timber' ? trim : base; rail(0, LOW - 0.07, 0.1, dark[0]); bits.push(...course(long, 0.33, 0, 0, (LOW - 0.07) / 2, 0.19, [of], 1), ...course(long, 0.4, 0.5, (LOW - 0.07) / 2, LOW - 0.07, 0.19, [of], 2)); }
  else if (wall === 'bricks') { rail(0, top, 0.1, dark[0]); const rows = BRICKS; for (let i = 0; i < rows; i++) bits.push(...course(long, 0.5, i % 2 ? 0.5 : 0, i * top / rows, (i + 1) * top / rows, 0.17, tones, i + 3)); }
  else if (wall === 'slabs') { const h = (top - 0.13) / SLABS; flush([{ a: 0, b: long, low: 0, high: 0.13, deep: 0, tones: base, by: 1, open: [false, false] }], 0.165); for (let i = 0; i < SLABS; i++) flush(course(long, 1, i % 2 ? 0.5 : 0, 0.13 + i * h, 0.13 + (i + 1) * h, 0, tones, i + 3, 0.04), 0.165); }
  else if (wall === 'plaster') { plaster(0.5, 0.12); rail(0, 0.5, 0.1, dark[0]); bits.push(...course(long, 0.25, 0, 0, 0.5, 0.17, [trim], 5)); rail(0.5, 0.58, 0.21); }
  else if (wall === 'planks') { feet(0.2); rail(0.2, top, 0.1, dark[0]); const rows = PLANKS, h = (top - 0.2) / rows; for (let i = 0; i < rows; i++) bits.push(...course(long, 1, roll(i, 4) * 0.8 + 0.1, 0.2 + i * h, 0.2 + (i + 1) * h, 0.15, tones, i + 3, 0.07)); }
  else if (wall === 'logs') { const rows = BRICKS; for (let i = 0; i < rows; i++) flush(course(long, 1, i % 3 ? 0 : 0.5, i * top / rows, (i + 1) * top / rows, 0, tones, i + 3, 0.12), 0.18); }
  else if (wall === 'timber') { feet(0.2); plaster(0.2, 0.12); rail(0.2, 0.31, 0.18); rail(0.6, 0.69, 0.17); bits.push({ a: long / 2 - 0.05, b: long / 2 + 0.05, low: 0.31, high: 0.6, deep: 0.165, tones: trim, by: 1, open: [true, true] }, { a: long / 2 - 0.05, b: long / 2 + 0.05, low: 0.69, high: top, deep: 0.165, tones: trim, by: 1, open: [true, true] }); }
  // Smooth, on a foot of round stones.
  else if (wall === 'stucco') { rail(0, 0.2, 0.12, dark[0]); bits.push(...course(long, 0.28, 0.4, 0, 0.21, 0.23, [base], 4, 0.2)); plaster(0.2, 0.14); }
  // Rows of stones of different heights and lengths.
  else if (wall === 'field') { rail(0, top, 0.1, dark[0]); let y = 0; for (const [i, share] of [0.165, 0.12, 0.15, 0.115, 0.145, 0.105, 0.11, 0.09].entries()) { const high = y + share * top; bits.push(...course(long, i % 2 ? 0.34 : 0.5, [0, 0.45, 0.6, 0.2, 0.75, 0.4, 0.15, 0.55][i]!, y, high, i % 2 ? 0.165 : 0.18, tones, i + 3, 0.18)); y = high; } }
  else { const high = style ? 0.2 : 0.37; feet(high); rail(high, top, 0.08, dark[0]); bits.push(...course(long, style ? 0.33 : 0.25, 0, high, top, 0.13, tones, 6, style ? 0.16 : 0.05)); if (!style) rail(0.37, 0.46, 0.18); }
  if (low) rail(LOW - 0.07, LOW, 0.21); else rail(top, TALL, 0.23);
  if (STONY.has(trim) && !low) for (let i = 1, blocks = Math.round(long / BLOCK); i < blocks; i++) bits.push({ a: i * long / blocks - SEAM / 2, b: i * long / blocks + SEAM / 2, low: top, high: TALL + PROUD, deep: 0.23 + 2 * PROUD, tones: seamOf(trim), by: 1, open: [false, false], flat: true });
  if (over) { for (const q of bits) q.low = Math.max(q.low, DOOR); for (const f of faces) f.low = Math.max(f.low, DOOR); bits.splice(0, bits.length, ...bits.filter(q => q.high - q.low > (q.flat ? 0.004 : 0.02))); }
  const made: THREE.BufferGeometry[] = [], gap = 0.006, middle = long / 2;
  const holes = pane && !low ? holesOf(cut, bend) : [];
  for (const q of holes.reduce((all, h) => pierced(all, middle + h.at, h), bits)) {
    const pieces = bend ? Math.ceil((q.b - q.a) / 0.27) : 1;
    for (let i = 0; i < pieces; i++) {
      const a = q.a + (q.b - q.a) * i / pieces + (i === 0 && q.open[0] && !q.flat ? gap : 0), b = q.a + (q.b - q.a) * (i + 1) / pieces - (i === pieces - 1 && q.open[1] && !q.flat ? gap : 0), [x, z, turn] = at((a + b) / 2);
      // On a curve each reaches a little into the next, so that no gap shows outside.
      const wide = b - a + (bend && pieces > 1 ? 0.02 : 0), tall = q.high - q.low - (!q.flat && q.deep > 0.12 && q.deep < 0.2 ? 0.01 : 0), piece = box(wide, tall, q.deep, q.tones, [0, 0, 0], 0, q.by, q.flat ? 0.001 : pieces > 1 || !q.open[0] || !q.open[1] ? 0.006 : 0.018);
      // What has the color of the posts is timber, except the short boards at the foot of plaster.
      if (q.tones === trim && wall !== 'plaster' && !STONY.has(trim)) { if (tall > wide && q.open[0]) timber(piece, 'y', q.low * 7); else timber(piece, 'x', q.low * 7, (a + b) / 2, long); }
      if (q.flat) bare(piece);
      made.push(put(piece, [x, (q.low + q.high) / 2, z], [0, turn, 0]));
    }
  }
  for (const f of faces) made.push(smooth(f, long, at, !!bend, holes));
  for (const h of holes) { const [x, z, turn] = at(middle + h.at); made.push(put(join(windowShape(h, cut, bend ? 0.32 : 0.24, framed(look))), [x, 0, z], [0, turn, 0])); }
  return join(made);
}
/** Where walls meet or end. */
export function postShape(style: Style, x: number, z: number, low = false): THREE.BufferGeometry {
  const { trim } = LOOKS[style];
  if (low) return join([beamBox(0.24, LOW + 0.03, 0.24, trim, [x, LOW / 2 + 0.015, z]), beamBox(0.28, 0.06, 0.28, trim, [x, LOW + 0.04, z], 0, 0.92)]);
  return join([beamBox(0.24, TALL + 0.04, 0.24, trim, [x, TALL / 2 + 0.02, z]), beamBox(0.3, 0.08, 0.3, trim, [x, TALL + 0.05, z], 0, 0.92)]);
}
/** The end where the other half of a double door is, along x: 1, -1, or 0 for a door by itself. */
export type Half = -1 | 0 | 1;
/** The beam over a door is a look of its own, because it never moves. The one over a double door is stronger, and its two halves meet at a stone with a gem. */
export function doorBeam(skin: string, long: number, half: Half = 0) {
  const look = lookOf(skin), { trim, base, cut } = look;
  const over = wallShape(look.style, 0, false, false, long);
  if (isArched(cut)) return join([over, ...archShape(look, long, half)]);
  if (!half) return join([over, beamBox(long + 0.02, 0.15, 0.28, trim, [0, DOOR - 0.055, 0], 0, 0.94)]);
  const mid = half * long / 2;
  return join([over, beamBox(long + 0.02, 0.2, 0.3, trim, [0, DOOR - 0.04, 0], 0, 0.94), beamBox(long * 0.62, 0.07, 0.34, trim, [half * long * 0.19, DOOR + 0.09, 0], 0, 1.06),
    // Each half draws half of the stone.
    box(0.14, 0.32, 0.38, base, [mid - half * 0.07, DOOR - 0.02, 0], 0, 1.05), bare(put(part(new THREE.OctahedronGeometry(0.075), golds[1]!), [mid, DOOR, 0.2], [0, 0, 0], [0.9, 1.15, 0.5])), bare(put(part(new THREE.OctahedronGeometry(0.075), golds[1]!), [mid, DOOR, -0.2], [0, 0, 0], [0.9, 1.15, 0.5]))]);
}
/** What fills a door of another design than planks. at: how far from its hinge. */
function leafOf(cut: Cut, wide: number, high: number, door: Tones, bar: Tones, metal: Tones, at: (far: number) => number): THREE.BufferGeometry[] {
  const mid = at(wide / 2), foot = 0.05, top = high - 0.02, tall = top - foot, STILE = 0.11, inner = wide - 2 * STILE, all: THREE.BufferGeometry[] = [], b = (w: number, low: number, up: number, deep: number, tones: Tones, x = mid, by = 1) => box(w, up - low, deep, tones, [x, (low + up) / 2, 0], 0, by);
  const stiles = () => [at(STILE / 2), at(wide - STILE / 2)].map(x => b(STILE - 0.004, foot, top, 0.1, door, x));
  const glass = (low: number, up: number, across: number, down: number) => { all.push(bare(b(inner, low, up, 0.02, PANE))); for (let i = 1; i < across; i++) all.push(fine(b(0.045, low, up, 0.05, bar, at(STILE + inner * i / across)), 0.4)); for (let i = 1; i < down; i++) all.push(fine(b(inner, low + (up - low) * i / down - 0.022, low + (up - low) * i / down + 0.022, 0.048, bar), 0.4)); };
  if (cut === 'panel') { all.push(...stiles()); for (const [low, up] of [[0, 0.12], [0.44, 0.53], [0.93, 1]] as const) all.push(b(inner, foot + low * tall, foot + up * tall, 0.098, door)); for (const [low, up] of [[0.12, 0.44], [0.53, 0.93]] as const) all.push(b(inner, foot + low * tall, foot + up * tall, 0.05, door, mid, 0.84), b(inner - 0.12, foot + low * tall + 0.06, foot + up * tall - 0.06, 0.08, door, mid, 1.08)); }
  else if (cut === 'glass') { all.push(...stiles(), b(inner, foot, foot + 0.3 * tall, 0.075, door, mid, 0.92), b(inner, foot + 0.3 * tall, foot + 0.36 * tall, 0.1, door), b(inner, top - 0.07 * tall, top, 0.1, door)); glass(foot + 0.36 * tall, top - 0.07 * tall, 2, 3); }
  else if (cut === 'dutch') {
    // Two halves, the lower one with a cross and a ledge.
    const split = foot + 0.52 * tall; all.push(b(wide - 0.01, foot, split - 0.03, 0.06, door, mid, 0.88), ...stiles()); all.push(b(inner, foot, foot + 0.1, 0.1, door), b(inner, split - 0.13, split - 0.03, 0.1, door), b(wide + 0.02, split - 0.03, split + 0.02, 0.17, bar), b(inner, split + 0.02, split + 0.1, 0.1, door), b(inner, top - 0.1, top, 0.1, door));
    const rise = split - foot - 0.2, lean = Math.atan2(rise, inner); for (const s of [-1, 1]) all.push(put(box(Math.hypot(rise, inner), 0.07, 0.09, metal, [0, 0, 0]), [mid, foot + 0.09 + rise / 2, 0], [0, 0, s * lean]));
    glass(split + 0.1, top - 0.1, 2, 2);
  } else if (cut === 'port') {
    const n = 3, y = foot + 0.71 * tall, r = Math.min(0.17, wide * 0.24); for (let i = 0; i < n; i++) all.push(b(wide / n - 0.007, foot, top, 0.08, door, at((i + 0.5) * wide / n), i % 2 ? 1.05 : 0.96)); all.push(b(wide - 0.04, foot + 0.17, foot + 0.26, 0.11, metal));
    all.push(bare(soft(new THREE.CylinderGeometry(r, r, 0.095, 28).rotateX(QUARTER).translate(mid, y, 0), PANE)), soft(new THREE.TorusGeometry(r, 0.032, 8, 28).scale(1, 1, 1.9).translate(mid, y, 0), bar), box(0.026, r * 2, 0.105, bar, [mid, y, 0]), box(r * 2, 0.026, 0.105, bar, [mid, y, 0]));
  } else { all.push(...stiles(), b(inner, foot, foot + 0.1, 0.1, door), b(inner, top - 0.09, top, 0.1, door), b(inner, foot, top, 0.03, door, mid, 0.7)); const n = 11, h = (tall - 0.19) / n; for (let i = 0; i < n; i++) all.push(put(box(inner, h * 0.92, 0.03, door, [0, 0, 0], 0, 1.05), [mid, foot + 0.1 + (i + 0.5) * h, 0], [0.45, 0, 0])); }
  return all;
}
/** half: with the other half of a double door at that end, both are one wide gate with its handles in the middle, and each turns at its outer side. */
export function doorShape(skin: string, open: boolean, long: number, low = false, half: Half = 0): THREE.BufferGeometry {
  const { frame, leaf, hinge, turns } = doorParts(skin, open, long, low, half);
  return join([...frame, ...leaf.map(p => put(p, [hinge, 0, open && turns ? AJAR : 0], [0, open ? turns : 0, 0]))]);
}
/** How far an open door stands out of its frame, in tiles. */
export const AJAR = 0.05;
/** A door in two parts: what stands still, and what turns. hinge: where along x that is, which has its hinge at 0. turns: how far it turns until it is open, in radians. 0: it only goes aside, as a curtain does. */
export function doorParts(skin: string, open: boolean, long: number, low = false, half: Half = 0): { frame: THREE.BufferGeometry[]; leaf: THREE.BufferGeometry[]; hinge: number; turns: number } {
  const look = lookOf(skin), { style, cut, trim, bar, door, base } = look, high = low ? LOW + 0.05 : DOOR - (half ? 0.14 : 0.13), metal: Tones = style === '' ? [shade(iron, 0.7), iron, shade(iron, 1.3)] : [shade(door[0], 0.8), door[0], door[1]];
  if (isArched(cut) && !low) {
    const side = half || 1, hinge = half ? -side * (long / 2 - 0.15) : -(long / 2 - 0.145), at = (far: number) => side * far, { parts, wide } = archLeaf(cut, long, half, hinge, at, look, metal);
    parts.push(...[-0.07, 0.07].map(z => soft(new THREE.SphereGeometry(0.04, 10, 8).translate(at(wide - 0.085), 0.74, z), [golds[0], golds[1], golds[2]])));
    return { frame: [box(half ? long : wide, 0.06, 0.3, base, [0, 0.03, 0])], leaf: parts, hinge, turns: -side * QUARTER };
  }
  // From its hinge at 0 to its other side, along x.
  const side = half || 1, hinge = -side * (long / 2 - 0.12), wide = half ? long - 0.125 : long - 0.24, at = (far: number) => side * far, planks = half ? 4 : 3, each = wide / planks;
  const cloth = cut === 'curtain' && !low, leaf = isOther(cut) && !low ? otherLeaf(cut, wide, high, look, at, open) : cut && !low ? leafOf(cut, wide, high, door, bar, metal, at) : [...Array.from({ length: planks }, (_, i) => box(each - 0.007, high - 0.07, 0.08, door, [at((i + 0.5) * each), high / 2 + 0.03, 0], 0, i % 2 ? 1.06 : 0.95)), ...(low ? [] : half ? [0.22, high - 0.2] : [0.4, high - 0.32]).map(y => box(wide - 0.04, 0.09, 0.12, metal, [at(wide / 2), y, 0]))];
  if (half && !low && !cut) {
    // A slanting board on each half, so that both together make a point at the top, and a long handle.
    const rise = high - 0.52, run = wide - 0.16, lean = Math.atan2(rise, run) * side;
    leaf.push(put(box(Math.hypot(rise, run), 0.085, 0.115, metal, [0, 0, 0]), [at(wide / 2), high / 2 + 0.01, 0], [0, 0, lean]), box(0.07, high - 0.12, 0.125, trim, [at(wide - 0.035), high / 2 + 0.03, 0]));
    for (const z of [-0.085, 0.085]) leaf.push(soft(new THREE.CapsuleGeometry(0.026, 0.24, 4, 10).translate(at(wide - 0.1), 0.86, z), [golds[0], golds[1], golds[2]]), ...[0.74, 0.98].map(y => soft(new THREE.SphereGeometry(0.036, 8, 6).translate(at(wide - 0.1), y, z * 0.9), [golds[0], golds[1], golds[2]])));
  } else if (!low && !cloth) leaf.push(...[-0.075, 0.075].map(z => soft(new THREE.SphereGeometry(0.045, 10, 8).translate(at(wide - 0.11), 0.8, z), [golds[0], golds[1], golds[2]])));
  // It turns around its hinge, to the front. A curtain only goes aside.
  return { frame: [...[-1, 1].filter(s => s !== half).map(s => beamBox(half ? 0.16 : 0.13, high, half ? 0.28 : 0.24, trim, [s * (long / 2 - 0.06), high / 2, 0])), box(half ? long : wide, 0.06, 0.24, base, [0, 0.03, 0])], leaf, hinge, turns: cloth ? 0 : -side * QUARTER };
}

// ---- floors ----
export type P = readonly [number, number];
/** under: the bed that the boards lie on, which shows at the rim of a floor. line: a line between two boards, which runs along x or z. */
interface Slab { x0: number; x1: number; z0: number; z1: number; color: number; under?: true; line?: 'x' | 'z' }
/** Half of the gap between two boards, in tiles, how far the bed lies below their tops, and how wide the shape of a line is before the ink paint widens it. */
const JOINT = 0.0025, SUNK = 0.006, THIN = 0.004;
/** The lines between boards: how wide they are beside other ink lines, and how bright beside the boards. Narrower than this they break into dots on screens with large points. */
const LINE_WIDE = 0.7, LINE_LIGHT = 0.5;
/** How bright the ink paint makes a line of this width, see `vFine` in ink.ts. */
const inkLight = (wide: number) => { const t = THREE.MathUtils.smoothstep(wide, 0.6, 0.95); return 0.42 * (1 - t) + 0.194 * t; };
/** The color between those of the boards, which the lines and the bed have. */
const between = (skin: string) => { const { ground: [, main, other] } = lookOf(skin); return new THREE.Color(main).lerp(new THREE.Color(other), 0.5).getHex(); };
/** The boards on a square of this size, from 0 on. They go on in the next one. */
function boards(skin: string, side = 1): Slab[] {
  const { style, cut, floor, ground: [, main, other] } = lookOf(skin), g = JOINT / side, all: Slab[] = [{ x0: 0, x1: side, z0: 0, z1: side, color: between(skin), under: true }];
  const add = (x0: number, x1: number, z0: number, z1: number, color: number) => all.push({ x0: x0 * side, x1: x1 * side, z0: z0 * side, z1: z1 * side, color });
  if (cut === 'wide') for (let i = 0; i < 3; i++) add(i / 3 + g, (i + 1) / 3 - g, 0, 1, shade(i === 1 ? other : main, [1, 1, 0.95][i]!));
  // Blocks of three strips, by turns along and across.
  else if (cut === 'parquet') for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) for (let n = 0; n < 3; n++) { const a = (n + g) / 6, b = (n + 1 - g) / 6, of = shade(n % 2 ? other : main, 0.95 + 0.08 * roll(i * 2 + k, n)); if ((i + k) % 2) add(i / 2 + a, i / 2 + b, k / 2 + g, (k + 1) / 2 - g, of); else add(i / 2 + g, (i + 1) / 2 - g, k / 2 + a, k / 2 + b, of); }
  else if (cut === 'bond') for (let i = 0; i < 4; i++) { const of = (n: number) => shade(n % 2 ? other : main, 0.95 + 0.09 * roll(i, n)), a = i / 4 + g, b = (i + 1) / 4 - g; if (i % 2) { add(0, 0.25 - g, a, b, of(0)); add(0.25 + g, 0.75 - g, a, b, of(1)); add(0.75 + g, 1, a, b, of(0)); } else { add(g, 0.5 - g, a, b, of(2)); add(0.5 + g, 1 - g, a, b, of(3)); } }
  else if (cut === 'tiles' || (!cut && floor === 'tiles')) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) add(i / 3 + g, (i + 1) / 3 - g, k / 3 + g, (k + 1) / 3 - g, shade((i * 2 + k) % 3 ? main : other, 0.96 + 0.08 * roll(i, k)));
  else if (cut === 'checks') for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) add(i / 2 + g, (i + 1) / 2 - g, k / 2 + g, (k + 1) / 2 - g, (i + k) % 2 ? shade(other, 0.8) : shade(main, 1.08));
  else if (floor === 'checks') for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) add(i / 2 + g, (i + 1) / 2 - g, k / 2 + g, (k + 1) / 2 - g, (i + k) % 2 ? other : main);
  // In every row one stone goes on beyond the edge.
  else if (floor === 'flags') for (const [z0, z1, cuts, a, b] of [[0, 0.5, [0.3, 0.86], 1, 0.94], [0.5, 1, [0.12, 0.6], 0.97, 1.04]] as const) {
    add(cuts[0] + g, cuts[1] - g, z0 + g, z1 - g, shade(main, a)); add(0, cuts[0] - g, z0 + g, z1 - g, shade(other, b)); add(cuts[1] + g, 1, z0 + g, z1 - g, shade(other, b));
  } else if (!style) for (let i = 0; i < 4; i++) { const joint = i % 2 ? 0.59 : 0.41; add(i / 4 + g, (i + 1) / 4 - g, g, joint - g, i % 2 ? main : other); add(i / 4 + g, (i + 1) / 4 - g, joint + g, 1 - g, i % 2 ? other : main); }
  else for (let i = 0; i < 5; i++) { const joint = [0.3, 0.75, 0.12, 0.55, 0.9][i]!, a = shade(i % 2 ? other : main, 0.97 + 0.07 * roll(i, 8)); add(i / 5 + g, (i + 1) / 5 - g, 0, joint - g, a); add(i / 5 + g, (i + 1) / 5 - g, joint + g, 1, shade(a, 0.97)); }
  return all;
}
/** A flat piece with this outline, whose top is `top` high. */
const flat = (line: readonly P[], color: number, top = 0.05) => part(new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, z))), { depth: 0.05, bevelEnabled: false }).rotateX(QUARTER), color, 0, top, 0);
/** The same with the lines between them. A board that ends right at the edge goes on in the next square, so it has no line there. */
function pattern(skin: string, side = 1): Slab[] {
  const all = boards(skin, side), color = between(skin), lines = new Map<string, Slab>();
  const out = (v: number, way: number) => (v <= 0 || v >= side ? v : v + way * JOINT);
  const add = (line: 'x' | 'z', at: number, from: number, to: number) => {
    const a = Math.min(side - THIN, Math.max(0, at - THIN / 2)), b = a + THIN, key = [line, at, from, to].map(v => (typeof v === 'number' ? v.toFixed(3) : v)).join();
    lines.set(key, line === 'z' ? { x0: a, x1: b, z0: from, z1: to, color, line } : { x0: from, x1: to, z0: a, z1: b, color, line });
  };
  for (const { x0, x1, z0, z1, under } of all) {
    if (under) continue;
    const [a, b, c, d] = [out(x0, -1), out(x1, 1), out(z0, -1), out(z1, 1)];
    if (x0 > 0) add('z', a, c, d); if (x1 < side) add('z', b, c, d); if (z0 > 0) add('x', c, a, b); if (z1 < side) add('x', d, a, b);
  }
  return [...all, ...lines.values()];
}
/**
 * One piece of a pattern with this outline, on a floor this high. `place` says where a point of the pattern lies.
 * Ink lines around the boards themselves would be cut off by the next board, which left dots. So boards have none, and the lines lie flat on top:
 * shapes that only the ink paint draws, because they face down, and that it widens to both sides, so they keep their width at any zoom.
 */
function lay(line: readonly P[], { x0, x1, z0, z1, color, under, line: runs }: Slab, place: (p: P) => P, top = 0.05): THREE.BufferGeometry {
  if (!under && !runs) return bare(flat(line, color, top));
  const shape = runs ? part(new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, z)))).rotateX(QUARTER), color, 0, top + 0.003, 0) : flat(line, color, top - SUNK);
  const at = shape.getAttribute('position'), out = shape.getAttribute('aOut'), paint = shape.getAttribute('color').array as Float32Array, way = new THREE.Vector3(), mid: P = [(x0 + x1) / 2, (z0 + z1) / 2], [mx, mz] = place(mid), [ax, az] = place(runs === 'z' ? [mid[0] + 1, mid[1]] : [mid[0], mid[1] + 1]);
  // The camera looks along x and z at once, from above, so what is wide that way looks narrower. These lines get wider, to look alike.
  const wide = LINE_WIDE * (runs ? 1 + 0.15 * (ax - mx + az - mz) ** 2 : 1);
  if (runs) for (let i = 0; i < paint.length; i++) paint[i]! *= LINE_LIGHT / inkLight(wide);
  for (let i = 0; i < out.count; i++) {
    if (runs) way.set(ax - mx, 0, az - mz).multiplyScalar(wide * ((at.getX(i) - mx) * (ax - mx) + (at.getZ(i) - mz) * (az - mz) < 0 ? -1 : 1));
    // The line of the bed goes only to the sides, so that the boards of the next floor cover it.
    else { way.fromBufferAttribute(out, i).setY(0); if (way.lengthSq() > 1e-6) way.setLength(wide); }
    out.setXYZ(i, way.x, 0, way.z);
  }
  return shape;
}
const joined = (parts: THREE.BufferGeometry[]) => (parts.length ? join(parts) : new THREE.BufferGeometry());
const middled = ([a, b]: P): P => [a - 0.5, b - 0.5];
const straightFloor = (skin: string) => pattern(skin).map(slab => { const { x0, x1, z0, z1 } = slab; return lay(([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).map(middled), slab, middled); });
export const floorShape = (skin: string) => join(straightFloor(skin));
/** One that ends at a slanting or curved wall. Its pattern is the one of the floor beside it, so beside a turned one it is turned too. */
export function cutFloor(skin: string, word: string): THREE.BufferGeometry {
  const piece = partNamed(word), half = Math.SQRT1_2;
  // Upstairs it has what holds it too, and leaves the top of a slanting wall free.
  if (word.split(',')[6] === '1') {
    let all = outlineOf(piece)?.map(middled);
    if (!all) return joined([]);
    if (formOf(piece.wall.state) === DIAGONAL) { const way = Number(piece.wall.state.turn) % 2 ? 1 : -1, side = Math.sign(all.reduce((sum, [x, z]) => sum + x - z * way, 0)); all = within(all, side * half, -side * way * half, ON_WALL); }
    const from: P = piece.lay === 2 ? [0.5, -0.5] : piece.lay ? [0.5, 0.5] : [0, 0], [low, high] = piece.halves ?? [true, true], parts = !piece.lay || (low && high) ? [all] : [low, high].flatMap((shows, n) => { const x = n - 0.5, z = piece.lay === 1 ? x : -x; return shows ? [[[1, 1], [1, -1], [-1, 1], [-1, -1]].reduce<readonly P[]>((line, [a, b]) => within(line, a!, b!, a! * x + b! * z - 1), all!)] : []; });
    return joined([...parts.filter(p => p.length > 2).map(p => held(skin, p)), ...paved(skin, piece.lay > 0, from, parts)]);
  }
  if (piece.lay) {
    const all = outlineOf(piece)?.map(([a, b]): P => [a - 0.5, b - 0.5]);
    return joined(all ? [-0.5, 0.5].filter((_, n) => piece.halves![n]).flatMap(cx => {
      const cz = piece.lay === 1 ? cx : -cx;
      return pattern(skin, Math.SQRT2).flatMap(slab => {
        const { x0, x1, z0, z1, line: runs } = slab;
        // The inverse of how slantedFloor() turns its boards.
        const u = (cx - cz) * half + half, v = (cx + cz) * half + half, line = within(within(within(within(all, half, -half, x0 + u - 2 * half), -half, half, 2 * half - x1 - u), half, half, z0 + v - 2 * half), -half, -half, 2 * half - z1 - v);
        const place = ([a, b]: P): P => { const s = a + u - 2 * half, t = b + v - 2 * half; return [(s + t) * half, (t - s) * half]; };
        return line.length > 2 && areaOf(line) > (runs ? 2e-5 : 1e-4) ? [lay(line, slab, place, 0.057)] : [];
      });
    }) : []);
  }
  return joined(pattern(skin).flatMap(slab => { const line = outlineOf(piece, slab.x0, slab.x1, slab.z0, slab.z1); return line ? [lay(line.map(middled), slab, middled)] : []; }));
}
/**
 * A pattern over any outlines, as one goes on over a whole floor. Its squares lie around `from` and every other place of their grid, straight or turned by 45 degrees.
 * So what is cut off from a square never moves or squeezes the boards of the rest. rimmed: whether there is a line around all of it.
 */
function paved(skin: string, slanted: boolean, [ox, oz]: P, regions: readonly (readonly P[])[], top = slanted ? 0.057 : 0.05, rimmed = true): THREE.BufferGeometry[] {
  const side = slanted ? Math.SQRT2 : 1, h = Math.SQRT1_2, slabs = pattern(skin, side), all: THREE.BufferGeometry[] = [];
  for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) {
    if (slanted && (i + k) % 2) continue;
    const cx = ox + i, cz = oz + k, place = ([a, b]: P): P => { const u = a - side / 2, v = b - side / 2; return slanted ? [cx + (u + v) * h, cz + (v - u) * h] : [cx + u, cz + v]; };
    for (const region of regions) {
      // The outline as the square sees it.
      const own = region.map(([x, z]): P => { const u = x - cx, v = z - cz; return slanted ? [(u - v) * h + side / 2, (u + v) * h + side / 2] : [u + side / 2, v + side / 2]; });
      if (areaOf(within(within(within(within(own, 1, 0), -1, 0, -side), 0, 1), 0, -1, -side)) < 1e-4) continue;
      for (const slab of slabs) {
        const line = within(within(within(within(own, 1, 0, slab.x0), -1, 0, -slab.x1), 0, 1, slab.z0), 0, -1, -slab.z1);
        if (line.length > 2 && areaOf(line) > (slab.line ? 2e-5 : 1e-4)) all.push(slab.under && !rimmed ? bare(flat(line.map(place), slab.color, top - SUNK)) : lay(line.map(place), slab, place, top));
      }
    }
  }
  return all;
}
/** The part of a floor that looks like the one on the other side of a wall, right on top of it. The word has how that one lies, and the outline (Split in rules/floor-lines.ts). */
export function splitFloor(skin: string, word: string): THREE.BufferGeometry {
  const [slanted, ...points] = word.split(';'), [lies, ox, oz] = slanted!.split(',').map(Number) as [number, number, number];
  const line = points.map(p => p.split(',').map(Number) as unknown as P), mid: P = [line.reduce((n, [x]) => n + x, 0) / line.length, line.reduce((n, [, z]) => n + z, 0) / line.length];
  // A hair wider than it is, or the floor under it shows through the seam.
  const wider = line.map(([x, z]): P => { const far = Math.hypot(x - mid[0], z - mid[1]) || 1; return [x + (x - mid[0]) / far * 0.02, z + (z - mid[1]) / far * 0.02]; });
  return joined(paved(skin, lies === 1, [ox, oz], [wider], 0.064, false));
}
const areaOf = (line: readonly P[]) => Math.abs(line.reduce((sum, [x, z], i) => { const [a, b] = line.at(i - 1)!; return sum + a * z - x * b; }, 0)) / 2;
/** What is left of an outline where dx * x + dz * z is above `from`. */
export function within(line: readonly P[], dx: number, dz: number, from = 0): P[] {
  return line.flatMap((b, i): P[] => {
    const a = line.at(i - 1)!, da = a[0] * dx + a[1] * dz - from, db = b[0] * dx + b[1] * dz - from, t = da / (da - db);
    return [...(da * db < -1e-12 ? [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as P] : []), ...(db >= -1e-9 ? [b] : [])];
  });
}
/**
 * A floor turned by 45 degrees, around its middle. corners: which of its eighths show, two in each of its four tiles (wholeCorners in rules/floor-parts.ts).
 * It is a little higher than the others, so that it lies on top where a straight one reaches under it.
 */
const slantedFloor = (skin: string, corners: string) => pattern(skin, Math.SQRT2).flatMap(slab => {
  const { x0, x1, z0, z1 } = slab, half = Math.SQRT1_2, place = ([a, b]: P): P => { const u = a - half, v = b - half; return [(u + v) * half, (v - u) * half]; }, line = ([[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const).map(place);
  const parts = corners === WHOLE ? [line] : ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).flatMap(([sx, sz], n) => {
    const tile = within(within(line, sx, 0), 0, sz), a = corners[n * 2] === '1', b = corners[n * 2 + 1] === '1';
    // The first eighth is the one along x, the second the one along z.
    return a && b ? [tile] : a ? [within(tile, sx, -sz)] : b ? [within(tile, -sx, sz)] : [];
  }).filter(p => p.length > 2 && areaOf(p) > (slab.line ? 2e-5 : 1e-4));
  return parts.map(p => lay(p, slab, place, 0.057));
});
/** shifted: its pattern goes on from floors that lie half a tile off from it (shiftedOf in rules/floor-lines.ts). */
export const turnedFloor = (skin: string, corners = WHOLE, shifted = false) => joined(shifted ? paved(skin, true, [1, 0], eighthsOf(corners).map(n => EIGHTHS[n]!)) : slantedFloor(skin, corners));
/** The outlines of its eighths, in the order of rules/floor-parts.ts, and their numbers the way around, from +x toward +z. */
const EIGHTHS: readonly (readonly P[])[] = ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).flatMap(([sx, sz]) => [[[0, 0], [sx, 0], [sx / 2, sz / 2]], [[0, 0], [sx / 2, sz / 2], [0, sz]]] as P[][]), AROUND = [0, 1, 3, 2, 6, 7, 5, 4] as const;
const eighthsOf = (corners: string) => [0, 1, 2, 3, 4, 5, 6, 7].filter(n => corners[n] === '1');
/** How far a floor upstairs stays away from the middle of a wall below, so that the top of that stays free. */
const ON_WALL = 0.125;
/** What holds a floor of an upper story, which is the ceiling of the room below. */
const held = (skin: string, line: readonly P[]) => part(new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([x, z]) => new THREE.Vector2(x, z))), { depth: 0.1, bevelEnabled: false }).rotateX(QUARTER), lookOf(skin).trim[1]!, 0, 0.03, 0);
/** A raised floor. Its boards lie at 0, and the stones under them reach down to the ground. */
export function deckShape(skin: string, slanted: boolean): THREE.BufferGeometry {
  const { base } = lookOf(skin), long = slanted ? Math.SQRT2 : 1, turn = slanted ? QUARTER / 2 : 0, skirt: THREE.BufferGeometry[] = [box(long, DECK - 0.01, long, [shade(base[0], 0.7), base[0], base[0]], [0, -DECK / 2 - 0.005, 0], 0, 1, 0.004)];
  for (let side = 0; side < 4; side++) for (let row = 0; row < 2; row++) for (const { a, b, by, open } of course(long, 0.5, row ? 0.5 : 0, 0, 1, 1, [base], row + 1)) {
    const l = a + (open[0] ? 0.005 : 0), r = b - (open[1] ? 0.005 : 0);
    skirt.push(put(box(r - l, DECK / 2 - 0.01, 0.12, base, [(l + r) / 2 - long / 2, -DECK * (0.75 - row / 2), long / 2], 0, by), [0, 0, 0], [0, side * QUARTER, 0]));
  }
  return join([put(join(skirt), [0, 0, 0], [0, turn, 0]), ...(slanted ? slantedFloor(skin, WHOLE) : straightFloor(skin))]);
}
/**
 * A floor of an upper story: the same boards, and what holds them. ends: on which sides it ends at a wall below (endsAt in things.ts).
 * corners: which eighths of a turned one the walls below leave, and drawn: which of those are drawn here and not as the part of a round wall.
 */
export function slabShape(skin: string, slanted: boolean, ends = '0000', corners = WHOLE, drawn = corners, shifted = false): THREE.BufferGeometry {
  const half = slanted ? Math.SQRT1_2 : 0.5, h = Math.SQRT1_2;
  // Right, left, front and back, seen the way that it lies.
  const ended = (line: readonly P[]) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).reduce((left, [a, b], i) => (ends[i] === '1' ? within(left, ...(slanted ? [-(a + b) * h, -(b - a) * h] as const : [-a, -b] as const), ON_WALL - half) : left), line);
  let regions: (readonly P[])[];
  if (!slanted) regions = [ended([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]])];
  else if (corners === WHOLE && drawn === WHOLE) regions = [ended([[0, -1], [1, 0], [0, 1], [-1, 0]])];
  else regions = AROUND.flatMap((n, i) => {
    if (drawn[n] !== '1' || corners[n] !== '1') return [];
    let line = ended(EIGHTHS[n]!);
    // Where the next or the one after it is gone, a wall stands between them. way: on which side of this one.
    for (const way of [1, -1]) for (const on of [0, 1]) if (corners[AROUND[(i + way * (on + 1) + 8) % 8]!] === '0' && (!on || corners[AROUND[(i + way + 8) % 8]!] !== '0')) {
      const a = (i + (way > 0 ? 1 + on : -on)) * Math.PI / 4; line = within(line, Math.sin(a) * way, -Math.cos(a) * way, ON_WALL);
    }
    return line.length > 2 && areaOf(line) > 1e-4 ? [line] : [];
  });
  return joined([...regions.map(line => held(skin, line)), ...paved(skin, slanted, shifted ? [1, 0] : [0, 0], regions)]);
}
/** The large stairs, up toward -z from the ground to the next story, with a rail on each side that stands on the steps. They are narrow enough to stand between walls. */
export function flightShape(style: Style, slanted: boolean): THREE.BufferGeometry {
  const { base, trim, tones, ground: [deep, main], floor } = LOOKS[style], long = slanted ? 2 * Math.SQRT2 : 3, full = slanted ? Math.SQRT2 : 1, wide = full - 0.3, parts: THREE.BufferGeometry[] = [], steps = 10, run = long - LANDING, each = run / steps, tread: Tones = floor === 'boards' ? [deep, main, shade(main, 1.12)] : [base[1], main, shade(main, 1.05)], body = tones[0]!;
  for (let i = 0; i < steps; i++) {
    const front = long / 2 - i * each, high = (i + 1) * STORY / steps;
    parts.push(box(wide - 0.06, high - 0.05, each + 0.004, body, [0, (high - 0.05) / 2, front - each / 2], 0, 0.9 + (i % 3) * 0.06), box(wide, 0.06, each + 0.04, tread, [0, high - 0.025, front - each / 2 + 0.02]));
  }
  // The landing is as wide as the floor beside it, and stands on two walls of the same wood.
  const end = -long / 2;
  parts.push(box(full - 0.02, 0.1, LANDING, tread, [0, STORY - 0.005, end + LANDING / 2]), box(wide - 0.06, STORY - 0.06, LANDING - 0.12, body, [0, (STORY - 0.06) / 2, end + LANDING / 2 + 0.03], 0, 0.86));
  // The rails follow the steps, on posts, and end at the landing.
  const lean = Math.atan2(STORY, run), rail = 0.5, length = Math.hypot(STORY, run);
  for (const s of [-1, 1]) {
    const x = s * (wide / 2 - 0.045);
    parts.push(put(box(0.08, 0.075, length, trim, [0, 0, 0]), [x, STORY / 2 + rail + 0.05, LANDING / 2], [lean, 0, 0]));
    for (let i = 0; i <= 4; i++) { const z = long / 2 - 0.06 - (run - 0.12) * i / 4, foot = Math.max(0, (long / 2 - z) / run * STORY - 0.06), top = (long / 2 - z) / run * STORY + rail + (i % 4 ? 0.04 : 0.16); parts.push(box(i % 4 ? 0.06 : 0.1, top - foot, i % 4 ? 0.06 : 0.1, trim, [x, (foot + top) / 2, z])); }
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
const SLOPE = 0.62, STEEP = 0.85, EAVES = 0.18, FOOT = TALL + 0.31;
/** Something with this outline from above, whose top and bottom are this high. */
export function plate(line: readonly P[], top: (x: number, z: number) => number, under: (x: number, z: number) => number, color: number): THREE.BufferGeometry {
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
/** How high a roof of this style is over the floor, this many tiles from its edge. */
export const roofHigh = (style: Style, away: number) => FOOT + (style === 'thatch' ? STEEP : SLOPE) * away;
/**
 * A wall that goes on up to a roof, drawn like the walls of its style (wallShape). It stands along x around z = 0 from -half to half, and its top goes through the heights at both ends and in the middle.
 */
function risenWall(style: Style, half: number, tops: readonly [number, number, number]): THREE.BufferGeometry[] {
  const { wall, tones, trim } = LOOKS[style], long = half * 2, foot = TALL - 0.02, high = Math.max(...tops), dark = shade(tones[0]![0], 0.8), all: THREE.BufferGeometry[] = [];
  /** Under both slopes of the roof. */
  const under = (line: readonly P[]) => { const [a, m, b] = tops, up = (m - a) / half, down = (b - m) / half; return within(within(line, up, -1, -m), down, -1, -m); };
  const piece = (x0: number, x1: number, y0: number, y1: number, deep: number, of: Tones, by = 1, flat = false) => {
    const line = under([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    if (line.length < 3 || areaOf(line) < 5e-4) return;
    // Its outline lies flat first, and then it is stood up.
    const g = soft(plate(line.map(([x, y]): P => [x, -y]), () => deep / 2, () => -deep / 2, of[1]), of.map(c => shade(c, by)) as unknown as Tones).rotateX(QUARTER);
    if (of === trim && !STONY.has(trim)) timber(g, y1 - y0 > x1 - x0 ? 'y' : 'x', y0 * 7);
    all.push(flat ? bare(g) : g);
  };
  const rows = (each: number, long0: number, off: (i: number) => number, deep: number, vary = 0.14) => { for (let i = 0; foot + i * each < high; i++) for (const q of course(long, long0, off(i), 0, 1, deep, tones, i + 3, vary)) piece(q.a - half + (q.open[0] ? 0.006 : 0), q.b - half - (q.open[1] ? 0.006 : 0), foot + i * each, foot + (i + 1) * each - 0.01, deep, q.tones, q.by); };
  /** The same for walls whose pieces lie flush (seamed). */
  const flush = (each: number, off: (i: number) => number, deep: number, vary: number) => {
    const ink = seamOf(tones[0]!, wall === 'slabs' ? 0.86 : 0.72);
    for (let i = 0; foot + i * each < high; i++) for (const q of seamed(course(long, 1, off(i), foot + i * each, foot + (i + 1) * each, deep, tones, i + 3, vary), deep, ink, false)) piece(q.a - half, q.b - half, q.low, q.high, q.deep, q.tones, q.by, true);
  };
  const top = TALL - BEAM;
  if (wall === 'plaster' || wall === 'stucco' || wall === 'timber') {
    piece(-half, half, foot, high, wall === 'stucco' ? 0.14 : 0.12, tones[0]!, 1, true);
    if (wall === 'timber') { piece(-0.05, 0.05, foot, high, 0.165, trim); piece(-half, half, foot + 0.62, foot + 0.71, 0.17, trim); }
    return all;
  }
  piece(-half, half, foot, high, 0.09, [dark, dark, dark], 1, true);
  if (wall === 'bricks') rows(top / BRICKS, 0.5, i => (i % 2 ? 0.5 : 0), 0.17);
  else if (wall === 'slabs') flush((top - 0.13) / SLABS, i => (i % 2 ? 0.5 : 0), 0.165, 0.04);
  else if (wall === 'planks') rows((top - 0.2) / PLANKS, 1, i => roll(i, 4) * 0.8 + 0.1, 0.15, 0.07);
  else if (wall === 'logs') flush(top / BRICKS, i => (i % 3 ? 0 : 0.5), 0.18, 0.12);
  else if (wall === 'field') rows(0.28, 0.42, i => [0, 0.45, 0.6, 0.2, 0.75, 0.4][i % 6]!, 0.17, 0.18);
  else for (const q of course(long, style ? 0.33 : 0.25, 0, 0, 1, 0.13, tones, 6, style ? 0.16 : 0.05)) piece(q.a - half + 0.006, q.b - half - 0.006, foot, high, 0.13, q.tones, q.by);
  return all;
}
/** A roof window or a chimney without its roof. way: in eighths of a turn. away: how far from the edge the roof under it would be. */
export function topAlone(skin: string, way: number, away: number): THREE.BufferGeometry {
  const look = lookOf(skin), slope = look.style === 'thatch' ? STEEP : SLOPE;
  return join(onRoof(look.cut, look, FOOT + slope * away, slope, way * Math.PI / 4));
}
/** A flat part of a tile of roof: its outline, and how far from the edge of the roof each spot of it is, which says how high it is: x * X + z * Z - far. wall: what it falls to is a slanting wall, and its rows are counted from there. */
interface Facet { line: P[]; x: number; z: number; far: number; wall?: P | undefined }
type Side = Pick<Facet, 'x' | 'z' | 'far'>;
const farFrom = (s: Side, x: number, z: number) => s.x * x + s.z * z - s.far;
/** What is left of an outline where one side is at least as far as another, or as `by`. */
const beyond = (line: P[], a: Side, b: Side, by = 0): P[] => {
  if (line.length < 3) return [];
  const x = a.x - b.x, z = a.z - b.z, far = a.far - b.far + by;
  return Math.hypot(x, z) < 1e-3 ? (far <= 1e-3 ? line : []) : within(line, x, z, far);
};
const LEVEL: Side = { x: 0, z: 0, far: 0 }, shows = (line: P[]) => line.length > 2 && areaOf(line) > 2e-4;
/** All sides of what is cut off a tile, with where it ends beyond its walls. */
const sidesOf = ({ x, z, goes, planes }: CutSeen, half: number): (Side & { from?: P })[] => [...[{ x: 1, z: 0, far: x + half }, { x: -1, z: 0, far: half - x }, { x: 0, z: 1, far: z + half }, { x: 0, z: -1, far: half - z }].flatMap((side, i) => (goes[i] ? [{ ...side, far: side.far + (goes[i]! - 1) * half * 2 }] : [])), ...planes.map(p => ({ x: p.x, z: p.z, far: p.far, ...(p.wall !== null && { from: [p.fromX, p.fromZ] as P }) }))];
/** Lowers a roof around what is cut off it, so that it falls to the slanting wall there as it does to straight ones. */
function lowered(facets: readonly Facet[], cut: CutSeen, half: number): Facet[] {
  const sides = sidesOf(cut, half);
  return facets.flatMap(facet => {
    const all: Facet[] = [];
    let rest = facet.line;
    for (const s of sides) { const high = beyond(rest, s, facet); if (shows(high)) all.push({ ...facet, line: high }); rest = beyond(rest, facet, s); }
    for (const s of sides) { const line = sides.reduce((left, other) => (other === s ? left : beyond(left, s, other)), rest); if (shows(line)) all.push({ line, x: s.x, z: s.z, far: s.far, wall: s.from }); }
    return all;
  });
}
/** Takes a cut off. The roof reaches over the wall there as far as over others. */
const without = (facets: readonly Facet[], { planes }: CutSeen): Facet[] => facets.flatMap(facet => {
  const all: Facet[] = [];
  let rest = facet.line;
  for (const p of planes) { const over = p.wall === null ? 0 : -EAVES, kept = beyond(rest, p, LEVEL, over); if (shows(kept)) all.push({ ...facet, line: kept }); rest = beyond(rest, LEVEL, p, -over); }
  return all;
});
/** The stretches from one point to another that no cut takes off, as shares of the way. */
function stretches([ax, az]: P, [bx, bz]: P, cuts: readonly CutSeen[]): P[] {
  let left: P[] = [[0, 1]];
  for (const { planes } of cuts) {
    let from = 0, to = 1;
    for (const p of planes) { const a = farFrom(p, ax, az), b = farFrom(p, bx, bz), t = a / (a - b); if (a >= -1e-3 && b >= -1e-3) to = -1; else if (a > 1e-3) from = Math.max(from, t); else if (b > 1e-3) to = Math.min(to, t); }
    if (to > from) left = left.flatMap(([l, r]): P[] => [[l, Math.min(r, from)], [Math.max(l, to), r]]).filter(([l, r]) => r - l > 0.01);
  }
  return left;
}

/** One tile of a roof, from the word that rules/roofs.ts gives it. Behind a colon it has the styles of the walls under its four sides (wallsUnder). */
export function roofShape(skin: string, all: string): THREE.BufferGeometry {
  const [whole, under = ''] = all.split(':') as [string, string?], word = whole.split('|')[0]!, [own, others] = cutsIn(whole), walls = under.split(',').map(s => (s === '-' || !under ? null : s as Style));
  const look = lookOf(skin), { roof, trim, style, cut } = look, straw = style === 'thatch', slope = straw ? STEEP : SLOPE, long = word.endsWith('t') ? Math.SQRT2 : 1, half = long / 2, away = [...word.slice(0, 9)].map(c => parseInt(c, 36) / 2 * long), parts: THREE.BufferGeometry[] = [], gable = word[13] === 'g';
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
    for (const { line, gx, gz } of one ? [{ ...l, line: [...l.line, r.line[2]!] }] : sides) slopes.push({ line, gx, gz, high: (x, z) => FOOT + slope * (middle[1] + gx * (x - middle[0]) + gz * (z - middle[2])) });
  }
  // Slanting walls take corners off. A hip roof falls to them, and a gable roof goes on level to a wall that rises to it.
  let facets: Facet[] = slopes.map(({ line, gx, gz }) => ({ line, x: gx, z: gz, far: gx * middle[0] + gz * middle[2] - middle[1] }));
  const plain = facets, cuts = [...own, ...others];
  if (!gable) for (const c of cuts) facets = lowered(facets, c, half);
  for (const c of own) facets = without(facets, c);
  const highOf = (f: Facet) => (x: number, z: number) => FOOT + slope * farFrom(f, x, z);
  if (straw) {
    const ends = half + EAVES - 0.01;
    for (const facet of facets) {
      const { x: gx, z: gz, wall } = facet, [ox, oz] = wall ?? [0, 0], line = facet.line.map(([x, z]): P => [x - ox, z - oz]), all = highOf(facet), high = (x: number, z: number) => all(x + ox, z + oz);
      const steep = Math.hypot(gx, gz), dx = steep > 1e-6 ? -gx / steep : 0, dz = steep > 1e-6 ? -gz / steep : 1, end = Math.max(...line.map(([x, z]) => x * dx + z * dz));
      parts.push(...[strawUnder(line, high), ...strawOn(line, high, dx, dz, roof, wall ? 1 : long, end > (wall ? EAVES - 0.01 : ends) ? end : null)].map(p => (wall ? put(p, [ox, 0, oz]) : p)));
    }
    // A roll of straw where two slopes meet, and where one meets that of the next tile.
    const up = (x: number, z: number, h: number): [number, number, number] => [x, FOOT + slope * h, z];
    /** As far as no cut lowers the roof there or takes it off. */
    const ridge = (a: [number, number, number], b: [number, number, number]) => {
      const at = (t: number) => a.map((v, i) => v + (b[i]! - v) * t) as [number, number, number], whole = (t: number) => { const [x, y, z] = at(t), far = (y - FOOT) / slope; return (gable || cuts.every(c => sidesOf(c, half).some(s => farFrom(s, x, z) > far - 2e-3))) && own.every(c => c.planes.some(p => farFrom(p, x, z) > (p.wall === null ? 0 : -EAVES) - 1e-3)); };
      if (!cuts.length) { parts.push(...strawRidge(a, b, slope, roof)); return; }
      const N = 24; let from = -1;
      for (let i = 0; i <= N + 1; i++) { const on = i <= N && whole(i / N); if (on && from < 0) from = i; if (!on && from >= 0) { if (i - 1 > from) parts.push(...strawRidge(at(from / N), at((i - 1) / N), slope, roof)); from = -1; } }
    };
    for (let i = 0; i < 9; i++) if (i !== 4) { const beside = [0, 2, 6, 8].includes(i) ? [i % 3 ? i - 1 : i + 1, i < 3 ? i + 3 : i - 3] : i % 3 === 1 ? [i - 1, i + 1] : [i - 3, i + 3]; if (away[i]! > (away[beside[0]!]! + away[beside[1]!]!) / 2 + 0.05 && away[i]! <= away[4]! + 1e-6) { const [x, h, z] = point(i); ridge(up(middle[0], middle[2], middle[1]), up(x, z, h)); } }
    if (word[14] === 'r') { const a = point(6), b = point(8); ridge(up(a[0], a[2], a[1]), up(b[0], b[2], b[1])); }
  } else for (const facet of facets) {
    const { x: gx, z: gz, wall } = facet, [ox, oz] = wall ?? [0, 0], line = facet.line.map(([x, z]): P => [x - ox, z - oz]), all = highOf(facet), high = (x: number, z: number) => all(x + ox, z + oz), ROW = wall ? 0.25 : long / (long > 1 ? 6 : 4), first = parts.length;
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
    if (wall) for (let i = first; i < parts.length; i++) parts[i] = put(parts[i]!, [ox, 0, oz]);
  }
  // The wall under a gable goes up to the roof, in its own style. So does one under an edge that is higher than it, while a row of the roof is laid.
  if (gable) {
    const top = (i: number) => FOOT + slope * away[i]! - 0.05, beam = (at: number) => plate([[-half, at - 0.115], [half, at - 0.115], [half, at + 0.115], [-half, at + 0.115]], () => TALL + 0.03, () => TALL - 0.03, trim[1]);
    /** The same between any two points, as far as the roof goes there. */
    const rise = (of: Style, a: P, b: P) => { for (const [l, r] of stretches(a, b, own)) { const at = (t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], m = at((l + r) / 2), high = (p: P) => FOOT + slope * Math.min(...plain.map(f => farFrom(f, ...p))) - 0.05; parts.push(put(join(risenWall(of, Math.hypot(b[0] - a[0], b[1] - a[1]) * (r - l) / 2, [high(at(l)), high(m), high(at(r))])), [m[0], 0, m[1]], [0, Math.atan2(a[1] - b[1], b[0] - a[0]), 0])); } };
    for (const [n, [is, side]] of ([[left, -1], [right, 1]] as const).entries()) if (is === 1 || is === 3) {
      const at = side * (half - 0.001), of = walls[n] ?? style, col = side < 0 ? 0 : 2;
      if (own.length) { rise(of, [at, half], [at, -half]); continue; }
      const wall = join([...risenWall(of, half, [top(col + 6), top(col + 3), top(col)]), ...(is === 1 && walls[n] === null ? [beam(0)] : [])]);
      parts.push(put(wall, [at, 0, 0], [0, QUARTER, 0]));
    }
    for (const [n, [is, side]] of ([[back, -1], [front, 1]] as const).entries()) { const mid = side < 0 ? 1 : 7, at = side * (half - 0.001); if (is === 1 && away[mid]! > 0.01) { if (own.length) rise(walls[n + 2] ?? style, [-half, at], [half, at]); else parts.push(put(join(risenWall(walls[n + 2] ?? style, half, [top(mid), top(mid), top(mid)])), [0, 0, at])); } }
    for (const { planes } of own) for (const p of planes) if (p.wall !== null) {
      // Along the wall, as far as it goes in this tile. A hair inside, where the cut doesn't take it off.
      const x = p.fromX + p.x * 0.002, z = p.fromZ + p.z * 0.002, reach = (s: number) => Math.min(p.reach, ...[[-p.z * s, x], [p.x * s, z]].map(([way, at]) => (Math.abs(way!) < 1e-6 ? 9 : (half - Math.sign(way!) * at!) / Math.abs(way!)))), l = reach(-1), r = reach(1);
      if (l + r > 0.02) rise(p.wall as Style, [x + p.z * l, z - p.x * l], [x - p.z * r, z + p.x * r]);
    }
  }
  if (cut) {
    // A chimney stands as high as the roof is there, also where a slanting wall lowers it.
    const lowest = gable || cut === 'dormer' ? middle[1] : Math.min(middle[1], ...cuts.map(c => Math.max(...sidesOf(c, half).map(s => farFrom(s, 0, 0)))));
    parts.push(...onRoof(cut, look, FOOT + slope * lowest, slope, fallsTo(away)));
  }
  return long > 1 ? put(join(parts), [0, 0, 0], [0, QUARTER / 2, 0]) : join(parts);
}
