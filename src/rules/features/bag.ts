// The five slots of each person's hotbar, and the recipes they gather for. What is in the bag itself is in adventure.ts.
import type { Adventure } from '../adventure';
import { carriedOf, growsIn, inUse, slotsIn, RECIPES, holds, isItemId, isKeepsake, isLoose, isRecipeId, isSeed, wearOf, listItems, takesBoth, RECIPE_IDS, roomFor, stackOf, toolSlotOf, type ItemId, type Items, type RecipeId, type Worn } from '../items';
import { isPatch } from '../patchwork';
import { EMPTY_BAR, emptyFor, inSlotOf, keep, NO_SLOTS, openTo, place, rearrange, settle, SLOTS, slotsWith, stacksIn, tidy, without, type Slots } from '../slots';
import { INTRO_KEEPS, KNOWN } from '../teaches';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { canPutDown, putDown } from './storage';

export const NO_ROOM = 'Your inventory is full, so this stays in your hotbar.';
export const MOST_CHOSEN = 3;
/** The slot after those, for something new that finds no free slot in the bar: what you just crafted or found. Key 0. */
export const FRESH = SLOTS;
/** The small slot of the builder's wand, the one tool that people take in hand. Only in worlds with gear. Key B. */
export const WAND = SLOTS + 1;
/** How long something you found stays there before it goes where it belongs, unless you hold it. */
export const FOUND_MS = 8000;
/** The same for what you just crafted, also while you hold it, because it is in your hand by itself. Tobias asked for a minute. */
export const MADE_MS = 60_000;
/** The bar only points at stacks of items, see slots.ts: they are counted in the bag, and the slot of an item that ran out is empty again. */
export interface Packed extends Slots {
  chosen: readonly RecipeId[];
  /** The recipes that this person has looked at in the bag. The others are shown as new. */
  old: readonly RecipeId[];
  /** What this person has put on the ground before, like a seed. The bar points at anything else that they could. */
  placed: readonly ItemId[];
  /** Whether they ever took something off the ground. Until then the button shows them how. */
  taken: boolean;
  /** What this person just crafted or found. It has a slot of its own beside the bar, which nothing else ever fills, until they use it up, move it, craft something else or its time is up. */
  fresh: ItemId | null;
  /** When that leaves the slot by itself. */
  until: number | null;
  /** Whether they crafted it, and didn't find it. */
  crafted: boolean;
}
/** What everyone knows from the start in a world with gear isn't new to anybody. The longer first trail teaches some of it later, and then it is new. */
const knownFromStart = (adventure: Adventure): readonly RecipeId[] => (!adventure.gear ? [] : adventure.intro ? KNOWN.filter(id => !INTRO_KEEPS.includes(id)) : KNOWN);
const NOTHING_YET = (adventure: Adventure): Packed => ({ bar: EMPTY_BAR, part: [], chosen: [], old: knownFromStart(adventure), placed: [], taken: false, fresh: null, until: null, crafted: false });
const noteOf = (adventure: Adventure, player: Player) => `bag:${adventure.key(player)}`;
/** How many times as many gathered things fit in one of their stacks. More with each level of gathering, and it can get smaller when they swap a knack. */
export const growsFor = (adventure: Adventure, player: Player) => growsIn(adventure.bag(player));
const lying = new WeakMap<Player, { bag: Readonly<Items>; worn: Worn; grows: number; is: Readonly<Items> }>();
/** What someone has in their inventory, without what they wear. The same object for as long as nothing changes. */
export function carried(adventure: Adventure, player: Player): Readonly<Items> {
  const bag = adventure.bag(player), worn = wornBy(adventure, player), grows = growsFor(adventure, player), last = lying.get(player);
  if (last?.bag === bag && last.worn === worn && last.grows === grows) return last.is;
  const is = carriedOf(bag, worn, grows);
  lying.set(player, { bag, worn, grows, is });
  return is;
}
/** Bars were nine slots long, and are saved so. What lay in the last four goes to the empty ones of the first five. The rest is in the bag, where it always was counted, so nobody loses anything. */
function shorter<T extends { bar?: unknown[]; part?: unknown[] }>(kept: T): T {
  if (!kept.bar || kept.bar.length <= SLOTS) return kept;
  const from = [...EMPTY_BAR.keys()];
  for (const old of kept.bar.keys()) if (old >= SLOTS && kept.bar[old]) { const free = from.findIndex(i => i < SLOTS && !kept.bar![i]); if (free < 0) break; from[free] = old; }
  return { ...kept, bar: from.map(old => kept.bar![old] ?? null), part: from.flatMap((old, i) => (kept.part?.includes(old) ? [i] : [])) };
}
function read(adventure: Adventure, player: Player): Packed | null {
  const saved = adventure.recall(noteOf(adventure, player)) as { bar?: unknown[]; part?: unknown[]; keeps?: unknown[]; chosen?: unknown[]; old?: unknown[]; placed?: unknown[]; taken?: unknown; fresh?: unknown; until?: unknown; crafted?: unknown; seedBag?: unknown } | undefined;
  if (!saved) return null;
  const kept = shorter(saved);
  // Bars saved before this was kept: whoever had something loose took it from somewhere.
  const taken = kept.taken ?? [...(kept.bar ?? []), ...(kept.placed ?? []), ...listItems(adventure.bag(player)).map(([item]) => item)].some(item => isItemId(item) && isLoose(item));
  // Skips items and recipes that this version of the game doesn't know.
  // With gear, tools have slots of their own and seeds have the seed bag, so they leave the bars saved before that, and so do keepsakes and patches. They are still in the bag.
  // Seeds only once: whoever puts one there since then wants it there.
  const placed = (kept.placed ?? []).filter(isItemId), out = (item: ItemId) => kept.seedBag !== true && inSeedBag(adventure.gear, placed, item);
  const keeps = EMPTY_BAR.map((_, i) => { const item = kept.keeps?.[i]; return isItemId(item) && !hasPlace(adventure.gear, item) && !isKeepsake(item) ? item : null; }), fitsIn = (i: number, item: unknown) => !keeps[i] || keeps[i] === item;
  return { ...(keeps.some(Boolean) && { keeps }), bar: EMPTY_BAR.map((_, i) => { const item = kept.bar?.[i]; return fitsIn(i, item) && isItemId(item) && !out(item) && !(adventure.gear && toolSlotOf(item)) && !isKeepsake(item) && !isPatch(item) ? item : null; }), part: (kept.part ?? []).filter((slot): slot is number => typeof slot === 'number' && !(isItemId(kept.bar?.[slot]) && out(kept.bar[slot]))), chosen: (kept.chosen ?? []).filter(isRecipeId), old: (kept.old ?? []).filter(isRecipeId), placed, taken: taken === true, fresh: isItemId(kept.fresh) && !hasPlace(adventure.gear, kept.fresh) ? kept.fresh : null, until: typeof kept.until === 'number' ? kept.until : null, crafted: kept.crafted === true || (kept.crafted === undefined && kept.until == null && isItemId(kept.fresh)) };
}
function write(adventure: Adventure, player: Player, { bar, part, keeps, chosen, old, placed, taken, ...rest }: Packed) {
  const fresh = rest.fresh && adventure.bag(player)[rest.fresh] ? rest.fresh : null;
  const kept = { bar: [...bar], part: [...part], ...(keeps?.some(Boolean) && { keeps: [...keeps] }), chosen: [...chosen], old: [...old], placed: [...placed], taken, fresh, until: fresh ? rest.until : null, crafted: fresh !== null && rest.crafted, seedBag: true };
  adventure.remember(noteOf(adventure, player), kept);
  adventure.news('bag', kept, player);
}
/** Someone planted or placed one of these, so they know how. */
export function hasPlaced(adventure: Adventure, player: Player, item: ItemId) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure);
  if (kept.placed.includes(item)) return;
  // From the first planted gem seed on, the others lie in the seed bag too.
  const placed = [...kept.placed, item], leaves = item === 'gem_seed' && inSeedBag(adventure.gear, placed, item) ? slotsWith(kept.bar, item).filter(slot => !kept.keeps?.[slot]) : [];
  write(adventure, player, { ...kept, placed, bar: kept.bar.map((other, i) => (leaves.includes(i) ? null : other)), part: kept.part.filter(slot => !leaves.includes(slot)) });
}
/** Whether they ever did. */
export const hasPut = (adventure: Adventure, player: Player, item: ItemId) => read(adventure, player)?.placed.includes(item) === true;
/** These recipes aren't new to someone, so no card of them comes up. */
export function hasLookedAt(adventure: Adventure, player: Player, recipes: readonly RecipeId[]) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure), more = recipes.filter(id => !kept.old.includes(id));
  if (more.length) write(adventure, player, { ...kept, old: [...kept.old, ...more] });
}
/** Only for pages made for trying: the bar holds no places for what is gone. */
export function emptyBar(adventure: Adventure, player: Player) { const kept = read(adventure, player); if (kept) write(adventure, player, { ...kept, bar: EMPTY_BAR, part: [], keeps: undefined }); }
/** Only for the stages of ?stages: the bar as if they had picked everything up one after another, `first` before the rest. */
export function fillBar(adventure: Adventure, player: Player, first: Readonly<Items>) {
  const bag = carried(adventure, player), slots = settled(adventure, bag, settled(adventure, first, NO_SLOTS, {}), first);
  write(adventure, player, { ...(read(adventure, player) ?? NOTHING_YET(adventure)), bar: slots.bar, part: slots.part, keeps: slots.keeps, taken: true });
}
/** Whether they have picked up so much that they know how. After the very first one, people still hit sticks and stones instead. */
const knowsHow = (items: Readonly<Items>): boolean => listItems(items).reduce((n, [item, count]) => n + (isLoose(item) ? count : 0), 0) >= 3;
/** Someone took something off the ground. */
export function hasTaken(adventure: Adventure, player: Player) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure);
  if (!kept.taken && knowsHow(adventure.bag(player))) write(adventure, player, { ...kept, taken: true });
}
/** Whether an item has a place of its own: what people wear, see gear.ts, with gear their tools, and patches, which are only on the Patchwork page. */
const hasPlace = (gear: boolean, item: ItemId) => !!wearOf(item) || (gear && !!toolSlotOf(item)) || isPatch(item);
/** Whether a seed only lies in the seed bag, unless someone puts it in their bar. With gear, E at an empty planter offers what is in there. The first gem seed is still in the bar, to show how planting works, and an heirloom seed goes beside a plant, which takes it in hand. */
const inSeedBag = (gear: boolean, placed: readonly ItemId[], item: ItemId) => gear && isSeed(item) && item !== 'heirloom_seed' && (item !== 'gem_seed' || placed.includes('gem_seed'));
/** Whether an item goes into the bar by itself. Nobody takes a keepsake in hand. */
const fills = (gear: boolean, placed: readonly ItemId[]) => (item: ItemId) => !hasPlace(gear, item) && !isKeepsake(item) && !inSeedBag(gear, placed, item);
/** The slots of someone's bar once their bag went from `before` to this. */
export const settled = (adventure: Adventure, bag: Readonly<Items>, slots: Slots, before: Readonly<Items>, placed: readonly ItemId[] = []) => settle(bag, slots, before, fills(adventure.gear, placed));
export const slotsOf = (adventure: Adventure, player: Player): Slots => read(adventure, player) ?? NO_SLOTS;
/** What each person's bag held when it was last looked at. */
const seen = new WeakMap<Player, Readonly<Items>>();
/** Their slots with all that they got since the last step in place. Without it, a second new item would count on the slot that the first one takes. */
export function slotsNow(adventure: Adventure, player: Player): Slots {
  const bag = carried(adventure, player), before = seen.get(player), slots = slotsOf(adventure, player);
  return !before || before === bag ? slots : settled(adventure, bag, slots, before, read(adventure, player)?.placed);
}
/** How many slots of their inventory are empty. */
export const slotsLeft = (adventure: Adventure, player: Player): number => { const bag = carried(adventure, player), { bar } = slotsNow(adventure, player); return slotsIn(bag, bar) - inUse(bag, bar); };
/** How many more of an item someone can carry. */
export const roomOf = (adventure: Adventure, player: Player, item: ItemId) => (alwaysInBar(item) ? Infinity : roomFor(carried(adventure, player), item, openTo(slotsNow(adventure, player), item)) + (wearsNew(adventure, player, item) ? 1 : 0));
/** Whether they put on the first of these at once, because nothing is in its place (wornBy). Then it takes no slot. */
const wearsNew = (adventure: Adventure, player: Player, item: ItemId) => { const slot = wearOf(item), worn = wornBy(adventure, player); return slot !== undefined && !adventure.bag(player)[item] && !worn[slot] && !(slot === 'offhand' && takesBoth(worn.weapon)) && !(takesBoth(item) && worn.offhand); };
/** How much of these someone can take along right now, all together. The rest has no room. */
export function fitting(adventure: Adventure, player: Player, items: Readonly<Items>): Items {
  const fits: Items = {}, dressed = new Set<string>();
  let bag = carried(adventure, player), slots = slotsNow(adventure, player);
  for (const [item, count] of listItems(items)) {
    const wear = wearOf(item), on = wear && !dressed.has(wear) && wearsNew(adventure, player, item) ? 1 : 0;
    if (on) dressed.add(wear!);
    const some = alwaysInBar(item) ? count : Math.min(count, roomFor(bag, item, openTo(slots, item)) + on);
    if (some <= 0) continue;
    fits[item] = some;
    if (some > on) { const next = { ...bag, [item]: (bag[item] ?? 0) + some - on }; slots = settled(adventure, next, slots, bag); bag = next; }
  }
  return fits;
}

