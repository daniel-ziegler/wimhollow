// Pictures of pieces that aren't a square, drawn so that they stay inside their own squares however the piece is turned. The others are one picture in the middle (patchwork.ts).
import { cellsOf, type Cell, type Placed } from '../../rules/patchwork';
import cherry from './items/parts/cherry.webp';
import leaves from './items/parts/leaves.webp';
import leatherBoot from './items/parts/leather_boot.webp';
import cloverBoot from './items/parts/clover_boot.webp';
import { pictureUrl } from './pictures';

const INK = '#1d1830';
export function shapedArt(placed: Placed, cells: readonly Cell[] = cellsOf(placed), q = 64): string | null {
  const mid = (i: number) => [(cells[i]![0] + 0.5) * q, (cells[i]![1] + 0.5) * q] as const;
  const part = (url: string, i: number, size: number, down = 0) => { const [x, y] = mid(i); return `<image href="${url}" x="${x - size / 2}" y="${y - size / 2 + down}" width="${size}" height="${size}"/>`; };
  switch (placed.item) {
    // The leaves are in the corner, and a cherry hangs in each of the other two. They stay upright.
    case 'twin_cherry': {
      const [lx, ly] = mid(1), stem = [0, 2].map(i => { const [x, y] = mid(i), top = y - q * 0.27; return `M${lx} ${ly + 5}Q${(lx + x) / 2} ${Math.min(ly + 5, top) - (Math.abs(lx - x) > 1 ? 7 : 0)} ${x} ${top}`; }).join('');
      return `<path d="${stem}" fill="none" stroke="${INK}" stroke-width="7.5" stroke-linecap="round"/><path d="${stem}" fill="none" stroke="#80502f" stroke-width="4" stroke-linecap="round"/>${part(cherry, 0, q * 0.74, 1)}${part(cherry, 2, q * 0.74, 1)}${part(leaves, 1, q * 0.7)}`;
    }
    case 'leather_boots': case 'clover_boots': { const url = placed.item === 'leather_boots' ? leatherBoot : cloverBoot; return part(url, 0, q * 0.72) + part(url, 1, q * 0.72); }
    // These have a picture as large as their squares, which turns along.
    case 'harvest_sickle': case 'forked_twig': {
      const wide = placed.item === 'forked_twig' ? 3 : 2, xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), x = (Math.min(...xs) + Math.max(...xs) + 1) / 2 * q, y = (Math.min(...ys) + Math.max(...ys) + 1) / 2 * q;
      return `<image href="${pictureUrl(placed.item)}" x="${x - wide * q / 2}" y="${y - q}" width="${wide * q}" height="${2 * q}" transform="rotate(${placed.turn * 90} ${x} ${y})"/>`;
    }
  }
  return null;
}
