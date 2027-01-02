// A people's own country: the land around a camp, two screens wide, that shows who lives there long before its gate. Their homes get closer together toward it, their trails cross the way, and other plants grow there.
// On trial for now, in a world of its own (/?stage=country-den), so that no saved world stands on it. Like forest.ts, this may only use + - * / and square roots.
import { CAMP_SITES, withCamps, type CampSite } from './camps-land';
import { noise } from './forest';
import type { GameIsle } from './isles-land';
import type { WorldMap } from './map';
import type { LandmarkLook } from './things';
import type { Region } from './wide-map';

type Point = readonly [x: number, z: number];
export interface Country {
  /** The camp that it is around. */
  readonly camp: GameIsle;
  /** Its enemies, as an area with one kind of them. */
  readonly region: Region & { readonly homes: readonly Point[] };
  /** Narrow trails that its animals have worn, which cross the way. */
  readonly trails: readonly (readonly Point[])[];
  /** More boulders around the camp, smaller the further out, so that its rocks run out into the forest: tiles to the right and up from its middle, and how large. */
  readonly rocks: NonNullable<CampSite['rocks']>;
  /** What stands there, by where on the land. */
  readonly marks: readonly (readonly [look: LandmarkLook, x: number, z: number, turn?: number])[];
}

/** The cubs of the Bramble Den, in the Giant Trees. */
export const CUBS: Country = {
  camp: 'den',
  region: {
    id: 'bramble', name: 'The Bramble Country', line: 'Thistle cubs live all around here. Their mother’s den is up in the rocks.', x: 74, z: 424, radius: 48, kind: 'cub', apart: 9, group: [2, 2, 1], open: 0,
    homes: [[105, 441], [99, 402], [79, 451], [66, 457], [113, 424], [44, 447], [112, 456]],
  },
  trails: [[[91.4, 437], [97, 440.5], [104, 441], [109, 448], [112, 455]], [[89, 438], [86.4, 444.4], [79, 450], [71, 455], [64, 456], [54, 449], [45, 447]], [[89.4, 407.4], [93.6, 403.6], [99, 402.4]], [[105, 440], [110, 433], [112.6, 425]]],
  rocks: [[-17.5, -17, 2.2], [-20.5, -13, 1.6], [-21, -19.5, 1.2], [-25, -16, 0.9], [17.5, -18, 2.1], [20.6, -14.5, 1.5], [22, -20, 1.1], [15, -23.5, 1.2], [25.5, -17, 0.8], [-13, -24, 1.5], [-16.5, -27, 0.9], [20.5, 2, 1.8], [23.5, -2, 1.1], [-22, 3, 1.7], [-25.5, 0, 1]],
  marks: [
    // The first signs, far out: one scratched trunk on each side of the way, and prints across it.
    ['clawtree', 104.6, 466.4], ['clawtree', 94, 463], ['clawtree', 99, 449.6], ['clawtree', 82.6, 444.6], ['clawtree', 95.6, 430.4], ['clawtree', 88.6, 415], ['clawtree', 74, 394], ['clawtree', 83.6, 397.4],
    ['thistles', 101.8, 462], ['thistle', 93.4, 456.6], ['thistles', 90.4, 453], ['thistle', 97, 446.6], ['thistles', 87.4, 444.6], ['thistle', 94.4, 440.6], ['thistles', 93.6, 427], ['thistle', 80.4, 424.6], ['thistles', 87.8, 420.6], ['thistle', 77.6, 410.6], ['thistles', 83.6, 404], ['thistle', 73, 399.4],
    ['drygrass', 100.4, 458, 1], ['drygrass', 92, 449.6], ['drygrass', 96.6, 436, 2], ['drygrass', 90.6, 424, 1], ['drygrass', 79.6, 406.4], ['drygrass', 84.6, 410.6, 3],
    ['deadwood', 88.4, 457, 1], ['deadwood', 100, 434.6], ['deadwood', 74.4, 447.6, 1], ['deadwood', 92.6, 398, 1],
  ],
};
/** A spot and those around it, the closest first, for what has to fit between trees. */
export const around = (x: number, z: number, to = 3): { x: number; z: number }[] => { const all = [{ x, z }]; for (let r = 1; r <= to; r += 0.5) for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]] as const) all.push({ x: x + a * r, z: z + b * r }); return all; };
/** How much of a country is at a spot, from 0 to 1, with an edge that wanders. */
const shareIn = ({ region }: Country) => (x: number, z: number) => { const dx = x - region.x, dz = z - region.z, far = dx * dx + dz * dz; return far > 62 * 62 ? 0 : Math.max(0, Math.min(1, (region.radius - Math.sqrt(far) + (noise(x * 0.16, z * 0.16, 641) - 0.5) * 16) / 7)); };

/** The camps with this country around one of them. */
export function withCountry(land: WorldMap, country: Country): WorldMap {
  const map = withCamps(land, CAMP_SITES.map((site): CampSite => (site.id === country.camp ? { ...site, rough: true, trails: country.trails, rocks: country.rocks } : site))), places = map.places!;
  return { ...map, country, wild: { ...map.wild!, country: shareIn(country) }, places: { ...places, regions: [...places.regions, country.region] } };
}
