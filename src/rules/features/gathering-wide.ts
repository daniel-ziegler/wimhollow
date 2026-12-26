// Where things lie on land that has places of its own (rules/wide-map.ts): just enough beside the start for the first workbench, and out in the world a few here and there instead of everything at once.
import { chance } from '../forest';
import type { ItemId } from '../items';
import type { Land } from '../land';
import { branchesUnder, inHollow, open, spread, type Hides, type Spot } from './gathering-spots';
import { tileAt } from '../map';
import { hedgeOf, OUTSIDE, stageAt, toGrove } from './grove';

/** How many, and how far apart, in tiles. */
const WIDE = {
  branch: { first: 9, firstApart: 2.6, most: 90, apart: 13 }, stone: { first: 5, firstApart: 4, most: 44, apart: 15 },
  gem_seed: { most: 26, apart: 36 }, golden_acorn: { most: 12, apart: 45 }, reed: { most: 40, apart: 16 }, amber: { most: 34, apart: 24 },
} as const;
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
/** Those beside the start first, and then those out in the world. Nothing lies in the other parts of the first trail. */
function both(land: Land, closed: Closed, hides: Hides, spots: Spot[], { first, firstApart, most, apart }: (typeof WIDE)['branch' | 'stone'], salt: number, more: Spot[] = []): Spot[] {
  const free = open(land, closed, hides);
  return [
    ...spread([...spots, ...more].filter(s => stageAt(land.map, s) === 0 && toGrove(land.map, s) < -1), first, firstApart, salt, free),
    ...spread(spots.filter(s => isOut(land, s)), most, apart, salt + 1, free),
  ];
}
const outside = (land: Land, closed: Closed, hides: Hides, spots: Spot[], { most, apart }: { most: number; apart: number }, salt: number) => spread(spots.filter(s => isOut(land, s)), most, apart, salt, open(land, closed, hides));

/** Instead of what gathering.ts does elsewhere. */
export const WIDE_LYING: { readonly [I in ItemId]?: (land: Land, closed: Closed, hides: Hides) => Spot[] } = {
  branch: (land, closed, hides) => both(land, closed, hides, underOaks(land), WIDE.branch, 201, atStart(land, 205)),
  stone: (land, closed, hides) => both(land, closed, hides, shore(land, 0.5, 1.5, 211), WIDE.stone, 213),
  gem_seed: (land, closed, hides) => outside(land, closed, hides, grass(land, 221), WIDE.gem_seed, 223),
  golden_acorn: (land, closed, hides) => outside(land, closed, hides, underOaks(land), WIDE.golden_acorn, 231),
  reed: (land, closed, hides) => outside(land, closed, hides, shore(land, 0.35, 1.1, 241), WIDE.reed, 243),
  amber: (land, closed, hides) => outside(land, closed, hides, underOaks(land), WIDE.amber, 251),
};
