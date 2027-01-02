// The small caves of the old spirits: a sign in the grass brings a puzzle out of the ground. Solved, it sinks for good, a cave comes up in its place, and what stands inside gives what the puzzle has. Every puzzle of the divided land is so. The rules are in features/cave.ts.
// Measured from the middle of the cave, x goes right on the screen and z toward the camera, in tiles.
import type { Adventure } from './adventure';
import type { Items, RecipeId } from './items';
import type { WorldMap } from './map';
import type { Land } from './land';
import { FIRST_ARMS } from './teaches';
import type { ThingState } from './things';
import type { Player } from './world';

type Spot = { x: number; z: number };
/** An old puzzle with a cave under it, which comes up where the puzzle was. board and place are the garden's (features/puzzle-places.ts). x and z are for a puzzle that lies elsewhere than the land says. */
export interface Cave { readonly board: string; readonly place: string; readonly x?: number; readonly z?: number; /** Its sign isn't there before somebody has beaten the Wartlock. */ readonly after?: 'wartlock'; /** What everyone gets once somebody has opened what stands inside, besides what the puzzle teaches. */ readonly gives?: Items; readonly learns?: readonly RecipeId[]; /** About where the goals send people with the canoe from it (`towardsRiver` in features/canoe.ts), where no enemies live. */ readonly river?: Spot }
/** A puzzle that lies in the ground, a fence garden or stacked stones, with the middle of its round stone and how wide it is there without the edge (PAST). id: a garden's board, or the place of the stones. */
export interface Old extends Spot { readonly id: string; readonly wide: number; readonly deep: number; readonly cave: Cave; readonly stones?: true }
/** Set once they got what the cave of this board keeps. */
export const gotNoteOf = (key: string, board: string) => `cave:got:${board}:${key}`;
export const gotNote = (adventure: Adventure, player: Player, board: string) => gotNoteOf(adventure.key(player), board);
/** Those with something of their own. Every other puzzle of the land has a cave too, which gives what the puzzle teaches. */
export const CAVES: readonly Cave[] = [
  { board: 'even-2', place: 'garden18' },
  // In the open ground west of the Wartlock, on the way from there to the river.
  { board: 'more-2', place: 'garden4', x: 288, z: 278.5, after: 'wartlock', gives: { canoe: 1 }, learns: ['canoe'], river: { x: 157, z: 327 } },
  // The last puzzle of the first trail.
  { board: 'glen', place: 'garden3', gives: { golden_acorn: 1 }, learns: ['workbench', ...FIRST_ARMS] },
];
/** Whether the puzzles of this land lie in the ground. */
export const risesOn = ({ divided, cave }: Pick<WorldMap, 'divided' | 'cave'>) => divided === true || cave === true;
/** Whether every puzzle, its cave and what it gives are each person's own for the whole game, as they are wherever puzzles lie in the ground. Elsewhere that ends with the first trail. */
export const isEachOwn = ({ gear, land }: Pick<Adventure, 'gear' | 'land'>) => gear && risesOn(land.map);
/** Those with something of their own on a land. The page that shows one in a meadow has the first. */
export const cavesOn = ({ divided, cave }: Pick<WorldMap, 'divided' | 'cave'>): readonly Cave[] => (divided ? CAVES : cave ? CAVES.slice(0, 1) : []);
/** Milliseconds: how long an opened cave takes to shut its door and sink once its person has stepped out, how long a puzzle stays up once they have left it, how long a solved one stays, until it has sunk and the cave begins to come up, until its door opens, and how long the crystal inside whirls before it gives what it has. */
export const TIMES = { goes: 3700, leaves: 900, stays: 4200, sinks: 3300, rises: 3900, whirls: 3200 } as const;
/** The way from the cave to the camera, in radians. */
export const FRONT = 0.733;
/** The room's floor is an ellipse: half its width and depth, and how far its middle lies toward the camera. */
export const INSIDE = { wide: 2.95, deep: 2.15, z: -0.35 } as const;
/** The door, half as wide as it is, and how far it lies toward the camera. */
export const MOUTH = { wide: 0.72, z: 1.95 } as const;
/** Where its two doors stand while they are open, on both sides of the way in. The front of the stones beside the door covers the rest of them. */
const DOORS = [{ x: 1.1, z: 2.63 }, { x: 1.17, z: 2.84 }], DOOR_THICK = 0.13;
/** The old machine in the middle, which people read. */
export const MACHINE = { radius: 0.66, reach: 2.4 } as const;

