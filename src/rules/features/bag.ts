// The nine items in each person's bar, and the recipes they gather for. What is in the bag itself is in adventure.ts.
import type { Adventure } from '../adventure';
import { freeSlot, RECIPES, holds, isItemId, isLoose, isRecipeId, itemInfo, listItems, RECIPE_IDS, roomFor, SPACES, spacesUsed, toolSlotOf, type ItemId, type Items, type RecipeId } from '../items';
import { isPatch } from '../patchwork';
import { KNOWN } from '../teaches';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { canPutDown, putDown } from './storage';

export const NO_ROOM = 'Your bag is full, so this stays in the bar.';
export const SLOTS = 9, MOST_CHOSEN = 3;
/** The slot after those, for what you just crafted. Key 0. */
export const FRESH = SLOTS;
/** The bar only points at items: they stay in the bag, and one that ran out keeps its place. */
export type Bar = readonly (ItemId | null)[];
export interface Packed {
  bar: Bar; chosen: readonly RecipeId[];
  /** The recipes that this person has looked at in the bag. The others are shown as new. */
  old: readonly RecipeId[];
  /** What this person has put on the ground before, like a seed. The bar points at anything else that they could. */
  placed: readonly ItemId[];
  /** Whether they ever took something off the ground. Until then the button shows them how. */
  taken: boolean;
  /** What this person just crafted. It has a slot of its own beside the bar, which nothing else ever fills, until they use it up, move it or craft something else. */
  fresh: ItemId | null;
}
/** What everyone knows from the start in a world with gear isn't new to anybody. */
const NOTHING_YET = (adventure: Adventure): Packed => ({ bar: EMPTY_BAR, chosen: [], old: adventure.gear ? KNOWN : [], placed: [], taken: false, fresh: null });
export const EMPTY_BAR: Bar = Array<null>(SLOTS).fill(null);

/**
 * Puts an item in a slot in place of whatever is there. An item is in the bar only once, so it leaves its old slot.
 * With swap, what was there goes to that old slot. null empties the slot. The browser uses this too, to show it at once.
 */
export function arrange(bar: Bar, item: ItemId | null, slot: number, swap = false): Bar {
  const next = [...bar], from = item === null ? -1 : bar.indexOf(item);
  if (from >= 0) next[from] = swap ? bar[slot]! : null;
  next[slot] = item;
  return next;
}

/** The same for someone's own bag. What leaves the bar needs room in the bag, so in a full one it gets another free slot, and null means that there is none. */
export function rearrange(bag: Readonly<Items>, bar: Bar, item: ItemId | null, slot: number, swap = false): Bar | null {
  const next = arrange(bar, item, slot, swap), left = bar[slot] ?? null, used = spacesUsed(bag, next);
  if (used <= SPACES || used <= spacesUsed(bag, bar)) return next;
  const free = item === null || !left ? -1 : freeSlot(bag, next);
  return free < 0 ? null : arrange(next, left, free);
}

