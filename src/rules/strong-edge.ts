// On trial, only in the lab (`&tank=edge`, client/alone.ts): as many patches fit around a piece of gear as there is room, and one place at its edge is strong. Whatever lies there works twice as well for that piece. Each weapon has it somewhere else, so the best place for a patch changes with the weapon.
// It lies on the rule of patch-touch.ts. What follows from it is in `work` (patchwork.ts), and how it is drawn in client/ui/features/patchwork-loops.ts. Patches of higher tiers are larger there: they touch more, and take more room.
import type { ItemId } from './items';
import type { Spot } from './patch-spots';

export const STRONG = { on: false, /** How much better something works there. An element is one level stronger instead. */ times: 2 };
const R = 0, D = 1, L = 2, U = 3;
/** From which of its squares, and which way out of it, before the piece is turned. */
const EDGES: { readonly [I in ItemId]?: Spot } = {
  // Swords beside the hilt, large ones at the lower end, spears and staffs at the head, hammers in front of the head.
  thorn_sword: [2, R], moonsliver: [2, R], greatsword: [3, L], frostfang: [3, L], edelweiss_spear: [0, U], storm_staff: [0, L], nightglass_halberd: [1, L],
  acorn_maul: [1, R], bellringer: [1, R], nightglass_daggers: [1, L], harvest_sickle: [1, R],
  willow_bow: [1, R], ramhorn_bow: [1, R], emberwood_greatbow: [1, R], emberwood_crossbow: [0, U],
  bloom_staff: [0, U], cloud_staff: [0, U], moonwood_lantern: [0, R],
  acorn_shield: [1, D], silver_shield: [1, R], nightglass_shield: [2, L],
  leather_boots: [0, U], clover_boots: [0, U], ember_clogs: [0, U],
  yellow_pendant: [0, D], blue_pendant: [0, D], white_pendant: [0, D],
};
export const strongIn = (item: ItemId): Spot | null => (STRONG.on ? EDGES[item] ?? null : null);
