// Wim brings back whoever lost their last heart: everything goes dark, and they lie beside the waterfall, where Wim's light wakes them.
// Being beaten itself is in combat.ts. This has only when each part comes and where they wake, which the server and the drawing share.
import { hasReached, isIntro } from './guide-steps';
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
/** On the longer first trail, so many tiles before the Seamantis, for whoever loses to her there. */
const BEFORE_HER = 24;
/** On the longer first trail nobody walks the whole way again for the last fight. */
function onTheWay(adventure: Adventure): { x: number; z: number } | null {
  const { mantis, places } = adventure.land.map;
  if (!isIntro(adventure) || !hasReached(adventure, 'mantis') || !mantis || !places) return null;
  const [x, z] = places.firstImps, far = Math.hypot(x - mantis.x, z - mantis.z) / BEFORE_HER;
  return { x: mantis.x + (x - mantis.x) / far, z: mantis.z + (z - mantis.z) / far };
}
/** Where someone wakes up: beside the waterfall, next to whoever is there already. */
export function wakesAt(adventure: Adventure, player: Player): { x: number; z: number } {
  const { land, players } = adventure, near = onTheWay(adventure);
  if (near) return land.nearestFree(near.x, near.z);
  for (let n = 0; n < 6; n++) {
    const at = revivedOn(land.map, n * ASIDE);
    if (land.isFree(at.x, at.z) && ![...players.values()].some(p => p !== player && Math.hypot(p.x - at.x, p.z - at.z) < CROWDED)) return at;
  }
  const { x, z } = revivedOn(land.map);
  return land.nearestFree(x, z);
}

export const revive: Feature = {};
