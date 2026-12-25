// Mist along the edge of the world. It thickens the farther out you go, and whoever goes in too deep finds themselves back at the start.
// Nothing is lost on the way: not health, and nothing from the bag.
import type { Adventure } from '../adventure';
import type { WorldMap } from '../map';
import type { Feature } from './feature';
import { isDown } from './combat';

/** In tiles from the edge of the world. */
export const MIST = {
  /** Where the first thin mist lies. */
  begins: 12,
  /** Where it is so thick that it leads you back. More than 0, so that nobody ever reaches the edge itself. */
  turns: 2.5,
} as const;

/** How thick the mist is: 0 or less is clear, and from 1 it leads you back. It keeps growing past the edge, for drawing. Corners are round. */
export function mistAt({ size }: Pick<WorldMap, 'size'>, x: number, z: number): number {
  const wide = size / 2 - MIST.begins, dx = Math.abs(x - size / 2) - wide, dz = Math.abs(z - size / 2) - wide;
  const out = dx > 0 && dz > 0 ? Math.sqrt(dx * dx + dz * dz) : Math.max(dx, dz);
  return out / (MIST.begins - MIST.turns);
}

function step(adventure: Adventure) {
  const { map } = adventure.land;
  if (!map.wild) return; // small lands without a forest would be nothing but mist
  for (const player of adventure.players.values()) {
    // Someone knocked out wakes up at the start anyway.
    if (mistAt(map, player.x, player.z) < 1 || isDown(adventure, player)) continue;
    adventure.moveTo(player, map.spawn.x, map.spawn.z);
    adventure.news('mist', { back: true }, player);
    adventure.say(player, 'The mist led you back.');
  }
}

export const mist: Feature = { step };
