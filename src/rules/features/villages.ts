// Two imp villages, in the areas `camp` and `camp2` of the wide land: what stands where, and where each group lives. Tobias chose their huts and fences among the camps in the lab.
// Only worlds that began since 30 December 2026 have them. An older one has its two camps already and keeps them (`furnish` in regions.ts).
import type { Adventure } from '../adventure';
import type { LandmarkLook } from '../things';

/** Tiles right of an area's middle and up from it, as somebody sees it on the screen. */
type At = readonly [right: number, up: number];
export interface Village {
  readonly stands: readonly (readonly [look: LandmarkLook, right: number, up: number, turn?: number])[];
  /** Palisades from spot to spot. Between two of them people and imps walk in. */
  readonly walls: readonly (readonly At[])[];
  readonly chest: At;
  /** Where the groups live, each at its own place every night. */
  readonly homes: readonly At[];
}
/** The quarter turns with which something faces the camera. */
const FRONT = 0.467;
export const spotOf = (middle: { x: number; z: number }, [right, up]: At) => ({ x: middle.x + 0.743 * right - 0.669 * up, z: middle.z - 0.669 * right - 0.743 * up });

export const VILLAGES: { readonly [region: string]: Village } = {
  // With its back to the water: the gate below, supper in the middle, and the chief's tent behind it.
  camp: {
    walls: [[[-13.4, -5], [-11.4, -8.2], [-7.6, -10.2]], [[-3.6, -10.2], [-2.4, -9.8]], [[-14.2, 3.4], [-12.6, 7], [-9.6, 9.8]]],
    stands: [
      ['gatearch', -5.6, -10.4], ['bunting', -5.4, -5.4], ['banner', -8.2, -11], ['banner', -3, -11],
      ['cookpot', -5.2, -0.4], ['logseat', -7.8, -0.6, 1], ['logseat', -2.7, -0.6, 1], ['bedroll', -8.4, 2.2, 0.2],
      ['hut', -10.8, 4.6, -0.2], ['hutpatched', 1.2, 5.6, 0.2], ['chieftent', -7.6, 9.4], ['banner', -10, 8.2], ['banner', -5.2, 8.2], ['laundry', -5.4, 6, 0.1],
      ['crates', -11.6, -5.4], ['fire', -9.4, -3.8], ['rack', -1.6, -5.6, -0.3], ['loot', -0.8, 9.8],
    ],
    chest: [-2.4, 6.6],
    homes: [[-5.6, -7.4], [-11.6, -0.6], [-5, 3.4], [0, 0.4]],
  },
  // For war: a yard with drums before the throne, and the watch at the gate where the path comes in.
  camp2: {
    walls: [[[-13, -4.6], [-12, -7.6], [-9.8, -9.6]], [[-5.6, -10.2], [-1, -11.2], [4, -11]], [[13, 3], [12, 7.4], [8.8, 10.4]], [[-6.6, 11], [-4, 11.4]]],
    stands: [
      ['gatearch', -7.8, -9.8], ['lookout', -3, -8.4], ['bunting', 2.2, -4.4], ['banner', -10.6, -10.4], ['banner', -5, -11],
      ['chieftent', 5, 10.8], ['throne', 0.8, 9.6], ['drum', -2.8, 8.6, 0.2], ['drum', 4.4, 7.8, -0.2], ['warrug', 0.8, 5.8], ['banner', -1.2, 10.6], ['banner', 2.6, 10.8], ['loot', 8, 8.4],
      ['hutpatched', 11.8, -4.4, 0.2], ['hut', 5.4, -7.6], ['hutthistle', -12, 1.6, -0.2], ['fire', 8.4, -2.8], ['logseat', 6.4, -2.8, 1], ['fire', -5, 8.4], ['cookpot', -11.4, -2.6], ['laundry', 7, 5.4], ['rack', -1.8, -5.6, 0.2], ['crates', 9, -8], ['totem', -10.4, 9.4],
    ],
    chest: [4, 5.4],
    homes: [[1, 2.6], [-8.6, -6.6], [8.4, -5.4], [-11, 6], [10.8, 4.8]],
  },
};
/** What a world remembers of an area that got its village. An older camp has `true` there. */
export const VILLAGE = 'village';
export const villageOf = (adventure: Adventure, region: string): Village | null => (adventure.recall(`regions:${region}`) === VILLAGE ? VILLAGES[region] ?? null : null);
/** Everything that stands in one, with the walls in pieces of about a tile. Every fourth has a shield. */
export function standsOf({ stands, walls }: Village): { look: LandmarkLook; at: At; turn: number }[] {
  const pieces = walls.flatMap(spots => spots.slice(1).flatMap(([r, u], i) => {
    const [a, b] = spots[i]!, parts = Math.max(1, Math.round(Math.hypot(r - a, u - b))), turn = FRONT + Math.atan2(u - b, r - a) / (Math.PI / 2);
    return Array.from({ length: parts }, (_, n) => ({ look: n % 4 === 2 ? 'wallface' as const : 'wall' as const, at: [a + (r - a) * (n + 0.5) / parts, b + (u - b) * (n + 0.5) / parts] as const, turn }));
  }));
  return [...pieces, ...stands.map(([look, r, u, turn = 0]) => ({ look, at: [r, u] as const, turn: FRONT + turn }))];
}