export const fromCave = (at: Spot, x: number, z: number): Spot => ({ x: at.x + x * Math.cos(FRONT) + z * Math.sin(FRONT), z: at.z - x * Math.sin(FRONT) + z * Math.cos(FRONT) });
/** Whether someone there is in the room. The doorway itself isn't part of it. */
export function isInside(at: Spot, { x, z }: Spot): boolean {
  const dx = x - at.x, dz = z - at.z, right = dx * Math.cos(FRONT) - dz * Math.sin(FRONT), down = dx * Math.sin(FRONT) + dz * Math.cos(FRONT);
  return Math.hypot(right / (INSIDE.wide + 0.2), (down - INSIDE.z) / (INSIDE.deep + 0.2)) < 1;
}

/** Whether they stand in the middle of its walls or its shut door, where nobody gets by walking. Leaning on them is not it. */
export const isInWall = (at: Spot, shut: boolean, who: Spot) => wallsOf(at, shut).solids.slice(1).some(s => s.radius > DOOR_THICK && Math.hypot(s.x - who.x, s.z - who.z) < s.radius + 0.05);
/** Whether the straight way from one place to another goes into the room or out of it anywhere but at the door. */
export function goesThroughWall(at: Spot, from: Spot, to: Spot): boolean {
  const inside = isInside(at, from);
  if (inside === isInside(at, to)) return false;
  for (let i = 1; i <= 20; i++) {
    const x = from.x + (to.x - from.x) * i / 20, z = from.z + (to.z - from.z) * i / 20;
    if (isInside(at, { x, z }) === inside) continue;
    const dx = x - at.x, dz = z - at.z;
    return Math.abs(dx * Math.cos(FRONT) - dz * Math.sin(FRONT)) > MOUTH.wide + 0.8 || dx * Math.sin(FRONT) + dz * Math.cos(FRONT) < 0.9;
  }
  return false;
}

/** The puzzle's top reaches this far past its beds. */
export const PAST = 0.62;
/** The stone with the sign, in front of the puzzle on the left and turned to the camera: E there wakes the puzzle, and afterwards it says what to do.
 *  Beside a fence garden it covers no part of the round stone, as the camera sees both: the corner of the sign keeps clear of the edge, whatever the garden's size. Stacked stones fill the picture, so theirs stands closer. */
export function signOf(old: Spot & { wide: number; deep: number; stones?: true }): Spot {
  const top = Math.max(old.wide, old.deep) / 2 + PAST, right = old.stones ? -top * 0.74 : -top - 0.05, down = old.stones ? top * 0.98 : Math.sqrt(1.6 * top - 0.64) + 1.25;
  return { x: old.x + right * Math.cos(FRONT) + down * Math.sin(FRONT), z: old.z - right * Math.sin(FRONT) + down * Math.cos(FRONT) };
}
/** From how far E works there. */
export const SIGN_REACH = 1.8;
/** Whether someone is still at the puzzle or its sign, and not on the way elsewhere. */
export const isAt = (garden: Spot & { wide: number; deep: number; stones?: true }, { x, z }: Spot) => { const sign = signOf(garden); return Math.hypot(x - garden.x, z - garden.z) < Math.max(garden.wide, garden.deep) / 2 + 4.4 || Math.hypot(x - sign.x, z - sign.z) < SIGN_REACH + 0.7; };

