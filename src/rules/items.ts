// What people can carry, and what they can craft from it. What only worlds with gear have is in gear-items.ts.
import { isSwapped, POWERS, type Power } from './powers';
import { GEAR_ITEMS, GEAR_RECIPES } from './gear-items';
import { isHigherThread, THREAD } from './golden-thread';
import { isOlder } from './older-gear';
import { SPIRIT, type Energy } from './spirit';

/** The bag's pages, in order. */
export const GROUPS = { plants: 'Plants', gems: 'Gems', weapons: 'Equipment', materials: 'Materials', tools: 'Tools' } as const;
export type Group = keyof typeof GROUPS;
/** What people can wear, one item each. features/gear.ts keeps track of it. */
export const WEAR = { weapon: 'Weapon', offhand: 'Off-hand', boots: 'Boots', pendant: 'Pendant' } as const;
export type WearSlot = keyof typeof WEAR;
export const WEAR_SLOTS = Object.keys(WEAR) as WearSlot[];
export const isWearSlot = (value: unknown): value is WearSlot => WEAR_SLOTS.some(slot => slot === value);
/** The slots of a world. Only worlds with gear have an off-hand, and not with the newer kind of gear (spirit.ts). */
export const slotsOf = (gear: boolean) => WEAR_SLOTS.filter(slot => (gear && !SPIRIT.on) || slot !== 'offhand');
/** Which slot an item goes in, if any. With the newer kind of gear a shield is a main hand, a pendant has to hold energy, and other off-hands go nowhere. */
export function wearOf(item: ItemId): WearSlot | undefined {
  const { wear, shield, energy } = itemInfo(item);
  return !SPIRIT.on ? wear : wear === 'offhand' ? shield && 'weapon' : wear === 'pendant' ? energy && wear : wear;
}
/** The energy that a pendant holds. */
export const energyIn = (item: ItemId | null): Energy | null => (item && itemInfo(item).energy) ?? null;
export type Worn = Readonly<Record<WearSlot, ItemId | null>>;
export const NOTHING_WORN: Worn = { weapon: null, offhand: null, boots: null, pendant: null };
/** What the ability of a slot belongs to. For a weapon that takes both hands, the off-hand's button is its own. */
export const heldIn = (worn: Worn, slot: WearSlot): ItemId | null => worn[slot] ?? (slot === 'offhand' && takesBoth(worn.weapon) ? worn.weapon : null);
/** With the newer kind of gear every main hand does, because its right click is its own. */
export const takesBoth = (item: ItemId | null): boolean => item !== null && (itemInfo(item).both === true || (SPIRIT.on && wearOf(item) === 'weapon'));
export const isBow = (item: ItemId | null): boolean => item !== null && itemInfo(item).bow === true;
export const isQuiver = (item: ItemId | null): boolean => item !== null && itemInfo(item).arrows === true;
/** Whether they hold a bow without a quiver, so that it doesn't shoot. Tobias asked for that. */
export const lacksQuiver = ({ weapon, offhand }: Worn): boolean => !SPIRIT.on && isBow(weapon) && !isQuiver(offhand);
export const isShield = (item: ItemId | null): boolean => item !== null && itemInfo(item).shield === true;
/** Where someone has their shield, if they have one: with the newer kind of gear it is a weapon. */
export const shieldSlot = ({ weapon, offhand }: Worn): 'weapon' | 'offhand' | null => (isShield(weapon) ? 'weapon' : isShield(offhand) ? 'offhand' : null);
const MENDING: readonly (ItemId | null)[] = ['bloom_staff', 'cloud_staff', 'moonwood_lantern', 'harvest_sickle'];
/** Whether this is a weapon that heals friends: a staff (STAFF, WAVES_OF_LIGHT and HARP in healing.ts) or the sickle. */
export const isMending = (item: ItemId | null): boolean => MENDING.includes(item);
/** How often someone can dash. recharge: milliseconds until a dash is back. pace: 1.05 is walking 5% faster. runs: with a Simmering Pot they run instead of dashing, so much faster than they walk (RUN in config.ts). */
export interface Dashing { charges: number; recharge: number; pace?: number; runs?: number }
export interface ItemInfo {
  name: string;
  /** Which page of the bag it is on. */
  group: Group;
  /** Set this if the item can be used on the ground, like planting a seed. It is the word on the button. */
  use?: string;
  /** Set this if people wear it, and where. It goes into that slot by itself when the slot is empty. */
  wear?: WearSlot;
  /** For a main hand that takes both hands: nothing fits in the off-hand beside it, and its ability belongs to it. */
  both?: true;
  /** For a bow: it only shoots with a quiver in the off-hand. */
  bow?: true;
  /** For an off-hand that a bow takes its arrows from. It has no ability of its own. */
  arrows?: true;
  /** For a shield, whose right click throws it. */
  shield?: true;
  /** For a pendant: the kind of spirit energy it holds. */
  energy?: Energy;
  /** For a pendant on trial: what Shift does with it (powers.ts). */
  power?: Power;
  /** For boots: the dash they give. */
  dash?: Dashing;
  /** Everyone has their own, so nobody can put it down. */
  own?: true;
}

