// How gathering and farming share the plants between them. Tobias wants: early on people gather, later they farm. Almost everything can be farmed in the end, but what is rare only slowly and with good things. No wild plant comes back where it was picked: a new one sprouts somewhere else in the same area (features/sprouts.ts).
import type { CropId } from './crops';
import type { ItemId } from './items';
import type { WorldMap } from './map';

const HOUR = 60 * 60_000;
/** Only on land with areas. The small worlds from before keep what they had: whatever is picked there is gone for good. */
export const hasPlenty = (map: Pick<WorldMap, 'places'>) => map.places !== undefined;
/** What one wild plant gives somebody at level 1 of gathering. */
export const PICKED = { crop: 3, glowcap: 2, edelweiss: 1 } as const;
/** Wild plants of these give only their seed, so their fruit comes from planters alone. */
export const FARM_ONLY: readonly CropId[] = ['heartbeet', 'bilberry'];
/** How much of what a crop `gives` a harvest brings before the farmer's levels and picks add to it, so that gathering is worth more early on and farming later: with levels alone that is 62% at level 1 and 128% at level 16. Nobody ever gets fewer than `least` for harvesting themselves. Gem plants always give the same. */
export const HARVEST = { first: 0.625, least: 2 } as const;
/** How long until a new wild plant sprouts for one that was picked. The time goes on while nobody plays. */
export const sproutsAfter = (item: ItemId | null) => (item === 'glowcap' ? 2 : item === 'edelweiss' ? 3 : 1) * HOUR;
/** Becca found too many wild star berries around the start: no more than so many of a kind stand this close to its middle, in tiles, in any world with areas. New ones sprout farther out. */
export const FEW_NEAR_START: { readonly [kind: string]: { most: number; within: number } | undefined } = { wild_starberry: { most: 4, within: 85 } };
/** Glowcaps grow in groups at the same few places of each area, so that people learn where. places: how many such places there are, and groups: how many glowcaps stand at the first of them. The others are free for new ones. */
export const GLOWCAPS = {
  glow: { places: 7, groups: [4, 4, 4, 4, 4] }, 'region-bells': { places: 4, groups: [4, 3, 3] },
  // Three close to the path for whoever is new, and the others out of its sight. All of it in the first part that people come to, so many tiles from the start at most: beyond the large areas there is more ground like it.
  hollow: { places: 5, groups: [3, 3, 3], beside: 3, within: 520 },
} as const;
