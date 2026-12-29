// Safe homes: ground with walls or gates all around it and a light inside. At night no wild enemy goes in there, and none goes after whoever is in it.
// Water and steep banks close a side too, because nothing walks there.
import type { Adventure } from './adventure';
import { Cuts, enclosed } from './enclosed';
import type { Land } from './land';
import { tileAt } from './map';
import { LAMPLIGHT_REACH } from './spirit-lamp';
import type { Spot } from './spots';
import { thingInfo, type Thing, type ThingKind } from './things';
import { formOf } from './wall-forms';

/** What lights a home, and how far it shines, in tiles. The picture draws it as wide (view/things.ts). Something that only glows a little, such as a workbench at night, isn't enough. */
export const SHINES: { readonly [K in ThingKind]?: number } = { lantern: 5.4, spirit_lamp: LAMPLIGHT_REACH, cooking_fire: 4.2 };
/** The largest home, in tiles, and the fewest pieces of wall around one. */
const MOST = 1200, LEAST = 4;
/** How often to look whether anything was built or taken away, in milliseconds. */
const LOOKS = 500;
const key = (x: number, z: number) => `${x},${z}`;
/** The tiles of safe homes. Where a slanting or curved wall parts a tile, each part has a name of its own, which `cuts` knows. */
export type Homes = ReadonlySet<string> & { cuts?: Cuts };

/** The tiles that can be reached from a light without crossing a wall or gate, or null if that goes on too far. A gate counts whether it is open or not: nobody should lose their home because a friend left it open. */
function around(land: Land, walls: ReadonlySet<string>, cuts: Cuts, light: Spot): Set<string> | null {
  const found = enclosed(light, cuts, MOST, (x, z) => walls.has(key(x, z)), (x, z) => {
    const tile = tileAt(land.map, x, z);
    return tile !== 'water' && (tile !== undefined || land.beyond(x, z)) && !land.steep(x, z);
  });
  return found && found.walls.size >= LEAST ? found.parts : null;
}

/** The tiles of every safe home among these things. */
export function homesIn(land: Land, things: Iterable<Thing>): Homes {
  const walls = new Set<string>(), bent: Thing[] = [], lights: Thing[] = [], safe = new Set<string>();
  for (const t of things) if (thingInfo(t.kind).grid === 'edge') { if (formOf(t.state)) bent.push(t); else walls.add(key(t.x, t.z)); } else if (SHINES[t.kind]) lights.push(t);
  const cuts = new Cuts(bent);
  if (walls.size + bent.length >= LEAST) for (const light of lights) if (!safe.has(cuts.at(light))) for (const part of around(land, walls, cuts, light) ?? []) safe.add(part);
  return Object.assign(safe, { cuts });
}

const known = new WeakMap<Adventure, { looked: number; built: string; safe: Homes }>();
/** The same for a running world, worked out again only when walls or lights changed. */
export function homesOf(adventure: Adventure): Homes {
  const { now, land } = adventure, last = known.get(adventure);
  if (last && Math.abs(now - last.looked) < LOOKS) return last.safe;
  let built = '';
  for (const t of adventure.things.values()) if (thingInfo(t.kind).grid === 'edge' || SHINES[t.kind]) built += `${t.id} `;
  const safe = last?.built === built ? last.safe : homesIn(land, adventure.things.values());
  known.set(adventure, { looked: now, built, safe });
  return safe;
}
const shone = new WeakMap<Homes, Homes>();
/** Safe homes together with every tile that a light shines on. */
export function litOf(adventure: Adventure): Homes {
  const homes = homesOf(adventure), last = shone.get(homes);
  if (last) return last;
  const { cuts = new Cuts([]) } = homes, lit = Object.assign(new Set(homes), { cuts });
  for (const { kind, x, z } of adventure.things.values()) {
    const wide = SHINES[kind];
    if (wide) for (let tz = Math.floor(z - wide); tz <= z + wide; tz++) for (let tx = Math.floor(x - wide); tx <= x + wide; tx++) if (Math.hypot(tx + 0.5 - x, tz + 0.5 - z) <= wide) for (const part of cuts.partsOf(tx, tz)) lit.add(part);
  }
  shone.set(homes, lit);
  return lit;
}
/** Whether a spot is inside a safe home. */
export const isHome = (homes: Homes, at: Spot) => homes.size > 0 && homes.has(homes.cuts?.at(at) ?? key(Math.floor(at.x), Math.floor(at.z)));
