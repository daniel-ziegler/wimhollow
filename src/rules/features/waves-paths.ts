// The way to the nearest plant, chest or building from everywhere around the base, like water running downhill.
import { PLAYER_RADIUS } from '../config';
import { cropOf } from '../crops';
import { hangsOn } from '../planters';
import type { Land } from '../land';
import { tileAt } from '../map';
import { OBJECTS } from '../objects';
import { listItems } from '../items';
import { edgeAt, type Spot } from '../spots';
import { nearestOn, solidRadius, thingInfo, type Thing, type ThingKind } from '../things';
import { formOf, tilesThrough } from '../wall-forms';
import { gardenAt, gardensIn, type GardenSpot } from './imps';
import { contents } from './storage';

const STRAIGHT = 10, DIAGONAL = 14;
/** Breaking through a wall is worth a detour of this much. Longer ways around aren't taken. */
const BREAK = 60;
/** Every tile beside a fence puzzle costs this much more, so imps go round people who think there. */
const PEACE = 40;
const hits = (n: number) => () => n;
/**
 * What imps come for. `hits` is how many it takes until there is nothing left to do: a plant loses a stage with each, and
 * a chest one kind of item. At 0 they leave it alone. `after` is how much farther they walk for something better: 10 is a
 * tile, so they pass a plant for a full chest up to 4 tiles behind it. `worth` is what one hit counts in the bar of the
 * base, 1 if it isn't there: walls take many hits, and without it the bar would hardly show a robbed chest.
 */
export const STUFF: { readonly [K in ThingKind]?: { hits(thing: Thing): number; after: number; worth?: number } } = {
  gem_plant: { hits: t => Number(t.state.stage) || 0, after: 40 },
  // The plant in it, and never the planter itself.
  planter: { hits: t => (cropOf(t) && !hangsOn(t, 'scarecrow') ? Number(t.state.stage) || 0 : 0), after: 40 },
  storage_chest: { hits: t => listItems(contents(t)).length, after: 0 },
  workbench: { hits: hits(18), after: 40 },
  // Enough to hold the first wave off a walled-in chest for about 45 seconds, so that people can get there. A door is as strong, or it would be the way in.
  wall: { hits: hits(20), after: 80, worth: 0.2 },
  door: { hits: hits(20), after: 80, worth: 0.2 },
  stone_wall: { hits: hits(40), after: 80, worth: 0.1 },
  stone_gate: { hits: hits(20), after: 80, worth: 0.2 },
  floor: { hits: hits(2), after: 80 },
};
/** Things this close to its middle belong to the base, and ways are found this far around it, in tiles. */
export const BASE = 12, REACHES = 24;
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
export type { Spot };

export const hitsLeft = (thing: Thing) => STUFF[thing.kind]?.hits(thing) ?? 0;
/** How much of a thing still stands, for the bar of the base, after this many hits. */
export const standing = (thing: Thing, damage: number) => (hitsLeft(thing) - damage) * (STUFF[thing.kind]?.worth ?? 1);
export const stuffAround = (land: Land, home: Spot) => [...land.things.values()].filter(t => hitsLeft(t) > 0 && Math.hypot(t.x - home.x, t.z - home.z) <= BASE);
/** Walls and doors stand on the line between two tiles. */
const onEdge = (thing: Thing) => thingInfo(thing.kind).grid === 'edge';

/** Whether someone can walk straight from one spot to the other. */
export function straight(land: Land, from: Spot, to: Spot): boolean {
  const far = Math.hypot(to.x - from.x, to.z - from.z), parts = Math.ceil(far / 0.2);
  for (let i = 1; i < parts; i++) if (!land.isFree(from.x + ((to.x - from.x) * i) / parts, from.z + ((to.z - from.z) * i) / parts, PLAYER_RADIUS * 0.9)) return false;
  return true;
}

export class Paths {
  private readonly size: number;
  /** Whether someone fits in the middle of a tile. */
  private readonly open = new Map<number, boolean>();
  private readonly left = new Map<number, number>();
  /** The thing to go for from a tile, and what it cost to start from there. */
  private readonly aims = new Map<number, { thing: Thing | null; after: number }>();
  private readonly solid: readonly Thing[];
  private readonly gardens: readonly GardenSpot[];

