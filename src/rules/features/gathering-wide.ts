// Where things lie on land that has places of its own (rules/wide-map.ts): just enough beside the start for the first workbench, and out in the world a few here and there instead of everything at once.
import { chance } from '../forest';
import type { ItemId } from '../items';
import type { Land } from '../land';
import { glowcapSpots } from '../hollow';
import { partsOf } from '../hollow-wide';
import { climbSpots } from '../climb';
import { fromMountain } from '../mountain';
import { far } from '../numbers';
import { AMOUNTS, ON_WIDE_MOUNTAIN, placeOf, share, type Place } from './area-mix';
import { truffleSpots } from './crow';
import { branchesUnder, inHollow, open, spread, vineCovers, type Hides, type Spot } from './gathering-spots';
import { tileAt } from '../map';
import { arrivalOn } from '../waterfall';
import { hedgeOf, OUTSIDE, stageAt, toGrove } from './grove';

/** How many lie beside the start, and how far apart, in tiles. Enough for a few people at once, because things take eight minutes to come back. What lies elsewhere is in area-mix.ts. */
const FIRST = { branch: { most: 18, apart: 2.6 }, stone: { most: 17, apart: 2.6 } } as const;
/** And how many more just outside the hedge, no farther from the start than this. */
const NEAR = { branch: { most: 20, apart: 5 }, stone: { most: 20, apart: 5 } } as const, NEAR_REACH = 60;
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
/** How many reeds grow around a pond, by how many tiles of water it has and a throw of the dice from 0 to 1, which stays the same for each pond. Never more than two, as Tobias wants it. Smaller than SMALLEST is a puddle. */
const reedsAround = (tiles: number, dice: number) => (tiles < 15 ? (dice < 0.5 ? 0 : 1) : tiles < 60 ? (dice < 0.2 ? 0 : dice < 0.8 ? 1 : 2) : dice < 0.5 ? 1 : 2), SMALLEST = 6;
/** And how many stones to pick up by hand: a couple at every pond, as Tobias wants it. */
const stonesAround = (tiles: number) => (tiles < 25 ? 2 : 3);
/** Every pond, as the tiles of its water by their place in the map's list. The sea isn't one, nor is the brook, which runs into it. */
export function pondsOn({ map: { tiles, size } }: Land): number[][] {
  const seen = new Set<number>(), ponds: number[][] = [];
  tiles.forEach((tile, first) => {
    if (tile !== 'water' || seen.has(first)) return;
    const pond = [first];
    let sea = false;
    seen.add(first);
    for (const at of pond) {
      const x = at % size, z = Math.floor(at / size);
      if (x === 0 || z === 0 || x === size - 1 || z === size - 1) { sea = true; continue; }
      for (const next of [at - 1, at + 1, at - size, at + size]) if (tiles[next] === 'water' && !seen.has(next)) { seen.add(next); pond.push(next); }
    }
    if (!sea && pond.length >= SMALLEST) ponds.push(pond);
  });
  return ponds;
}
/** Nothing grows where canoes slide onto the sand. */
const offTheLanding = ({ map }: Land) => { const landing = map.wild?.river?.ride?.landing ?? []; return (s: Spot) => landing.every(([x, z]) => far(s, { x, z }) > 4); };
/** What is there already, and as much more as each pond lacks, as far from each other as its shore allows. In the Hollow too. from: how far from the water at least. */
function atPonds(land: Land, closed: Closed, hides: Hides, there: readonly Spot[], number: (tiles: number, dice: number) => number, from: number, salt: number, clear: (spot: Spot) => boolean = () => true): Spot[] {
  const { wild, size } = land.map, covered = vineCovers(land), free = open(land, closed, () => false);
  if (!wild) return [...there];
  // Nothing asks to be taken right where people arrive.
  const around = [-2, -1, 0, 1, 2], arrival = arrivalOn(land.map);
  // Where trees stand close around a pond, a step further from the water, and at last under a treetop, which opens for whoever walks there.
  const ways = [{ reach: from + 0.75, hidden: false }, { reach: from + 1.45, hidden: false }, { reach: from + 1.45, hidden: true }];
  const ponds = pondsOn(land).sort((a, b) => a.length - b.length).map(pond => ({ pond, beside: new Set(pond.flatMap(at => around.flatMap(dz => around.map(dx => at + dz * size + dx)))) }));
  const tile = (s: Spot) => Math.floor(s.z) * size + Math.floor(s.x), all = new Set(there.filter(s => !ponds.some(({ beside }) => beside.has(tile(s)))));
  // The small ones first. One between two ponds counts for both, and none is added beside a pond that has its number.
  const done = new Set<number>();
  for (const { pond, beside } of ponds) {
    const [first] = pond, by = { x: first! % size, z: Math.floor(first! / size) }, most = number(pond.length, chance(by.x, by.z, 317));
    const own = [...all].filter(s => beside.has(tile(s)));
    // Nine tries on each tile, because the shore of a small pond has few good places.
    const spots = [...beside].flatMap(at => Array.from({ length: 9 }, (_, i) => { const x = at % size, z = Math.floor(at / size); return { x: x + (i % 3 + chance(x, z, salt + i)) / 3, z: z + (Math.floor(i / 3) + chance(x, z, salt + 10 + i)) / 3 }; }))
      .filter(s => wild.shore(s.x, s.z) > from && wild.path(s.x, s.z) > 1.2 && far(s, arrival) > 5 && !done.has(tile(s)) && clear(s));
    // Only what stands close by can hide a spot here, and each spot is looked at once, because looking takes long.
    const wide = Math.max(...pond.map(at => Math.hypot(at % size - by.x, Math.floor(at / size) - by.z))) + 16;
    const trees = land.map.scenery.filter(s => far(s, by) < wide), sight = new Map<Spot, boolean>();
    const inSight = (s: Spot) => { let is = sight.get(s); if (is === undefined) sight.set(s, is = !covered(s) && !trees.some(t => far(t, s) < 12 && hides(t, s.x, s.z))); return is; };
    for (const { reach, hidden } of ways) {
      if (own.length >= most) break;
      const near = spots.filter(s => wild.shore(s.x, s.z) < reach);
      for (let apart = 12; apart > 1.4 && own.length < most; apart *= 0.8) own.push(...spread(near, most - own.length, apart, salt + 8, s => own.every(r => far(r, s) >= apart) && (hidden || inSight(s)) && free(s)));
    }
    for (const one of own) all.add(one);
    for (const at of beside) done.add(at);
  }
  return [...all];
}
/** Where stones are missing at the ponds, next to those that lie there already. */
export function stonesForPonds(land: Land, closed: Closed, hides: Hides, there: readonly Spot[]): Spot[] {
  const had = new Set(there), landing = offTheLanding(land), { tiles, size } = land.map, near = [-2, -1, 0, 1, 2];
  const atBridge = ({ x, z }: Spot) => near.some(dz => near.some(dx => tiles[(Math.floor(z) + dz) * size + Math.floor(x) + dx] === 'bridge'));
  return atPonds(land, closed, hides, there, stonesAround, 0.5, 331, s => landing(s) && !atBridge(s)).filter(s => !had.has(s));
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
export const upThere = (land: Land, closed: Closed, thing: string, room = 0.35): Spot[] => (!land.map.mountain ? [] : land.map.mountain === 'climb' ? climbSpots(thing) : (ON_WIDE_MOUNTAIN[thing] ?? []).map(([u, v]) => fromMountain(u, v))).filter(({ x, z }) => land.isFree(x, z, room) && !closed.some(g => far(g, { x, z }) < g.radius + room));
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
  reed: (land, closed, hides) => atPonds(land, closed, hides, outside(land, closed, hides, 'reed', shore(land, 0.35, 1.1, 241), 243), reedsAround, 0.35, 281).filter(offTheLanding(land)),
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
