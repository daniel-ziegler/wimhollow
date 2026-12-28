// Which walls are down while you are in a house, so that you can see into it. Only your own picture changes: the rules, and what others see, stay as they are.
import { Cuts, enclosed } from '../../rules/enclosed';
import type { Spot } from '../../rules/spots';
import type { Thing } from '../../rules/things';
import { formOf, pathOf } from '../../rules/wall-forms';

/** Whether something stands exactly there: on the middle of an edge or of a tile. */
type Has = (x: number, z: number) => boolean;

/** The largest room, in tiles. Whatever is bigger counts as open land. */
const MOST = 400;
/**
 * The tiles, or parts of them (rules/enclosed.ts), of the room that you are in, or null outside. Walls and doors close it, open doors too, and so does a gap of one tile in a straight wall, which is a doorway.
 * One that is open anywhere else is a room as far as its floor goes, if walls stand along at least half of that.
 */
export function roomAt(me: Spot, wall: Has, floor: Has, cuts: Cuts): ReadonlySet<string> | null {
  const shut: Has = (x, z) => wall(x, z) || (Number.isInteger(x) ? wall(x, z - 1) && wall(x, z + 1) : wall(x - 1, z) && wall(x + 1, z));
  const room = enclosed(me, cuts, MOST, shut, () => true);
  if (room) return room.parts;
  if (!floor(Math.floor(me.x) + 0.5, Math.floor(me.z) + 0.5)) return null;
  const open = enclosed(me, cuts, MOST, shut, floor);
  return open && open.walled * 2 >= open.sides ? open.parts : null;
}

/** How far behind a wall it still hides the floor, in tiles away from the camera. */
const HIDES = [0.35, 1, 1.75];
/** Whether a wall or door stands between the camera and the room. toCamera: the way to it along the ground, 1 long. */
export const hides = (wall: Thing, room: ReadonlySet<string>, cuts: Cuts, toCamera: Spot) =>
  (formOf(wall.state) ? pathOf(wall, 4).slice(1, -1) : [wall]).some(({ x, z }) => HIDES.some(far => room.has(cuts.at({ x: x - toCamera.x * far, z: z - toCamera.z * far }))));
