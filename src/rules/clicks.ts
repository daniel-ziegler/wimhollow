// What the two mouse buttons do with each main hand, in one list for the rules, the texts and the slots. Only with the newer kind of gear (spirit.ts).
// The hits of the left click are in WEAPONS (features/combat.ts), and what the right click does is its line in ABILITIES (features/abilities.ts).
import type { ItemId } from './items';
import { SPIRIT } from './spirit';

/** Whom a click is for. The weapon alone decides that, and no patch changes it. */
export type Target = 'enemies' | 'friends' | 'both';

/** wait: milliseconds until it is ready again, short for a small one and long for a strong one, and less for those that are charged, because holding takes time already. costs: spirit energy for each use, so nobody without a pendant has a right click. About 4.5 for each second of the wait, and never above 24, because a yellow pendant holds 30 and Shift and patches need some too. says: a sentence for people. */
export interface RightClick { wait: number; costs: number; /** Whom it is for. */ at: Target }
export interface Clicks { /** Whom the left click is for. `friends` alone has no weapon so far, because nobody could fight alone with it. */ readonly left: Target; /** Null as long as it has none. */ readonly right: RightClick | null }
export const CLICKS: { readonly [I in ItemId]?: Clicks } = {
  thorn_sword: { left: 'enemies', right: { at: 'enemies', wait: 3000, costs: 14 } },
  moonsliver: { left: 'enemies', right: { at: 'enemies', wait: 1500, costs: 13 } },
  greatsword: { left: 'enemies', right: { at: 'enemies', wait: 6000, costs: 24 } },
  nightglass_shield: { left: 'both', right: { at: 'enemies', wait: 5000, costs: 22 } },
  frostfang: { left: 'enemies', right: { at: 'enemies', wait: 8000, costs: 24 } },
  harvest_sickle: { left: 'both', right: { at: 'enemies', wait: 2500, costs: 12 } },
  acorn_maul: { left: 'enemies', right: { at: 'enemies', wait: 6000, costs: 24 } },
  bellringer: { left: 'enemies', right: { at: 'enemies', wait: 5000, costs: 23 } },
  willow_bow: { left: 'enemies', right: { at: 'enemies', wait: 2500, costs: 10 } },
  ramhorn_bow: { left: 'enemies', right: { at: 'enemies', wait: 8000, costs: 24 } },
  emberwood_greatbow: { left: 'enemies', right: { at: 'enemies', wait: 6000, costs: 22 } },
  emberwood_crossbow: { left: 'enemies', right: { at: 'enemies', wait: 6000, costs: 22 } },
  bloom_staff: { left: 'both', right: { at: 'both', wait: 10000, costs: 24 } },
  cloud_staff: { left: 'both', right: { at: 'both', wait: 8000, costs: 24 } },
  edelweiss_spear: { left: 'enemies', right: { at: 'enemies', wait: 3500, costs: 17 } },
  acorn_shield: { left: 'both', right: { at: 'enemies', wait: 4000, costs: 17 } },
  silver_shield: { left: 'both', right: { at: 'enemies', wait: 6000, costs: 24 } },
  nightglass_halberd: { left: 'enemies', right: { at: 'enemies', wait: 8000, costs: 24 } },
  nightglass_daggers: { left: 'enemies', right: { at: 'enemies', wait: 3500, costs: 16 } },
  moonwood_lantern: { left: 'both', right: { at: 'friends', wait: 12000, costs: 24 } },
  storm_staff: { left: 'enemies', right: { at: 'enemies', wait: 1500, costs: 9 } },
};
/** How long the right click of a weapon waits, in milliseconds. 0 without one, or with the older kind of gear. */
export const rightWait = (item: ItemId): number => (SPIRIT.on && rightOf(item)?.wait) || 0;
export const rightOf = (item: ItemId | null): RightClick | null => (item && CLICKS[item]?.right) || null;
/** What each use of it costs. 0 without one, or with the older kind of gear. */
export const rightCosts = (item: ItemId | null): number => (SPIRIT.on && rightOf(item)?.costs) || 0;
