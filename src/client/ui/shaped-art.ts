// Pictures of pieces that aren't a square, drawn so that they stay inside their own squares however the piece is turned. The others are one picture in the middle (patchwork.ts).
import { cellsOf, elementOf, type Cell, type Placed } from '../../rules/patchwork';
import cherry from './items/parts/cherry.webp';
import leatherBoot from './items/parts/leather_boot.webp';
import cloverBoot from './items/parts/clover_boot.webp';
import emberBoot from './items/parts/ember_boot.webp';
import type { ItemId } from '../../rules/items';
import { typeOf } from './patch-shapes';
import { clothUrl } from './pictures';

const PARTS = import.meta.glob('./items/parts/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
/** Long weapons, lying with the handle on the left in items/parts/, and how many squares they lie along. */
const LONG: { readonly [I in ItemId]?: number } = { greatsword: 4, frostfang: 4, nightglass_halberd: 4, thorn_sword: 3, moonsliver: 3, bloom_staff: 3, cloud_staff: 3, moonwood_lantern: 3, storm_staff: 4, edelweiss_spear: 4, willow_bow: 3, ramhorn_bow: 3, emberwood_crossbow: 3, emberwood_greatbow: 3 };

/** How much of its squares a picture fills. */
const scale = 0.84;
export function shapedArt(placed: Placed, cells: readonly Cell[] = cellsOf(placed), q = 64): string | null {
  const mid = (i: number) => [(cells[i]![0] + 0.5) * q, (cells[i]![1] + 0.5) * q] as const;
  const part = (url: string, i: number, full: number, down = 0) => { const [x, y] = mid(i), size = full * scale; return `<image href="${url}" x="${x - size / 2}" y="${y - size / 2 + down}" width="${size}" height="${size}"/>`; };
  // Along the middle of their squares. They point up at first. Pointing left they are mirrored, so that the face is not upside down.
  const long = LONG[placed.item];
  if (long) {
    const [ax, ay] = mid(0), [bx, by] = mid(long - 1), wide = q * (long - 0.45) * (0.4 + 0.6 * scale);
    return `<image href="${PARTS[`./items/parts/${placed.item}.webp`]}" x="${-wide / 2}" y="${-wide / 2}" width="${wide}" height="${wide}" transform="translate(${(ax + bx) / 2} ${(ay + by) / 2}) ${placed.turn === 3 ? 'scale(-1 1)' : `rotate(${placed.turn * 90 - 90})`}"/>`;
  }
  // An element is its own sign, as large as its cloth has room for.
  if (elementOf(placed.item) && cells.length === 1) return part(clothUrl(placed.item)!, 0, q * 0.84);
  // A greater one is three of its sign in a row, the middle one in front.
  if (elementOf(placed.item) && cells.length === 2) { const [ax, ay] = mid(0), [bx, by] = mid(1), url = clothUrl(placed.item)!, sign = (at: number, size: number) => `<image href="${url}" x="${ax + (bx - ax) * at - size / 2}" y="${ay + (by - ay) * at - size / 2}" width="${size}" height="${size}"/>`; return sign(-0.08, q * 0.6) + sign(1.08, q * 0.6) + sign(0.5, q * 0.84); }
  if (typeOf(placed.item) === 'spell') return part(clothUrl(placed.item)!, 0, q * 0.76);
  switch (placed.item) {
    // A cherry on each square. They stay upright.
    case 'twin_cherry': return `${part(cherry, 0, q * 0.7, 1)}${part(cherry, 1, q * 0.7, 1)}`;
    case 'leather_boots': case 'clover_boots': case 'ember_clogs': { const url = { leather_boots: leatherBoot, clover_boots: cloverBoot, ember_clogs: emberBoot }[placed.item]; return part(url, 0, q * 0.72) + part(url, 1, q * 0.72); }
    // Its two arms point where it passes things on to, so it turns along.
    case 'forked_twig': { const [x, y] = mid(0), wide = q * 0.72; return `<image href="${clothUrl(placed.item)}" x="${x - wide / 2}" y="${y - wide / 2}" width="${wide}" height="${wide}" transform="rotate(${placed.turn * 90} ${x} ${y})"/>`; }
    // This one has a picture as large as its squares, which turns along.
    case 'harvest_sickle': {
      const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), x = (Math.min(...xs) + Math.max(...xs) + 1) / 2 * q, y = (Math.min(...ys) + Math.max(...ys) + 1) / 2 * q;
      return `<image href="${clothUrl(placed.item)}" x="${x - q}" y="${y - q}" width="${2 * q}" height="${2 * q}" transform="rotate(${placed.turn * 90} ${x} ${y}) translate(${x * (1 - scale)} ${y * (1 - scale)}) scale(${scale})"/>`;
    }
  }
  return null;
}