/**
 * To add one: add it here, then give it a shape in src/client/view/items.ts, and for the bag a picture in src/client/ui/items/.
 * Never rename an id, because saved bags hold it.
 */
export const ITEMS = {
  gem_seed: { name: 'Gem seed', group: 'plants', use: 'Plant' },
  /** What a gem plant gives. */
  glow_gem: { name: 'Gem fruit', group: 'gems' },
  thistle_tuft: { name: 'Thistle tuft', group: 'plants' },
  branch: { name: 'Branch', group: 'materials' },
  stone: { name: 'Stone', group: 'materials' },
  glowcap: { name: 'Glowcap', group: 'plants' },
  /** What the crow at the puzzles wants for a hint, one kind for each part of the world. See features/crow.ts. */
  golden_acorn: { name: 'Golden acorn', group: 'plants' },
  chest_key: { name: 'Chest key', group: 'tools', own: true },
  spark: { name: 'Spark', group: 'materials' },
  /** Whoever has it can throw a fireball, see features/fireball.ts. */
  fire_pendant: { name: 'Fire Pendant', group: 'weapons', wear: 'pendant' },
  /** What you build with. It has no `use` word, because building.ts decides how you choose a wall, floor or door. */
  builders_wand: { name: 'Builder’s Wand', group: 'tools' },
  thorn_sword: { name: 'Wooden Sword', group: 'weapons', wear: 'weapon' },
  leather_boots: { name: 'Woven Boots', group: 'weapons', wear: 'boots', dash: { charges: 1, recharge: 4000 } },
  /** Placed on the ground, where it becomes the thing `workbench`. */
  workbench: { name: 'Workbench', group: 'tools', use: 'Place' },
  /** The same: it becomes the thing `storage_chest`, see features/storage.ts. */
  storage_chest: { name: 'Storage Chest', group: 'tools', use: 'Place' },
  ...GEAR_ITEMS,
} as const satisfies Record<string, ItemInfo>;

