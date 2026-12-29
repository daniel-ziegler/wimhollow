// The small cave of the old spirits: a sign in the grass brings an old puzzle out of the ground. Solved, it sinks for good, the cave comes up in its place, and what stands inside teaches the puzzle's recipe. The rules are in features/cave.ts.
// Measured from the middle of the cave, x goes right on the screen and z toward the camera, in tiles.
import type { Adventure } from './adventure';
import type { Items, RecipeId } from './items';
import type { WorldMap } from './map';
import type { Thing } from './things';
import type { Player } from './world';

type Spot = { x: number; z: number };
/** An old puzzle with a cave under it, which comes up where the puzzle was. board and place are the garden's (features/puzzle-places.ts). x and z are for a puzzle that lies elsewhere than the land says. */
export interface Cave { readonly board: string; readonly place: string; readonly x?: number; readonly z?: number; /** Its sign isn't there before somebody has beaten the Wartlock. */ readonly after?: 'wartlock'; /** What everyone gets who has come that far, once somebody has opened what stands inside, besides what the puzzle teaches. */ readonly gives?: Items; readonly learns?: readonly RecipeId[]; /** It lies in the Mushroom Hollow, whose grass is purple. */ readonly purple?: true }
/** Set once they got what the cave of this board keeps. */
export const gotNote = (adventure: Adventure, player: Player, board: string) => `cave:got:${board}:${adventure.key(player)}`;
export const CAVES: readonly Cave[] = [
  { board: 'even-2', place: 'garden18' },
  // In the open ground west of the Wartlock, on the way from there to the river.
  { board: 'more-2', place: 'garden4', x: 288, z: 278.5, after: 'wartlock', gives: { canoe: 1 }, learns: ['canoe'], purple: true },
];
/** Those of a land. The page that shows one in a meadow has the first. */
export const cavesOn = ({ divided, cave }: Pick<WorldMap, 'divided' | 'cave'>): readonly Cave[] => (divided ? CAVES : cave ? CAVES.slice(0, 1) : []);
/** Milliseconds: how long a puzzle stays up once everyone has left it, how long a solved one stays, until it has sunk and the cave begins to come up, until its door opens, and how long the crystal inside whirls before it gives what it has. */
export const TIMES = { leaves: 900, stays: 4200, sinks: 3300, rises: 3900, whirls: 3200 } as const;
/** The way from the cave to the camera, in radians. */
export const FRONT = 0.733;
/** The room's floor is an ellipse: half its width and depth, and how far its middle lies toward the camera. */
export const INSIDE = { wide: 2.95, deep: 2.15, z: -0.35 } as const;
/** The door, half as wide as it is, and how far it lies toward the camera. */
export const MOUTH = { wide: 0.72, z: 1.95 } as const;
/** The old machine in the middle, which people read. */
export const MACHINE = { radius: 0.66, reach: 2 } as const;

export const fromCave = (at: Spot, x: number, z: number): Spot => ({ x: at.x + x * Math.cos(FRONT) + z * Math.sin(FRONT), z: at.z - x * Math.sin(FRONT) + z * Math.cos(FRONT) });
/** Whether someone there is in the room. The doorway itself isn't part of it. */
export function isInside(at: Spot, { x, z }: Spot): boolean {
  const dx = x - at.x, dz = z - at.z, right = dx * Math.cos(FRONT) - dz * Math.sin(FRONT), down = dx * Math.sin(FRONT) + dz * Math.cos(FRONT);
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

/** The cave that this puzzle opened, if it is there. */
export const caveOf = (things: Iterable<Thing>, board: string): Thing | null => { for (const thing of things) if (thing.kind === 'spirit_cave' && thing.state.of === board) return thing; return null; };
/** Whether what this puzzle teaches waits in the cave, which comes up once the puzzle is solved. */
export function waitsInside(adventure: Adventure, puzzle: string): boolean { const cave = cavesOn(adventure.land.map).find(c => c.place === puzzle); return cave !== undefined && caveOf(adventure.thingsOf('spirit_cave'), cave.board)?.state.given !== true; }