  /** goals: things to attack, or plain spots to get to. */
  constructor(private readonly land: Land, private readonly home: Spot, private readonly goals: readonly (Thing | Spot)[]) {
    this.size = land.map.size;
    this.solid = [...land.things.values()].filter(t => solidRadius(t) > 0 && !onEdge(t) && Math.hypot(t.x - home.x, t.z - home.z) < REACHES * 1.5);
    this.gardens = gardensIn(land.things.values());
    // Costs are small whole numbers, so tiles wait in a list for each cost.
    const waiting: number[][] = [];
    const reach = (key: number, cost: number) => { if (cost < (this.left.get(key) ?? Infinity)) { this.left.set(key, cost); (waiting[cost] ??= []).push(key); } };
    const start = (key: number, thing: Thing | null) => {
      const after = thing ? STUFF[thing.kind]!.after : 0, known = this.aims.get(key);
      if (!known || after < known.after) this.aims.set(key, { thing, after });
      reach(key, after);
    };
    for (const goal of goals) {
      const thing = 'kind' in goal ? goal : null;
      if (thing && onEdge(thing)) {
        // It can be broken from both sides. Nobody walks through the tile of a slanting or curved one, so from beside it there.
        if (formOf(thing.state)) { for (const { x, z } of tilesThrough(thing)) for (const [dx, dz] of AROUND.slice(0, 4)) if (this.fits(x + dx!, z + dz!)) start((z + dz!) * this.size + x + dx!, thing); continue; }
        const [dx, dz] = edgeAt(thing.x, thing.z).turn ? [0.5, 0] : [0, 0.5];
        for (const side of [-1, 1]) { const x = Math.floor(thing.x + dx * side), z = Math.floor(thing.z + dz * side); if (this.fits(x, z)) start(z * this.size + x, thing); }
      } else { const key = this.key(goal.x, goal.z); this.open.set(key, true); start(key, thing); }
    }
    for (let cost = 0; cost < waiting.length; cost++) for (const key of waiting[cost] ?? []) {
      if (this.left.get(key) !== cost) continue;
      const x = key % this.size, z = Math.floor(key / this.size);
      for (const [dx, dz] of AROUND) {
        const nx = x + dx, nz = z + dz;
        if (Math.max(Math.abs(nx + 0.5 - home.x), Math.abs(nz + 0.5 - home.z)) > REACHES || !this.fits(nx, nz) || (dx && dz && !this.slant(x, z, dx, dz))) continue;
        reach(nz * this.size + nx, cost + (dx && dz ? DIAGONAL : STRAIGHT) + (!(dx && dz) && this.blocks(x, z, dx, dz) ? BREAK : 0) + (this.garden(nx, nz) ? PEACE : 0));
      }
    }
  }

  private key(x: number, z: number) { return Math.floor(z) * this.size + Math.floor(x); }

  private fits(tx: number, tz: number): boolean {
    const { land, size } = this;
    if (tx < 0 || tz < 0 || tx >= size || tz >= size) return false;
    const key = tz * size + tx, known = this.open.get(key);
    if (known !== undefined) return known;
    const x = tx + 0.5, z = tz + 0.5, close = (s: Spot, radius: number) => Math.hypot(s.x - x, s.z - z) < radius + PLAYER_RADIUS;
    const ground = tileAt(land.map, x, z), object = land.objectAt(tx, tz);
    let fits = !land.cutOn(tx, tz) && ground !== undefined && ground !== 'water' && this.garden(tx, tz) !== 'in' && !(object && OBJECTS[object.kind].radius > 0) && !this.solid.some(t => close(t, solidRadius(t)));
    for (let nz = tz - 1; fits && nz <= tz + 1; nz++) for (let nx = tx - 1; nx <= tx + 1; nx++)
      if (land.standing(nx, nz).some(s => close(s, s.radius))) fits = false;
    this.open.set(key, fits);
    return fits;
  }
  private garden(tx: number, tz: number) { return gardenAt(this.gardens, { x: tx + 0.5, z: tz + 0.5 }); }
  /** The wall or shut door between a tile and the next. */
  private blocks(tx: number, tz: number, dx: number, dz: number): Thing | null {
    const edge = this.land.edge(tx, tz, dx, dz);
    return edge && solidRadius(edge) > 0 ? edge : null;
  }
  /** Whether nothing stands around the corner between two tiles, so that nobody gets caught on it. */
  private slant(tx: number, tz: number, dx: number, dz: number) {
    return this.fits(tx + dx, tz) && this.fits(tx, tz + dz)
      && !this.blocks(tx, tz, dx, 0) && !this.blocks(tx, tz, 0, dz) && !this.blocks(tx + dx, tz, 0, dz) && !this.blocks(tx, tz + dz, dx, 0);
  }

  /** Every open tile with a way to something, `from` to `to` tiles away from the nearest thing, and never beside a fence puzzle. */
  spots(from: number, to: number): Spot[] {
    const found: Spot[] = [];
    for (const key of this.left.keys()) {
      const x = key % this.size + 0.5, z = Math.floor(key / this.size) + 0.5, far = Math.min(...this.goals.map(t => Math.hypot(x - t.x, z - t.z)));
      if (far >= from && far <= to && !gardenAt(this.gardens, { x, z })) found.push({ x, z });
    }
    return found;
  }

  /** Whether there is a way from here. */
  leads(from: Spot) { return this.left.has(this.key(from.x, from.z)); }
  /** Whether this is the tile of a goal. */
  there(at: Spot) { return this.left.get(this.key(at.x, at.z)) === 0; }

  /** The thing that this tile leads to, if it is the end of the way. */
  private aimAt(key: number): Thing | null {
    const aim = this.aims.get(key);
    return aim && this.left.get(key) === aim.after ? aim.thing : null;
  }

  /** Where to walk next, and what has to be broken there, if anything. */
  next(from: Spot): Spot & { breaks: Thing | null } {
    const tx = Math.floor(from.x), tz = Math.floor(from.z), here = this.key(from.x, from.z), under = this.aimAt(here);
    if (under) return { ...nearestOn(under, from), breaks: under };
    let best = this.left.get(here) ?? Infinity, { x, z } = this.home, breaks: Thing | null = null;
    for (const [dx, dz] of AROUND) {
      const nx = tx + dx, nz = tz + dz, key = nz * this.size + nx, way = this.left.get(key) ?? Infinity, wall = dx && dz ? null : this.blocks(tx, tz, dx, dz);
      const left = way + (wall ? BREAK : 0);
      if (left >= best || (dx && dz && !this.slant(tx, tz, dx, dz))) continue;
      best = left; breaks = wall ?? this.aimAt(key);
      ({ x, z } = breaks ? nearestOn(breaks, from) : { x: nx + 0.5, z: nz + 0.5 });
    }
    return { x, z, breaks };
  }
}