/**
 * Someone parts with an item by hand: `away` takes that many out of their bag and says whether it did. from: the slot of the
 * bar that they came from, if any. The slot of a whole stack is free again, and any other once its stack is used up.
 */
export function partWith(adventure: Adventure, player: Player, item: ItemId, count: number, from: unknown, away: () => boolean) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure), bag = carried(adventure, player), whole = typeof from === 'number' && kept.bar[from] === item && count >= inSlotOf(bag, kept, from);
  const went = away(), left = carried(adventure, player), next = tidy(left, went && whole ? without(bag, kept, from as number) : kept);
  write(adventure, player, { ...kept, ...next });
}

/** For something that somebody just put into the bag by hand, right after `give`: it stays there and takes no slot of the bar by itself, unless only the bar has room. */
export function staysInBag(adventure: Adventure, player: Player, item: ItemId) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure), items = carried(adventure, player);
  write(adventure, player, { ...kept, ...settle(items, kept, seen.get(player) ?? {}, other => other !== item && other !== kept.fresh && fills(adventure.gear, kept.placed)(other), handSlots.get(player)) });
  seen.set(player, items);
}
/** What each person has in hand, for everyone to see. Not saved. */
const hands = new WeakMap<Player, ItemId>();
/** Which slot that is in. */
const handSlots = new WeakMap<Player, number | null>();
export const inHand = (player: Player): ItemId | null => hands.get(player) ?? null;
function hold(adventure: Adventure, player: Player, item: ItemId | null) {
  if ((hands.get(player) ?? null) === item) return;
  if (item) hands.set(player, item); else hands.delete(player);
  adventure.news('bag', { who: player.id, hand: item });
}

