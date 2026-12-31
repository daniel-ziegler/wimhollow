// How gathering and farming share the plants between them, only where gathering is on trial (gathers.ts). Tobias wants: early on people gather, later they farm. Almost everything can be farmed in the end, but what is rare only slowly and with good things. No wild plant comes back where it was picked: a new one sprouts somewhere else in the same area.
import type { CropId } from './crops';
import { ROUND_MS } from './daytime';
import type { ItemId } from './items';
import { HARVEST_GROWS, levelAt, PLANTS_GROW, topOf } from './professions';

const HOUR = 60 * 60_000;
/** Fruits of one wild plant for somebody at level 1 of gathering. */
export const PICKED = { crop: 3, glowcap: 2, edelweiss: 1 } as const;
/** Wild plants of these give only their seed, so their fruit comes from planters alone. */
export const FARM_ONLY: readonly CropId[] = ['heartbeet', 'bilberry'];
const upTo = (craft: 'gathering' | 'farming', learned: number) => (levelAt(craft, learned) - 1) / (topOf(craft) - 1);
/** Wood and stone grow faster, by YIELD in professions.ts. */
export const plantsFrom = (learned: number) => 1 + PLANTS_GROW * upTo('gathering', learned);
/** What a harvest gives, next to `gives` of the crop: this much at the first level of farming, and up to HARVEST_GROWS more at the last, which is 1.3. Never fewer than `least` before the sickle adds its own. Gem plants always give the same. */
export const HARVEST = { first: 0.625, least: 2 } as const;
export const harvestFrom = (learned: number) => HARVEST.first * (1 + HARVEST_GROWS * upTo('farming', learned));
/** How long these take from seed to ready instead, in days of the game, without water, a frame or levels. */
const SLOW: { readonly [C in CropId]?: number } = { glowcap: 2, edelweiss: 3 };
/** How many times as fast one grows here as `grows` says. */
export const slowed = (crop: CropId, grows: number) => (SLOW[crop] ? grows / (SLOW[crop] * ROUND_MS) : 1);
/** How long until a new wild plant sprouts for one that was picked. The time goes on while nobody plays. */
export const sproutsAfter = (item: ItemId | null) => (item === 'glowcap' ? 2 : item === 'edelweiss' ? 3 : 1) * HOUR;
/** Glowcaps grow in groups at the same few places of each area, so that people learn where. places: how many such places there are, and groups: how many glowcaps stand at the first of them. The others are free for new ones. */
export const GLOWCAPS = {
  glow: { places: 7, groups: [4, 4, 4, 4, 4] }, 'region-bells': { places: 4, groups: [4, 3, 3] },
  // Three close to the path for whoever is new, and the others out of its sight.
  hollow: { places: 5, groups: [3, 3, 3], beside: 3 },
} as const;
