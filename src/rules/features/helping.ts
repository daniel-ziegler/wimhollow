// What a shield gives friends: whoever it flies past takes less damage for a while. Only its throw does that, and never its swings. The numbers, and which other weapons help friends, are in rules/helping.ts.
import type { Adventure } from '../adventure';
import { GUARDED } from '../helping';
import type { Player } from '../world';
import { endProtection, protect } from './aid';
import { buildOf } from './build';
import { isDown } from './combat';
import type { Feature } from './feature';

interface Spot { x: number; z: number }
/** Protects every friend beside this piece of its way, each once for every `had`. */
export function shieldsBy(adventure: Adventure, player: Player, from: Spot, to: Spot, had: Set<Player>) {
  const piece = buildOf(adventure, player).slots.weapon, dx = to.x - from.x, dz = to.z - from.z, long = dx * dx + dz * dz;
  if (!piece) return;
  for (const friend of adventure.players.values()) {
    if (friend === player || had.has(friend) || isDown(adventure, friend)) continue;
    const t = long ? Math.max(0, Math.min(1, ((friend.x - from.x) * dx + (friend.z - from.z) * dz) / long)) : 0;
    if (Math.hypot(friend.x - from.x - dx * t, friend.z - from.z - dz * t) > GUARDED.tiles * piece.bigger) continue;
    had.add(friend); protect(adventure, friend, GUARDED.much, GUARDED.lasts * piece.efficacy);
  }
}

export const helping: Feature = { gear: true, left(_, player) { endProtection(player); } };
