// The small cave of the old spirits: a puzzle opens its door, what stands inside teaches the puzzle's recipe, and then the puzzle sinks into the ground for good. The rules are in features/cave.ts.
// Measured from the middle of the cave, x goes right on the screen and z toward the camera, in tiles.
import type { Adventure } from './adventure';
import type { Thing } from './things';

type Spot = { x: number; z: number };
/** Where it stands, on the land `divided`. */
export const AT: Spot = { x: 234.5, z: 190.7 };
/** The way from the cave to the camera, in radians. */
export const FRONT = 0.733;
/** The garden that opens it, as a board and as the place that teaches something (features/puzzle-places.ts). */
export const OPENED_BY = { board: 'even-2', place: 'garden18' } as const;
/** The room's floor is an ellipse: half its width and depth, and how far its middle lies toward the camera. */
export const INSIDE = { wide: 2.95, deep: 2.15, z: -0.35 } as const;
/** The door, half as wide as it is, and how far it lies toward the camera. */
export const MOUTH = { wide: 0.72, z: 1.95 } as const;
/** The old machine in the middle, which people read. */
export const MACHINE = { radius: 0.66, reach: 2 } as const;

export const fromCave = (x: number, z: number): Spot => ({ x: AT.x + x * Math.cos(FRONT) + z * Math.sin(FRONT), z: AT.z - x * Math.sin(FRONT) + z * Math.cos(FRONT) });
/** Whether someone there is in the room. The doorway itself isn't part of it. */
export function isInside({ x, z }: Spot): boolean {
  const dx = x - AT.x, dz = z - AT.z, right = dx * Math.cos(FRONT) - dz * Math.sin(FRONT), down = dx * Math.sin(FRONT) + dz * Math.cos(FRONT);
  return Math.hypot(right / (INSIDE.wide + 0.2), (down - INSIDE.z) / (INSIDE.deep + 0.2)) < 1;
}

export const caveOf = (things: Iterable<Thing>): Thing | null => { for (const thing of things) if (thing.kind === 'spirit_cave') return thing; return null; };
/** Whether what this puzzle teaches still waits in the cave. */
export const waitsInside = (adventure: Adventure, puzzle: string) => puzzle === OPENED_BY.place && caveOf(adventure.thingsOf('spirit_cave'))?.state.read === false;
/** As it was before the puzzle was solved. */
export function shutCave(adventure: Adventure) {
  const cave = caveOf(adventure.thingsOf('spirit_cave'));
  if (!cave) return;
  for (const player of adventure.players.values()) if (isInside(player)) { const { x, z } = fromCave(0, MOUTH.z + 1.8); adventure.moveTo(player, x, z); }
  adventure.change(cave, { open: false, read: false });
}
