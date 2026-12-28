// The places that are hard for whoever comes too early: what level somebody should have there, and what Wim says once before they walk in (client/companion.ts).
// Old stones mark the edge of the large ones, see features/borders.ts. Nothing says the name of a place, because Becca didn't like that.
import { AREAS } from './areas-map';
import type { Land } from './land';
import { far } from './numbers';
import type { WimLineId } from './wim-lines';

export interface HardPlace { /** From this level on Wim says nothing. */ readonly level: number; readonly line: WimLineId }
/** By how far out each lies and what lives there. */
export const HARD = {
  hollow: { level: 3, line: 'warn.hollow' },
  giants: { level: 4, line: 'warn.giants' }, brook: { level: 4, line: 'warn.brook' }, birches: { level: 5, line: 'warn.birches' }, flowers: { level: 5, line: 'warn.flowers' },
  caps: { level: 5, line: 'warn.caps' }, shelves: { level: 6, line: 'warn.shelves' }, puffs: { level: 6, line: 'warn.puffs' }, glow: { level: 6, line: 'warn.glow' },
  // The small ones with one kind of enemy, see REGIONS in wide-map.ts.
  'region-camp': { level: 3, line: 'warn.camp' }, 'region-camp2': { level: 4, line: 'warn.camp' }, 'region-down': { level: 3, line: 'warn.down' }, 'region-down2': { level: 4, line: 'warn.down' },
  'region-honey': { level: 3, line: 'warn.honey' }, 'region-bells': { level: 4, line: 'warn.glow' }, 'region-spin': { level: 4, line: 'warn.puffs' }, 'region-caps': { level: 4, line: 'warn.caps' },
} as const satisfies { readonly [place: string]: HardPlace };
export type HardId = keyof typeof HARD;
export const isHardId = (id: unknown): id is HardId => typeof id === 'string' && Object.hasOwn(HARD, id);

/** Which of the large ones a spot is in, or null. Only on land with areas. */
export function hardGround({ map }: Pick<Land, 'map'>, x: number, z: number): HardId | null {
  const { wild } = map;
  if (!wild?.area) return null;
  const id = AREAS[wild.area(x, z)]?.id ?? ((wild.hollow?.(x, z) ?? 0) > 0.5 ? 'hollow' : null);
  return isHardId(id) ? id : null;
}
/** Which one a spot is in, the small ones first. */
export function hardAt(land: Pick<Land, 'map'>, x: number, z: number): HardId | null {
  const region = land.map.places?.regions.find(r => far(r, { x, z }) < r.radius), id = region && `region-${region.id}`;
  return isHardId(id) ? id : hardGround(land, x, z);
}
