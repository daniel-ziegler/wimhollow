// The places that are hard for whoever comes too early: what Wim says there, and from which level on he doesn't (client/companion.ts).
// Old stones mark the edge of the large ones, see features/borders.ts. Nothing says the name of a place, because Becca didn't like that.
import { AREAS } from './areas-map';
import { CLIMB_AREAS, climbAt } from './climb';
import type { Land } from './land';
import { far } from './numbers';
import type { LandmarkLook } from './things';
import type { WimLineId } from './wim-lines';

export interface HardPlace { /** From this level on Wim says nothing. */ readonly level?: number; readonly line: WimLineId }
/** By how far out each lies and what lives there. */
export const HARD = {
  // The large ones, whose edge the old stones mark. Whoever passes those is warned every time, until they have beaten the Seamantis. Becca asked for that.
  hollow: { line: 'warn.hollow' }, giants: { line: 'warn.giants' }, brook: { line: 'warn.brook' }, birches: { line: 'warn.birches' }, flowers: { line: 'warn.flowers' },
  caps: { line: 'warn.caps' }, shelves: { line: 'warn.shelves' }, puffs: { line: 'warn.puffs' }, glow: { line: 'warn.glow' },
  // Everything past the bridges from the start, on land where a deep river runs around that.
  woods: { line: 'warn.woods' },
  // The small ones with one kind of enemy, see REGIONS in wide-map.ts. They have no stones, so he says something once, before they walk in.
  'region-camp': { level: 3, line: 'warn.camp' }, 'region-camp2': { level: 4, line: 'warn.camp' }, 'region-down': { level: 3, line: 'warn.down' }, 'region-down2': { level: 4, line: 'warn.down' },
  'region-honey': { level: 3, line: 'warn.honey' }, 'region-bells': { level: 4, line: 'warn.glow' }, 'region-spin': { level: 4, line: 'warn.puffs' }, 'region-caps': { level: 4, line: 'warn.caps' },
} as const satisfies { readonly [place: string]: HardPlace };
export type HardId = keyof typeof HARD;
/** What he says in turn at the stones after the first time at each place, so that he doesn't repeat himself. They fit anywhere. */
export const AT_STONES = ['warn.brook', 'warn.hollow', 'warn.flowers', 'warn.caps', 'warn.giants'] as const satisfies readonly WimLineId[];
export const isHardId = (id: unknown): id is HardId => typeof id === 'string' && Object.hasOwn(HARD, id);

/** Which of the large ones a spot is in, or null. Only on land with areas. */
export function hardGround({ map }: Pick<Land, 'map'>, x: number, z: number): HardId | null {
  const { wild } = map;
  if (!wild?.area) return null;
  const id = AREAS[wild.area(x, z)]?.id ?? ((wild.hollow?.(x, z) ?? 0) > 0.5 ? 'hollow' : wild.start && !wild.start(x, z) ? 'woods' : null);
  return isHardId(id) ? id : null;
}
/** The looks of the old stones, and how close to one you are when its eye glows, in tiles. */
export const BORDER_LOOKS = ['watcher', 'leaner', 'stump'] as const satisfies readonly LandmarkLook[];
export type BorderLook = (typeof BORDER_LOOKS)[number];
export const isBorderLook = (look: unknown): look is BorderLook => BORDER_LOOKS.some(l => l === look);
export const NEAR_STONES = 6;
/** So far before the line through such a stone Wim warns you, in tiles. Becca asked for one step. */
const STEP_BEFORE = 1.2;
/** The hard ground that you are one step away from beside an old stone. null: no stone is near, you are further off, or you are already in it or come out of it. */
export function pastStones(land: Pick<Land, 'map' | 'things'>, x: number, z: number): HardId | null {
  let here: number | null = null;
  for (const thing of land.things.values()) {
    if (thing.kind !== 'landmark' || !isBorderLook(thing.state.look) || far(thing, { x, z }) > NEAR_STONES) continue;
    here ??= hardness(hardGround(land, x, z));
    // The way in is where most of the harder ground around the stone lies.
    let id: HardId | null = null, inX = 0, inZ = 0;
    for (const out of [3, 5]) for (let i = 0; i < 12; i++) {
      const dx = Math.sin(i / 6 * Math.PI), dz = Math.cos(i / 6 * Math.PI), there = hardGround(land, thing.x + dx * out, thing.z + dz * out);
      if (hardness(there) > here) { id ??= there; inX += dx; inZ += dz; }
    }
    const long = Math.hypot(inX, inZ);
    if (id && long > 0 && ((thing.x - x) * inX + (thing.z - z) * inZ) / long <= STEP_BEFORE) return id;
  }
  return null;
}
/** How hard it is there on such land: the levels that Becca gave the areas. */
const LEVELS: { readonly [place in HardId]?: number } = { woods: 2.5, hollow: 3, giants: 4, birches: 4, brook: 4, flowers: 5, caps: 5, shelves: 5, puffs: 5, glow: 6 };
/** Only on land with a start of its own, and past it. Elsewhere it is the distance that counts, see features/tier-spread.ts. */
export function levelThere(land: Pick<Land, 'map'>, x: number, z: number): number | null {
  if (!land.map.wild?.start) return null;
  const up = climbAt(land.map, x, z);
  if (up) return CLIMB_AREAS[up].level;
  const id = hardGround(land, x, z);
  return (id && LEVELS[id]) ?? 1;
}
/** Whether a place counts as beside a harder one: from open land into an area, or out of the start. */
export const hardness = (id: HardId | null) => (id === null ? 0 : id === 'woods' ? 1 : 2);
/** Which one a spot is in, the small ones first. */
export function hardAt(land: Pick<Land, 'map'>, x: number, z: number): HardId | null {
  const region = land.map.places?.regions.find(r => far(r, { x, z }) < r.radius), id = region && `region-${region.id}`;
  return isHardId(id) ? id : hardGround(land, x, z);
}
