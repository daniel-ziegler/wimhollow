// The walls that would hide the room you are in. They show only their very bottom, and the others stay whole. Only your own picture changes.
import * as THREE from 'three';
import type { Land } from '../../rules/land';
import { floorAt, type Spot } from '../../rules/spots';
import type { Roofs } from '../../rules/roofs';
import type { Thing } from '../../rules/things';
import { pathOf } from '../../rules/wall-forms';
import { TALL } from './house';

/** How many tiles a room may have, without a floor and with one, and how much of its edge must be walls. */
const LARGEST = 260, FLOORED = 900, WALLED = 0.6;
/** How far around you a room that isn't closed yet counts, in tiles. */
const SIGHT = 14;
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
    if (room.size >= (within ? FLOORED : LARGEST)) return null;
    room.add(k); todo.push([tx, tz]);
  }
  return walls > 0 && walls / (walls + gaps) >= WALLED ? room : null;
}
/** Whether these walls leave an opening through which the room goes on behind one of them, as from an unfinished room upstairs out onto the floor around it. */
export const leaks = (walls: readonly Thing[], room: Room) => walls.some(wall => {
  const path = pathOf(wall, 4), a = path[1]!, b = path[3]!, { x, z } = path[2]!, long = Math.hypot(b.x - a.x, b.z - a.z), far = wall.state.form ? 0.8 : 0.5, dx = (b.z - a.z) / long * far, dz = (a.x - b.x) / long * far;
  return isIn(room, { x: x + dx, z: z + dz }) && isIn(room, { x: x - dx, z: z - dz });
});
/** For a room that isn't closed yet: the floor around you that no wall parts from you. Empty where you stand on none. */
export function seenFrom(land: Land, walls: readonly Thing[], me: Spot): Set<number> {
  const found = new Set<number>(), floored = (x: number, z: number) => floorAt(land, { x, z }) !== undefined || land.cutOn(Math.floor(x), Math.floor(z)) !== undefined;
  if (!floored(me.x, me.z)) return found;
  const paths = walls.filter(w => Math.abs(w.x - me.x) < SIGHT + 2 && Math.abs(w.z - me.z) < SIGHT + 2).map(w => pathOf(w, w.state.form ? 4 : 1)), mx = Math.floor(me.x), mz = Math.floor(me.z);
  for (let tz = mz - SIGHT; tz <= mz + SIGHT; tz++) for (let tx = mx - SIGHT; tx <= mx + SIGHT; tx++) {
    const x = tx + 0.5, z = tz + 0.5, dx = x - me.x, dz = z - me.z;
    if (!floored(x, z)) continue;
    const parted = paths.some(path => path.some((b, i) => {
      const a = path[i - 1];
      if (!a) return false;
      const ex = b.x - a.x, ez = b.z - a.z, turn = dx * ez - dz * ex;
      if (Math.abs(turn) < 1e-6) return false;
      // A slanting wall goes through the middle of its tile, which still belongs to you.
      const far = ((a.x - me.x) * ez - (a.z - me.z) * ex) / turn, along = ((a.x - me.x) * dz - (a.z - me.z) * dx) / turn;
      return far > 0 && far < 0.98 && along >= 0 && along <= 1;
    }));
    if (!parted) found.add(key(tx, tz));
  }
  return found;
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
