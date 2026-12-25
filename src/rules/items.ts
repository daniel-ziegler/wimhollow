// What people can carry, and what they can craft from it.
export interface ItemInfo {
  name: string;
  /** Set this if the item can be used on the ground, like planting a seed. It is the word on the button. */
  use?: string;
}

/** To add one: add it here, then give it a shape in src/client/view/items.ts. Never rename an id, because saved bags hold it. */
export const ITEMS = {
  gem_seed: { name: 'Gem seed', use: 'Plant' },
  glow_gem: { name: 'Glow gem' },
  thistle_tuft: { name: 'Thistle tuft' },
  branch: { name: 'Branch' },
  stone: { name: 'Stone' },
  glowcap: { name: 'Glowcap' },
  chest_key: { name: 'Chest key' },
  spark: { name: 'Spark' },
  /** What you build with. It has no `use` word, because building.ts decides how you choose a wall, floor or door. */
  builders_wand: { name: 'Builder’s Wand' },
  thorn_sword: { name: 'Thorn Sword' },
} as const satisfies Record<string, ItemInfo>;

export type ItemId = keyof typeof ITEMS;
export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
export const isItemId = (value: unknown): value is ItemId => typeof value === 'string' && Object.hasOwn(ITEMS, value);
export const itemInfo = (id: ItemId): ItemInfo => ITEMS[id];

/** Some of each item: what's in a bag, what a recipe needs, or what to give someone. */
export type Items = Partial<Record<ItemId, number>>;
export const listItems = (items: Items) => (Object.entries(items) as [ItemId, number][]).filter(([, count]) => count > 0);
/** Whether a bag holds at least all of these. */
export const holds = (bag: Items, wanted: Items) => listItems(wanted).every(([id, count]) => (bag[id] ?? 0) >= count);

export interface Recipe { makes: ItemId; needs: Items }
/** The whole group learns recipes together. Never rename an id, because saves hold it. */
export const RECIPES = {
  builders_wand: { makes: 'builders_wand', needs: { glow_gem: 3, thistle_tuft: 1, branch: 4, stone: 2 } },
  thorn_sword: { makes: 'thorn_sword', needs: { branch: 2, thistle_tuft: 1, glowcap: 1 } },
} as const satisfies Record<string, Recipe>;

export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[];
export const isRecipeId = (value: unknown): value is RecipeId => typeof value === 'string' && Object.hasOwn(RECIPES, value);
