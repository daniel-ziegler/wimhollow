// What food does for each person right now. Eating (food.ts) keeps it up to date, and whatever a buff changes asks here, so none of them has to know about eating.
import type { Adventure } from '../adventure';
import { BOUNTY, type Buffs } from '../food';
import { listItems, type Items } from '../items';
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
let spend = (_adventure: Adventure, _player: Player): void => {};
/** Only for food.ts: what makes the harvest moon one smaller. */
export const setSpend = (how: typeof spend) => { spend = how; };
let stops = (_adventure: Adventure, _player: Player): void => {};
/** Only for food.ts: what ends a bite. */
export const setStops = (how: typeof stops) => { stops = how; };
/** They do something with their hands, so they no longer eat. The food isn't used up. */
export const stopEating = (adventure: Adventure, player: Player) => stops(adventure, player);
/** What someone gets for one wild plant, rock or tree: three times as much under a harvest moon, which is one smaller then. Call it once for each, and only with what it always gives. */
export function underMoon(adventure: Adventure, player: Player, items: Items): Items {
  if (!fedOf(player).bounty) return items;
  spend(adventure, player);
  return Object.fromEntries(listItems(items).map(([item, many]) => [item, many * BOUNTY]));
}
/** Only for food.ts. */
export const setSpices = (player: Player, now: readonly SpiceId[]) => { spices.set(player, new Set(now)); };

const rests = new WeakMap<Player, number>();
/** How many times as fast their health comes back out of a fight. */
export const restOf = (player: Player): number => rests.get(player) ?? 1;
/** Only for spices.ts. */
export const setRest = (player: Player, faster: number) => { if (faster === 1) rests.delete(player); else rests.set(player, faster); };

/** heals: so much more healing from all that they give. walks: so much faster on foot. */
export interface FromHome { buffs: Buffs; heals: number; walks: number }
const NO_HOME: FromHome = { buffs: NOTHING, heals: 0, walks: 0 }, home = new WeakMap<Player, FromHome>();
/** What they took along from their house (houses.ts), which comes on top of what food does. */
export const fromHome = (player: Player): FromHome => home.get(player) ?? NO_HOME;
/** Only for houses.ts, which then calls `feelAgain` of food.ts. */
export const setFromHome = (player: Player, now: FromHome) => { home.set(player, now); };
