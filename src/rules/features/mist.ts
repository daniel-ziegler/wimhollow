// Mist along the edge of the world. It thickens the farther out you go, and whoever goes in too deep wakes up on the ground just
// outside it, where they went in. Nothing is lost on the way: not health, and nothing from the bag.
import type { Adventure } from '../adventure';
import type { WorldMap } from '../map';
import type { Feature } from './feature';
import type { Player } from '../world';
import { isDown, layDown } from './combat';

/** In tiles from the edge of the world. */
export const MIST = {
  /** Where the first thin mist lies. */
  begins: 12,
  /** Where it is so thick that you lose yourself. More than 0, so that nobody ever reaches the edge itself. */
  turns: 2.5,
  /** How thick it is where people wake up. Less than 0, because its wisps drift out a little. */
  outside: -0.25,
  /** How long someone sleeps, and how long after waking nothing can hurt them, in milliseconds. */
  sleep: 3600, calm: 2000,
} as const;

/** How thick the mist is: 0 or less is clear, and from 1 nobody stays awake in it. It keeps growing past the edge, for drawing. Corners are round. */
export function mistAt({ size }: Pick<WorldMap, 'size'>, x: number, z: number): number {
  const wide = size / 2 - MIST.begins, dx = Math.abs(x - size / 2) - wide, dz = Math.abs(z - size / 2) - wide;
  const out = dx > 0 && dz > 0 ? Math.sqrt(dx * dx + dz * dz) : Math.max(dx, dz);
  return out / (MIST.begins - MIST.turns);
}

/** Where each person last stood outside the mist. */
const outside = new WeakMap<Player, { x: number; z: number }>();
const isOutside = (map: WorldMap, x: number, z: number) => mistAt(map, x, z) < MIST.outside;

/** The way in for someone who was already in the mist when they arrived: straight toward the middle of the world. */
function nearestOutside(map: WorldMap, { x, z }: { x: number; z: number }) {
  const mid = map.size / 2, far = Math.hypot(mid - x, mid - z);
  for (let on = 0; on < far; on += 0.5) { const at = { x: x + (mid - x) * on / far, z: z + (mid - z) * on / far }; if (isOutside(map, at.x, at.z)) return at; }
  return map.spawn;
}

function step(adventure: Adventure) {
  const { map } = adventure.land;
  if (!map.wild) return; // small lands without a forest would be nothing but mist
  for (const player of adventure.players.values()) {
    const { x, z } = player;
    if (isOutside(map, x, z)) { outside.set(player, { x, z }); continue; }
    // Someone knocked out wakes up at the start instead.
    if (mistAt(map, x, z) < 1 || isDown(adventure, player)) continue;
    const at = outside.get(player) ?? nearestOutside(map, player);
    adventure.moveTo(player, at.x, at.z);
    layDown(adventure, player, MIST.sleep, MIST.calm);
    adventure.news('mist', { asleep: player.id });
  }
}

export const mist: Feature = { step };
