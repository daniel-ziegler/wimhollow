// Which walls are down while you are in a house, so that you can see into it. Only your own picture changes: the rules, and what others see, stay as they are.
import type { Spot } from '../../rules/spots';

/** Whether something stands exactly there: on the middle of an edge or of a tile. */
type Has = (x: number, z: number) => boolean;

/** The largest room, in tiles. Whatever is bigger counts as open land. */
const MOST = 400;
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const key = (x: number, z: number) => `${x},${z}`;

/** The tiles you get to from here without crossing `shut`, or null if they go on too far. `sides` and `closed` count the edges around them, and those that something stands on. */
function reach(from: Spot, shut: Has, ground: Has | null) {
  const x = Math.floor(from.x) + 0.5, z = Math.floor(from.z) + 0.5, tiles = new Set([key(x, z)]), todo = [{ x, z }];
  let sides = 0, closed = 0;
  for (const at of todo) for (const [dx, dz] of WAYS) {
    const next = { x: at.x + dx, z: at.z + dz }, name = key(next.x, next.z), wall = shut(at.x + dx / 2, at.z + dz / 2);
    if (wall || (ground && !ground(next.x, next.z))) { sides++; if (wall) closed++; continue; }
    if (tiles.has(name)) continue;
    if (tiles.size >= MOST) return null;
    tiles.add(name); todo.push(next);
  }
  return { tiles, sides, closed };
}

/**
 * The tiles of the room that you are in, or null outside. Walls and doors close it, open doors too, and so does a gap of one tile in a straight wall, which is a doorway.
 * One that is open anywhere else is a room as far as its floor goes, if walls stand along at least half of that.
 */
export function roomAt(me: Spot, wall: Has, floor: Has): ReadonlySet<string> | null {
  const shut: Has = (x, z) => wall(x, z) || (Number.isInteger(x) ? wall(x, z - 1) && wall(x, z + 1) : wall(x - 1, z) && wall(x + 1, z));
  const room = reach(me, shut, null);
  if (room) return room.tiles;
  if (!floor(Math.floor(me.x) + 0.5, Math.floor(me.z) + 0.5)) return null;
  const open = reach(me, shut, floor);
  return open && open.closed * 2 >= open.sides ? open.tiles : null;
}

/** How far behind a wall it still hides the floor, in tiles away from the camera. */
const HIDES = [0.35, 1, 1.75];
/** Whether the wall or door with this middle stands between the camera and the room. toCamera: the way to it along the ground, 1 long. */
export const hides = ({ x, z }: Spot, room: ReadonlySet<string>, toCamera: Spot) =>
  HIDES.some(far => room.has(key(Math.floor(x - toCamera.x * far) + 0.5, Math.floor(z - toCamera.z * far) + 0.5)));
