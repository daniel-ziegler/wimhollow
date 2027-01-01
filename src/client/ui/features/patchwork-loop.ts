// Chains carry spirit energy as beads do, so the line of ../wire.ts runs around their patches and over from one to the next.
import { cellsOf, elementOf, feeds, WAYS, type Cell, type Flow, type Placed } from '../../../rules/patchwork';
import type { ItemId } from '../../../rules/items';
import type { Energy } from '../../../rules/spirit';
import { outlineOf } from '../patch-shapes';
import { casing, core, inks, isWire, LIT, PALE } from '../wire';

/** The patches of a chain pass energy on as a connector does, so the same line runs around them. An element is no square and shines by itself. */
export const isLooped = (item: ItemId): boolean => feeds(item) && !isWire(item) && !elementOf(item);
export const loop = (item: ItemId, cells: readonly Cell[], size: number, energy: Energy | null = null) => (isLooped(item) ? inks(outlineOf(item, cells, size, 5), energy ? LIT[energy] : PALE, 0.9) : '');
/** Where the line goes over from one to the next, drawn around the middle of their seam. */
const RAILS = 'M-9 -24H9M-9 24H9';
/** Chains that no energy reaches are still one line, only a pale one. */
export function paleRails(pieces: readonly Placed[], flows: readonly Flow[], size: number): string {
  const wet = new Set(flows.map(f => f.to)), at = new Map(pieces.flatMap((p, id) => (isLooped(p.item) && !wet.has(id) ? cellsOf(p).map(c => [c.join(), id] as const) : [])));
  const seams = pieces.flatMap((p, id) => (at.get(cellsOf(p)[0]!.join()) !== id ? [] : cellsOf(p).flatMap(([x, y]) => [0, 1].flatMap(way => {
    const [dx, dy] = WAYS.filter(w => w[0] + w[1] > 0)[way]!, to = at.get([x + dx, y + dy].join());
    return to === undefined || to === id ? [] : [`translate(${(x + 0.5 + dx / 2) * size} ${(y + 0.5 + dy / 2) * size}) rotate(${dy * 90})`];
  }))));
  if (!seams.length) return '';
  const rails = (html: string) => seams.map(t => `<g transform="${t}">${html}</g>`).join('');
  return rails(casing(RAILS, 0.9)) + pieces.flatMap((p, id) => (isLooped(p.item) && !wet.has(id) ? [core(outlineOf(p.item, cellsOf(p), size, 5), PALE, 0.9)] : [])).join('') + rails(core(RAILS, PALE, 0.9));
}
