// The way to the nearest plant, chest or building from everywhere around the base, like water running downhill.
import { PLAYER_RADIUS } from '../config';
import type { Land } from '../land';
import { tileAt } from '../map';
import { OBJECTS } from '../objects';
import { listItems } from '../items';
import { solidRadius, type Thing, type ThingKind } from '../things';
import { contents } from './storage';

const STRAIGHT = 10, DIAGONAL = 14;
/** Breaking through a wall is worth a detour of this much. Longer ways around aren't taken. */
const BREAK = 60;
const hits = (n: number) => () => n;
/**
 * What imps come for. `hits` is how many it takes until there is nothing left to do: a plant loses a stage with each, and
 * a chest one kind of item. At 0 they leave it alone. `after` is how much farther they walk for something better: 10 is a
 * tile, so they pass a wall for a plant up to 8 tiles behind it.
 */
export const STUFF: { readonly [K in ThingKind]?: { hits(thing: Thing): number; after: number } } = {
  gem_plant: { hits: t => Number(t.state.stage) || 0, after: 0 },
  storage_chest: { hits: t => listItems(contents(t)).length, after: 0 },
  wall: { hits: hits(4), after: 80 },
  door: { hits: hits(4), after: 80 },
  floor: { hits: hits(2), after: 80 },
};
/** Things this close to the first wall belong to the base, and ways are found this far around it, in tiles. */
export const BASE = 12, REACHES = 24;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export interface Spot { x: number; z: number }
type Tile = 'open' | 'shut' | Thing;

/** Walls and shut doors stand in the way. */
export const breakable = (thing: Thing) => (thing.kind === 'wall' || thing.kind === 'door') && solidRadius(thing) > 0;
export const hitsLeft = (thing: Thing) => STUFF[thing.kind]?.hits(thing) ?? 0;
export const stuffAround = (land: Land, home: Spot) => [...land.things.values()].filter(t => hitsLeft(t) > 0 && Math.hypot(t.x - home.x, t.z - home.z) <= BASE);

export class Paths {
  private readonly size: number;
  private readonly tiles = new Map<number, Tile>();
  private readonly left = new Map<number, number>();
  /** The thing to go for on a tile, and what it cost to start from there. */
  private readonly aims = new Map<number, { thing: Thing | null; after: number }>();

  /** goals: things to attack, or plain spots to get to. */
  constructor(private readonly land: Land, private readonly home: Spot, private readonly goals: readonly (Thing | Spot)[]) {
    this.size = land.map.size;
    const solid = [...land.things.values()].filter(t => solidRadius(t) > 0 && Math.hypot(t.x - home.x, t.z - home.z) < REACHES * 1.5);
    // Costs are small whole numbers, so tiles wait in a list for each cost.
    const waiting: number[][] = [];
    const reach = (key: number, cost: number) => { if (cost < (this.left.get(key) ?? Infinity)) { this.left.set(key, cost); (waiting[cost] ??= []).push(key); } };
    for (const goal of goals) {
      const thing = 'kind' in goal ? goal : null, after = thing ? STUFF[thing.kind]!.after : 0;
      const key = this.key(goal.x, goal.z), known = this.aims.get(key);
      if (thing && breakable(thing)) this.tiles.set(key, thing); else if (!known) this.tiles.set(key, 'open');
      if (!known || after < known.after) this.aims.set(key, { thing, after });
      reach(key, after);
    }
    for (let cost = 0; cost < waiting.length; cost++) for (const key of waiting[cost] ?? []) {
      if (this.left.get(key) !== cost) continue;
      const x = key % this.size, z = Math.floor(key / this.size), here = this.tiles.get(key);
      for (const [dx, dz] of AROUND) {
        const nx = x + dx, nz = z + dz;
        if (Math.max(Math.abs(nx + 0.5 - home.x), Math.abs(nz + 0.5 - home.z)) > REACHES) continue;
        const next = this.look(nx, nz, solid);
        if (next === 'shut' || (dx && dz && (here !== 'open' || next !== 'open' || this.look(nx, z, solid) !== 'open' || this.look(x, nz, solid) !== 'open'))) continue;
        reach(nz * this.size + nx, cost + (dx && dz ? DIAGONAL : STRAIGHT) + (next === 'open' ? 0 : BREAK));
      }
    }
  }

  private key(x: number, z: number) { return Math.floor(z) * this.size + Math.floor(x); }

  /** What someone meets in the middle of a tile. */
  private look(tx: number, tz: number, things: readonly Thing[]): Tile {
    const { land, size } = this;
    if (tx < 0 || tz < 0 || tx >= size || tz >= size) return 'shut';
    const key = tz * size + tx, known = this.tiles.get(key);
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

  /** Every open tile with a way to something, `from` to `to` tiles away from the nearest thing. */
  spots(from: number, to: number): Spot[] {
    const found: Spot[] = [];
    for (const key of this.left.keys()) {
      if (this.tiles.get(key) !== 'open') continue;
      const x = key % this.size + 0.5, z = Math.floor(key / this.size) + 0.5, far = Math.min(...this.goals.map(t => Math.hypot(x - t.x, z - t.z)));
      if (far >= from && far <= to) found.push({ x, z });
    }
    return found;
  }

  /** Whether this is the tile of a goal. */
  there(at: Spot) { return this.left.get(this.key(at.x, at.z)) === 0; }

  /** What to break on a tile: the wall that stands there, or the thing this way leads to. */
  private aimAt(key: number): Thing | null {
    const tile = this.tiles.get(key), aim = this.aims.get(key);
    return typeof tile === 'object' ? tile : aim && this.left.get(key) === aim.after ? aim.thing : null;
  }

  /** Where to walk next, and what has to be broken there, if anything. */
  next(from: Spot): Spot & { breaks: Thing | null } {
    const tx = Math.floor(from.x), tz = Math.floor(from.z), here = this.key(from.x, from.z), under = this.aimAt(here);
    if (under) return { x: under.x, z: under.z, breaks: under };
    let best = this.left.get(here) ?? Infinity, { x, z } = this.home, breaks: Thing | null = null;
    for (const [dx, dz] of AROUND) {
      const nx = tx + dx, nz = tz + dz, key = nz * this.size + nx, left = this.left.get(key) ?? Infinity, tile = this.tiles.get(key);
      if (left >= best) continue;
      if (dx && dz && (tile !== 'open' || this.tiles.get(tz * this.size + nx) !== 'open' || this.tiles.get(nz * this.size + tx) !== 'open')) continue;
      best = left; breaks = this.aimAt(key);
      ({ x, z } = breaks ?? { x: nx + 0.5, z: nz + 0.5 });
    }
    return { x, z, breaks };
  }
}
