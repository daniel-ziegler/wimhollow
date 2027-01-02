// Homelands: the camps of one people share a stretch of land that shows who lives there long before the first gate. Other plants grow on it, their homes get closer together toward their camps, their signs stand beside the way, and narrow trails cross it.
// Where homes and trails are is in countries-data.ts, which "npm run countries" works out. Like forest.ts, this may only use + - * / and square roots, because every browser and the server must make the same land.
import { listsKnown } from './ahead';
import { CAMP_SITES, type CampSite } from './camps-land';
import { PLANNED } from './countries-data';
import { FIRST_PLANNED } from './countries-first';
import type { ImpKind } from './features/kinds';
import { noise, type Wild } from './forest';
import type { GameIsle } from './isles-land';
import type { Scenery, Tile, WorldMap } from './map';

export type Point = readonly [x: number, z: number];
/** Who has one, by which its plants, colors and signs are found (client/view/areas/flora.ts, PEOPLES in features/homelands.ts). */
export type People = 'cubs' | 'bees' | 'nets' | 'dancers' | 'shields' | 'imps' | 'watch' | 'pandas' | 'band' | 'flock' | 'moles';
export interface Country {
  readonly id: People; readonly name: string; readonly line: string;
  /** Their camps, the hearts of it. */
  readonly camps: readonly GameIsle[];
  /** What belongs to it: circles that may overlap. */
  readonly ground: readonly (readonly [x: number, z: number, radius: number])[];
  /** Who leads their homes, and who lives together in one, the leader first. Without those a home is a pack of one kind. */
  readonly kind: ImpKind; readonly crews?: readonly (readonly ImpKind[])[];
  /** On the mountain the ground is painted, so there it has only homes and signs. */
  readonly up?: true;
  /** Where its homes and trails are, if somebody chose them by hand. */
  readonly plan?: Plan;
  /** Where somebody lives up there, in place of the homes of the plan. Those were 11 tiles apart, so that one fight brought the next home too, and the Blarebells' stood on the story's way to the Tollstorm. */
  readonly lives?: readonly Point[];
}
export const COUNTRIES: readonly Country[] = [
  { id: 'cubs', name: 'The Bramble Country', line: 'Thistle cubs live all around here. Their mother’s den is up in the rocks.', camps: ['den'], ground: [[74, 424, 54]], kind: 'cub', crews: [['cub', 'cub', 'cub']] },
  { id: 'bees', name: 'The Honey Meadows', line: 'The bees keep their hives here, and the thistlurks guard them.', camps: ['beds', 'terraces'], ground: [[448, 232, 50], [500, 250, 34], [550, 262, 36], [596, 276, 40], [636, 286, 50]], kind: 'hive', crews: [['hive', 'thistlurk', 'hive'], ['hive', 'imp', 'hive']] },
  { id: 'nets', name: 'The Netmakers’ Shore', line: 'Snare imps dry their nets here. Mind your feet.', camps: ['harbour'], ground: [[238, 566, 54]], kind: 'imp', crews: [['netter', 'imp', 'imp'], ['imp', 'netter', 'imp']] },
  { id: 'dancers', name: 'The Dancing Caps', line: 'The mushrooms here dance at night, and they don’t like to be watched.', camps: ['court', 'tower'], ground: [[381, 557, 50], [418, 612, 46], [461, 666, 50]], kind: 'totter', crews: [['totter', 'whirl', 'imp'], ['totter', 'imp', 'totter']] },
  { id: 'shields', name: 'The Shield Hills', line: 'The shield bearers hold this ground. Each of their shields marks a border.', camps: ['shields', 'well', 'puffball'], ground: [[486, 424, 46], [536, 436, 36], [586, 438, 48], [590, 510, 44]], kind: 'whirl', crews: [['whirl', 'imp', 'whirl'], ['whirl', 'imp', 'imp']] },
  { id: 'imps', name: 'Kettle Country', line: 'All of this belongs to the imps, as far as their drums can be heard.', camps: ['town', 'drill'], ground: [[538, 626, 70], [590, 570, 46]], kind: 'imp', crews: [['imp', 'imp', 'netter', 'imp'], ['imp', 'imp', 'mender', 'imp']] },
  { id: 'watch', name: 'The Old Watch', line: 'The guards of the old city still walk their rounds here.', camps: ['barracks'], ground: [[204, 660, 58]], kind: 'imp', crews: [['imp', 'imp', 'mender'], ['imp', 'cub', 'imp']] },
  { id: 'pandas', name: 'The Bamboo Country', line: 'Everything good to eat here goes to the Pandragon.', camps: ['larder'], ground: [[682, 590, 54]], kind: 'bellstilt', crews: [['bellstilt', 'imp', 'imp']] },
  { id: 'band', name: 'The Echo Slopes', line: 'The Blarebells practice here, and the rocks play along.', camps: ['band'], ground: [[-42, -78, 52]], kind: 'oompaw', crews: [['oompaw', 'imp', 'oompaw'], ['oompaw', 'imp', 'imp']], up: true, lives: [[-17.5, -74.4], [-19.2, -52.4], [-44.9, -42.7], [-64.5, -32.1]] },
  { id: 'flock', name: 'The Woolly Heights', line: 'Woolgathers graze here, and their wool hangs on every bush.', camps: ['flock'], ground: [[-284, 0, 62]], kind: 'fleecer', up: true, lives: [[-304.5, -18.9], [-259.1, -15.1], [-266, 29.9], [-285.3, 35.9], [-273.8, -36.2], [-233.3, -10.3]] },
  { id: 'moles', name: 'Grumpeak Ridge', line: 'The Grumpeaks live here, under every heap of stones.', camps: ['quarry', 'twins'], ground: [[28, -272, 78]], kind: 'moletain', up: true, lives: [[23.2, -294], [36.1, -308.3], [-28, -247.4], [61.5, -327.4], [87.4, -303.9]] },
];
/** Where their homes are, and the narrow trails from those to their camps. */
export interface Plan { readonly homes: readonly Point[]; readonly trails: readonly (readonly Point[])[] }
export const planOf = (country: Country): Plan => country.plan ?? PLANNED[country.id] ?? { homes: [], trails: [] };
/** Where its enemies live. */
export const livesIn = (country: Country): readonly Point[] => country.lives ?? planOf(country).homes;

