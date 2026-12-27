// Wim brings back whoever lost their last heart: everything goes dark, and they lie beside the waterfall, where Wim's light wakes them.
// Being beaten itself is in combat.ts. This has only when each part comes and where they wake, which the server and the drawing share.
import type { Adventure } from '../adventure';
import { revivedOn } from '../waterfall';
import type { Player } from '../world';
import type { Feature } from './feature';

/** From the last heart until they lie beside the waterfall, in milliseconds. By then their screen is all dark. */
export const FALLS = 2600;
/** Seconds after that: when it is light again, when Wim's spark begins to turn into the large Wim and is done, when its light runs into them, when they float up and stand,
 * when it says something, when it turns back and when it is gone. They can walk from `land` on. */
export const REVIVE = { clear: 1.5, change: 0.8, grown: 3.1, flow: 2.7, rise: 3.8, land: 5.6, says: 5.8, back: 10, gone: 13 } as const;
/** Nothing hurts them until so long after they stand, in milliseconds. */
export const CALM = 2500;

/** How close to each other two people may lie, and how far to the side the next one does, in tiles. */
const CROWDED = 1.2, ASIDE = 2.2;
/** Where someone wakes up: beside the waterfall, next to whoever is there already. */
export function wakesAt({ land, players }: Adventure, player: Player): { x: number; z: number } {
  for (let n = 0; n < 6; n++) {
    const at = revivedOn(land.map, n * ASIDE);
    if (land.isFree(at.x, at.z) && ![...players.values()].some(p => p !== player && Math.hypot(p.x - at.x, p.z - at.z) < CROWDED)) return at;
  }
  const { x, z } = revivedOn(land.map);
  return land.nearestFree(x, z);
}

export const revive: Feature = {};
