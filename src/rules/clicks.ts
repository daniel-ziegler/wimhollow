// What the two mouse buttons do with each main hand, in one list for the rules, the texts and the slots. Only with the newer kind of gear (spirit.ts).
// The hits of the left click are in WEAPONS (features/combat.ts), and what the right click does is its line in ABILITIES (features/abilities.ts).
import type { ItemId } from './items';
import { SPIRIT } from './spirit';

/** wait: milliseconds until it is ready again, short for a small one and long for a strong one, and less for those that are charged, because holding takes time already. 0 for something held up, such as a shield. costs: spirit energy for each use, and for a shield for each blow that it blocks, so nobody without a pendant has a right click. About 4.5 for each second of the wait, and never above 27, because a yellow pendant holds 30 and Shift and patches need some too. says: a sentence for people. */
export interface RightClick { wait: number; costs: number; readonly says: string }
export interface Clicks { readonly left: string; /** Null as long as it has none. */ readonly right: RightClick | null }
export const CLICKS: { readonly [I in ItemId]?: Clicks } = {
  thorn_sword: { left: 'Combo of quick cuts.', right: { wait: 3000, costs: 14, says: 'Leaps ahead with a deep stab.' } },
  moonsliver: { left: 'Combo of quick cuts.', right: { wait: 1500, costs: 9, says: 'A slash that sends out an arc of wind, or of the element on the sword. It flies through everyone in its way.' } },
  greatsword: { left: 'Combo of heavy cuts.', right: { wait: 6000, costs: 27, says: 'A blow on the ground that raises a line of thorns.' } },
  frostfang: { left: 'Combo of heavy cuts.', right: { wait: 8000, costs: 24, says: 'Spins you around with the blade out.' } },
  harvest_sickle: { left: 'Combo of sweeps.', right: { wait: 2500, costs: 12, says: 'Throws the sickle. It cuts everyone on its way out and back.' } },
  acorn_maul: { left: 'Combo of slams.', right: { wait: 6000, costs: 27, says: 'Hooks into the ground ahead and drags everyone there together in front of you.' } },
  bellringer: { left: 'Combo of slams.', right: { wait: 5000, costs: 23, says: 'Jumps to where you point and slams the ground. A ring stuns everyone around. Hold it to choose the moment: it reaches a little further and hits a little harder.' } },
  willow_bow: { left: 'Shoots arrows.', right: { wait: 2000, costs: 9, says: 'Hold to draw, then shoot one heavy arrow through everyone.' } },
  ramhorn_bow: { left: 'Shoots arrows.', right: { wait: 8000, costs: 24, says: 'Shoots up into the sky. Arrows rain down where you point.' } },
  bloom_staff: { left: 'A beam for as long as you hold it.', right: { wait: 10000, costs: 24, says: 'A blast of air knocks everyone around you far away. Petals circle you and friends close by, stop the next hit and burst in another blast.' } },
  cloud_staff: { left: 'Pulses in front of you.', right: { wait: 8000, costs: 24, says: 'A burst of light that hurts everyone around you and pushes them away.' } },
  edelweiss_spear: { left: 'Combo of stabs.', right: { wait: 3500, costs: 17, says: 'Hold to charge, then dash forward with up to three stabs.' } },
  acorn_shield: { left: 'Two slashes with its rim, then a bash.', right: { wait: 0, costs: 3, says: 'Hold to block.' } },
  silver_shield: { left: 'Two slashes with its rim, then a throw that comes back.', right: { wait: 0, costs: 3, says: 'Hold to block.' } },
  storm_staff: { left: 'Combo of turns.', right: { wait: 1500, costs: 9, says: 'Hold to charge, then let go of a bolt.' } },
};
/** How long the right click of a weapon waits, in milliseconds. 0 without one, or with the older kind of gear. */
export const rightWait = (item: ItemId): number => (SPIRIT.on && rightOf(item)?.wait) || 0;
export const rightOf = (item: ItemId | null): RightClick | null => (item && CLICKS[item]?.right) || null;
/** What each use of it costs. 0 without one, or with the older kind of gear. */
export const rightCosts = (item: ItemId | null): number => (SPIRIT.on && rightOf(item)?.costs) || 0;
