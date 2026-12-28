// Safe homes: ground with walls or gates all around it and a light inside. At night no wild enemy goes in there, and none goes after whoever is in it.
// Water and steep banks close a side too, because nothing walks there.
import type { Adventure } from './adventure';
import type { Land } from './land';
import { tileAt } from './map';
import type { Spot } from './spots';
import { thingInfo, type Thing, type ThingKind } from './things';

/** What lights a home, and how far it shines, in tiles. The picture draws it as wide (view/things.ts). Something that only glows a little, such as a workbench at night, isn't enough. */
export const SHINES: { readonly [K in ThingKind]?: number } = { lantern: 5.4, cooking_fire: 4.2 };
/** The largest home, in tiles, and the fewest pieces of wall around one. */
const MOST = 1200, LEAST = 4;
/** How often to look whether anything was built or taken away, in milliseconds. */
const LOOKS = 500;
const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const key = (x: number, z: number) => `${x},${z}`;
/** The name of the tile that a spot is on. */
const tileOf = ({ x, z }: Spot) => key(Math.floor(x), Math.floor(z));

/** The tiles that can be reached from a light without crossing a wall or gate, or null if that goes on too far. A gate counts whether it is open or not: nobody should lose their home because a friend left it open. */
function around(land: Land, walls: ReadonlySet<string>, light: Spot): Set<string> | null {
  const from = { x: Math.floor(light.x), z: Math.floor(light.z) }, tiles = new Set([tileOf(from)]), todo = [from], closed = new Set<string>();
  for (const { x, z } of todo) for (const [dx, dz] of WAYS) {
    const wall = key(x + 0.5 + dx / 2, z + 0.5 + dz / 2), next = { x: x + dx, z: z + dz }, name = key(next.x, next.z);
    if (walls.has(wall)) { closed.add(wall); continue; }
    if (tiles.has(name)) continue;
    const tile = tileAt(land.map, next.x + 0.5, next.z + 0.5);
    if (tile === 'water' || (tile === undefined && !land.beyond(next.x + 0.5, next.z + 0.5)) || land.steep(next.x + 0.5, next.z + 0.5)) continue;
    if (tiles.size >= MOST) return null;
    tiles.add(name); todo.push(next);
  }
  return closed.size >= LEAST ? tiles : null;
}

/** The tiles of every safe home among these things. */
export function homesIn(land: Land, things: Iterable<Thing>): ReadonlySet<string> {
  const walls = new Set<string>(), lights: Thing[] = [], safe = new Set<string>();
  for (const t of things) if (thingInfo(t.kind).grid === 'edge') walls.add(key(t.x, t.z)); else if (SHINES[t.kind]) lights.push(t);
  if (walls.size >= LEAST) for (const light of lights) if (!safe.has(tileOf(light))) for (const tile of around(land, walls, light) ?? []) safe.add(tile);
  return safe;
}

const known = new WeakMap<Adventure, { looked: number; built: string; safe: ReadonlySet<string> }>();
/** The same for a running world, worked out again only when walls or lights changed. */
export function homesOf(adventure: Adventure): ReadonlySet<string> {
  const { now, land } = adventure, last = known.get(adventure);
  if (last && Math.abs(now - last.looked) < LOOKS) return last.safe;
  let built = '';
  for (const t of adventure.things.values()) if (thingInfo(t.kind).grid === 'edge' || SHINES[t.kind]) built += `${t.id} `;
  const safe = last?.built === built ? last.safe : homesIn(land, adventure.things.values());
  known.set(adventure, { looked: now, built, safe });
  return safe;
}
const shone = new WeakMap<ReadonlySet<string>, ReadonlySet<string>>();
/** Safe homes together with every tile that a light shines on. */
export function litOf(adventure: Adventure): ReadonlySet<string> {
  const homes = homesOf(adventure), last = shone.get(homes);
  if (last) return last;
  const lit = new Set(homes);
  for (const { kind, x, z } of adventure.things.values()) {
    const wide = SHINES[kind];
    if (wide) for (let tz = Math.floor(z - wide); tz <= z + wide; tz++) for (let tx = Math.floor(x - wide); tx <= x + wide; tx++) if (Math.hypot(tx + 0.5 - x, tz + 0.5 - z) <= wide) lit.add(key(tx, tz));
  }
  shone.set(homes, lit);
  return lit;
}
/** Whether a spot is inside a safe home. */
export const isHome = (homes: ReadonlySet<string>, at: Spot) => homes.size > 0 && homes.has(tileOf(at));
