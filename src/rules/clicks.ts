// What the two mouse buttons do with each main hand, in one list for the rules, the texts and the slots. Only with the newer kind of gear (spirit.ts).
// The hits of the left click are in WEAPONS (features/combat.ts), and what the right click does is its line in ABILITIES (features/abilities.ts).
import type { ItemId } from './items';
import { SPIRIT } from './spirit';

/** wait: milliseconds until it is ready again, short for a small one and long for a strong one, and less for those that are charged, because holding takes time already. 0 for something held up, such as a shield. costs: spirit energy for each use, and for a shield for each blow that it blocks, so nobody without a pendant has a right click. About 4.5 for each second of the wait, and never above 24, because a yellow pendant holds 30 and Shift and patches need some too. says: a sentence for people. */
export interface RightClick { wait: number; costs: number }
export interface Clicks { /** Null as long as it has none. */ readonly right: RightClick | null }
export const CLICKS: { readonly [I in ItemId]?: Clicks } = {
  thorn_sword: { right: { wait: 3000, costs: 14 } },
  moonsliver: { right: { wait: 1500, costs: 9 } },
  greatsword: { right: { wait: 6000, costs: 24 } },
  frostfang: { right: { wait: 8000, costs: 24 } },
  harvest_sickle: { right: { wait: 2500, costs: 12 } },
  acorn_maul: { right: { wait: 6000, costs: 24 } },
  bellringer: { right: { wait: 5000, costs: 23 } },
  willow_bow: { right: { wait: 2000, costs: 9 } },
  ramhorn_bow: { right: { wait: 8000, costs: 24 } },
  bloom_staff: { right: { wait: 10000, costs: 24 } },
  cloud_staff: { right: { wait: 8000, costs: 24 } },
  edelweiss_spear: { right: { wait: 3500, costs: 17 } },
  acorn_shield: { right: { wait: 0, costs: 3 } },
  silver_shield: { right: { wait: 0, costs: 3 } },
  storm_staff: { right: { wait: 1500, costs: 9 } },
};
/** How long the right click of a weapon waits, in milliseconds. 0 without one, or with the older kind of gear. */
export const rightWait = (item: ItemId): number => (SPIRIT.on && rightOf(item)?.wait) || 0;
export const rightOf = (item: ItemId | null): RightClick | null => (item && CLICKS[item]?.right) || null;
/** What each use of it costs. 0 without one, or with the older kind of gear. */
export const rightCosts = (item: ItemId | null): number => (SPIRIT.on && rightOf(item)?.costs) || 0;
