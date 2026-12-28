// What the newer kind of gear (spirit.ts) has no place for: off-hands other than shields, the Buckle, and pendants with an element.
// These items stay in ITEMS, because worlds without gear have the Fire Pendant. features/older-gear.ts exchanges them wherever someone has one.
import type { ItemId, Items, RecipeId } from './items';

export interface Older { /** What someone gets for one. */ gives: Items; /** What a group that knew its recipe knows instead. */ teaches: readonly RecipeId[]; /** Whoever has one also gets a pendant with energy, if they have none. */ pendant?: true }
export const OLDER = {
  // The pendant's two halves: its element, and what its button did.
  fire_pendant: { gives: { fire_patch: 1, fireball_patch: 1 }, teaches: ['fire_patch', 'fireball_patch', 'yellow_pendant', 'canoe'], pendant: true },
  lightning_pendant: { gives: { lightning_patch: 1, bolt_patch: 1 }, teaches: ['lightning_patch', 'bolt_patch', 'yellow_pendant'], pendant: true },
  life_pendant: { gives: { life_patch: 1, healing_patch: 1 }, teaches: ['life_patch', 'healing_patch', 'yellow_pendant'], pendant: true },
  silver_knives: { gives: { knife_patch: 1 }, teaches: ['knife_patch'] },
  // Nothing takes their place, so people get back what they were made of.
  wooden_quiver: { gives: { birch_wood: 2, reed: 3 }, teaches: [] },
  buckle: { gives: { stone: 4, wobble_stone: 2, beeswax: 1 }, teaches: [] },
} as const satisfies { readonly [I in ItemId]?: Older };
export type OlderId = keyof typeof OLDER;
export const OLDER_IDS = Object.keys(OLDER) as OlderId[];
export const isOlder = (id: string): id is OlderId => Object.hasOwn(OLDER, id);
