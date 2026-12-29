// What type a patch is, by the outline of its cloth, so that people see it at a glance, also when it is small or gray. The color of its thread still says whose gear it helps (features/patchwork-cloth.ts).
// - Charm: a plain square with round corners. Most patches are one, so this is the quiet one.
// - Element: cloth in its own deep color, with an edge that only this element has: flames, bolts, leaves, waves, crescents or rays.
// - Chain: cut corners. Spell: the same, because something sets it off too, but of night cloth with stars.
// - Connector: a bite out of each corner with an eyelet in it, as if other things were tied to it.
// - Heart: a lace edge.
// All of it follows from the rules, so a new patch has its outline by itself. A new element needs a line in ELEMENTS.
import type { ItemId } from '../../rules/items';
import { pieceOf, type Cell, type Element } from '../../rules/patchwork';
import { around, type Corner } from './kinds';

export type PatchType = 'charm' | 'element' | 'chain' | 'spell' | 'connector' | 'heart';
export function typeOf(item: ItemId): PatchType {
  const { turns, health, chain, conducts, passes, copies, joins, braids, rooms } = pieceOf(item) ?? {};
  return turns ? 'element' : health ? 'heart' : chain ? chain.does === 'casts' ? 'spell' : 'chain' : conducts || passes || copies || joins || braids || rooms ? 'connector' : 'charm';
}

type Point = readonly [x: number, y: number];
const n1 = (n: number) => n.toFixed(1), at = (...points: Point[]) => points.map(([x, y]) => `${n1(x)} ${n1(y)}`).join(' ');
/** A point on a square with round corners around 0, 0. t: how far around, from 0 to 1, from the middle of the top on. half: half its width. */
function rim(t: number, half: number): Point {
  const a = t * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), far = half / (Math.abs(s) ** 5 + Math.abs(c) ** 5) ** 0.2;
  return [s * far, c * far];
}
/** One tooth of an edge: from its foot at `from` to the next foot at `to`, as a path that goes on from the first. low, high: half the width of the square between and at the tips. i: which one it is. */
type Tooth = (from: number, to: number, low: number, high: number, i: number) => string;
const between = (from: number, to: number, part: number) => from + (to - from) * part;
const TEETH = {
  // Tongues that all lean the same way, one long and one short.
  fire: (a, b, low, high, i) => { const top = i % 2 ? between(low, high, 0.62) : high; return `Q${at(rim(between(a, b, 0.62), low), rim(between(a, b, 0.86), top))}Q${at(rim(between(a, b, 1.08), between(low, top, 0.55)), rim(b, low))}`; },
  // Few, large and sharp, one long and one short, as a bolt runs.
  lightning: (a, b, low, high, i) => `L${at(rim(between(a, b, 0.72), i % 2 ? between(low, high, 0.55) : high))}L${at(rim(b, low))}`,
  // Leaves with a point.
  life: (a, b, low, high) => { const wide = between(low, high, 0.62); return `Q${at(rim(between(a, b, -0.02), wide), rim(between(a, b, 0.5), high))}Q${at(rim(between(a, b, 1.02), wide), rim(b, low))}`; },
  // Waves that roll over.
  wind: (a, b, low, high) => `C${at(rim(between(a, b, 0.3), low), rim(between(a, b, 0.35), high), rim(between(a, b, 0.78), high))}C${at(rim(between(a, b, 1.12), high), rim(between(a, b, 1.02), low), rim(b, low))}`,
  // Hollow between its points, as a crescent is.
  shadow: (a, b, low, high) => `Q${at(rim(between(a, b, 0.5), 2 * low - high), rim(b, high))}`,
  // Straight rays with room between them.
  radiance: (a, b, low, high) => `L${at(rim(between(a, b, 0.2), low))}L${at(rim(between(a, b, 0.5), high))}L${at(rim(between(a, b, 0.8), low))}L${at(rim(b, low))}`,
  heart: (a, b, low, high) => `C${at(rim(between(a, b, -0.12), high), rim(between(a, b, 1.12), high), rim(b, low))}`,
} satisfies Record<Element | 'heart', Tooth>;

