// Where the rare trees stand: three of each kind, one kind for each biome, each in a different area so that every one is a trip of its own. They stand free, so that people see them from far off.
import type { Adventure } from '../adventure';
import type { RareWood } from '../chopping';
import { CLIMB_FREE, type ClimbId } from '../climb';
import { chance } from '../forest';
import { fromMountain } from '../mountain';
import { far } from '../numbers';
import { arrivalOn } from '../waterfall';
import { placeOf, type Place } from './area-mix';
import { closedWithGear, hides } from './gathering';
import { inHollow, open, type Spot } from './gathering-spots';
import { isOut } from './gathering-wide';

/** One in each of the first three of these that has room. */
const AREAS: Readonly<Record<'golden' | 'moon', readonly Place[]>> = { golden: ['giants', 'flowers', 'brook', 'birches', 'meadow'], moon: ['caps', 'puffs', 'shelves', 'hollow', 'glow'] };
const PEAKS: readonly ClimbId[] = ['larch', 'firs', 'peaks', 'crystal'];
/** On land with the smaller mountain, in its own tiles. */
const HIGH: readonly (readonly [u: number, v: number])[] = [[47.8, -11.3], [85.5, -5.2], [129.8, 3.7]];
const MANY = 3;
/** So far from other trees, first and at least, from everything else that stands there, and from where people arrive. */
const APART = [6, 5, 4, 3.2], ROOM = 1.6, START = 60;

export function rareTreeSpots(adventure: Adventure): Record<RareWood, Spot[]> {
  const { land } = adventure, { wild, size, mantis, mountain, scenery } = land.map, found: Record<RareWood, Spot[]> = { golden: [], moon: [], ember: [] };
  if (!wild) return found;
  const start = arrivalOn(land.map), closed = closedWithGear(adventure), free = open(land, closed, hides), trees = scenery.filter(s => s.kind === 'oak' || s.kind === 'hollowtree' || s.kind === 'grand');
  const there = new Map<Place, Spot[]>();
  for (let z = 0; z < size; z += 3) for (let x = 0; x < size; x += 3) {
    const spot = { x: x + chance(x, z, 851) * 3, z: z + chance(x, z, 852) * 3 };
    if (wild.shore(spot.x, spot.z) < 2.5 || wild.path(spot.x, spot.z) < 3 || far(spot, start) < START || !isOut(land, spot) || mantis && far(mantis, spot) < mantis.radius + 5) continue;
    const place = placeOf(land, spot), list = there.get(place); if (list) list.push(spot); else there.set(place, [spot]);
  }
  const fits = (s: Spot) => land.isFree(s.x, s.z, ROOM) && closed.every(c => far(c, s) > c.radius + 3) && free(s);
  for (const wood of ['golden', 'moon'] as const) for (const place of AREAS[wood]) {
    if (found[wood].length === MANY) break;
    const here = (there.get(place) ?? []).filter(s => (wood === 'moon' ? inHollow(land, s) > 0.9 : inHollow(land, s) === 0)).sort((a, b) => chance(Math.floor(a.x), Math.floor(a.z), 853) - chance(Math.floor(b.x), Math.floor(b.z), 853));
    for (const apart of APART) { const spot = here.find(s => trees.every(t => Math.abs(t.x - s.x) > apart || Math.abs(t.z - s.z) > apart || far(t, s) > apart) && fits(s)); if (spot) { found[wood].push(spot); break; } }
  }
  const up = (s: Spot) => land.isFree(s.x, s.z, 1.1) && closed.every(c => far(c, s) > c.radius + 1.5);
  if (mountain === 'climb') for (const area of PEAKS) { if (found.ember.length === MANY) break; const spot = CLIMB_FREE.get(area)?.find(up); if (spot) found.ember.push(spot); }
  else if (mountain) found.ember.push(...HIGH.map(([u, v]) => fromMountain(u, v)).filter(up));
  return found;
}