/** The homelands of `camped-40`, some homes of which were inside a ruin or behind something large. */
export const COUNTRIES_FIRST: readonly Country[] = COUNTRIES.map(c => { const plan = FIRST_PLANNED[c.id]; return plan ? { ...c, plan } : c; });

/** Small groups of enemies anywhere in the world, without a horn and without land of their own. They took the place of four small camps. */
export interface Loose { readonly id: string; readonly x: number; readonly z: number; readonly who: readonly ImpKind[] }
export const LOOSE: readonly Loose[] = [
  { id: 'supper', x: 338, z: 154, who: ['imp', 'imp', 'netter', 'imp'] },
  { id: 'pier', x: 286, z: 138, who: ['netter', 'imp', 'netter'] },
  { id: 'ring', x: 374, z: 342, who: ['totter', 'whirl', 'imp'] },
  { id: 'lair', x: 606, z: 190, who: ['cub', 'thistlurk', 'thistlurk'] },
];

/** A spot and those around it, the closest first, for what has to fit between trees. */
export const around = (x: number, z: number, to = 3): { x: number; z: number }[] => { const all = [{ x, z }]; for (let r = 1; r <= to; r += 0.5) for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]] as const) all.push({ x: x + a * r, z: z + b * r }); return all; };

/** So many tiles from its edge a country is fully itself, and so far its edge wanders in and out. */
const EDGE = 7, WANDERS = 16;
/** How far inside of a country a spot is, in tiles, or below 0 how far outside. */
export function insideOf({ ground }: Country, x: number, z: number): number {
  let most = -999;
  for (const [a, b, radius] of ground) { const dx = x - a, dz = z - b, far = radius - Math.sqrt(dx * dx + dz * dz); if (far > most) most = far; }
  return most;
}
/** Whose land this is, or null. */
export const countryAt = (map: Pick<WorldMap, 'countries'>, x: number, z: number): Country | null => map.countries?.find(c => insideOf(c, x, z) > 0) ?? null;
/** How close to the heart of a homeland a spot is, from 0 at its edge to 1 beside one of its camps. It gets harder that way. */
export function heartAt(map: Pick<WorldMap, 'countries' | 'camps'>, x: number, z: number): number {
  const country = countryAt(map, x, z);
  if (!country) return 0;
  let close = 999;
  for (const site of map.camps ?? []) if (country.camps.includes(site.id)) { const dx = x - site.x, dz = z - site.z; close = Math.min(close, Math.sqrt(dx * dx + dz * dz)); }
  return Math.max(0, Math.min(1, (56 - close) / 30));
}