/** How far a puzzle's cave has come, as `cave` in the state of its thing: not there yet, up but shut, its door open, its crystal whirling, opened, gone for good, and before that on its way down with its door shut, because whoever opened it has stepped out. Where people have built on its ground none comes up, and the puzzle gives what it has right away. */
export const CAVE = { none: 0, shut: 1, open: 2, whirls: 3, given: 4, left: 5, goes: 6 } as const;
export const caveIn = (state: ThingState | undefined): number => Number(state?.cave) || 0;
/** Whether it stands there. */
export const hasCave = (state: ThingState | undefined) => caveIn(state) > CAVE.none && caveIn(state) !== CAVE.left;
export const isGiven = (state: ThingState | undefined) => caveIn(state) >= CAVE.given;
/** Whether there is anything on the ground, or only the sign. */
export const isUp = (state: ThingState) => state.up !== false && !state.gone;
/** Whether someone has stepped out through the door, just past its sill, or is far away. */
export const isOut = (at: Spot, { x, z }: Spot) => (x - at.x) * Math.sin(FRONT) + (z - at.z) * Math.cos(FRONT) > 2.6 || Math.hypot(x - at.x, z - at.z) > 3.5;
/** Nothing else is built this close to its middle. */
export const CAVE_ROOM = 4.4;

/** Its walls, as round spots around the room with a gap at the door, and the machine in the middle. Each person has those of the caves that they see, see Land.cavesOf. */
/** They hold for whoever sees them, and stones that stand there while they are up do so too (`slabsUp` in features/cairns.ts). */
export interface CaveWalls extends Spot { readonly reach: number; readonly solids: readonly (Spot & { readonly radius: number; readonly tip?: boolean })[] }
/** shut: 'behind' for a door that shuts right behind someone, which leaves them the sill to stand on. */
export function wallsOf(at: Spot, shut: boolean | 'behind'): CaveWalls {
  const spots = [{ x: 0, z: -0.35, wide: MACHINE.radius }, ...[-1, 1].map(s => ({ x: s * (MOUTH.wide + 0.5), z: MOUTH.z + 0.05, wide: 0.5 })), ...(shut ? [shut === 'behind' ? { x: 0, z: MOUTH.z - 0.25, wide: 0.5 } : { x: 0, z: MOUTH.z, wide: 0.8 }] : [-1, 1].flatMap(s => DOORS.map(({ x, z }) => ({ x: s * x, z, wide: DOOR_THICK }))))], many = 30;
  for (let i = 0; i < many; i++) {
    const turn = (i + 0.5) / many * Math.PI * 2, back = (1 - Math.cos(turn)) / 2, off = 0.32 - 0.4 * back * back, x = Math.sin(turn) * (INSIDE.wide + off), z = INSIDE.z + Math.cos(turn) * (INSIDE.deep + off);
    if (z < 0 || Math.abs(x) > MOUTH.wide + 0.4) spots.push({ x, z, wide: 0.38 });
  }
  return { x: at.x, z: at.z, reach: 4.6, solids: spots.map(({ x, z, wide }) => ({ ...fromCave(at, x, z), radius: wide })) };
}
const shutOf = (state: ThingState) => (caveIn(state) === CAVE.goes ? 'behind' : caveIn(state) === CAVE.shut);
/** Keeps the walls of one person's caves, and makes new ones only when a cave came, went or opened. */
export function keepWalls(land: Land, body: object | null, caves: readonly { readonly at: Spot; readonly state: ThingState }[], more: readonly CaveWalls[] = []) {
  const there = caves.filter(c => hasCave(c.state)), key = [...there.map(({ at, state }) => `${at.x},${at.z},${shutOf(state)}`), ...more.map(m => `${m.x},${m.z}:${m.solids.length}`)].join(' '), of = body ?? land, all = keys.get(land) ?? keys.set(land, new WeakMap()).get(land)!;
  if (all.get(of) === key && (!body || land.cavesOf.has(body))) return;
  all.set(of, key);
  const walls = [...there.map(({ at, state }) => wallsOf(at, shutOf(state))), ...more];
  if (body) land.cavesOf.set(body, walls); else land.caves = walls;
}
const keys = new WeakMap<Land, WeakMap<object, string>>();

/** The later caves of the first trail have names of their own, because people took the second for the one they had been in. */
const CALLED: { readonly [puzzle: string]: string } = { pen: 'Look inside the second cave', glen: 'Look inside the third cave' };
/** What a goal and Wim call going into the cave of this puzzle. */
export const lookInside = (puzzle: string): string => CALLED[puzzle] ?? 'Look inside the old cave';
