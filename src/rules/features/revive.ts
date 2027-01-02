// Wim brings back whoever lost their last heart: everything goes dark, and they lie at the way into the camp, beside the waystone of that area or the waterfall, where Wim's light wakes them.
// Being beaten itself is in combat.ts. This has only when each part comes and where they wake, which the server and the drawing share.
import { campAt, onSite } from '../camps-land';
import { GROUNDS } from '../isles-land';
import { hasOwnReached, isOnOwn } from './guide-steps';
import type { Adventure } from '../adventure';
import { tileAt } from '../map';
import { revivedOn } from '../waterfall';
import { stoneFor } from '../waystones';
import type { Player } from '../world';
import type { Feature } from './feature';
import { passedBy } from './waystones-passed';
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
/** Whoever falls this close around a camp fell because of it, in tiles: its enemies run a few steps after people. */
const AROUND = 8;
/** Where someone wakes up: at the way into the camp where they fell, because the next waystone can be minutes away and their friends still fight. Elsewhere it is the waystone of that area, on land that has any, or the closest one that they have run past, and otherwise beside the waterfall. */
export function wakesAt(adventure: Adventure, player: Player): { x: number; z: number } {
  const { land } = adventure, onTrail = isOnOwn(adventure, player), site = onTrail ? null : campAt(land.map, player.x, player.z, AROUND);
  if (site) return besideStone(adventure, player, onSite(site, GROUNDS[site.id].begins));
  const stone = !onTrail || hasOwnReached(adventure, player, 'mantis') ? stoneFor(land, player, passedBy(adventure, player)) : null;
  if (stone) return besideStone(adventure, player, stone);
  const near = onTheWay(adventure, player);
  return near ? land.nearestFree(near.x, near.z) : homeAt(adventure, player);
}
/** Down and to the right on the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 }, RIGHT = { x: 0.7431, z: -0.6691 };
/** How far whoever lies there keeps from twigs, stones and plants, in tiles: they would stick out of the body. */
const LIES = 1;
/** Whether nothing low lies or grows there. People walk over such things, so `isFree` doesn't know them. */
function isClear({ land }: Adventure, at: { x: number; z: number }): boolean {
  for (const { kind, x, z, state } of land.things.values()) if (!state.gone && Math.hypot(x - at.x, z - at.z) < LIES && (kind === 'pickup' || kind === 'loot' || kind === 'gem_plant' || kind.startsWith('wild_'))) return false;
  return true;
}
/** The first of these spots where there is room, rather one where nothing lies. */
function roomAt(adventure: Adventure, player: Player, spots: readonly { x: number; z: number }[]): { x: number; z: number } | undefined {
  const { land, players } = adventure, free = spots.filter(at => land.isFree(at.x, at.z) && ![...players.values()].some(p => p !== player && Math.hypot(p.x - at.x, p.z - at.z) < CROWDED));
  return free.find(at => isClear(adventure, at)) ?? free[0];
}
/** In front of a waystone, next to whoever is there already. */
export function besideStone(adventure: Adventure, player: Player, stone: { x: number; z: number }): { x: number; z: number } {
  const { land } = adventure, spots = [0, 1, -1, 2, -2, 3, -3].map(n => ({ x: stone.x + DOWN.x * 1.7 + RIGHT.x * n * CROWDED * 1.1, z: stone.z + DOWN.z * 1.7 + RIGHT.z * n * CROWDED * 1.1 }));
  return roomAt(adventure, player, spots) ?? land.nearestFree(spots[0]!.x, spots[0]!.z);
}
/** Beside the waterfall, next to whoever is there already. */
export function homeAt(adventure: Adventure, player: Player): { x: number; z: number } {
  const { land } = adventure, spots = Array.from({ length: 11 }, (_, n) => revivedOn(land.map, n * ASIDE / 2));
  return roomAt(adventure, player, spots) ?? land.nearestFree(spots[0]!.x, spots[0]!.z);
}

export const revive: Feature = {};
