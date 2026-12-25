// The way to the lantern from everywhere around it, like water running downhill.
import { PLAYER_RADIUS } from '../config';
import type { Land } from '../land';
import { tileAt } from '../map';
import { OBJECTS } from '../objects';
import { solidRadius, type Thing } from '../things';

/** How far around the lantern it looks, in tiles. */
export const REACHES = 14;
const STRAIGHT = 10, DIAGONAL = 14;
/** Breaking through a wall is worth a detour of this much. Longer ways around aren't taken. */
const BREAK = 60;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

interface Spot { x: number; z: number }
type Tile = 'open' | 'shut' | Thing;

/** Walls and shut doors are what attackers can break. */
export const breakable = (thing: Thing) => (thing.kind === 'wall' || thing.kind === 'door') && solidRadius(thing) > 0;

export class Paths {
  private readonly size: number;
  private readonly tiles = new Map<number, Tile>();
  private readonly left = new Map<number, number>();

  constructor(private readonly land: Land, private readonly lantern: Thing) {
    this.size = land.map.size;
    const things = [...land.things.values()].filter(t => t !== lantern && solidRadius(t) > 0 && Math.hypot(t.x - lantern.x, t.z - lantern.z) < REACHES * 1.5);
    const start = this.key(lantern.x, lantern.z), open = new Set([start]);
    this.tiles.set(start, 'open');
    this.left.set(start, 0);
    while (open.size) {
      let key = -1, best = Infinity;
      for (const k of open) if (this.left.get(k)! < best) { best = this.left.get(k)!; key = k; }
      open.delete(key);
      const x = key % this.size, z = Math.floor(key / this.size);
      for (const [dx, dz] of AROUND) {
        const nx = x + dx, nz = z + dz;
        if (Math.max(Math.abs(nx + 0.5 - lantern.x), Math.abs(nz + 0.5 - lantern.z)) > REACHES) continue;
        const next = this.look(nx, nz, things);
        if (next === 'shut' || (dx && dz && (this.look(x + dx, z, things) !== 'open' || this.look(x, z + dz, things) !== 'open' || next !== 'open'))) continue;
        const cost = best + (dx && dz ? DIAGONAL : STRAIGHT) + (next === 'open' ? 0 : BREAK), to = nz * this.size + nx;
        if (cost < (this.left.get(to) ?? Infinity)) { this.left.set(to, cost); open.add(to); }
      }
    }
  }

  private key(x: number, z: number) { return Math.floor(z) * this.size + Math.floor(x); }

  /** What someone meets in the middle of a tile. */
  private look(tx: number, tz: number, things: readonly Thing[]): Tile {
    const { land, size } = this, key = tz * size + tx, known = this.tiles.get(key);
    if (known) return known;
    const x = tx + 0.5, z = tz + 0.5, close = (s: Spot, radius: number) => Math.hypot(s.x - x, s.z - z) < radius + PLAYER_RADIUS;
    let tile: Tile = 'open';
    const ground = tileAt(land.map, x, z), object = land.objectAt(tx, tz);
    if (ground === undefined || ground === 'water' || (object && OBJECTS[object.kind].radius > 0)) tile = 'shut';
    for (let nz = tz - 1; tile === 'open' && nz <= tz + 1; nz++) for (let nx = tx - 1; nx <= tx + 1; nx++)
      if (land.standing(nx, nz).some(s => close(s, s.radius))) tile = 'shut';
    if (tile === 'open') for (const thing of things) if (close(thing, solidRadius(thing))) { if (!breakable(thing)) { tile = 'shut'; break; } tile = thing; }
    this.tiles.set(key, tile);
    return tile;
  }

  /** Every open tile with a way to the lantern, `from` to `to` tiles away from it. */
  spots(from: number, to: number): Spot[] {
    const found: Spot[] = [];
    for (const key of this.left.keys()) {
      const x = key % this.size + 0.5, z = Math.floor(key / this.size) + 0.5, far = Math.hypot(x - this.lantern.x, z - this.lantern.z);
      if (far >= from && far <= to && this.tiles.get(key) === 'open') found.push({ x, z });
    }
    return found;
  }

  /** Where to walk next, and what has to be broken first, if anything. */
  next(from: Spot): { x: number; z: number; breaks: Thing | null } {
    const tx = Math.floor(from.x), tz = Math.floor(from.z);
    let best = this.left.get(tz * this.size + tx) ?? Infinity, x = this.lantern.x, z = this.lantern.z, breaks: Thing | null = null;
    if (best <= DIAGONAL) return { x, z, breaks };
    for (const [dx, dz] of AROUND) {
      const nx = tx + dx, nz = tz + dz, key = nz * this.size + nx, left = this.left.get(key) ?? Infinity, tile = this.tiles.get(key);
      if (left >= best) continue;
      if (dx && dz && (tile !== 'open' || this.tiles.get(tz * this.size + nx) !== 'open' || this.tiles.get(nz * this.size + tx) !== 'open')) continue;
      best = left; x = nx + 0.5; z = nz + 0.5;
      breaks = typeof tile === 'object' ? tile : null;
    }
    return { x, z, breaks };
  }
}
