// What food does for each person right now. Eating (food.ts) keeps it up to date, and whatever a buff changes asks here, so none of them has to know about eating.
import type { Buffs } from '../food';
import type { Player } from '../world';

const NOTHING: Buffs = {}, all = new WeakMap<Player, Buffs>();
/** Only what counts at this moment: `rages` is only there below half health, and `crits` has the night in it. It stays the same object until something changes. */
export const fedOf = (player: Player): Buffs => all.get(player) ?? NOTHING;
/** Only for food.ts. */
export const setFed = (player: Player, buffs: Buffs) => { all.set(player, buffs); };