export type ItemId = keyof typeof ITEMS;
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
export const isItemId = (value: unknown): value is ItemId => typeof value === 'string' && Object.hasOwn(ITEMS, value);
export const itemInfo = (id: ItemId): ItemInfo => ITEMS[id];
/** The items of a world. The newer kind of gear leaves out some older ones (older-gear.ts). Of the Golden Threads only the first is here, because the others look the same. */
export const itemsOf = (gear: boolean) => ITEM_IDS.filter(id => !isHigherThread(id) && !isOnTrial(id) && !isSwapped(id) && (gear ? !SPIRIT.on || !isOlder(id) : !Object.hasOwn(GEAR_ITEMS, id)));
/** What there is only on the lab's boards (SEWN in features/feel-try.ts): elements that run along with spirit energy. The hearts of the board on trial (new-board.ts) too. Nobody can make or find them. */
const LAB_ONLY: ReadonlySet<ItemId> = new Set<ItemId>(['clover_heart', 'firefly_heart', 'dove_heart', 'heavy_heart', 'thorn_heart', 'raven_heart', 'siphon']);
/** The pendants with a power are on trial too, and there where POWERS is on. */
export const isOnTrial = (id: ItemId) => LAB_ONLY.has(id) || (!POWERS.on && itemInfo(id).power !== undefined);
/** What Shift does with this pendant where POWERS is on. The older ones have whichever the page for trying says. */
export const powerIn = (id: ItemId | null | undefined): Power | null => (!POWERS.on || !id || !energyIn(id) ? null : itemInfo(id).power ?? POWERS.now);
/** What people only need to have, such as the key of a boss: it works from the bag and stays with them. So it never takes a slot of the bar. */
export const isKeepsake = (id: ItemId) => itemInfo(id).own === true;
/** Small finds such as branches and seeds, and not a tool, weapon or key. */
export const isLoose = (id: ItemId) => { const { group } = itemInfo(id); return group !== 'tools' && group !== 'weapons'; };
/** What grows into a plant. All of them lie in the seed bag, which everyone has inside their bag, so they take none of its spaces. Louise asked for that, because people find so many. */
export const isSeed = (id: ItemId) => id.endsWith('_seed');
/** How many kinds of seeds the seed bag shows a pocket for. Of each it holds any number. */
export const SEED_POCKETS = 30;
/** Whether it needs a slot of the inventory, one for each stack. Free are the tools, which have places of their own, the seed bag, what always stays with someone, and patches, which are only on the Patchwork page. What someone wears is free too (carriedOf). */
export const takesSpace = (id: ItemId) => !isSeed(id) && !isKeepsake(id) && !toolSlotOf(id) && (isLoose(id) || itemInfo(id).group !== 'weapons' || wearOf(id) !== undefined);
/** So many of an item, but never more than there are. */
export const outOf = (bag: Readonly<Items>, item: ItemId, count: number): Items => { const some = Math.min(count, bag[item] ?? 0); return some > 0 ? { [item]: some } : {}; };
/** How many times as many gathered things fit in one stack, on the inventory of whoever carries it (stacksFrom in professions.ts). It is no item, so nothing that lists, saves or sends items sees it, and a copy with { ...bag } keeps it. */
const GROWS = Symbol('grows');
type Grown = Readonly<Items> & { readonly [GROWS]?: number };
/** What of a bag lies in the inventory: all but the one of each that someone wears. Everything about slots counts with this. grows: how large their stacks of gathered things are, next to the usual. */
export function carriedOf(bag: Readonly<Items>, worn: Worn, grows = 1): Readonly<Items> {
  const on = new Set(WEAR_SLOTS.flatMap(slot => (worn[slot] && bag[worn[slot]] ? [worn[slot]] : [])));
  const is: Readonly<Items> = on.size ? Object.fromEntries(listItems(bag).flatMap(([id, count]) => (on.has(id) ? count > 1 ? [[id, count - 1]] : [] : [[id, count]]))) : bag;
  return grows === 1 ? is : { ...is, [GROWS]: grows } as Grown;
}

/** The tools for gathering, in worlds with gear. Each kind has a small slot of its own beside what people wear, and never one in the bar. Nobody takes them in hand: the best one that someone has works by itself. The best comes last. */
export const TOOLS = { axe: ['axe_stone', 'axe_amber', 'axe_silver', 'axe_rose', 'axe_night'], pick: ['pick_stone', 'pick_amber', 'pick_silver', 'pick_rose', 'pick_night'], pail: ['pail', 'pail_lily'], wand: ['builders_wand'] } as const satisfies Record<string, readonly ItemId[]>;
export type ToolSlot = keyof typeof TOOLS;
export const TOOL_SLOTS = Object.keys(TOOLS) as ToolSlot[];
export const toolSlotOf = (item: ItemId) => TOOL_SLOTS.find(slot => (TOOLS[slot] as readonly ItemId[]).includes(item));
export const bestTool = (bag: Readonly<Items>, slot: ToolSlot): ItemId | null => (TOOLS[slot] as readonly ItemId[]).findLast(id => bag[id]) ?? null;
/** The tool that a better one takes the place of, out of what someone had before it, or what its recipe used up. Null for the first of its kind, and for one that is no better. */
export function replacedBy(had: Readonly<Items>, item: ItemId): ItemId | null {
  const slot = toolSlotOf(item), old = slot ? bestTool(had, slot) : null, order: readonly ItemId[] = slot ? TOOLS[slot] : [];
  return old && order.indexOf(old) < order.indexOf(item) ? old : null;
}

/** Some of each item: what's in a bag, what a recipe needs, or what to give someone. */
export type Items = Partial<Record<ItemId, number>>;
export const listItems = (items: Items) => (Object.entries(items) as [ItemId, number][]).filter(([, count]) => count > 0);
/** Whether a bag holds at least all of these. */
export const holds = (bag: Items, wanted: Items) => listItems(wanted).every(([id, count]) => (bag[id] ?? 0) >= count);

