// Where things lie on land that has places of its own (rules/wide-map.ts): just enough beside the start for the first workbench, and out in the world a few here and there instead of everything at once.
import { chance } from '../forest';
import type { ItemId } from '../items';
import type { Land } from '../land';
import { glowcapSpots } from '../hollow';
import { partsOf } from '../hollow-wide';
import { fromMountain } from '../mountain';
import { far } from '../numbers';
import { AMOUNTS, ON_WIDE_MOUNTAIN, placeOf, share, type Place } from './area-mix';
import { truffleSpots } from './crow';
import { branchesUnder, inHollow, open, spread, vineCovers, type Hides, type Spot } from './gathering-spots';
import { tileAt } from '../map';
import { hedgeOf, OUTSIDE, stageAt, toGrove } from './grove';

/** How many lie beside the start, and how far apart, in tiles. What lies elsewhere is in area-mix.ts. */
const FIRST = { branch: { most: 15, apart: 2.6 }, stone: { most: 11, apart: 3.4 } } as const;
/** And how many more just outside the hedge, no farther from the start than this. */
const NEAR = { branch: { most: 14, apart: 6 }, stone: { most: 10, apart: 7 } } as const, NEAR_REACH = 60;
/** Gem seeds in the forest without a name lie no farther from the start than this, or nobody finds their first ones. */
const SEEDS_NEAR = 105;
type Closed = Parameters<typeof open>[1];

/** Whether a spot is out in the open world, clear of the hedge. */
export const isOut = (land: Land, at: Spot) => !land.map.places || (stageAt(land.map, at) === OUTSIDE && toGrove(land.map, at) > 2);

const underOaks = (land: Land) => land.map.scenery.filter(s => s.kind === 'oak').flatMap(branchesUnder);
/** On dry ground beside water, from one distance to another. */
function shore(land: Land, from: number, to: number, salt: number): Spot[] {
  const { wild, size } = land.map, spots: Spot[] = [];
  if (!wild) return spots;
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const spot = { x: x + 0.2 + chance(x, z, salt) * 0.6, z: z + 0.2 + chance(x, z, salt + 1) * 0.6 }, off = wild.shore(spot.x, spot.z);
    if (off > from && off < to && wild.path(spot.x, spot.z) > 1.2 && inHollow(land, spot) === 0) spots.push(spot);
  }
  return spots;
}
/** On open grass anywhere in the forest. */
function grass(land: Land, salt: number): Spot[] {
  const { wild, size } = land.map, spots: Spot[] = [];
  if (!wild) return spots;
  for (let z = 0; z < size; z += 3) for (let x = 0; x < size; x += 3) {
    const spot = { x: x + chance(x, z, salt) * 3, z: z + chance(x, z, salt + 1) * 3 };
    if (wild.woods(spot.x, spot.z) < 0.6 && wild.shore(spot.x, spot.z) > 1.5 && inHollow(land, spot) === 0) spots.push(spot);
  }
  return spots;
}
/** Beside the start, on any open grass. */
function atStart(land: Land, salt: number): Spot[] {
  const spots: Spot[] = [];
  for (const { x, z, reach, stage } of hedgeOf(land.map).clearings) if (stage === 0) for (let dz = -reach; dz < reach; dz++) for (let dx = -reach; dx < reach; dx++) spots.push({ x: x + dx + chance(Math.round(x + dx), Math.round(z + dz), salt), z: z + dz + chance(Math.round(x + dx), Math.round(z + dz), salt + 1) });
  return spots.filter(s => tileAt(land.map, s.x, s.z) === 'grass');
}
/** On open ground in the Hollow, off its paths. */
function purple(land: Land, salt: number): Spot[] {
  const { wild, size } = land.map, spots: Spot[] = [];
  if (!wild?.hollow) return spots;
  for (let z = 0; z < size; z += 2) for (let x = 0; x < size; x += 2) {
    const spot = { x: x + chance(x, z, salt) * 2, z: z + chance(x, z, salt + 1) * 2 };
    if (inHollow(land, spot) === 1 && wild.path(spot.x, spot.z) > 1.2 && wild.shore(spot.x, spot.z) > 1) spots.push(spot);
  }
  return spots;
}
/** Those of one kind that are up on the mountain. */
export const upThere = (land: Land, closed: Closed, thing: string, room = 0.35): Spot[] => (!land.map.mountain ? [] : (ON_WIDE_MOUNTAIN[thing] ?? []).map(([u, v]) => fromMountain(u, v)).filter(({ x, z }) => land.isFree(x, z, room) && !closed.some(g => far(g, { x, z }) < g.radius + room)));
/** Beside the start. Nothing lies in the other parts of the first trail. */
const first = (land: Land, closed: Closed, hides: Hides, spots: Spot[], { most, apart }: { most: number; apart: number }, salt: number) => spread(spots.filter(s => stageAt(land.map, s) === 0 && toGrove(land.map, s) < -1), most, apart, salt, open(land, closed, hides));
/** Out in the world: in each area as many as belong there, and on the mountain. */
const outside = (land: Land, closed: Closed, hides: Hides, thing: keyof typeof AMOUNTS, spots: Spot[], salt: number, widest?: number, clear: (spot: Spot) => boolean = () => true) => {
  const free = open(land, closed, hides);
  return [...share(land, spots.filter(s => isOut(land, s)), AMOUNTS[thing], salt, s => free(s) && clear(s), widest), ...upThere(land, closed, thing)];
};
/** The same, and some close to the start as well, where the forest would have next to none. */
const outsideAndNear = (land: Land, closed: Closed, hides: Hides, thing: keyof typeof NEAR, spots: Spot[], salt: number) => {
  const close = [...spots, ...grass(land, salt + 20)].filter(s => far(s, land.map.spawn) < NEAR_REACH && isOut(land, s) && placeOf(land, s) === 'meadow');
  const near = spread(close, NEAR[thing].most, NEAR[thing].apart, salt + 22, open(land, closed, hides));
  return [...near, ...outside(land, closed, hides, thing, spots, salt).filter(s => near.every(n => far(n, s) > 4))];
};
/** On open grass in some of the areas, for what would otherwise lie under oaks or by the water, which few areas have. */
const grassIn = (land: Land, salt: number, ...places: Place[]) => grass(land, salt).filter(s => places.includes(placeOf(land, s)));

