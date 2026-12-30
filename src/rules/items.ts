// What people can carry, and what they can craft from it. What only worlds with gear have is in gear-items.ts.
import { GEAR_ITEMS, GEAR_RECIPES } from './gear-items';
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
/** How often someone can dash. recharge: milliseconds until a dash is back. pace: 1.05 is walking 5% faster. */
export interface Dashing { charges: number; recharge: number; pace?: number }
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
  /** For a shield, whose right click holds it up. */
  shield?: true;
  /** For a pendant: the kind of spirit energy it holds. */
  energy?: Energy;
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
/** The items of a world. The newer kind of gear leaves out some older ones (older-gear.ts). */
export const itemsOf = (gear: boolean, gathers = false) => ITEM_IDS.filter(id => (gathers || !isOnTrial(id)) && (gear ? !SPIRIT.on || !isOlder(id) : !Object.hasOwn(GEAR_ITEMS, id)));
/** What there is only where gathering is on trial (gathers.ts). */
const ON_TRIAL: ReadonlySet<ItemId> = new Set<ItemId>(['brook_flax', 'flax_backpack', 'amber_backpack', 'golden_backpack', 'gather_bag', 'gather_bag_amber', 'gather_bag_silver', 'golden_wood', 'moon_wood', 'ember_wood', 'rose_quartz', 'nightglass', 'axe_rose', 'axe_night', 'pick_rose', 'pick_night']);
export const isOnTrial = (id: ItemId) => ON_TRIAL.has(id);
/** What people only need to have, such as the key of a boss: it works from the bag and stays with them. So it never takes a slot of the bar. */
export const isKeepsake = (id: ItemId) => itemInfo(id).own === true;
/** Small finds such as branches and seeds, and not a tool, weapon or key. */
export const isLoose = (id: ItemId) => { const { group } = itemInfo(id); return group !== 'tools' && group !== 'weapons'; };
/** What grows into a plant. All of them lie in the seed bag, which everyone has inside their bag, so they take none of its spaces. Louise asked for that, because people find so many. */
export const isSeed = (id: ItemId) => id.endsWith('_seed');
/** How many kinds of seeds the seed bag shows a pocket for. Of each it holds any number. */
export const SEED_POCKETS = 30;
/** Whether it needs spaces in the bag, one for each stack. */
export const takesSpace = (id: ItemId) => isLoose(id) && !isSeed(id);

/** The tools for gathering, in worlds with gear. Each kind has a small slot of its own beside what people wear, and never one in the bar. Nobody takes them in hand: the best one that someone has works by itself. The best comes last. */
export const TOOLS = { axe: ['axe_stone', 'axe_amber', 'axe_silver', 'axe_rose', 'axe_night'], pick: ['pick_stone', 'pick_amber', 'pick_silver', 'pick_rose', 'pick_night'], pail: ['pail', 'pail_lily'], wand: ['builders_wand'] } as const satisfies Record<string, readonly ItemId[]>;
export type ToolSlot = keyof typeof TOOLS;
export const TOOL_SLOTS = Object.keys(TOOLS) as ToolSlot[];
export const toolSlotOf = (item: ItemId) => TOOL_SLOTS.find(slot => (TOOLS[slot] as readonly ItemId[]).includes(item));
export const bestTool = (bag: Readonly<Items>, slot: ToolSlot): ItemId | null => (TOOLS[slot] as readonly ItemId[]).findLast(id => bag[id]) ?? null;
/** The tool that a better one takes the place of, out of what someone had before it, or what its recipe used up. Null for the first of its kind, and for one that is no better. */
export function replacedBy(had: Readonly<Items>, item: ItemId): ItemId | null {
  if (isGatherBag(item)) { const old = gatherBagOf(had); return old && GATHER_BAGS[old] < GATHER_BAGS[item] ? old : null; }
  const slot = toolSlotOf(item), old = slot ? bestTool(had, slot) : null, order: readonly ItemId[] = slot ? TOOLS[slot] : [];
  return old && order.indexOf(old) < order.indexOf(item) ? old : null;
}