/** What people pick, chop or mine, for whatever counts only that, such as bigger stacks for gatherers. What enemies drop and what people make isn't in it. Whatever new grows, falls out of a tree or breaks out of a rock belongs here too. */
const GATHERED: ReadonlySet<ItemId> = new Set<ItemId>([
  'branch', 'birch_wood', 'oak_wood', 'redwood', 'bark_curl', 'owl_feather', 'blue_egg', 'golden_leaf', 'clover', 'glow_mushroom', 'golden_acorn', 'silver_acorn', 'red_resin', 'ember_feather', 'glowing_heartwood',
  'golden_wood', 'moon_wood', 'ember_wood',
  'stone', 'amber', 'dawnsilver', 'rose_quartz', 'nightglass', 'star_iron', 'black_opal', 'blue_amber', 'sunstone', 'moonstone', 'star_sapphire',
  'glow_gem', 'glowcap', 'reed', 'brook_flax', 'moon_moss', 'edelweiss', 'starlit_fruit',
  'dewberry', 'bellsquash', 'moonmorel', 'cloudberry', 'starberry', 'elderberry', 'acorn_squash', 'unicorn_carrot', 'bilberry', 'buckwheat', 'heartbeet',
]);
export const isGathered = (id: ItemId) => GATHERED.has(id);
export const grownBag = (bag: Readonly<Items>, grows: number): Items => ({ ...bag, [GROWS]: grows }) as Items;
export const growsIn = (bag: Readonly<Items>): number => (bag as Grown)[GROWS] ?? 1;
/** The inventory is rows of nine slots, each for one stack (takesSpace). The first five are the hotbar, and these are the others, so people have 23 at first. Players read only that one number, never the two apart. Tobias asked for one number that counts exactly what people see (inUse, slotsIn). */
export const SPACES = 18, STACK = 30;
/** How many more there are with each Deeper Backpack, how many of those count, and how many spaces a bag has in all. */
export const DEEPER = 9, BACKPACKS = 3;
/** On trial with gathering: the three backpacks that Ondalo sells instead, each a bag of its own, from the smallest to the best. Whoever has a better one needs no other. The number says how many Deeper Backpacks it is worth, so a save with those loses nothing. */
export const PACKS = { flax_backpack: 1, amber_backpack: 2, golden_backpack: 3 } as const satisfies { readonly [I in ItemId]?: number };
export type Pack = keyof typeof PACKS;
export const PACK_ITEMS = Object.keys(PACKS) as Pack[];
export const isPack = (value: unknown): value is Pack => typeof value === 'string' && Object.hasOwn(PACKS, value);
/** The best backpack of someone, or null. */
export const packOf = (bag: Readonly<Items>): Pack | null => PACK_ITEMS.findLast(id => bag[id]) ?? null;
/** How many times 9 spaces someone has beyond the first ones. */
export const backpacks = (bag: Readonly<Items>) => { const pack = packOf(bag); return Math.max(pack ? PACKS[pack] : 0, Math.min(BACKPACKS, bag.deeper_backpack ?? 0)); };
export const spacesIn = (bag: Readonly<Items>) => SPACES + DEEPER * backpacks(bag);
/** Tobias wanted more of these in a stack. Louise asked for bigger stacks of everything: they were 10 and 20. What fills a bag, so that people want a chest, is how many kinds there are. */
const LARGER: Items = { branch: 60, stone: 60 };
/** How many of an item make a full stack. What takes no space is always one stack, and each piece of gear lies by itself. inside: the inventory it lies in (carriedOf), whose owner may have larger stacks. Without one it is the usual size. */
export const stackOf = (item: ItemId, inside?: Readonly<Items>) => (!takesSpace(item) ? Infinity : wearOf(item) ? 1 : Math.round((LARGER[item] ?? STACK) * (isGathered(item) ? (inside as Grown | undefined)?.[GROWS] ?? 1 : 1)));
export const stacksOf = (item: ItemId, count: number, inside?: Readonly<Items>) => (count <= 0 ? 0 : takesSpace(item) ? Math.ceil(count / stackOf(item, inside)) : 1);
type InBar = readonly (ItemId | null)[];
const slotted = (bar: InBar, item: ItemId) => bar.filter(other => other === item).length;
/** How many spaces are taken below the bar. It can be more than there are, in bags from before all of this took one. */
export const spacesUsed = (bag: Items, bar: InBar) => listItems(bag).reduce((sum, [id, count]) => sum + (takesSpace(id) ? Math.max(0, stacksOf(id, count, bag) - slotted(bar, id)) : 0), 0);
/** The one number that people see: the slots in use, those of the bar and of what is below it, and how many there are in all. */
/** waits: how many empty slots are kept for something, which nothing else can use. */
export const inUse = (bag: Items, bar: InBar, waits = 0) => waits + bar.filter(item => item && bag[item]).length + spacesUsed(bag, bar);
export const slotsIn = (bag: Readonly<Items>, bar: InBar) => bar.length + spacesIn(bag);
/** Whether changing what someone wears leaves room for all that they take off. A bag that holds too much already only never gets fuller. */
export function changesWell(bag: Readonly<Items>, bar: InBar, was: Worn, worn: Worn, grows = 1): boolean {
  const stacks = (on: Worn) => { const all = carriedOf(bag, on, grows); return listItems(all).reduce((sum, [id, count]) => sum + (takesSpace(id) ? stacksOf(id, count, all) : 0), 0); }, after = stacks(worn);
  return after <= stacks(was) || after <= spacesIn(bag) + bar.filter(other => !other || !bag[other] || takesSpace(other)).length;
}
/** A slot of the bar that something new can have: an empty one, or else one whose stack ran out. -1 for none. */
export const freeSlot = (bag: Items, bar: InBar) => { const empty = bar.indexOf(null); return empty >= 0 ? empty : bar.findIndex((item, i) => slotted(bar.slice(0, i), item!) >= stacksOf(item!, bag[item!] ?? 0, bag)); };
/** How many more of an item fit in a bag and its bar. When the bag is full, what has no slot yet moves into the free ones (settle in slots.ts), so something new fits for as long as one is free. */
export function roomFor(bag: Items, item: ItemId, bar: InBar): number {
  if (!takesSpace(item)) return Infinity;
  // Asked for each thing that lies near somebody, in each picture, so it makes no list.
  let stacks = 0;
  for (const id in bag) { const count = bag[id as ItemId]!; if (count > 0 && takesSpace(id as ItemId)) stacks += stacksOf(id as ItemId, count, bag); }
  const has = bag[item] ?? 0, size = stackOf(item, bag);
  // Seeds and the like in the bar leave no room there.
  const slots = bar.filter(other => !other || !bag[other] || takesSpace(other)).length;
  return (has ? stacksOf(item, has, bag) * size - has : 0) + Math.max(!has && freeSlot(bag, bar) >= 0 ? 1 : 0, spacesIn(bag) + slots - stacks) * size;
}

