// Fixed places on the outline of gear where patches connect, instead of a number of patches that fit anywhere around it. On trial in the lab (/?test=spots), off in the game.
// One rule: an arrow works on a piece that has spots only through one of them, also the arrow at the back of a patch. A spot has one square beside it, so as many spots as there are, as many patches fit.
// Elements, spirit energy and areas need none: they go by touching, as before. What follows from it is in `work` (patchwork.ts), and how a board moves over to it in refit.ts.
import type { ItemId } from './items';

/** weapon: only main hands have them. all: pendants and boots too. */
export type SpotsOn = 'off' | 'weapon' | 'all';
export const isSpotsOn = (value: unknown): value is SpotsOn => value === 'off' || value === 'weapon' || value === 'all';
/** The one switch. It counts for the whole page, so only worlds that run in one page may change it. */
export const SPOTS: { on: SpotsOn } = { on: 'off' };
/** From which of its squares, and which way out of it, before the piece is turned: 0 right, 1 down, 2 left, 3 up. */
export type Spot = readonly [cell: number, way: number];
const R = 0, D = 1, L = 2, U = 3;
interface Spots { readonly at: readonly Spot[]; /** One more, once the weapon is of rose quartz. */ readonly rose?: Spot }
/** Swords: around the hilt, so that the blade can lie against anything. */
const HILT: Spots = { at: [[2, L], [2, R], [2, D]], rose: [0, U] };
/** Staffs: around their head. */
const HEAD: readonly Spot[] = [[0, L], [0, U], [0, R]];
/** In front, where the arrow leaves. The string stays free. */
const FRONT: Spots = { at: [[0, R], [1, R], [2, R]], rose: [0, U] };
/** As many as the dots there were before, so that nothing got stronger or weaker by it, with one more in rose quartz. Large ones have their squares one above the other, and a fifth at the right of the third. Never both sides of an inner corner, because one patch would then lie at two spots. */
const WEAPONS: { readonly [I in ItemId]?: Spots } = {
  thorn_sword: HILT, moonsliver: HILT,
  greatsword: { at: [[0, L], [0, R], [4, R], [3, L]], rose: [3, D] }, frostfang: { at: [[0, L], [0, R], [4, R], [3, L]], rose: [3, D] }, nightglass_halberd: { at: [[0, U], [0, L], [1, L], [4, R], [3, D]] },
  // A spear and a staff for storms: the point, and the hand.
  edelweiss_spear: { at: [[0, L], [0, U], [0, R], [4, R]], rose: [3, D] }, storm_staff: { at: [[0, L], [0, U], [0, R], [3, L]], rose: [3, D] },
  // All around the head, and none at the handle, which is at the lower left.
  acorn_maul: { at: [[0, U], [1, U], [1, R], [3, R]], rose: [0, L] }, bellringer: { at: [[0, U], [1, U], [1, R], [3, R]], rose: [0, L] },
  // Two and two, with room for something else in between.
  nightglass_daggers: { at: [[0, L], [0, R], [2, L], [2, R]], rose: [0, U] },
  // The large bow also takes one at each end.
  willow_bow: FRONT, ramhorn_bow: FRONT, emberwood_greatbow: { at: [[0, U], [0, R], [2, R], [2, D]], rose: [1, R] },
  emberwood_crossbow: { at: [...HEAD, [2, D]], rose: [1, L] },
  cloud_staff: { at: HEAD, rose: [2, D] }, bloom_staff: { at: HEAD, rose: [2, D] }, moonwood_lantern: { at: [...HEAD, [2, D]], rose: [1, L] },
  harvest_sickle: { at: [[0, U], [1, R], [2, D]], rose: [0, L] },
  acorn_shield: { at: [[0, L], [1, U], [1, R]], rose: [0, U] }, silver_shield: { at: [[0, U], [1, R], [3, D], [2, L]], rose: [1, U] }, nightglass_shield: { at: [[0, U], [1, R], [3, D], [2, L]], rose: [1, U] },
};
const BOOTS: Spots = { at: [[0, U], [1, U]], rose: [1, R] }, PENDANT: Spots = { at: [[0, L], [0, D], [0, R]], rose: [0, U] };
/** For the whole idea at once: a pendant hangs from its string, so nothing goes at its top, and boots have theirs at the top of each. */
const REST: { readonly [I in ItemId]?: Spots } = { leather_boots: BOOTS, clover_boots: BOOTS, ember_clogs: BOOTS, yellow_pendant: PENDANT, blue_pendant: PENDANT, white_pendant: PENDANT };
/** The spots of this piece, or null if patches connect to it anywhere. */
export function spotsIn(item: ItemId, rose = false): readonly Spot[] | null {
  const spots = SPOTS.on === 'off' ? undefined : WEAPONS[item] ?? (SPOTS.on === 'all' ? REST[item] : undefined);
  return !spots ? null : rose && spots.rose ? [...spots.at, spots.rose] : spots.at;
}
/** Does something as if the switch stood there. */
export function withSpots<T>(on: SpotsOn, then: () => T): T {
  const was = SPOTS.on;
  SPOTS.on = on;
  try { return then(); } finally { SPOTS.on = was; }
}