/** Some of each item: what's in a bag, what a recipe needs, or what to give someone. */
export type Items = Partial<Record<ItemId, number>>;
export const listItems = (items: Items) => (Object.entries(items) as [ItemId, number][]).filter(([, count]) => count > 0);
/** Whether a bag holds at least all of these. */
export const holds = (bag: Items, wanted: Items) => listItems(wanted).every(([id, count]) => (bag[id] ?? 0) >= count);

/** A bag has this many spaces, each for one stack of a small find (takesSpace). Equipment, tools, keys and seeds take none, and neither does a stack in a slot of the bar: that lies there. */
export const SPACES = 12, STACK = 30;
/** How many more spaces the gatherer's bag has with each Deeper Backpack, and how many backpacks count. Tobias wanted each to make both bags bigger by about 5. */
export const DEEPER_GATHERING = 5, BACKPACKS = 3;
/** How many more spaces the inventory has with each. Whoever has a gatherer's bag gets 5 there and 5 in that, and everyone else 9 as before, so that nobody loses any. */
export const deeper = (bag: Readonly<Items>) => (gatherBagOf(bag) ? 5 : 9);
/** On trial with gathering: the three backpacks that Ondalo sells instead, each a bag of its own, from the smallest to the best. Whoever has a better one needs no other. The number says how many Deeper Backpacks it is worth, so a save with those loses nothing. */
export const PACKS = { flax_backpack: 1, amber_backpack: 2, golden_backpack: 3 } as const satisfies { readonly [I in ItemId]?: number };
export type Pack = keyof typeof PACKS;
export const PACK_ITEMS = Object.keys(PACKS) as Pack[];
export const isPack = (value: unknown): value is Pack => typeof value === 'string' && Object.hasOwn(PACKS, value);
/** The best backpack of someone, or null. */
export const packOf = (bag: Readonly<Items>): Pack | null => PACK_ITEMS.findLast(id => bag[id]) ?? null;
/** How many times 9 spaces someone has beyond the first ones. */
export const backpacks = (bag: Readonly<Items>) => { const pack = packOf(bag); return Math.max(pack ? PACKS[pack] : 0, Math.min(BACKPACKS, bag.deeper_backpack ?? 0)); };
export const spacesIn = (bag: Readonly<Items>) => SPACES + deeper(bag) * backpacks(bag);