const noteOf = (adventure: Adventure, player: Player) => `bag:${adventure.key(player)}`;
function read(adventure: Adventure, player: Player): Packed | null {
  const kept = adventure.recall(noteOf(adventure, player)) as { bar?: unknown[]; chosen?: unknown[]; old?: unknown[]; placed?: unknown[]; taken?: unknown; fresh?: unknown } | undefined;
  if (!kept) return null;
  // Bars saved before this was kept: whoever had something loose took it from somewhere.
  const taken = kept.taken ?? [...(kept.bar ?? []), ...(kept.placed ?? []), ...listItems(adventure.bag(player)).map(([item]) => item)].some(item => isItemId(item) && isLoose(item));
  // Skips items and recipes that this version of the game doesn't know.
  // With gear, tools have slots of their own, so they leave the bars saved before that. They are still in the bag.
  return { bar: EMPTY_BAR.map((_, i) => { const item = kept.bar?.[i]; return isItemId(item) && !(adventure.gear && toolSlotOf(item)) ? item : null; }), chosen: (kept.chosen ?? []).filter(isRecipeId), old: (kept.old ?? []).filter(isRecipeId), placed: (kept.placed ?? []).filter(isItemId), taken: taken === true, fresh: isItemId(kept.fresh) ? kept.fresh : null };
}
function write(adventure: Adventure, player: Player, { bar, chosen, old, placed, taken, fresh }: Packed) {
  const kept = { bar: [...bar], chosen: [...chosen], old: [...old], placed: [...placed], taken, fresh: fresh && adventure.bag(player)[fresh] ? fresh : null };
  adventure.remember(noteOf(adventure, player), kept);
  adventure.news('bag', kept, player);
}
/** Someone planted or placed one of these, so they know how. */
export function hasPlaced(adventure: Adventure, player: Player, item: ItemId) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure);
  if (!kept.placed.includes(item)) write(adventure, player, { ...kept, placed: [...kept.placed, item] });
}
/** Someone took something off the ground, so they know how. */
export function hasTaken(adventure: Adventure, player: Player) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure);
  if (!kept.taken) write(adventure, player, { ...kept, taken: true });
}
/** Gives items their first place in the bar, as long as there are empty slots. What people wear has slots of its own, see gear.ts, and so have tools with gear, and patches are only for the patchwork. */
function fill(bar: Bar, items: readonly ItemId[], gear: boolean): Bar {
  for (const item of items) {
    const slot = bar.indexOf(null);
    if (slot < 0) break;
    if (!bar.includes(item) && !itemInfo(item).wear && !isPatch(item) && !(gear && toolSlotOf(item))) bar = arrange(bar, item, slot);
  }
  return bar;
}

/** The bar once these new items are in the bag. What no longer fits into the bag goes into free slots, too. */
export function settle(bag: Readonly<Items>, bar: Bar, added: readonly ItemId[], gear = false): Bar {
  bar = fill(bar, added, gear);
  while (spacesUsed(bag, bar) > SPACES) {
    const slot = freeSlot(bag, bar), loose = listItems(bag).map(([item]) => item).filter(item => isLoose(item) && !bar.includes(item)), item = loose.at(-1);
    if (slot < 0 || !item) break;
    bar = arrange(bar, item, slot);
  }
  return bar;
}
export const barOf = (adventure: Adventure, player: Player): Bar => read(adventure, player)?.bar ?? EMPTY_BAR;
/** How many more of an item someone can carry. */
export const roomOf = (adventure: Adventure, player: Player, item: ItemId) => roomFor(adventure.bag(player), item, barOf(adventure, player));

/** What each person's bag held when it was last looked at. */
const seen = new WeakMap<Player, Readonly<Items>>();
/** What each person has in hand, for everyone to see. Not saved. */
const hands = new WeakMap<Player, ItemId>();
export const inHand = (player: Player): ItemId | null => hands.get(player) ?? null;
function hold(adventure: Adventure, player: Player, item: ItemId | null) {
  if ((hands.get(player) ?? null) === item) return;
  if (item) hands.set(player, item); else hands.delete(player);
  adventure.news('bag', { who: player.id, hand: item });
}

/** Someone crafted this. It goes into the slot for what is new and into their hand. What was in that slot gets an empty one in the bar, or else is only in the bag. */
export function justMade(adventure: Adventure, player: Player, item: ItemId) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure), bar = kept.fresh && kept.fresh !== item ? fill(kept.bar, [kept.fresh], adventure.gear) : kept.bar;
  // Nobody has to gather for it any more.
  const chosen = kept.chosen.filter(id => RECIPES[id].makes !== item);
  write(adventure, player, { ...kept, bar, chosen, fresh: item });
  adventure.news('bag', { crafted: item }, player);
}

