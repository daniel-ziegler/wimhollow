// What this browser believes about what Shift let go: your Surge that waits, which the server says (rules/features/release.ts).
import type { ReleaseNews } from '../rules/features/release';
import type { Element } from '../rules/patchwork';
import type { Game } from './game';

export class ReleaseState {
  /** Your Surge is there and waits for your next strike. */
  surge = false;
  /** Your Kettle Drum went along with the last one, so Shift does something also while a Surge waits. */
  drums = false;
  /** Who is in a Flit, until when, and with which element. */
  private readonly flits = new Map<number, { until: number; element: Element | null }>();
  /** Everybody's, on this page's clock. */
  hearFlit({ by, kind, ms, element, brief }: ReleaseNews, now: number) { if (!brief && kind === 'white') { if (ms) this.flits.set(by, { until: now + ms, element: element ?? null }); else this.flits.delete(by); } }
  /** Others are heard of a moment late, so theirs counts a little longer. */
  flitOf(who: number, now: number): { element: Element | null } | null { const flit = this.flits.get(who); return flit && now < flit.until + 300 ? flit : null; }
  welcome() { this.surge = false; this.flits.clear(); }
  hear({ kind, ms, drums, again, brief }: ReleaseNews) { if (brief || kind !== 'blue' || again) return; this.surge = ms !== 0; if (ms !== 0) this.drums = !!drums; }
}
const states = new WeakMap<Game, ReleaseState>();
export const releaseOf = (game: Game): ReleaseState => states.get(game) ?? states.set(game, new ReleaseState()).get(game)!;