// ---- the gatherer's bag ----
/** The gatherer's bags and how many stacks each holds. The best one counts, and each is made from the one before it. The best comes last. */
export const GATHER_BAGS = { gather_bag: 9, gather_bag_amber: 15, gather_bag_silver: 21 } as const satisfies { readonly [I in ItemId]?: number };
export type GatherBag = keyof typeof GATHER_BAGS;
export const GATHER_BAG_IDS = Object.keys(GATHER_BAGS) as GatherBag[];
export const isGatherBag = (id: ItemId): id is GatherBag => Object.hasOwn(GATHER_BAGS, id);
export const gatherBagOf = (bag: Readonly<Items>): GatherBag | null => GATHER_BAG_IDS.findLast(id => bag[id]) ?? null;
/** What people pick, chop or mine. It goes into the gatherer's bag. What enemies drop and what people make doesn't, and seeds have their own bag. Whatever new grows, falls out of a tree or breaks out of a rock needs a word here. */
const GATHERED: ReadonlySet<ItemId> = new Set<ItemId>([
  'branch', 'birch_wood', 'oak_wood', 'redwood', 'bark_curl', 'owl_feather', 'blue_egg', 'golden_leaf', 'clover', 'glow_mushroom', 'golden_acorn', 'silver_acorn', 'red_resin', 'ember_feather', 'glowing_heartwood',
  'golden_wood', 'moon_wood', 'ember_wood',
  'stone', 'amber', 'dawnsilver', 'rose_quartz', 'nightglass', 'star_iron', 'black_opal', 'blue_amber', 'sunstone', 'moonstone', 'star_sapphire',
  'glow_gem', 'glowcap', 'reed', 'brook_flax', 'moon_moss', 'edelweiss', 'starlit_fruit',
  'dewberry', 'bellsquash', 'moonmorel', 'cloudberry', 'starberry', 'elderberry', 'acorn_squash', 'unicorn_carrot', 'bilberry', 'buckwheat', 'heartbeet',
]);
export const isGathered = (id: ItemId) => GATHERED.has(id);
/** How many stacks the gatherer's bag of someone holds. None without one. */
export const gatherSpacesIn = (bag: Readonly<Items>) => { const has = gatherBagOf(bag); return has ? GATHER_BAGS[has] + DEEPER_GATHERING * backpacks(bag) : 0; };
/** Tobias wanted more of these in a stack. Louise asked for bigger stacks of everything: they were 10 and 20. What fills a bag, so that people want a chest, is how many kinds there are. */
const LARGER: Items = { branch: 60, stone: 60 };
/** How many of an item make a full stack. What takes no space is always one stack. */
export const stackOf = (item: ItemId) => (takesSpace(item) ? LARGER[item] ?? STACK : Infinity);
export const stacksOf = (item: ItemId, count: number) => (count <= 0 ? 0 : takesSpace(item) ? Math.ceil(count / stackOf(item)) : 1);
type InBar = readonly (ItemId | null)[];
const slotted = (bar: InBar, item: ItemId) => bar.filter(other => other === item).length;
/** How many stacks of gathered things have no slot in the bar. The gatherer's bag takes them first, and what is too much for it lies in the inventory. So a bag still only knows how many someone has of each item. */
const looseGathered = (bag: Items, bar: InBar) => listItems(bag).reduce((sum, [id, count]) => sum + (isGathered(id) ? Math.max(0, stacksOf(id, count) - slotted(bar, id)) : 0), 0);
export const gatherSpacesUsed = (bag: Items, bar: InBar) => Math.min(gatherSpacesIn(bag), looseGathered(bag, bar));
/** Whether the gatherer's bag holds all of them, so that none needs a space of the inventory. */
export const allGathered = (bag: Items, bar: InBar) => looseGathered(bag, bar) <= gatherSpacesIn(bag);
/** How many spaces are taken. It can be more than there are, in bags from before there was a limit. */
export const spacesUsed = (bag: Items, bar: InBar) => listItems(bag).reduce((sum, [id, count]) => sum + (takesSpace(id) ? Math.max(0, stacksOf(id, count) - slotted(bar, id)) : 0), 0) - gatherSpacesUsed(bag, bar);
/** A slot of the bar that something new can have: an empty one, or else one whose stack ran out. -1 for none. */
export const freeSlot = (bag: Items, bar: InBar) => { const empty = bar.indexOf(null); return empty >= 0 ? empty : bar.findIndex((item, i) => slotted(bar.slice(0, i), item!) >= stacksOf(item!, bag[item!] ?? 0)); };
/** How many more of an item fit in a bag and its bar. When the bag is full, what has no slot yet moves into the free ones (settle in slots.ts), so something new fits for as long as one is free. */
export function roomFor(bag: Items, item: ItemId, bar: InBar): number {
  if (!takesSpace(item)) return Infinity;
  const has = bag[item] ?? 0, stacks = listItems(bag).reduce((sum, [id, count]) => sum + (takesSpace(id) ? stacksOf(id, count) : 0), 0);
  // Tools and the like in the bar leave no room there.
  const slots = bar.filter(other => !other || !bag[other] || takesSpace(other)).length;
  const gathered = gatherSpacesUsed(bag, bar), own = isGathered(item) ? gatherSpacesIn(bag) - gathered : 0;
  return (has ? stacksOf(item, has) * stackOf(item) - has : 0) + (own + Math.max(!has && !own && freeSlot(bag, bar) >= 0 ? 1 : 0, spacesIn(bag) + slots - stacks + gathered)) * stackOf(item);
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
/** The recipes that a world can teach. */
export const recipesOf = (gear: boolean, gathers = false) => RECIPE_IDS.filter(id => (gathers || !isRecipeOnTrial(id)) && (gear ? !isPast(id) : !Object.hasOwn(GEAR_RECIPES, id)));
/** Whether a recipe belongs to the kind of gear from before. A save may still hold it, but nobody can use it. */
export const isPast = (id: RecipeId): boolean => SPIRIT.on && isOlder(id);
