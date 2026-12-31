// The walls that would hide the room you are in. They show only their very bottom, and the others stay whole. Only your own picture changes.
import * as THREE from 'three';
import type { Land } from '../../rules/land';
import { floorAt, type Spot } from '../../rules/spots';
import type { Roofs } from '../../rules/roofs';
import type { Thing } from '../../rules/things';
import { pathOf } from '../../rules/wall-forms';
import { TALL } from './house';

/** How many tiles a room may have, and how much of its edge must be walls. */
const LARGEST = 260, WALLED = 0.6;
const key = (x: number, z: number) => x * 100_003 + z;
export type Room = ReadonlySet<number>;
export const isIn = (room: Room, { x, z }: Spot) => room.has(key(Math.floor(x), Math.floor(z)));
/** land: the story that it is on (Land.on). The tiles of the room around a spot, or null when that is no room. It goes on until walls and doors, and where the walls have a gap, until its floor and roof end. */
export function roomAt(land: Land, roofs: Roofs, me: Spot): Set<number> | null {
  const built = (x: number, z: number) => floorAt(land, { x: x + 0.5, z: z + 0.5 }) !== undefined || roofs.over(x + 0.5, z + 0.5, land.level) !== undefined;
  const x = Math.floor(me.x), z = Math.floor(me.z), within = built(x, z), room = new Set([key(x, z)]), todo = [[x, z] as const];
  let walls = 0, gaps = 0;
  for (let at = todo.pop(); at; at = todo.pop()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const tx = at[0] + dx, tz = at[1] + dz, k = key(tx, tz);
    if (room.has(k)) continue;
    if (land.edge(at[0], at[1], dx, dz)) { walls++; continue; }
    // A slanting or curved wall ends it inside of a tile, which belongs to it.
    if (land.cutOn(tx, tz)) { walls++; room.add(k); continue; }
    if (within && !built(tx, tz)) { gaps++; continue; }
    if (room.size >= LARGEST) return null;
    room.add(k); todo.push([tx, tz]);
  }
  return walls > 0 && walls / (walls + gaps) >= WALLED ? room : null;
}
/** Those of these walls that hide some of the room. from: the way to the camera, 1 long. */
export function hiding(walls: readonly Thing[], room: Room, from: THREE.Vector3): Set<number> {
  const flat = Math.hypot(from.x, from.z), dx = from.x / flat, dz = from.z / flat, reach = TALL * flat / from.y, found = new Set<number>();
  for (const wall of walls) {
    const path = pathOf(wall, wall.state.form ? 7 : 4).slice(1, -1);
    let hides = 0;
    // A slanting or curved wall is in a tile of the room itself, so it looks beyond that.
    for (const { x, z } of path) for (let far = wall.state.form ? 0.75 : 0.3; far < reach; far += 0.45) if (room.has(key(Math.floor(x - dx * far), Math.floor(z - dz * far)))) { hides++; break; }
    if (hides * 2 >= path.length && hides) found.add(wall.id);
  }
  return found;
}

/** Which walls are low right now, by their number, for whoever draws or picks what is on them. */
class Low {
  ids: ReadonlySet<number> = new Set();
  /** Goes up with every change. */
  version = 0;
  /** Returns whether that changed something. */
  set(ids: ReadonlySet<number>): boolean {
    if (ids.size === this.ids.size && [...ids].every(id => this.ids.has(id))) return false;
    this.ids = ids; this.version++;
    return true;
  }
}
export const low = new Low();
