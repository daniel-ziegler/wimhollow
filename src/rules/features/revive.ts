// Wim brings back whoever lost their last heart: everything goes dark, and they lie beside the waterfall, where Wim's light wakes them.
// Being beaten itself is in combat.ts. This has only when each part comes and where they wake, which the server and the drawing share.
import { hasOwnReached, isOnOwn } from './guide-steps';
import type { Adventure } from '../adventure';
import { tileAt } from '../map';
import { revivedOn } from '../waterfall';
import type { Player } from '../world';
import type { Feature } from './feature';
import { GARDENS } from './puzzle-board';

/** From the last heart until they lie beside the waterfall, in milliseconds. By then their screen is all dark. */
export const FALLS = 2600;
/** Seconds after that: when it is light again, when Wim begins to shine, when its light runs into them, when they float up and stand,
 * when it says something, when it is done and when it is gone. They can walk from `land` on. */
export const REVIVE = { clear: 1.5, change: 0.8, flow: 2.7, rise: 3.8, land: 5.6, says: 5.8, back: 10, gone: 13 } as const;
/** Nothing hurts them until so long after they stand, in milliseconds. */
export const CALM = 2500;

/** How close to each other two people may lie, and how far to the side the next one does, in tiles. */
const CROWDED = 1.2, ASIDE = 2.2;
/** On the longer first trail, so many tiles before a fight, for whoever loses there. */
const BEFORE = 24;
/** On the longer first trail nobody walks the whole way again for the first imps or the Seamantis. */
function onTheWay(adventure: Adventure, player: Player): { x: number; z: number } | null {
  const { mantis, places } = adventure.land.map;
  if (!isOnOwn(adventure, player) || !hasOwnReached(adventure, player, 'imps') || !mantis || !places) return null;
  const [x, z] = places.firstImps, imps = { x, z }, puzzle = GARDENS.find(g => g.chest);
  const [fight, from] = hasOwnReached(adventure, player, 'mantis') || !puzzle ? [mantis, imps] : [imps, puzzle], share = BEFORE / Math.hypot(from.x - fight.x, from.z - fight.z);
  const near = { x: fight.x + (from.x - fight.x) * share, z: fight.z + (from.z - fight.z) * share };
  // On a path, where no tree hides them.
  for (let r = 0; r < BEFORE; r += 0.5) for (let turn = 0; turn < 6.28; turn += 0.5 / Math.max(r, 0.5)) {
    const at = { x: Math.floor(near.x + Math.sin(turn) * r) + 0.5, z: Math.floor(near.z + Math.cos(turn) * r) + 0.5 };
    if (tileAt(adventure.land.map, Math.floor(at.x), Math.floor(at.z)) === 'path' && adventure.land.isFree(at.x, at.z) && Math.hypot(at.x - fight.x, at.z - fight.z) > BEFORE / 2) return at;
  }
  return near;
}
/** Where someone wakes up: beside the waterfall, next to whoever is there already. */
export function wakesAt(adventure: Adventure, player: Player): { x: number; z: number } {
  const { land, players } = adventure, near = onTheWay(adventure, player);
  if (near) return land.nearestFree(near.x, near.z);
  for (let n = 0; n < 6; n++) {
    const at = revivedOn(land.map, n * ASIDE);
    if (land.isFree(at.x, at.z) && ![...players.values()].some(p => p !== player && Math.hypot(p.x - at.x, p.z - at.z) < CROWDED)) return at;
  }
  const { x, z } = revivedOn(land.map);
  return land.nearestFree(x, z);
}

export const revive: Feature = {};
