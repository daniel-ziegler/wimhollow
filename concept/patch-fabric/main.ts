// Patches of every shape on the board's own ground, with cloth, hems and laces: patch-fabric.ts. ?q= is how wide a square is.
import { back, GROUND, linen } from '../../src/client/ui/features/patchwork-cloth';
import { SLOT_COLORS } from '../../src/client/ui/kinds';
import { CUT, laced, patchCloth, type Laced, type Side } from '../../src/client/ui/patch-fabric';
import type { Cell, Element } from '../../src/rules/patchwork';
const art = import.meta.glob('../../src/client/ui/items/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const pic = (id: string) => art[`../../src/client/ui/items/${id}.webp`]!;
type Shape = 'one' | 'two' | 'tall' | 'corner' | 'tee' | 'square';
const SHAPES: Record<Shape, Cell[]> = { one: [[0, 0]], two: [[0, 0], [1, 0]], tall: [[0, 0], [0, 1]], corner: [[0, 0], [0, 1], [1, 1]], tee: [[0, 0], [1, 0], [2, 0], [1, 1]], square: [[0, 0], [1, 0], [0, 1], [1, 1]] };
/** open: 'all', 'none', or the ways that are open. */
interface P { item: string; element: Element | null; shape: Shape; x: number; y: number; open: 'all' | 'none' | readonly number[]; gear?: boolean }
const all: P[] = [
  { item: 'moonsliver', element: null, shape: 'tall', x: 3, y: 2, open: 'all', gear: true },
  { item: 'ladybird', element: 'fire', shape: 'one', x: 4, y: 2, open: 'all' },
  { item: 'woodpecker', element: null, shape: 'two', x: 1, y: 3, open: [1] },
  { item: 'crow_feather', element: 'shadow', shape: 'corner', x: 0, y: 0, open: 'all' },
  { item: 'bluebell', element: 'radiance', shape: 'corner', x: 5, y: 2, open: 'none' },
  { item: 'ladybird', element: 'wind', shape: 'tee', x: 3, y: 0, open: 'all' },
  { item: 'woodpecker', element: 'lightning', shape: 'tee', x: 0, y: 5, open: 'none' },
  { item: 'crow_feather', element: null, shape: 'square', x: 4, y: 4, open: [0, 2] },
  { item: 'ladybird', element: 'fire', shape: 'two', x: 1, y: 2, open: [0, 1, 2, 3] },
  { item: 'bluebell', element: 'shadow', shape: 'one', x: 6, y: 5, open: 'none' },
];
/** What is connected: the square on the left or above, and the way to the other. */
const joined: [x: number, y: number, way: 1 | 2][] = [[3, 2, 1], [2, 3, 1], [2, 2, 1], [4, 1, 2]];
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const, size = Number(new URLSearchParams(location.search).get('q') ?? 41);
const cellsOf = (p: P) => SHAPES[p.shape].map(([x, y]) => [x + p.x, y + p.y] as Cell), at = (x: number, y: number) => all.find(p => cellsOf(p).some(c => c[0] === x && c[1] === y));
const sideOf = (p: P) => (x: number, y: number, way: number): Side => {
  const [dx, dy] = DIRS[way]!;
  if (joined.some(([a, b, w]) => (a === x && b === y && w === way) || (a === x + dx && b === y + dy && (w + 2) % 4 === way))) return 'sewn';
  return p.open === 'all' || (p.open !== 'none' && p.open.includes(way)) ? 'open' : 'closed';
};
const cloth = (p: P): Laced => (p.gear ? { gear: SLOT_COLORS.weapon } : p.element);
const free: Cell[] = Array.from({ length: 49 }, (_, i) => [i % 7, Math.floor(i / 7)]);
document.querySelector('#o')!.innerHTML = `<svg width="${7.5 * size}" height="${7.5 * size}" viewBox="-16 -16 ${7.5 * 64} ${7.5 * 64}"><defs>${CUT}</defs>${GROUND}${linen(free)}
${all.map(p => (p.gear ? back(p.item as never, cellsOf(p)) : patchCloth(cellsOf(p), p.element ? [p.element] : [], sideOf(p)))).join('')}
${joined.map(([x, y, way]) => `<g transform="translate(${(x + (way === 1 ? 1 : 0.5)) * 64} ${(y + (way === 2 ? 1 : 0.5)) * 64}) rotate(${way === 2 ? 90 : 0})">${laced(cloth(at(x, y)!), cloth(at(x + DIRS[way]![0], y + DIRS[way]![1])!))}</g>`).join('')}
${all.map(p => { const cells = cellsOf(p), [x, y] = p.shape === 'one' ? cells[0]! : p.shape === 'two' ? [p.x + 0.5, p.y] : p.shape === 'tall' ? [p.x, p.y + 0.5] : p.shape === 'square' ? [p.x + 0.5, p.y + 0.5] : p.shape === 'tee' ? [p.x + 1, p.y] : [p.x, p.y + 1]; return `<image href="${pic(p.item)}" x="${x * 64 + 14.5}" y="${y * 64 + 14.5}" width="35" height="35" ${p.element ? 'filter="url(#patch-cut)"' : ''}/>`; }).join('')}</svg>`;