/** Whoever puts on something out of their bar finds what they wore before in its place. */
const dressed = (bar: Slots['bar'], items: Readonly<Items>, before: Readonly<Items>): Slots['bar'] => {
  const back = listItems(items).map(([item]) => item).filter(item => wearOf(item) && !before[item] && !bar.includes(item));
  return !back.length ? bar : bar.map(item => { const i = item && !items[item] && before[item] ? back.findIndex(other => wearOf(other) === wearOf(item)) : -1; return i < 0 ? item : back.splice(i, 1)[0]!; });
};
/** Empties the slot for what is new. What was in it gets an empty one in the bar, or else is only in the bag. */
function putAway(adventure: Adventure, player: Player, kept: Packed): Packed {
  const slots = kept.fresh && fills(adventure.gear, kept.placed)(kept.fresh) ? place(carried(adventure, player), kept, kept.fresh) : kept;
  return { ...kept, bar: slots.bar, part: slots.part, keeps: slots.keeps, fresh: null, until: null, crafted: false };
}
/** The bar once a new item has a slot in it, and which one: that of a stack that is there already, or else a free one. Null if there is none. */
function intoBar(adventure: Adventure, player: Player, kept: Packed, item: ItemId): { slots: Slots; slot: number } | null {
  const items = carried(adventure, player);
  // What they made it from is gone, and what they made may fill up a stack or begin the next one.
  let slots = settle(items, kept, seen.get(player) ?? items, other => other === item || (other !== kept.fresh && fills(adventure.gear, kept.placed)(other)), handSlots.get(player));
  // It was only in the bag.
  if (!slots.bar.includes(item) && emptyFor(slots, item) >= 0) slots = rearrange(items, slots, item, emptyFor(slots, item), { started: true }) ?? slots;
  const at = stacksIn(items, slots, item).filter(stack => stack.slot !== null), stack = at.find(({ started }) => started) ?? at.at(-1);
  return stack ? { slots, slot: stack.slot! } : null;
}
/** What always goes into the bar when someone gets it, also into a full one. Becca asked for that, because people have to put the canoe on the river to go on. */
const alwaysInBar = (item: ItemId) => item === 'canoe';
/**
 * The bar with one of those in it: in a free slot, or else in the last one that isn't in hand. What was there goes into the bag, also into a full one,
 * which then has one stack more than it has spaces. Nothing new fits until that is gone (roomFor), and as soon as a slot is free, it lies there (settle).
 */