/** Instead of what gathering.ts does elsewhere. */
export const WIDE_LYING: { readonly [I in ItemId]?: (land: Land, closed: Closed, hides: Hides) => Spot[] } = {
  branch: (land, closed, hides) => {
    const oaks = underOaks(land);
    return [...first(land, closed, hides, [...oaks, ...atStart(land, 205)], FIRST.branch, 201), ...outsideAndNear(land, closed, hides, 'branch', [...oaks, ...grassIn(land, 207, 'giants', 'birches', 'flowers')], 202)];
  },
  stone: (land, closed, hides) => {
    const water = shore(land, 0.5, 1.5, 211);
    return [...first(land, closed, hides, [...water, ...atStart(land, 217)], FIRST.stone, 213), ...outsideAndNear(land, closed, hides, 'stone', [...water, ...grassIn(land, 215, 'giants', 'birches', 'flowers', 'region-down')], 214)];
  },
  gem_seed: (land, closed, hides) => outside(land, closed, hides, 'gem_seed', grass(land, 221).filter(s => far(s, land.map.spawn) < SEEDS_NEAR || placeOf(land, s) !== 'meadow'), 223),
  golden_acorn: (land, closed, hides) => outside(land, closed, hides, 'golden_acorn', [...underOaks(land), ...grassIn(land, 233, 'giants')], 231, 45),
  reed: (land, closed, hides) => outside(land, closed, hides, 'reed', shore(land, 0.35, 1.1, 241), 243),
  amber: (land, closed, hides) => outside(land, closed, hides, 'amber', [...underOaks(land), ...grassIn(land, 253, 'giants', 'region-honey')], 251),
  glowcap: (land, closed, hides) => {
    // Beside the mushroom families of the first part of the Hollow, and on open ground everywhere in it.
    const families = partsOf(land.map.wild).flatMap(({ at, families }) => glowcapSpots(at, (x, z) => land.isFree(x, z, 0.35), families)), covered = vineCovers(land);
    return outside(land, closed, hides, 'glowcap', [...families, ...purple(land, 261)], 263, 24, s => !covered(s));
  },
  rose_truffle: (land, closed, hides) => {
    // Beside the mushroom families, some of them close to the stone puzzle, because the crow there wants them.
    const old = truffleSpots(land, hides).filter(s => placeOf(land, s) !== 'caps');
    return [...old, ...outside(land, closed, hides, 'rose_truffle', purple(land, 271).filter(s => placeOf(land, s) === 'caps'), 273)];
  },
  moon_moss: (land, closed, hides) => { const covered = vineCovers(land); return outside(land, closed, hides, 'moon_moss', purple(land, 88), 90, 24, s => !covered(s) && land.isFree(s.x, s.z, 1.2)); },
  edelweiss: (land, closed) => upThere(land, closed, 'edelweiss'), ice_shard: (land, closed) => upThere(land, closed, 'ice_shard'),
};
