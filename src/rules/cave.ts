// The small cave of the old spirits: a sign in the grass brings an old puzzle out of the ground. Solved, it sinks for good, the cave comes up in its place, and what stands inside teaches the puzzle's recipe. The rules are in features/cave.ts.
// Measured from the middle of the cave, x goes right on the screen and z toward the camera, in tiles.
import type { Adventure } from './adventure';
import type { Thing } from './things';

type Spot = { x: number; z: number };
/** Where it comes up, which is where its puzzle was: on the land `divided`. */
export const AT: Spot = { x: 243, z: 191 };
/** Only for the page that shows it on other land, see features/rising-try.ts. */
export const moveCave = ({ x, z }: Spot) => { AT.x = x; AT.z = z; };
/** Milliseconds: how long a puzzle stays up once everyone has left it, how long a solved one stays, until it has sunk and the cave begins to come up, until its door opens, and how long the crystal inside whirls before it gives what it has. */
export const TIMES = { leaves: 900, stays: 4200, sinks: 3300, rises: 3900, whirls: 3200 } as const;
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

/** The puzzle's top reaches this far past its beds. */
export const PAST = 0.62;
/** The stone with the sign, left in front of the puzzle and turned to the camera: E there wakes the puzzle, and afterwards it says what to do. */
export function signOf(garden: Spot & { wide: number; deep: number }): Spot { const top = Math.max(garden.wide, garden.deep) / 2 + PAST, right = -top * 0.74, down = top * 0.98; return { x: garden.x + right * Math.cos(FRONT) + down * Math.sin(FRONT), z: garden.z - right * Math.sin(FRONT) + down * Math.cos(FRONT) }; }
/** From how far E works there. */
export const SIGN_REACH = 1.8;
/** Whether someone is still at the puzzle or its sign, and not on the way elsewhere. */
export const isAt = (garden: Spot & { wide: number; deep: number }, { x, z }: Spot) => { const sign = signOf(garden); return Math.hypot(x - garden.x, z - garden.z) < Math.max(garden.wide, garden.deep) / 2 + 3.8 || Math.hypot(x - sign.x, z - sign.z) < SIGN_REACH + 0.7; };

export const caveOf = (things: Iterable<Thing>): Thing | null => { for (const thing of things) if (thing.kind === 'spirit_cave') return thing; return null; };
/** Whether this land has the cave, or will. */
export const hasCave = ({ map }: Adventure['land']) => (map.divided ?? map.cave) === true;
/** Whether what this puzzle teaches waits in the cave, which comes up once the puzzle is solved. */
export const waitsInside = (adventure: Adventure, puzzle: string) => puzzle === OPENED_BY.place && hasCave(adventure.land) && caveOf(adventure.thingsOf('spirit_cave'))?.state.given !== true;
/** As it was before the puzzle was solved: nothing there but the sign. */
export function shutCave(adventure: Adventure) {
  for (const player of adventure.players.values()) if (caveOf(adventure.thingsOf('spirit_cave')) && isInside(player)) { const { x, z } = fromCave(0, MOUTH.z + 1.8); adventure.moveTo(player, x, z); }
  for (const kind of ['spirit_cave', 'cave_stone'] as const) for (const thing of adventure.thingsOf(kind)) adventure.remove(thing);
}
