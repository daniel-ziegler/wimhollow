// What type a patch is, by the outline of its cloth, so that people see it at a glance, also when it is small or gray. The color of its thread still says whose gear it helps (features/patchwork-cloth.ts).
// - Charm: a plain square with round corners. Most patches are one, so this is the quiet one.
// - Element: no square at all, but the shape of the element itself: a flame, a bolt, leaves, a gust, a moon or a sun (element-shapes.ts).
// - Chain: cut corners. Spell: the same, because something sets it off too, but of night cloth with stars.
// - Connector: a bite out of each corner with an eyelet in it, as if other things were tied to it.
// - Heart: a lace edge.
// All of it follows from the rules, so a new patch has its outline by itself. A new element needs a line in ELEMENTS and one in element-shapes.ts.
import type { ItemId } from '../../rules/items';
import { elementOf, pieceOf, type Cell, type Element } from '../../rules/patchwork';
import { around, type Corner } from './kinds';

export type PatchType = 'charm' | 'element' | 'chain' | 'spell' | 'connector' | 'heart';
export function typeOf(item: ItemId): PatchType {
  const { health, chain, conducts, passes, copies, joins, rooms } = pieceOf(item) ?? {};
  return elementOf(item) ? 'element' : health ? 'heart' : chain ? chain.does === 'casts' ? 'spell' : 'chain' : conducts || passes || copies || joins || rooms ? 'connector' : 'charm';
}

type Point = readonly [x: number, y: number];
const n1 = (n: number) => n.toFixed(1), at = (...points: Point[]) => points.map(([x, y]) => `${n1(x)} ${n1(y)}`).join(' ');
/** A point on a square with round corners around 0, 0. t: how far around, from 0 to 1, from the middle of the top on. half: half its width. */
function rim(t: number, half: number): Point {
  const a = t * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), far = half / (Math.abs(s) ** 5 + Math.abs(c) ** 5) ** 0.2;
  return [s * far, c * far];
}
/** One tooth of an edge: from its foot at `from` to the next foot at `to`, as a path that goes on from the first. low, high: half the width of the square between and at the tips. */
type Tooth = (from: number, to: number, low: number, high: number) => string;
const between = (from: number, to: number, part: number) => from + (to - from) * part;
/** The edge of lace. */
const LACE: Tooth = (a, b, low, high) => `C${at(rim(between(a, b, 0), high), rim(between(a, b, 1), high), rim(b, low))}`;

/** edge: its color. cloth: a deep one of it, for the line around its shape. */
export interface ElementLook { edge: string; cloth: string }
export const ELEMENTS: Readonly<Record<Element, ElementLook>> = {
  fire: { edge: '#f0634a', cloth: '#7a2440' },
  lightning: { edge: '#45b4ff', cloth: '#1c3c96' },
  life: { edge: '#67a457', cloth: '#174a43' },
  wind: { edge: '#a9ecdd', cloth: '#1f5768' },
  shadow: { edge: '#a65fe0', cloth: '#2b1d4d' },
  radiance: { edge: '#ffdf86', cloth: '#8a4326' },
};
/** How many teeth, and how far their tips and what is between them are from the edge of the square, for a square of 64. */
const HEART = { teeth: 16, high: 2, low: 6 } as const;
const CORNERS: { readonly [T in PatchType]?: Corner } = { chain: 'cut', spell: 'cut', connector: 'bite' };

/** The outline of a patch on these squares, as an SVG path. size: how wide a square is. gap: how far inside its squares a plain one is. */
export function outlineOf(item: ItemId, cells: readonly Cell[], size: number, gap: number): string {
  const type = typeOf(item), k = size / 64;
  if (type === 'heart' && cells.length === 1) {
    const { teeth, high, low } = HEART, [x, y] = cells[0]!, half = size / 2, tips = half - high * k, feet = half - low * k;
    const d = Array.from({ length: teeth }, (_, i) => LACE(i / teeth, (i + 1) / teeth, feet, tips)).join('');
    return shifted(`M${at(rim(0, feet))}${d}Z`, (x + 0.5) * size, (y + 0.5) * size);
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
    const r = 2.7 * k, rings = cornersOf(cells, size, 14 * k).map(([x, y]) => `M${at([x - r, y])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`).join('');
    return `<path d="${rings}" fill="#6b4a34" stroke="${line}" stroke-width="${n1(3.8 * k)}"/><path d="${rings}" fill="none" stroke="#f2b63d" stroke-width="${n1(1.7 * k)}"/>`;
  }
  if (type === 'spell') {
    const far = 4.2 * k, near = 0.7 * k;
    return `<path d="${cornersOf(cells, size, 13.5 * k).filter((_, i) => i % 2).map(([x, y]) => `M${at([x, y - far])}Q${at([x + near, y - near], [x + far, y])}Q${at([x + near, y + near], [x, y + far])}Q${at([x - near, y + near], [x - far, y])}Q${at([x - near, y - near], [x, y - far])}Z`).join('')}" fill="${NIGHT.star}"/>`;
  }
  return '';
}