type Line = readonly [a: number, b: number, c: number, d: number];
function away(x: number, z: number, [a, b, c, d]: Line) {
  const dx = c - a, dz = d - b, share = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))), ox = x - a - dx * share, oz = z - b - dz * share;
  return Math.sqrt(ox * ox + oz * oz);
}
/** Trails are looked up in squares this wide. Further from one than `WORN_TO` nothing is worn, and so much further away it counts as than a way for people, so that less of it is bare. */
const SQUARE = 8, WORN_TO = 8, NARROWER = 0.55;
/** What grows closer to a trail than this goes: trees, and anything smaller. */
const ROOM = { tree: 1.7, small: 1 } as const;
/** So far around a home no tree stands. */
const CLEAR = 3.9;

/** The land with its homelands. */
export function withCountries(land: WorldMap, countries: readonly Country[] = COUNTRIES): WorldMap {
  const old = land.wild!, squares = new Map<number, Line[]>(), key = (a: number, b: number) => (b + 500) * 10_000 + a + 500;
  for (const country of countries) for (const trail of planOf(country).trails) for (let i = 1; i < trail.length; i++) {
    const line: Line = [...trail[i - 1]!, ...trail[i]!], [a, b, c, d] = line;
    for (let q = Math.floor((Math.min(b, d) - WORN_TO) / SQUARE); q <= Math.floor((Math.max(b, d) + WORN_TO) / SQUARE); q++) for (let p = Math.floor((Math.min(a, c) - WORN_TO) / SQUARE); p <= Math.floor((Math.max(a, c) + WORN_TO) / SQUARE); p++) { const list = squares.get(key(p, q)); if (list) list.push(line); else squares.set(key(p, q), [line]); }
  }
  let lastX = NaN, lastZ = NaN, lastWay = 99;
  const way = (x: number, z: number) => {
    if (x === lastX && z === lastZ) return lastWay;
    lastX = x; lastZ = z;
    const lines = squares.get(key(Math.floor(x / SQUARE), Math.floor(z / SQUARE)));
    if (!lines) return lastWay = 99;
    let far = 99;
    for (const line of lines) far = Math.min(far, away(x, z, line));
    // In wider and narrower stretches, as the ways of camps have them.
    return lastWay = far > WORN_TO ? 99 : far + NARROWER + (noise(x * 0.7, z * 0.7, 613) - 0.5) * 0.8 - 0.15 + (noise(x * 0.27, z * 0.27, 617) - 0.5) * 1.1;
  };
  // Each home is in a small clearing. Trees just south of one would hide it.
  const homes = [...countries.flatMap(c => (c.up ? [] : planOf(c).homes)), ...LOOSE.map(l => [l.x, l.z] as const)];
  const byHome = (s: Scenery) => s.kind !== 'rock' && homes.some(([x, z]) => { const dx = s.x - x, dz = s.z - z, lower = dz - 1.8; return dx * dx + dz * dz < CLEAR * CLEAR || dx * dx + lower * lower < CLEAR * CLEAR; });
  const stays = (s: Scenery) => s.shape !== undefined || s.kind === 'grand' || !byHome(s) && way(s.x, s.z) > (s.kind === 'oak' || s.kind === 'hollowtree' || s.kind === 'pine' ? ROOM.tree : ROOM.small) + NARROWER;
  const gone = new Set<number>(), known = new Map<number, Scenery[]>(), low = countries.filter(c => !c.up);
  const scenery = listsKnown() ? [] : land.scenery.filter(s => stays(s) || (gone.add(s.id), false));
  const wild: Wild = {
    ...old, path: (x, z) => Math.min(old.path(x, z), way(x, z)), earthen: (x, z) => Math.min((old.earthen ?? old.path)(x, z), way(x, z)),
    scenery: (cx, cz) => { const at = (cz + 50) * 1000 + cx; let list = known.get(at); if (!list) known.set(at, list = old.scenery(cx, cz).filter(stays)); return list; },
    country: (x, z) => {
      let most = -999;
      for (const country of low) { const far = insideOf(country, x, z); if (far > most) most = far; }
      return most < -WANDERS ? 0 : Math.max(0, Math.min(1, (most + (noise(x * 0.16, z * 0.16, 641) - 0.5) * WANDERS) / EDGE));
    },
    people: (x, z) => { let most = -999, whose: People | null = null; for (const country of low) { const far = insideOf(country, x, z); if (far > most) { most = far; whose = country.id; } } return whose; },
  };
  const { size } = land, tiles = listsKnown() ? land.tiles : land.tiles.map((tile, i): Tile => (tile === 'grass' && way((i % size) + 0.5, Math.floor(i / size) + 0.5) < 1 ? 'path' : tile));
  return { ...land, tiles, scenery, solids: (land.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), wild, countries };
}
/** The camps of a homeland, where they stand on the newest land. */
export const campsOf = (country: Country): readonly CampSite[] => CAMP_SITES.filter(site => country.camps.includes(site.id));