export interface Recipe { makes: ItemId; needs: Items; /** How many it makes, if that isn't one. */ gives?: number; /** What someone also has to have with them, and keeps: any axe. */ tool?: 'axe' }
/** The whole group learns recipes together. Never rename an id, because saves hold it. */
export const RECIPES = {
  builders_wand: { makes: 'builders_wand', needs: { glow_gem: 3, thistle_tuft: 1, branch: 4, stone: 2 } },
  thorn_sword: { makes: 'thorn_sword', needs: { glow_gem: 3, branch: 2, thistle_tuft: 1 } },
  workbench: { makes: 'workbench', needs: { branch: 6, stone: 3 } },
  storage_chest: { makes: 'storage_chest', needs: { branch: 6, stone: 2 } },
  ...GEAR_RECIPES,
} as const satisfies Record<string, Recipe>;

export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[];
/** How many of its item one craft of a recipe makes. */
export const givesFor = (id: RecipeId): number => (RECIPES[id] as Recipe).gives ?? 1;
export const isRecipeId = (value: unknown): value is RecipeId => typeof value === 'string' && Object.hasOwn(RECIPES, value);
/** A recipe that makes or takes something of the trial. Nobody can learn it anywhere else. */
export const isRecipeOnTrial = (id: RecipeId) => isOnTrial(RECIPES[id].makes) || listItems(RECIPES[id].needs).some(([item]) => isOnTrial(item));
/** The recipes that a world can teach. The higher Golden Threads come by themselves, one level after the other (adventure.ts). */
export const recipesOf = (gear: boolean) => RECIPE_IDS.filter(id => !isHigherThread(id) && !isRecipeOnTrial(id) && (THREAD.on || id !== 'golden_thread') && (gear ? !isPast(id) : !Object.hasOwn(GEAR_RECIPES, id)));
/** Whether a recipe belongs to the kind of gear from before. A save may still hold it, but nobody can use it. */
export const isPast = (id: RecipeId): boolean => (SPIRIT.on && isOlder(id)) || isSwapped(id);