function makeSlot(bag: Readonly<Items>, slots: Slots, item: ItemId, hand: number | null | undefined): Slots {
  if (slots.bar.includes(item)) return slots;
  const free = emptyFor(slots, item), others = [...EMPTY_BAR.keys()].filter(i => i !== hand), slot = free >= 0 ? free : others.findLast(i => !slots.keeps?.[i]) ?? others.at(-1)!;
  return rearrange(bag, keep(without(bag, slots, slot), slot, false), item, slot) ?? slots;
}
/** Puts one of those into their bar at once, for someone who leaves with it. */
export function intoBarNow(adventure: Adventure, player: Player, item: ItemId) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure), slots = makeSlot(carried(adventure, player), kept, item, handSlots.get(player));
  if (slots !== kept) write(adventure, player, { ...kept, bar: slots.bar, part: slots.part, keeps: slots.keeps });
}
/** What people make many of, so they go on gathering for it once they have made one. */
const MANY: ReadonlySet<ItemId> = new Set<ItemId>(['branch', 'stone_wall', 'reed_cloth', 'spirit_salt', 'heirloom_seed', 'pale_silk', 'blue_silk', 'violet_silk', 'golden_silk', 'glass_bead', 'bead_string', 'bead_corner']);
/** The recipes that someone still gathers for once they have this: nobody has to for what they just made or were given. */
const gatheredFor = (chosen: readonly RecipeId[], item: ItemId) => (MANY.has(item) ? chosen : chosen.filter(id => RECIPES[id].makes !== item));
/** Someone made this, but it lies on the ground, because their bag is full. */
export function madeOnGround(adventure: Adventure, player: Player, item: ItemId) {
  const kept = read(adventure, player), chosen = kept && gatheredFor(kept.chosen, item);
  if (kept && chosen!.length < kept.chosen.length) write(adventure, player, { ...kept, chosen: chosen! });
}
/** Someone crafted this, so it is in their hand: from its slot in the bar, or from the slot for what is new while the bar is full. What has a place of its own goes there at once. */
export function justMade(adventure: Adventure, player: Player, item: ItemId) {
  let kept = read(adventure, player) ?? NOTHING_YET(adventure);
  const chosen = gatheredFor(kept.chosen, item);
  if (hasPlace(adventure.gear, item) || isKeepsake(item)) { write(adventure, player, { ...kept, chosen }); return; }
  if (alwaysInBar(item)) kept = { ...kept, ...makeSlot(carried(adventure, player), kept, item, handSlots.get(player)) };
  const found = intoBar(adventure, player, kept, item);
  if (found) {
    seen.set(player, carried(adventure, player));
    write(adventure, player, { ...kept, ...found.slots, chosen, ...(kept.fresh === item && { fresh: null }) });
    adventure.news('bag', { crafted: item, slot: found.slot }, player);
    return;
  }
  write(adventure, player, { ...(kept.fresh === item ? kept : putAway(adventure, player, kept)), chosen, fresh: item, until: adventure.now + MADE_MS, crafted: true });
  adventure.news('bag', { crafted: item, slot: FRESH }, player);
}
/**
 * Someone just picked this up, and has it in their bag. If they had none before and the bar is full, it is in the slot for what is new for a moment.
 * It never takes the place of what they crafted or hold.
 */
