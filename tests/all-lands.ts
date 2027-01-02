// What the tests of the lands share. Making every land takes over a minute, so lands-1, lands-2 and lands-3 each try a third of them, and run at the same time.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import type { Land } from '../src/rules/land';
import { LANDS, WORLDS, type LandName } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { arrivalOn } from '../src/rules/waterfall';
import { World } from '../src/rules/world';

// If one of these fails, put that land back as it was and add the new one under a new name in lands.ts. A new name gets a line here.
const SUMS: Record<LandName, number> = {
  'valley-1': -993111183, 'divided-14': 421853524, 'camped-20': 607760395, 'divided-16': -131572974, 'camped-32': -2120304787, 'camped-34': -315401440, 'camped-35': 1125154674, 'divided-10': 502518341, 'divided-11': 1712385042, 'divided-12': -1200877696, 'divided-13': -1658370627, 'forest-1': -22391621, 'forest-2': 1886184777, 'forest-3': -797040537, 'forest-4': 1943659495,
  'forest-5': -2101689550, 'forest-6': -1532680866, 'forest-7': 514835898, 'forest-8': -1376090704, 'forest-9': -1542556806,
  'forest-10': -1117914804, 'forest-11': -355717183, 'forest-12': -1741614850, 'forest-13': -818362931, 'forest-14': 124314917,
  // Nobody's save stands on the meadow, the yard, the islands with camps, the room to wake up in or the rising puzzle's ground, so they may change.
  'wake-1': -1470758284, 'meadow-1': -476751840, 'grove-1': -667591559, 'rising-1': 256311296, 'yard-1': -1479434728, 'isles-1': 334277598, 'camped-2': 1344623050, 'camped-3': 468878337, 'camped-4': -2082265185, 'camped-6': -851967785, 'camped-7': -851967785, 'camped-8': 728566144, 'camped-9': 20829400, 'camped-10': 305397339, 'camped-11': -1338224624, 'camped-12': 121768210, 'camped-21': -1944828, 'camped-22': 1817795840, 'country-1': -2043426096, 'camped-23': 1817795840, 'camped-5': -381281595, 'forest-15': 920195921, 'forest-16': 394701066, 'wide-8': -792906838, 'wide-9': 1199401386, 'intro-1': -862137264, 'intro-2': 1179699212, 'wide-10': 266901637, 'intro-3': 1879915819, 'intro-4': -1647132548, 'gear-1': -1965765154, 'gear-2': -946713914, 'wide-1': 1411469803, 'wide-2': -1383838684, 'wide-3': -124317392, 'wide-4': -149533946, 'wide-5': -1527615175, 'wide-6': -1220366636, 'wide-7': 964096777, 'divided-1': 1751099032, 'divided-2': -1645899251, 'divided-3': -457185425, 'divided-5': 30414991, 'divided-6': -1320648945, 'divided-7': -2031304012, 'divided-8': 457495220, 'divided-9': 1944811235,
};
function sumOf({ scenery, tiles, solids = [] }: WorldMap) {
  let sum = 0;
  for (const s of scenery) sum = (Math.imul(sum, 31) + s.id * 7 + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + s.kind.length + Math.round(s.radius * 1000)) | 0;
  for (const s of solids) sum = (Math.imul(sum, 31) + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + Math.round(s.radius * 1000)) | 0;
  for (const t of tiles) sum = (Math.imul(sum, 31) + t.charCodeAt(0)) | 0;
  return sum;
}
/** Every third land, beginning with this one. The three parts together have them all, whatever is added. */
export function tryLands(part: 0 | 1 | 2) {
  const all = Object.keys(LANDS) as LandName[], mine = all.filter((_, i) => i % 3 === part);
  it('has a sum for every land', () => { expect(Object.keys(SUMS).sort()).toEqual([...all].sort()); });
  it('no land ever changes, because saved worlds stand on it', () => {
    expect(Object.fromEntries(mine.map(name => [name, sumOf(LANDS[name]())]))).toEqual(Object.fromEntries(mine.map(name => [name, SUMS[name]])));
  }, 180_000);
  it('every tree, bush and rock has a number of its own, because saves remember felled ones by it', () => {
    for (const name of mine) { const { scenery } = LANDS[name](); expect(new Set(scenery.map(s => s.id)).size, name).toBe(scenery.length); }
  }, 180_000);
}

/** Every half tile that can be walked to from where people arrive. The mountain is past the edge of the map, where x and z are below 0. */
export function reached(land: Land) {
  const seen = new Set<string>(), key = (x: number, z: number) => `${x} ${z}`, from = arrivalOn(land.map);
  const next: [number, number][] = [[Math.round(from.x * 2) / 2, Math.round(from.z * 2) / 2]];
  for (let at = next.pop(); at; at = next.pop()) for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) {
    const x = at[0] + dx, z = at[1] + dz;
    if (seen.has(key(x, z)) || !land.isFree(x, z)) continue;
    seen.add(key(x, z)); next.push([x, z]);
  }
  return (spot: { x: number; z: number }, within: number) => {
    for (let x = Math.ceil((spot.x - within) * 2) / 2; x <= spot.x + within; x += 0.5) for (let z = Math.ceil((spot.z - within) * 2) / 2; z <= spot.z + within; z += 0.5)
      if (Math.hypot(x - spot.x, z - spot.z) <= within && seen.has(key(x, z))) return true;
    return false;
  };
}
export function started(name: 'prototype' | 'gear' | 'wide' | 'intro' | 'divided', now = () => 1e12) {
  const skip = () => {}, world = new World(LANDS[WORLDS[name]]());
  let roll = 7;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, name !== 'prototype');
  return { world, adventure };
}
