// Puts up the small caves of the old spirits (rules/cave.ts) and takes them away again.
import type { Adventure } from '../adventure';
import { caveOf, fromCave, FRONT, INSIDE, isInside, MACHINE, MOUTH } from '../cave';
import { gardensOf } from './puzzle-places';
import type { Garden } from './puzzle-board';

/** The old puzzles of this land, each with its cave. */
export const oldPuzzles = (adventure: Adventure): readonly Garden[] => gardensOf(adventure.land.map, adventure.gear).filter(g => g.cave);

/** Its walls: round spots around the room, with a gap at the door, and the machine in the middle. */
function solids(): { x: number; z: number; wide: number }[] {
  const out = [{ x: 0, z: -0.35, wide: MACHINE.radius }, ...[-1, 1].map(s => ({ x: s * (MOUTH.wide + 0.5), z: MOUTH.z + 0.05, wide: 0.5 }))];
  const many = 30;
  for (let i = 0; i < many; i++) {
    const turn = (i + 0.5) / many * Math.PI * 2, back = (1 - Math.cos(turn)) / 2, off = 0.32 - 0.4 * back * back, x = Math.sin(turn) * (INSIDE.wide + off), z = INSIDE.z + Math.cos(turn) * (INSIDE.deep + off);
    if (z < 0 || Math.abs(x) > MOUTH.wide + 0.4) out.push({ x, z, wide: 0.38 });
  }
  return out;
}
/** This far from its middle nobody is in its way. */
const OUT = 4.3;
/** Comes up where the puzzle was. Whoever stands there is put beside it, never behind, where the cave would hide them. used: somebody has opened it already, for a world that begins later in the game. */
export function raiseCave(adventure: Adventure, at: Garden, used = false) {
  for (const player of adventure.players.values()) {
    const dx = player.x - at.x, dz = player.z - at.z, right = dx * Math.cos(FRONT) - dz * Math.sin(FRONT), down = dx * Math.sin(FRONT) + dz * Math.cos(FRONT);
    if (Math.hypot(right, down) > OUT) continue;
    const side = down < 0 ? (right < 0 ? Math.PI : 0) : Math.atan2(down, right), way = Math.min(Math.PI - 0.35, Math.max(0.35, side)), to = fromCave(at, Math.cos(way) * OUT, Math.sin(way) * OUT);
    adventure.moveTo(player, to.x, to.z);
  }
  for (let x = -4.2; x <= 4.2; x += 0.9) for (let z = -4.2; z <= 3.6; z += 0.9) { const spot = fromCave(at, x, z); adventure.clearGround(spot.x, spot.z); }
  const door = fromCave(at, 0, MOUTH.z);
  adventure.add('spirit_cave', door.x, door.z, { of: at.id, open: used, read: used, given: used });
  for (const { x, z, wide } of solids()) { const spot = fromCave(at, x, z); adventure.add('cave_stone', spot.x, spot.z, { wide }); }
}
/** As it was before the puzzles were solved: nothing there but the signs. */
export function shutCaves(adventure: Adventure) {
  for (const at of oldPuzzles(adventure)) if (caveOf(adventure.thingsOf('spirit_cave'), at.id)) for (const player of adventure.players.values()) if (isInside(at, player)) { const { x, z } = fromCave(at, 0, MOUTH.z + 1.8); adventure.moveTo(player, x, z); }
  for (const kind of ['spirit_cave', 'cave_stone'] as const) for (const thing of adventure.thingsOf(kind)) adventure.remove(thing);
}
