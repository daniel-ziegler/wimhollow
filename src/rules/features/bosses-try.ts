// A clearing for trying the bosses after the Wartlock alone. A server never calls this.
import type { Adventure } from '../adventure';
import type { Land } from '../land';
import type { WorldMap } from '../map';
import type { Player } from '../world';
import { BOSS, bossOf, callBoss, type BossKind } from './bosses';
import { isDown } from './combat';

/** Open ground without water, a little west of the first path. */
export const ARENA = { x: 88, z: 84, radius: 17 } as const;
/** No enemy lives near it. */
export const withArenaFree = (map: WorldMap): WorldMap => ({ ...map, arena: { x: ARENA.x, z: ARENA.z, radius: ARENA.radius + 8 } });
/** The trees and bushes that would stand in it, or hide it from the camera. */
export const inTheWay = ({ map }: Land): number[] => map.scenery.filter(s => (s.kind === 'oak' || s.kind === 'bush') && Math.hypot(s.x - ARENA.x - 1, s.z - ARENA.z - 1) < ARENA.radius).map(s => s.id);

/** Where you stand when it begins: down the screen from it. */
const FROM = 6;
const back = (adventure: Adventure, player: Player, i: number, away: number) => { const { land } = adventure, at = { x: ARENA.x + away * 0.7 + (i % 2 ? 1.2 : -1.2) * Math.ceil(i / 2), z: ARENA.z + away * 0.7 - (i % 2 ? 1.2 : -1.2) * Math.ceil(i / 2) }, spot = land.nearestFree(at.x, at.z); adventure.moveTo(player, spot.x, spot.z); };

export function tryBoss(adventure: Adventure, player: Player, kind: BossKind) {
  let i = 0;
  for (const p of [player, ...[...adventure.players.values()].filter(q => q !== player)]) back(adventure, p, i++, FROM);
  callBoss(adventure, kind, ARENA, { x: ARENA.x + 1, z: ARENA.z + 1 });
}

const down = new WeakMap<Adventure, Set<number>>();
/** Whoever wakes up again goes on with the fight. Call it once for each step. */
export function keepTrying(adventure: Adventure) {
  let were = down.get(adventure);
  if (!were) down.set(adventure, were = new Set());
  for (const p of adventure.players.values()) {
    if (isDown(adventure, p)) were.add(p.id);
    else if (were.delete(p.id) && bossOf(adventure)) back(adventure, p, 0, Math.min(11, BOSS.chase.reach));
  }
}
