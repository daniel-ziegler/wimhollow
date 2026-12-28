// What this browser believes about your spirit energy. The server says how much there is whenever that changes, and in between it is counted on here.
// ui/features/spirit.ts draws it, and whoever uses something that costs some asks has() first.
import type { FirstEnergy } from '../rules/features/first-energy';
import type { SpiritNews } from '../rules/features/spirit';
import type { Energy } from '../rules/spirit';
import type { Game } from './game';

/** So long Wim thinks of a patch without a connection by itself, in milliseconds. */
const THIRSTY = 120_000;

export class SpiritState {
  kind: Energy | null = null; most = 0; gains = 0;
  /** See SpiritNews. */
  brims = false;
  /** When something last didn't work because there was too little. */
  shortAt = -Infinity;
  /** The first steps with it, from the server. Null until it has said so. */
  first: FirstEnergy | null = null;
  /** When the patch without a connection came up. */
  private dryAt = -Infinity;
  private at = 0; private was = 0;

  hear(news: SpiritNews, now: number) {
    this.kind = news.kind;
    if (news.kind === null) { this.most = this.was = this.gains = 0; } else { this.was = news.left; this.most = news.most; this.gains = news.gains; if (news.short) this.shortAt = now; }
    this.brims = news.kind !== null && !!news.brims;
    this.at = now;
  }
  hearFirst(first: FirstEnergy, now: number) { if (first.dry && !this.first?.dry) this.dryAt = now; this.first = first; }
  /** Wim stays beside you for this at first, and then goes back to leading you around. */
  isThirsty(now = performance.now()) { return !!this.first?.dry && now - this.dryAt < THIRSTY; }
  /** The kind that your pendant holds and that you never let go: a sign over the pendant says how, see bag.ts. */
  get calls(): Energy | null { return this.kind && this.first && !this.first.used.includes(this.kind) ? this.kind : null; }
  left(now: number) { return Math.min(this.most, this.was + this.gains * (now - this.at) / 1000); }
  has(costs: number, now = performance.now()) { return costs <= 0 || this.left(now) >= costs; }
}
const states = new WeakMap<Game, SpiritState>();
export const spiritOf = (game: Game): SpiritState => states.get(game) ?? states.set(game, new SpiritState()).get(game)!;
