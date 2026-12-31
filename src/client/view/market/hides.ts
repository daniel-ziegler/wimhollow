// Where a wall or a roof of the ruined market hides whoever stands there. Only what is large counts: behind a small column people show as a shape, as everywhere.
// concept/market/rooms.py works it out from the shapes that were painted.
import { marketOf, onMarket } from '../../market-place';
import type { MarketShape } from '../../../rules/market';
import large from './hides-divided.json';
import mended from './hides-mended.json';

export class Hiding {
  private readonly levels: Uint8Array | null = null;
  private readonly grid;
  constructor(shape: MarketShape, rebuilt = false) {
    this.grid = marketOf(shape).grid;
    if (shape !== 'large') return; // The older ruins have nothing that opens.
    const { wide, deep } = this.grid, into = this.levels = new Uint8Array(wide * deep); let k = 0;
    for (const [, level, many] of (rebuilt ? mended : large).hides.matchAll(/([a-z])(\d*)/g)) { const n = many ? Number(many) : 1; into.fill(level!.charCodeAt(0) - 97, k, k + n); k += n; }
  }
  /** Whether most of someone is hidden there, or for `still` whether some of them still is, so that nothing flickers along an edge. */
  at(x: number, z: number, still = false) {
    const { left, back, each, wide, deep } = this.grid, { r, u } = onMarket(x, z), i = Math.floor((r - left) / each), j = Math.floor((u - back) / each);
    return !!this.levels && i >= 0 && j >= 0 && i < wide && j < deep && this.levels[j * wide + i]! >= (still ? 1 : 2);
  }
}
