// How long things grow, in days of the game, because real minutes and hours pull people out of the world.
import { ROUND_MS } from '../../rules/daytime';

const QUARTERS = ['', '¼', '½', '¾'];
/** "¾ day", "1 day" or "1½ days": in quarters, and never less than it takes. */
export function days(ms: number): string {
  const quarters = Math.max(1, Math.ceil(ms / ROUND_MS * 4 - 0.05)), whole = Math.floor(quarters / 4);
  return `${whole || ''}${QUARTERS[quarters % 4]} ${quarters > 4 ? 'days' : 'day'}`;
}
/** For something that people watch growing: the last minute and a half, which is all that gem fruit takes to come back, is only "almost ripe". */
export const daysLeft = (ms: number): string => (ms < 90_000 ? 'almost ripe' : `ripe in ${days(ms)}`);
