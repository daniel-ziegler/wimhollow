// What this browser believes about what Shift let go: your Surge that waits, which the server says (rules/features/release.ts).
import type { ReleaseNews } from '../rules/features/release';
import type { Game } from './game';

export class ReleaseState {
  /** Your Surge is there and waits for your next right click. */
  surge = false;
  /** Your Kettle Drum went along with the last one, so Shift does something also while a Surge waits. */
  drums = false;
  hear({ kind, ms, drums, again }: ReleaseNews) { if (kind !== 'blue' || again) return; this.surge = ms !== 0; if (ms !== 0) this.drums = !!drums; }
}
const states = new WeakMap<Game, ReleaseState>();
export const releaseOf = (game: Game): ReleaseState => states.get(game) ?? states.set(game, new ReleaseState()).get(game)!;
