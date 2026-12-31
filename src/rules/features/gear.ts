// What people wear: a weapon in the main hand, in worlds with gear something in the off-hand, boots and a pendant. What a worn item does is decided by whoever asks wornBy().
// A slot only points at an item, like the bar does: it stays in the bag, and the slot is empty once it leaves there.
import type { Adventure } from '../adventure';
import { changesWell, isBow, isItemId, isQuiver, itemInfo, wearOf, lacksQuiver, listItems, NOTHING_WORN, takesBoth, WEAR_SLOTS, type ItemId, type Items, type WearSlot, type Worn } from '../items';
import { SPIRIT } from '../spirit';
import type { Player } from '../world';
import { growsFor, slotsOf } from './bag';
import { openTo } from '../slots';
import type { Feature } from './feature';

/** What a browser hears about its own slots, with what was in each before, or that this item was just given to them. */
export type GearNews = { worn: Worn; last: Worn } | { found: ItemId };
export const NO_SLOT = 'Your inventory is full. Make room first, then take it off.';
/** The quiver that people get for a bow from before bows needed one. */
const QUIVER: ItemId = 'wooden_quiver';

const noteOf = (adventure: Adventure, player: Player) => `gear:${adventure.key(player)}`;
/** What each slot held before, for putting it back on. */
const lastOf = (adventure: Adventure, player: Player) => `gear:last:${adventure.key(player)}`;
/** Who was given their first boots, so that boots put away in a chest don't come back as a second pair. */
const bootsOf = (adventure: Adventure, player: Player) => `gear:boots:${adventure.key(player)}`;
const slotOf = (item: ItemId): WearSlot | undefined => wearOf(item);

/** What each person wore, and what was in their bag then. */
const known = new WeakMap<Player, { bag: Readonly<Items>; worn: Worn }>();

function read(adventure: Adventure, note: string): Worn | null {
  const kept = adventure.recall(note) as Record<string, unknown> | undefined;
  if (!kept) return null;
  // Skips items that this version of the game doesn't know, or that go elsewhere now.
  const at = (slot: WearSlot) => { const item = kept[slot]; return isItemId(item) && slotOf(item) === slot ? item : null; };
  return { weapon: at('weapon'), offhand: at('offhand'), boots: at('boots'), pendant: at('pendant') };
}
const tell = (adventure: Adventure, player: Player, worn: Worn) => adventure.news('gear', { worn: { ...worn }, last: { ...(read(adventure, lastOf(adventure, player)) ?? NOTHING_WORN) } } satisfies GearNews, player);
/** For the start of a page for trying things, where the first gear was never chosen. */
export function forgetLast(adventure: Adventure, player: Player) { adventure.remember(lastOf(adventure, player), { ...NOTHING_WORN }); tell(adventure, player, wornBy(adventure, player)); }
function wear(adventure: Adventure, player: Player, worn: Worn) {
  const was = known.get(player)?.worn ?? NOTHING_WORN, gone = WEAR_SLOTS.filter(slot => was[slot] && was[slot] !== worn[slot]);
  known.set(player, { bag: adventure.bag(player), worn });
  adventure.remember(noteOf(adventure, player), { ...worn });
  if (gone.length) adventure.remember(lastOf(adventure, player), { ...(read(adventure, lastOf(adventure, player)) ?? NOTHING_WORN), ...Object.fromEntries(gone.map(slot => [slot, was[slot]])) });
  tell(adventure, player, worn);
  player.boots = worn.boots ? itemInfo(worn.boots).dash ?? null : null;
}

/** What someone wears right now. Anything new goes into its slot by itself if that is empty. */
export function wornBy(adventure: Adventure, player: Player): Worn {
  const bag = adventure.bag(player), last = known.get(player);
  if (last?.bag === bag) return last.worn;
  const kept = last?.worn ?? read(adventure, noteOf(adventure, player)), worn: Record<WearSlot, ItemId | null> = { ...(kept ?? NOTHING_WORN) };
  for (const slot of WEAR_SLOTS) if (worn[slot] && !bag[worn[slot]]) worn[slot] = null;
  // The Silver Staff and the Silver Spear were for one hand once.
  if (takesBoth(worn.weapon)) worn.offhand = null;
  // Someone from before there were slots puts on what they have. Later only what is new, so that a slot emptied on purpose stays empty.
  for (const [item] of listItems(bag)) {
    const slot = slotOf(item);
    // A weapon for both hands doesn't push out an off-hand by itself, nor the other way round.
    if (slot === 'offhand' && takesBoth(worn.weapon) || takesBoth(item) && worn.offhand) continue;
    if (slot && !worn[slot] && (last ? !last.bag[item] : !kept)) worn[slot] = item;
    // Whoever holds a bow puts on a new quiver at once, in place of anything else.
    else if (isQuiver(item) && last && !last.bag[item] && lacksQuiver(worn)) worn.offhand = item;
  }
  if (WEAR_SLOTS.some(slot => worn[slot] !== (kept ?? NOTHING_WORN)[slot])) wear(adventure, player, worn);
  else known.set(player, { bag, worn: kept ?? NOTHING_WORN });
  return known.get(player)!.worn;
}

