// What kind of thing an item is, and how that shows, in worlds with gear. Everything here follows from the rules, so a new item gets it by itself:
// - A patch, which is what goes on the patchwork board: a piece of stitched cloth behind it, in the shape of the pockets it takes.
// - What people wear: a small badge with its slot.
// - What opens a boss, or comes from one, and keys: a round medal behind it.
// - A rare material: a gold star in the corner, and a violet one if it is epic or legendary.
// - Everything else is plain. pictures.ts puts these into every picture of an item.
import { itemInfo, WEAR, type ItemId, type WearSlot } from '../../rules/items';
import { isPatch, elementOf, pieceOf, type Cell } from '../../rules/patchwork';
import { isWire, wireAlone } from './wire';
import { cutOut } from './element-shapes';
import { ELEMENTS, NIGHT, outlineOf, trimOf, typeOf } from './patch-shapes';
import { sews } from './stats';
import { classOf } from './item-class';
import { RARITY_WORDS, rarityOf } from '../../rules/rare';
import { gemArt } from './find-rank';
import { rareNow } from './rare-now';
export { isPatch };

export type Kind = 'gear' | 'charm' | 'connector' | 'heart' | 'boss' | 'tool' | 'material';
/** What Ondalo trades and gives is everyone's own too, and so are whetstones, but no boss gave them. */
const TRADED: readonly ItemId[] = ['recipe_book', 'homeward_button', 'spirit_whistle', 'deeper_backpack', 'flax_backpack', 'amber_backpack', 'golden_backpack', 'moon_piece', 'whet_amber', 'whet_silver'];
export function kindOf(item: ItemId): Kind {
  const { wear, own, group } = itemInfo(item), piece = pieceOf(item);
  return wear ? 'gear' : piece ? piece.charm ? 'charm' : piece.health ? 'heart' : 'connector' : own && !TRADED.includes(item) ? 'boss' : group === 'tools' ? 'tool' : 'material';
}
/** The word for one of them: "Charm", or "Main hand". For materials, which are most of what people find, only that they are rare. */
export function kindWord(item: ItemId): string {
  const { wear } = itemInfo(item);
  if (isPatch(item) && !sews()) return 'Patch';
  if (kindOf(item) === 'material') { const rarity = rarityOf(item); return rarity ? RARITY_WORDS[rarity] : ''; }
  return wear ? WEAR[wear] : classOf(item).split(' · ')[0]!;
}

const INK = '#1d1830';
/** The outline of cloth, as on the patchwork (LINE in patchwork-cloth.ts). */
const SOFT = '#5d4349';
/** The color of each slot, on the board too. */
export const SLOT_COLORS: Record<WearSlot, string> = { weapon: '#d9604c', offhand: '#9a78cc', boots: '#5a97d6', pendant: '#e283ab' };
const CLOTH = { charm: ['#fbf3dc', '#d08a4e'], chain: ['#fbf3dc', '#d08a4e'], connector: ['#dba869', '#7a4a2b'], heart: ['#f6bcb5', '#b8475a'], spell: [NIGHT.cloth, NIGHT.edge] } as const;
function clothOf(item: ItemId): readonly [color: string, thread: string] {
  const type = typeOf(item);
  return type === 'element' ? [ELEMENTS[elementOf(item)!].edge, '#fff3da'] : CLOTH[type];
}

