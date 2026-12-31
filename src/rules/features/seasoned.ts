// What cooks put on dishes: spices, and what their level and knacks did. A bag and a chest only count, so this lies beside the count, for each person as a note and for a chest or a pile in its state.
// Plain dishes go into a chest first, and seasoned ones come out of it first, so that nobody gives a good one away by accident.
import type { Adventure, Note } from '../adventure';
import { isFood, type FoodId } from '../food';
import { listItems, type ItemId, type Items } from '../items';
import { isSeason, type Season, type Seasoned } from '../spices';
import type { Thing } from '../things';
import type { Player } from '../world';

/** For so many of a dish it is written down what is on them. */
const SEASONS = 60;
const noteOf = (adventure: Adventure, player: Player) => `cooking:seasoned:${adventure.key(player)}`;
/** Seasoned dishes of a person, by item: what went on each, the oldest first. */
const seasonedBy = (adventure: Adventure, player: Player) => (adventure.recall(noteOf(adventure, player)) ?? {}) as Seasoned;
export const tellSeasoned = (adventure: Adventure, player: Player) => { adventure.news('cooking', { seasoned: seasonedBy(adventure, player) } as unknown as Note, player); };
function write(adventure: Adventure, player: Player, item: FoodId, all: readonly Season[]) {
  adventure.remember(noteOf(adventure, player), { ...seasonedBy(adventure, player), [item]: all } as unknown as Note);
  tellSeasoned(adventure, player);
}
/** This person gave some of this dish away. The plain ones go first, so what is written down only gets shorter once fewer are left. Returns what was on those that went. */
export function lessSeasoned(adventure: Adventure, player: Player, item: FoodId): readonly Season[] {
  const has = seasonedBy(adventure, player)[item], left = adventure.bag(player)[item] ?? 0;
  if (!has || has.length <= left) return [];
  write(adventure, player, item, has.slice(0, left));
  return has.slice(left).filter(isSeason);
}
export function season(adventure: Adventure, player: Player, item: FoodId, with_: readonly Season[]) {
  if (with_.length) write(adventure, player, item, [...(seasonedBy(adventure, player)[item] ?? []), ...with_].slice(-SEASONS));
}
/** What is on the dish of this kind that they eat next, or null. */
export const spiceOn = (adventure: Adventure, player: Player, item: FoodId): Season | null => { const first = seasonedBy(adventure, player)[item]?.[0]; return isSeason(first) ? first : null; };
/** They ate that one. */
export function useSpice(adventure: Adventure, player: Player, item: FoodId) {
  const all = seasonedBy(adventure, player)[item];
  if (all?.length) write(adventure, player, item, all.slice(1));
}

// ---- in chests and piles ----
/** Text in the state of a chest or a pile, so that worlds from before need nothing. */
export function seasonsIn({ state }: Pick<Thing, 'state'>): Seasoned {
  if (typeof state.seasoned !== 'string' || !state.seasoned) return {};
  try { const all: unknown = JSON.parse(state.seasoned); return all && typeof all === 'object' ? all as Seasoned : {}; } catch { return {}; }
}
const textOf = (all: Seasoned) => { const some = Object.entries(all).filter(([, on]) => on.length); return some.length ? JSON.stringify(Object.fromEntries(some)) : ''; };
export function putSeasons(adventure: Adventure, thing: Thing, item: ItemId, with_: readonly Season[]) {
  if (!with_.length || !isFood(item)) return;
  const all = seasonsIn(thing);
  adventure.change(thing, { seasoned: textOf({ ...all, [item]: [...(all[item] ?? []), ...with_].slice(-SEASONS) }) });
}
/** So many of an item leave a chest or a pile that holds `had` of it: what was on them. Call it before the count changes. */
export function takeSeasons(adventure: Adventure, thing: Thing, item: ItemId, many: number): readonly Season[] {
  const all = seasonsIn(thing), on = isFood(item) ? all[item] : undefined;
  if (!on?.length) return [];
  adventure.change(thing, { seasoned: textOf({ ...all, [item]: on.slice(many) }) });
  return on.slice(0, many).filter(isSeason);
}
/** Someone got these out of a chest or a pile, with what was on them. */
export const giveSeasons = (adventure: Adventure, player: Player, from: Thing, items: Items) => { for (const [item, many] of listItems(items)) if (isFood(item)) season(adventure, player, item, takeSeasons(adventure, from, item, many)); };