export const bag: Feature = {
  joined(adventure, player) {
    const items = adventure.bag(player), kept = read(adventure, player);
    seen.set(player, items);
    for (const other of adventure.players.values()) if (hands.has(other)) adventure.news('bag', { who: other.id, hand: hands.get(other)! }, player);
    // Bars saved before recipes could be new: what the group knew then isn't.
    const before = kept !== null && !('old' in (adventure.recall(noteOf(adventure, player)) as object));
    if (before) write(adventure, player, { ...kept, old: RECIPE_IDS.filter(id => adventure.knows(id)) });
    else if (kept) adventure.news('bag', { bar: [...kept.bar], chosen: [...kept.chosen], old: [...kept.old], placed: [...kept.placed], taken: kept.taken, fresh: kept.fresh }, player);
    else if (listItems(items).length) write(adventure, player, { ...NOTHING_YET(adventure), bar: fill(EMPTY_BAR, listItems(items).map(([item]) => item), adventure.gear), taken: listItems(items).some(([item]) => isLoose(item)) });
    else adventure.news('bag', { bar: [...EMPTY_BAR], chosen: [], old: [...NOTHING_YET(adventure).old], placed: [], taken: false, fresh: null }, player);
  },
  left(adventure, player) { hold(adventure, player, null); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const items = adventure.bag(player), before = seen.get(player);
      if (!before || items === before) continue;
      seen.set(player, items);
      const held = hands.get(player);
      if (held && !items[held]) hold(adventure, player, null);
      const added = listItems(items).map(([item]) => item).filter(item => !before[item]);
      const kept = read(adventure, player) ?? NOTHING_YET(adventure), bar = settle(items, kept.bar, added.filter(item => item !== kept.fresh), adventure.gear);
      if (bar !== kept.bar || (kept.fresh && !items[kept.fresh])) write(adventure, player, { ...kept, bar });
      // Until they plant one, a seed they pick up is shown big, with what to do with it.
      if (added.includes('gem_seed') && !kept.placed.includes('gem_seed')) adventure.news('bag', { got: 'gem_seed', soon: true }, player);
    }
  },
  ask(adventure, player, { item, slot, swap, recipe, on, hand, old, drop, count, x, z }) {
    if (hand === null || (isItemId(hand) && holds(adventure.bag(player), { [hand]: 1 }))) hold(adventure, player, hand);
    const kept = read(adventure, player) ?? NOTHING_YET(adventure);
    if (typeof slot === 'number' && Number.isInteger(slot) && slot >= 0 && slot < SLOTS && (item === null || isItemId(item))) {
      if (item !== null && adventure.gear && toolSlotOf(item)) return;
      if (item !== null && !kept.bar.includes(item) && !holds(adventure.bag(player), { [item]: 1 })) return;
      const bar = rearrange(adventure.bag(player), kept.bar, item, slot, swap === true);
      if (!bar) adventure.say(player, NO_ROOM);
      write(adventure, player, { ...kept, bar: bar ?? kept.bar, fresh: bar && item !== null && item === kept.fresh ? null : kept.fresh });
    } else if (slot === FRESH && item === null) {
      write(adventure, player, { ...kept, fresh: null });
    }
    // Dropped: all of it, or as many as count says. From the bar it goes toward a spot, and from the open bag, which gives none, in front of them.
    const ahead = x === undefined && z === undefined, atX = ahead ? player.x : x, atZ = ahead ? player.z : z;
    const some = count === undefined || (typeof count === 'number' && Number.isSafeInteger(count) && count > 0);
    if (isItemId(drop) && canPutDown(drop) && some && typeof atX === 'number' && typeof atZ === 'number' && Number.isFinite(atX) && Number.isFinite(atZ)) {
      if (!isDown(adventure, player)) putDown(adventure, player, drop, atX, atZ, count as number | undefined);
      // Its slot is free again once none are left.
      const gone = !adventure.bag(player)[drop];
      write(adventure, player, { ...kept, bar: kept.bar.map(item => (gone && item === drop ? null : item)) });
    }
    if (isRecipeId(recipe) && adventure.knows(recipe)) {
      const others = kept.chosen.filter(id => id !== recipe);
      if (on === true && others.length >= MOST_CHOSEN) return;
      write(adventure, player, { ...kept, chosen: on === true ? [...others, recipe] : others });
    }
    if (Array.isArray(old)) {
      const looked = RECIPE_IDS.filter(id => old.includes(id) && adventure.knows(id) && !kept.old.includes(id));
      if (looked.length) write(adventure, player, { ...kept, old: [...kept.old, ...looked] });
    }
  },
};