/** edge, cloth: its two colors. teeth: how many it has. high, low: how far its tips and what is between them are from the edge of the square, for a square of 64. */
export interface ElementLook { edge: string; cloth: string; teeth: number; high: number; low: number }
export const ELEMENTS: Readonly<Record<Element, ElementLook>> = {
  fire: { edge: '#f0634a', cloth: '#7a2440', teeth: 12, high: 0, low: 8.5 },
  lightning: { edge: '#ffd84a', cloth: '#4b3f94', teeth: 12, high: 0, low: 8.5 },
  life: { edge: '#67a457', cloth: '#174a43', teeth: 12, high: 0, low: 8.5 },
  wind: { edge: '#a9ecdd', cloth: '#1f5768', teeth: 9, high: 1.5, low: 8 },
  shadow: { edge: '#a65fe0', cloth: '#2b1d4d', teeth: 8, high: 0.5, low: 5 },
  radiance: { edge: '#ffdf86', cloth: '#b0642c', teeth: 14, high: 0, low: 8 },
};
const HEART = { teeth: 16, high: 1.5, low: 7 } as const;
const CORNERS: { readonly [T in PatchType]?: Corner } = { chain: 'cut', spell: 'cut', connector: 'bite' };

/** The outline of a patch on these squares, as an SVG path. size: how wide a square is. gap: how far inside its squares a plain one is. */
export function outlineOf(item: ItemId, cells: readonly Cell[], size: number, gap: number): string {
  const type = typeOf(item), k = size / 64, toothed = type === 'element' ? pieceOf(item)!.turns! : type === 'heart' ? type : null;
  if (toothed && cells.length === 1) {
    const { teeth, high, low } = toothed === 'heart' ? HEART : ELEMENTS[toothed], [x, y] = cells[0]!, half = size / 2, tooth: Tooth = TEETH[toothed], tips = half - high * k, feet = half - low * k;
    const d = Array.from({ length: teeth }, (_, i) => tooth(i / teeth, (i + 1) / teeth, feet, tips, i)).join('');
    return shifted(`M${at(rim(0, toothed === 'shadow' ? tips : feet))}${d}Z`, (x + 0.5) * size, (y + 0.5) * size);
  }
  const corner = CORNERS[type];
  return around(cells, size, gap, 13 * k, corner);
}
/** The same path somewhere else. */
const shifted = (d: string, x: number, y: number) => { let i = 0; return d.replace(/-?\d+\.\d+/g, n => n1(Number(n) + (i++ % 2 ? y : x))); };

/** Where the corners of a patch are that only one of its squares has, for eyelets and stars. */
export function cornersOf(cells: readonly Cell[], size: number, inside: number): Point[] {
  const has = (x: number, y: number) => cells.some(c => c[0] === x && c[1] === y);
  return cells.flatMap(([x, y]) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).flatMap(([dx, dy]) => (has(x + dx, y) || has(x, y + dy) ? [] : [[(x + (dx + 1) / 2) * size - dx * inside, (y + (dy + 1) / 2) * size - dy * inside] as const])));
}
/** The night that spells are written on. */
export const NIGHT = { cloth: '#34377f', edge: '#c9b2ea', star: '#ffdf86' } as const;
/** What lies on the cloth of a type, over its thread. All of one color is one path, because every element more makes dragging slower. */
export function trimOf(item: ItemId, cells: readonly Cell[], size: number, line: string): string {
  const type = typeOf(item), k = size / 64;
  if (type === 'connector') {
    const r = 3.6 * k, rings = cornersOf(cells, size, 14 * k).map(([x, y]) => `M${at([x - r, y])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`).join('');
    return `<path d="${rings}" fill="#6b4a34" stroke="${line}" stroke-width="${n1(5 * k)}"/><path d="${rings}" fill="none" stroke="#f2b63d" stroke-width="${n1(2.2 * k)}"/>`;
  }
  if (type === 'spell') {
    const far = 5 * k, near = 0.7 * k;
    return `<path d="${cornersOf(cells, size, 13.5 * k).map(([x, y]) => `M${at([x, y - far])}Q${at([x + near, y - near], [x + far, y])}Q${at([x + near, y + near], [x, y + far])}Q${at([x - near, y + near], [x - far, y])}Q${at([x - near, y - near], [x, y - far])}Z`).join('')}" fill="${NIGHT.star}"/>`;
  }
  return '';
}
