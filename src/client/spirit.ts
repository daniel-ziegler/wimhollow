// What this browser believes about your spirit energy. The server says how much there is whenever that changes, and in between it is counted on here.
// ui/features/spirit.ts draws it, and whoever uses something that costs some asks has() first.
import type { SpiritNews } from '../rules/features/spirit';
import type { Energy } from '../rules/spirit';
import type { Game } from './game';

export class SpiritState {
  kind: Energy | null = null; most = 0; gains = 0;
  /** See SpiritNews. */
  brims = false; bleeds = false;
  /** When something last didn't work because there was too little. */
  shortAt = -Infinity;
  private at = 0; private was = 0;

  hear(news: SpiritNews, now: number) {
    this.kind = news.kind;
    if (news.kind === null) { this.most = this.was = this.gains = 0; } else { this.was = news.left; this.most = news.most; this.gains = news.gains; if (news.short) this.shortAt = now; }
    this.brims = news.kind !== null && !!news.brims; this.bleeds = news.kind !== null && !!news.bleeds;
    this.at = now;
  }
  left(now: number) { return Math.min(this.most, this.was + this.gains * (now - this.at) / 1000); }
  has(costs: number, now = performance.now()) { return costs <= 0 || this.left(now) >= costs; }
  short(now = performance.now()) { this.shortAt = now; }
}
const states = new WeakMap<Game, SpiritState>();
export const spiritOf = (game: Game): SpiritState => states.get(game) ?? states.set(game, new SpiritState()).get(game)!;
