// What the two mouse buttons do with each main hand, in one list for the rules, the texts and the slots. Only with the newer kind of gear (spirit.ts).
// The hits of the left click are in WEAPONS (features/combat.ts), and what the right click does is its line in ABILITIES (features/abilities.ts).
import type { ItemId } from './items';

/** costs: spirit energy for each use, the same in every kind. 0 is free, for something held up such as a shield. says: a sentence for people. */
export interface RightClick { costs: number; readonly says: string }
export interface Clicks { readonly left: string; /** Null as long as it has none. */ readonly right: RightClick | null }
export const CLICKS: { readonly [I in ItemId]?: Clicks } = {
  thorn_sword: { left: 'Combo of quick cuts.', right: { costs: 8, says: 'Leaps ahead with a deep stab.' } },
  moonsliver: { left: 'Combo of quick cuts.', right: { costs: 6, says: 'Throws a silver knife that stays in the enemy for 8 s. Your hits deal 5% more damage for each knife in it.' } },
  greatsword: { left: 'Combo of heavy cuts.', right: { costs: 20, says: 'A blow on the ground that raises a line of thorns.' } },
  frostfang: { left: 'Combo of heavy cuts.', right: { costs: 25, says: 'Spins you around with the blade out.' } },
  harvest_sickle: { left: 'Combo of sweeps.', right: { costs: 10, says: 'Throws the sickle. It cuts everyone on its way out and back.' } },
  acorn_maul: { left: 'Combo of slams.', right: { costs: 15, says: 'Hooks into the ground ahead and drags everyone there together in front of you.' } },
  bellringer: { left: 'Combo of slams.', right: { costs: 25, says: 'Hold to charge, then slam the ground. A ring stuns everyone around.' } },
  willow_bow: { left: 'Shoots arrows.', right: { costs: 15, says: 'Hold to draw, then shoot one heavy arrow through everyone.' } },
  ramhorn_bow: { left: 'Shoots arrows.', right: { costs: 20, says: 'Shoots up into the sky. Arrows rain down where you point.' } },
  bloom_staff: { left: 'Pulses in front of you.', right: { costs: 20, says: 'Petals circle you and friends close by. They stop the next hit, then burst and hurt enemies around.' } },
  cloud_staff: { left: 'Pulses in front of you.', right: { costs: 15, says: 'A burst of light that hurts everyone around you and pushes them away.' } },
  edelweiss_spear: { left: 'Combo of stabs.', right: { costs: 15, says: 'Hold to charge, then dash forward with up to three stabs.' } },
  acorn_shield: { left: 'Two slashes with its rim, then a bash.', right: { costs: 0, says: 'Hold to block.' } },
  silver_shield: { left: 'Two slashes with its rim, then a throw that comes back.', right: { costs: 0, says: 'Hold to block.' } },
  storm_staff: { left: 'Combo of turns.', right: { costs: 20, says: 'Hold to charge, then let go of a bolt.' } },
};
export const rightOf = (item: ItemId | null): RightClick | null => (item && CLICKS[item]?.right) || null;
