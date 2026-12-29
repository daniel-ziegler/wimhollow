// The meadow with the old fence puzzle in its middle, for the page that shows how it comes out of the ground (/?test=rising).
import { OPENED_BY } from './cave';
import type { WorldMap } from './map';
import { meadow } from './meadow';
import { WIDE_PLACES } from './wide-map';

/** Too far away to be on this land. */
const AWAY = -500;
export function risingGround(): WorldMap {
  const land = meadow(), { x, z } = land.spawn;
  return { ...land, cave: true, places: { hedge: { planted: 1, clearings: [{ x: AWAY, z: AWAY, reach: 1, stage: 0 }], trails: [], doors: [] }, ruin: [AWAY, AWAY], firstImps: [AWAY, AWAY],
    gardens: { [OPENED_BY.board]: [x, z] } as unknown as typeof WIDE_PLACES.gardens, cairns: {} as typeof WIDE_PLACES.cairns, regions: [], without: ['first', 'pen', 'glen'] } };
}
