// The protection that a friend's shield gives for a few seconds. helping.ts gives it, and combat.ts asks for it. It is never saved.
import type { Adventure } from '../adventure';
import type { Player } from '../world';

const all = new WeakMap<Player, { much: number; until: number }>();
/** What part less damage somebody takes from something else that lasts a moment, such as a song. It comes on top of a shield. */
export const GUARDS: ((adventure: Adventure, player: Player) => number)[] = [];
const shieldedBy = (adventure: Adventure, player: Player): number => { const had = all.get(player); return had && had.until > adventure.now ? had.much : 0; };
/** What part less damage they take just now, 0 without. */
export const guardedBy = (adventure: Adventure, player: Player): number => 1 - GUARDS.reduce((left, more) => left * (1 - more(adventure, player)), 1 - shieldedBy(adventure, player));
/** Two shields don't add up: the stronger one counts. */
export function protect(adventure: Adventure, to: Player, much: number, lasts: number) {
  if (much < shieldedBy(adventure, to)) return;
  const ms = Math.round(lasts);
  all.set(to, { much, until: adventure.now + ms });
  adventure.news('healing', { guarded: to.id, ms });
}
export const endProtection = (player: Player) => { all.delete(player); };