/** How a corner looks: round, cut off, or with a round bite taken out of it. */
export type Corner = 'round' | 'cut' | 'bite';
/** One line around squares that touch, as an SVG path, and one more around every hole and every group of its own. gap: how far inside their edge. round: how large its corners are. */
export function around(cells: readonly Cell[], size: number, gap: number, round: number, corner: Corner = 'round'): string {
  const has = (x: number, y: number) => cells.some(c => c[0] === x && c[1] === y), edges: [Cell, Cell][] = [];
  const edge = (a: Cell, b: Cell) => edges.push([a, b]);
  for (const [x, y] of cells) {
    if (!has(x, y - 1)) edge([x, y], [x + 1, y]);
    if (!has(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
    if (!has(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
    if (!has(x - 1, y)) edge([x, y + 1], [x, y]);
  }
  const way = ([a, b]: [Cell, Cell]): Cell => [b[0] - a[0], b[1] - a[1]];
  let path = '';
  while (edges.length) {
    const line = [edges.shift()!];
    for (;;) {
      const [, end] = line.at(-1)!, [px, py] = way(line.at(-1)!), next = edges.flatMap((e, i) => (e[0][0] === end[0] && e[0][1] === end[1] ? [i] : []));
      if (end[0] === line[0]![0][0] && end[1] === line[0]![0][1] || !next.length) break;
      // Where two squares only touch at a corner, it stays with its own.
      line.push(...edges.splice(next.find(i => { const [nx, ny] = way(edges[i]!); return nx === -py && ny === px; }) ?? next[0]!, 1));
    }
    const corners = line.flatMap((e, i) => {
      const [px, py] = way(line.at(i - 1)!), [nx, ny] = way(e);
      if (px === nx && py === ny) return [];
      const x = e[0][0] * size + (-py - ny) * gap, y = e[0][1] * size + (px + nx) * gap;
      const [ax, ay, bx, by] = [x - px * round, y - py * round, x + nx * round, y + ny * round];
      return [corner === 'cut' ? `${ax} ${ay}L${bx} ${by}` : `${ax} ${ay}Q${corner === 'bite' ? `${ax + bx - x} ${ay + by - y}` : `${x} ${y}`} ${bx} ${by}`];
    });
    path += `M${corners.join('L')}Z`;
  }
  return path;
}

/** A patch of cloth in the middle of 100 by 100. Outlined, it is only its thread, for a recipe that nobody made yet. */
function patch(item: ItemId, outline: boolean): string {
  const { cells } = pieceOf(item)!, wide = Math.max(...cells.map(c => c[0])) + 1, tall = Math.max(...cells.map(c => c[1])) + 1, size = 96 / Math.max(wide, tall), [color, thread] = clothOf(item);
  const element = elementOf(item);
  if (element) return [['#5d4349', 9], [color, 3]].map(([c, more]) => cutOut(element, [{ x: 50, y: 50, size: 82 }], Number(more), String(c))).join('');
  if (isWire(item)) { const big = Math.max(wide, tall); return `<g transform="translate(${50 - wide * size / 2} ${50 - tall * size / 2})" ${outline ? 'opacity=".6"' : ''}>${wireAlone(cells, size, null, big > 1 ? 1.5 : 1)}</g>`; }
  // Spells have a deep color, on which the weave would only be noise.
  const woven = typeOf(item) !== 'spell', big = Math.max(wide, tall), edge = outlineOf(item, cells, size, 1.5), sewn = around(cells, size, big > 2 ? 6 : size * 0.13, size * 0.15);
  // A seam between two squares, so that people can count the pockets.
  const seams = cells.flatMap(([x, y]) => [[1, 0], [0, 1]].flatMap(([dx, dy]) => (cells.some(c => c[0] === x + dx! && c[1] === y + dy!) ? [`M${(x + dx!) * size + dy! * 9} ${(y + dy!) * size + dx! * 9}${dx ? 'v' : 'h'}${size - 18}`] : []))).join('');
  const dashes = `stroke-width="3" stroke-dasharray="6 4" stroke-linecap="round" fill="none"`;
  return `<g transform="translate(${50 - wide * size / 2} ${50 - tall * size / 2})">${outline ? `<path d="${edge}" fill="#fff" fill-opacity=".13"/><path d="${around(cells, size, 3, size * 0.18)}${seams}" stroke="#fbf3dc" opacity=".75" ${dashes}/>`
    : `<pattern id="small-weave" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0h4v4h-4zM4 4h4v4h-4z" fill="#fff" fill-opacity=".34"/><path d="M4 0h4v4h-4zM0 4h4v4h-4z" fill="#6b4a34" fill-opacity=".1"/></pattern><path d="${edge}" fill="${color}"/><path d="${edge}" fill="${woven ? 'url(#small-weave)' : 'none'}" stroke="${SOFT}" stroke-width="3.4" stroke-linejoin="round"/><path d="${sewn}${seams}" stroke="${thread}" ${dashes}/>${trimOf(item, cells, size, SOFT)}`}</g>`;
}
const MEDAL = `<path d="M${Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, r = i % 2 ? 41 : 48; return `${(50 + Math.sin(a) * r).toFixed(1)} ${(50 - Math.cos(a) * r).toFixed(1)}`; }).join('L')}Z" fill="#f3b93c" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="50" r="35" fill="#8476cf" stroke="${INK}" stroke-width="2.5"/>`;

/** What each slot is for, as a line drawing in 48 by 48. */
export const SLOT_ICONS: Record<WearSlot, string> = {
  weapon: '<path d="M42 6 30 8 15 26l7 7L40 18Z"/><path d="m11 23 14 14M17 31 7 41"/>',
  offhand: '<path d="M24 5c6 4 11 5 16 5 0 16-4 27-16 33C12 37 8 26 8 10c5 0 10-1 16-5Z"/><path d="M24 14v20"/>',
  boots: '<path d="M13 6h15v19c0 4 13 4 13 12v4H11c2-10 2-24 2-35Z"/><path d="M12 14h16M11 36h30"/>',
  pendant: '<path d="M8 6c0 14 7 19 16 21 9-2 16-7 16-21"/><path d="m24 27 7 7-7 9-7-9Z"/>',
};
const badge = (slot: WearSlot) => `<rect x="4" y="4" width="92" height="92" rx="30" fill="${SLOT_COLORS[slot]}" stroke="${INK}" stroke-width="8"/><g transform="translate(17 17) scale(1.375)" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${SLOT_ICONS[slot]}</g>`;

/** A rare thing's sign: the stone of its step while one of the looks in rare-look.ts is on, and else a star. */
const sign = (item: ItemId) => { const rank = rareNow(item); return rank ? gemArt(rank) : star(item); }, isMarked = (item: ItemId) => !!(rareNow(item) ?? rarityOf(item));
const star = (item: ItemId) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = i % 2 ? 22 : 45; return `${(50 + Math.sin(a) * r).toFixed(1)} ${(53 - Math.cos(a) * r).toFixed(1)}`; }).join('L')}Z" fill="${rarityOf(item) === 'rare' ? '#ffc93d' : '#c79bff'}" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>`;

const svg = (inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inside}</svg>`;
const address = (inside: string) => `url('data:image/svg+xml,${encodeURIComponent(svg(inside)).replace(/'/g, '%27')}')`;
const made = new Map<string, string>();
/** The layers of a picture as a CSS background, from the front to the back. Null for what is plain. */
export function layers(item: ItemId, url: string, outline: boolean): string | null {
  const key = `${item} ${outline} ${rareNow(item)}`, kind = kindOf(item), rare = kind !== 'boss' && isMarked(item);
  // An element is its own shape, without cloth around it.
  if (!rare && (kind === 'material' || kind === 'tool' || elementOf(item))) return null;
  if (!made.has(key)) {
    const art = (size: number) => `url('${url}') center/${size}% no-repeat`, { wear } = itemInfo(item);
    const cells = pieceOf(item)?.cells ?? [], flat = cells.length === 2, corner = cells.length === 3 && cells.some(c => c[0]) && cells.some(c => c[1]) || cells.length === 4 && cells.some(c => c[0] === 2);
    made.set(key, isWire(item) ? `${address(patch(item, outline))} center/100% no-repeat` : rare ? `${address(sign(item))} 0 100%/36% no-repeat,${art(100)}` : wear ? `${address(badge(wear))} 0 100%/34% no-repeat,${art(100)}` : kind === 'boss' ? `${art(66)},${address(MEDAL)} center/100% no-repeat` : `${art(corner ? 96 : flat ? 68 : 76)},${address(patch(item, outline))} center/100% no-repeat`);
  }
  return made.get(key)!;
}
/** The same sign by itself, for a line of words. */
export function mark(item: ItemId): string {
  const { wear } = itemInfo(item), kind = kindOf(item);
  if (kind !== 'boss' && isMarked(item)) return svg(sign(item));
  return kind === 'material' || kind === 'tool' ? '' : svg(wear ? badge(wear) : kind === 'boss' ? MEDAL : patch(item, false));
}
