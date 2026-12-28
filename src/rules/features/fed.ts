// What food does for each person right now. Eating (food.ts) keeps it up to date, and whatever a buff changes asks here, so none of them has to know about eating.
import type { Adventure } from '../adventure';
import type { Buffs } from '../food';
import { SPICE, type SpiceId } from '../spices';
import type { Player } from '../world';

const NOTHING: Buffs = {}, all = new WeakMap<Player, Buffs>();
/** Only what counts at this moment: `rages` is only there below half health, and `crits` has the night in it. It stays the same object until something changes. */
export const fedOf = (player: Player): Buffs => all.get(player) ?? NOTHING;
/** Only for food.ts. */
export const setFed = (player: Player, buffs: Buffs) => { all.set(player, buffs); };

const NONE: ReadonlySet<SpiceId> = new Set(), spices = new WeakMap<Player, ReadonlySet<SpiceId>>();
/** Whether a dish with this spice works for them. */
export const hasSpice = (player: Player, id: SpiceId): boolean => (spices.get(player) ?? NONE).has(id);
/** Whether a plant that they pick gives one more. It stands here so that gathering needs nothing of fighting. */
export const givesMore = (adventure: Adventure, player: Player): boolean => hasSpice(player, 'acorn_squash') && adventure.random() < SPICE.nutty;
/** Only for food.ts. */
export const setSpices = (player: Player, now: readonly SpiceId[]) => { spices.set(player, new Set(now)); };

const rests = new WeakMap<Player, number>();
/** How many times as fast their health comes back out of a fight. */
export const restOf = (player: Player): number => rests.get(player) ?? 1;
/** Only for spices.ts. */
export const setRest = (player: Player, faster: number) => { if (faster === 1) rests.delete(player); else rests.set(player, faster); };
