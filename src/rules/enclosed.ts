// What ground walls close in. A slanting or curved wall parts its tile in two, so this goes over parts of tiles: one for most, two where such a wall goes through.
import type { Spot } from './spots';
import type { Thing } from './things';
import { isAcross, tilesThrough } from './wall-forms';

const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Where to look along the edge between two tiles. A large curve crosses one 0.73 along it. */
const MIDDLE = [0.5], ALONG = [0.1, 0.3, 0.5, 0.65, 0.9];
const name = (x: number, z: number) => `${x},${z}`;

/** The slanting and curved walls among some things, by the tiles they go through. */
export class Cuts {
  private readonly through = new Map<string, Thing>();
  constructor(things: Iterable<Thing>) { for (const t of things) for (const { x, z } of tilesThrough(t)) this.through.set(name(x, z), t); }
  on(tx: number, tz: number) { return this.through.get(name(tx, tz)); }
  /** The part of a tile that a spot is in. The spot may be on its edge, so the tile is asked for too. */
  partOf(tx: number, tz: number, at: Spot) { const cut = this.on(tx, tz); return cut ? `${tx},${tz}${isAcross(cut, at) ? '+' : '-'}` : name(tx, tz); }
  /** All parts of a tile. */
  partsOf(tx: number, tz: number) { return this.on(tx, tz) ? [`${tx},${tz}+`, `${tx},${tz}-`] : [name(tx, tz)]; }
  /** The part that a spot is in. */
  at(at: Spot) { return this.partOf(Math.floor(at.x), Math.floor(at.z), at); }
}

export interface Enclosed { parts: Set<string>; /** The straight walls around them by the middle of their edge, and the others by number. */ walls: Set<string>; /** How many sides they have, and how many of those are walls. */ sides: number; walled: number }
/**
 * Everything that can be reached from a spot without crossing a wall, or null if that is more than `most` parts.
 * wall: whether one stands on the edge with this middle. ground: whether the tile with this middle can be entered at all.
 */
export function enclosed(from: Spot, cuts: Cuts, most: number, wall: (x: number, z: number) => boolean, ground: (x: number, z: number) => boolean): Enclosed | null {
  const parts = new Set([cuts.at(from)]), walls = new Set<string>(), todo = [{ x: Math.floor(from.x), z: Math.floor(from.z), part: cuts.at(from) }];
  let sides = 0, walled = 0;
  for (const { x, z, part } of todo) {
    const cut = cuts.on(x, z);
    if (cut) { walls.add(`#${cut.id}`); sides++; walled++; }
    for (const [dx, dz] of WAYS) {
      const nx = x + dx, nz = z + dz, ex = x + 0.5 + dx / 2, ez = z + 0.5 + dz / 2, shut = wall(ex, ez);
      // Asked only once this part gets there: behind a slanting wall the ground beside its tile belongs to the other side.
      let counted = false, open: boolean | null = null;
      for (const s of cut || cuts.on(nx, nz) ? ALONG : MIDDLE) {
        const at = dx ? { x: ex, z: z + s } : { x: x + s, z: ez };
        if (cut && cuts.partOf(x, z, at) !== part) continue;
        open ??= !shut && ground(nx + 0.5, nz + 0.5);
        if (!open) { if (!counted) { counted = true; sides++; if (shut) { walled++; walls.add(name(ex, ez)); } } continue; }
        const next = cuts.partOf(nx, nz, at);
        if (parts.has(next)) continue;
        if (parts.size >= most) return null;
        parts.add(next); todo.push({ x: nx, z: nz, part: next });
      }
    }
  }
  return { parts, walls, sides, walled };
}