/** The chest with the wand's recipe holds woven boots for everyone, also for those who come after it was opened. With gear, people make their boots. */
function firstBoots(adventure: Adventure, player: Player) {
  if (adventure.gear || !adventure.knows('builders_wand') || adventure.recall(bootsOf(adventure, player))) return;
  adventure.remember(bootsOf(adventure, player), true);
  adventure.give(player, { leather_boots: 1 });
  adventure.news('gear', { found: 'leather_boots' }, player);
}

/** Worlds from before bows needed a quiver: whoever has a bow by then gets one, so that nobody is stuck. Looked at once for each person. */
function firstQuiver(adventure: Adventure, player: Player) {
  const note = `gear:quiver:${adventure.key(player)}`;
  if (!adventure.gear || SPIRIT.on || adventure.recall(note)) return;
  adventure.remember(note, true);
  const bag = adventure.bag(player), has = listItems(bag).map(([item]) => item);
  if (!has.some(isBow) || has.some(isQuiver)) return;
  adventure.give(player, { [QUIVER]: 1 });
  adventure.news('gear', { found: QUIVER }, player);
}

/** Puts on all of this at once. They need to have it. */
export const wearAll = (adventure: Adventure, player: Player, worn: Partial<Worn>) => {
  const bag = adventure.bag(player);
  if (worn.weapon && takesBoth(worn.weapon)) worn = { ...worn, offhand: null };
  wear(adventure, player, Object.fromEntries(WEAR_SLOTS.map(slot => { const item = worn[slot]; return [slot, item && bag[item] && slotOf(item) === slot ? item : null]; })) as unknown as Worn);
};

/** A bow brings the quiver along, if they have one. */
const quiverFor = (adventure: Adventure, player: Player, item: ItemId, { offhand }: Worn): Partial<Worn> => {
  const quiver = isBow(item) && !isQuiver(offhand) && listItems(adventure.bag(player)).find(([has]) => isQuiver(has));
  return quiver ? { offhand: quiver[0] } : {};
};

export const gear: Feature = {
  joined(adventure, player) {
    wornBy(adventure, player); firstQuiver(adventure, player);
    const worn = wornBy(adventure, player);
    player.boots = worn.boots ? itemInfo(worn.boots).dash ?? null : null;
    tell(adventure, player, worn);
  },
  step(adventure) {
    for (const player of adventure.players.values()) { firstBoots(adventure, player); wornBy(adventure, player); }
  },
  /** wear: an item to put on, in place of what was there. off: a slot to empty. Also in a fight, because Tobias asked for it. What must not start over by it takes care of that itself: cooldowns in abilities.ts, energy in spirit.ts, health and swings in combat.ts. */
  ask(adventure, player, { wear: item, off }) {
    const worn = wornBy(adventure, player);
    // What comes off needs a slot of the inventory. Something put on in its place leaves one.
    const change = (next: Worn) => { if (changesWell(adventure.bag(player), openTo(slotsOf(adventure, player), null), worn, next, growsFor(adventure, player))) wear(adventure, player, next); else adventure.say(player, NO_SLOT); };
    if (isItemId(item)) {
      const slot = slotOf(item);
      if (slot && adventure.bag(player)[item] && worn[slot] !== item) change({ ...worn, ...(takesBoth(item) && { offhand: null }), ...(slot === 'offhand' && takesBoth(worn.weapon) && { weapon: null }), ...quiverFor(adventure, player, item, worn), [slot]: item });
    }
    const slot = WEAR_SLOTS.find(s => s === off);
    if (slot && worn[slot]) change({ ...worn, [slot]: null });
  },
};