export function justFound(adventure: Adventure, player: Player, item: ItemId) {
  const kept = read(adventure, player) ?? NOTHING_YET(adventure);
  // The first seed is shown big instead.
  if (seen.get(player)?.[item] || kept.bar.includes(item) || emptyFor(kept, item) >= 0 || !fills(adventure.gear, kept.placed)(item) || (item === 'gem_seed' && !kept.placed.includes(item))) return;
  if (alwaysInBar(item) || (kept.fresh && (kept.crafted || handSlots.get(player) === FRESH))) return;
  write(adventure, player, { ...(kept.fresh === item ? kept : putAway(adventure, player, kept)), fresh: item, until: adventure.now + FOUND_MS, crafted: false });
}

export const bag: Feature = {
  joined(adventure, player) {
    const items = carried(adventure, player), last = adventure.recall(noteOf(adventure, player)) as object | undefined;
    let kept = read(adventure, player);
    seen.set(player, items);
    for (const other of adventure.players.values()) if (hands.has(other)) adventure.news('bag', { who: other.id, hand: hands.get(other)! }, player);
    // Bars saved before recipes could be new: what the group knew then isn't.
    const before = kept !== null && !('old' in last!);
    // Bars saved before every stack had a slot: the further ones get the empty slots, and what is left of them is in the bag.
    if (kept && !('part' in last!)) { kept = { ...kept, ...settled(adventure, items, kept, Object.fromEntries(listItems(items).map(([item, count]) => [item, Math.min(count, stackOf(item, items))])), kept.placed) }; write(adventure, player, kept); }
    // Bars saved while an item that ran out still kept its slot.
    if (kept) { const slots = tidy(items, kept); if (slots !== kept) { kept = { ...kept, bar: slots.bar, part: slots.part, keeps: slots.keeps }; write(adventure, player, kept); } }
    // Bags saved while all of KNOWN counted as looked at, also what the first trail hadn't taught yet.
    if (kept && !before && adventure.intro) { const old = kept.old.filter(id => !INTRO_KEEPS.includes(id) || adventure.hasLearned(player, id)); if (old.length < kept.old.length) { kept = { ...kept, old }; write(adventure, player, kept); } }
    if (kept && before) write(adventure, player, { ...kept, old: RECIPE_IDS.filter(id => adventure.hasLearned(player, id)) });
    else if (kept) adventure.news('bag', { bar: [...kept.bar], part: [...kept.part], ...(kept.keeps && { keeps: [...kept.keeps] }), chosen: [...kept.chosen], old: [...kept.old], placed: [...kept.placed], taken: kept.taken, fresh: kept.fresh, until: kept.until, crafted: kept.crafted }, player);
    else if (listItems(items).length) write(adventure, player, { ...NOTHING_YET(adventure), ...settled(adventure, items, NO_SLOTS, {}), taken: knowsHow(items) });
    else adventure.news('bag', { bar: [...EMPTY_BAR], part: [], chosen: [], old: [...NOTHING_YET(adventure).old], placed: [], taken: false, fresh: null, until: null, crafted: false }, player);
  },
  left(adventure, player) { hold(adventure, player, null); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const { fresh, until, crafted } = (adventure.recall(noteOf(adventure, player)) ?? {}) as { fresh?: ItemId | null; until?: number | null; crafted?: boolean };
      // Saved while what they crafted stayed for good: its minute begins now.
      if (fresh && !until) { const kept = read(adventure, player); if (kept?.fresh) write(adventure, player, { ...kept, until: adventure.now + MADE_MS }); }
      if (until && adventure.now >= until && (crafted || handSlots.get(player) !== FRESH)) { const kept = read(adventure, player); if (kept) write(adventure, player, putAway(adventure, player, kept)); }
      const items = carried(adventure, player), before = seen.get(player);
      if (!before || items === before) continue;
      seen.set(player, items);
      const held = hands.get(player);
      if (held) hold(adventure, player, items[held] || adventure.bag(player)[held] ? held : null);
      const added = listItems(items).map(([item]) => item).filter(item => !before[item]);
      let kept = read(adventure, player) ?? NOTHING_YET(adventure);
      // Also what they were given, such as the first workbench.
      const chosen = added.reduce<readonly RecipeId[]>(gatheredFor, kept.chosen);
      if (chosen.length < kept.chosen.length) { kept = { ...kept, chosen }; write(adventure, player, kept); }
      let slots = settle(items, { ...kept, bar: dressed(kept.bar, items, before) }, before, item => item !== kept.fresh && fills(adventure.gear, kept.placed)(item), handSlots.get(player));
      for (const [item, count] of listItems(items)) if (alwaysInBar(item) && count > (before[item] ?? 0)) slots = makeSlot(items, slots, item, handSlots.get(player));
      if (slots.bar !== kept.bar || slots.part !== kept.part || slots.keeps !== kept.keeps || (kept.fresh && !items[kept.fresh])) write(adventure, player, { ...kept, bar: slots.bar, part: slots.part, keeps: slots.keeps });
      // Until they plant one, a seed they pick up is shown big, with what to do with it.
      if (added.includes('gem_seed') && !kept.placed.includes('gem_seed')) adventure.news('bag', { got: 'gem_seed', soon: true }, player);
    }
  },
  ask(adventure, player, { item, slot, swap, from, started, recipe, on, hand, at, old, drop, count, x, z, keeps }) {
    if (hand === null || (isItemId(hand) && adventure.bag(player)[hand])) { hold(adventure, player, hand); handSlots.set(player, typeof at === 'number' ? at : null); }
    const kept = read(adventure, player) ?? NOTHING_YET(adventure);
    if (typeof slot === 'number' && Number.isInteger(slot) && slot >= 0 && slot < EMPTY_BAR.length && (item === null || isItemId(item))) {
      if (item !== null && ((adventure.gear && toolSlotOf(item)) || isKeepsake(item) || isPatch(item))) return;
      if (item !== null && !kept.bar.includes(item) && !holds(carried(adventure, player), { [item]: 1 })) return;
      const next = rearrange(carried(adventure, player), kept, item, slot, { swap: swap === true, from: typeof from === 'number' ? from : null, started: started === true });
      if (!next) adventure.say(player, NO_ROOM);
      // What the canoe pushed into a full bag takes the slot that is free now, or the bag would keep one space too many.
      const slots = next && settle(carried(adventure, player), next, carried(adventure, player), () => false);
      write(adventure, player, { ...kept, ...slots, fresh: next && item !== null && item === kept.fresh ? null : kept.fresh });
    } else if (typeof keeps === 'number' && Number.isInteger(keeps) && keeps >= 0 && keeps < EMPTY_BAR.length) {
      // What is let in again may take what had no room so far.
      const items = carried(adventure, player), next = keep(kept, keeps, on === true);
      if (next !== kept) write(adventure, player, { ...kept, ...settle(items, next, items, () => false) });
    } else if (slot === FRESH && item === null) {
      write(adventure, player, { ...kept, fresh: null });
    }
    // Dropped: all of it, or as many as count says. From the bar it goes toward a spot, and from the open bag, which gives none, in front of them.
    const ahead = x === undefined && z === undefined, atX = ahead ? player.x : x, atZ = ahead ? player.z : z;
    const some = count === undefined || (typeof count === 'number' && Number.isSafeInteger(count) && count > 0);
    if (isItemId(drop) && canPutDown(drop) && some && typeof atX === 'number' && typeof atZ === 'number' && Number.isFinite(atX) && Number.isFinite(atZ)) {
      partWith(adventure, player, drop, Number(count), from, () => !isDown(adventure, player) && putDown(adventure, player, drop, atX, atZ, count as number | undefined));
    }
    if (isRecipeId(recipe) && adventure.hasLearned(player, recipe)) {
      const others = kept.chosen.filter(id => id !== recipe);
      if (on === true && others.length >= MOST_CHOSEN) return;
      write(adventure, player, { ...kept, chosen: on === true ? [...others, recipe] : others });
    }
    if (Array.isArray(old)) {
      const looked = RECIPE_IDS.filter(id => old.includes(id) && adventure.hasLearned(player, id) && !kept.old.includes(id));
      if (looked.length) write(adventure, player, { ...kept, old: [...kept.old, ...looked] });
    }
  },
};
