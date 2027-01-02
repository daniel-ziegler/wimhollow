// What the forest's paints look up for every tile of the land: paths, stones, the Hollow and the sea. Working it out asks the land's formulas some million times, which took seconds of the loading screen.
// So the build does it ahead for the land everyone plays on (landAhead in vite.config.ts), and the page takes that file beside the land's own (client/land-ahead.ts). Without it everything is worked out here, with the same result.
// The build runs this file without a browser, so what it imports may need neither a page nor its address.
import { finished } from '../ahead';
import { CHUNK, type Wild } from '../../../rules/forest';
import { LANDS, type LandName } from '../../../rules/lands';
import type { WorldMap } from '../../../rules/map';
import { seaDots } from '../coast/line';
import { endingAtRims } from '../coast/rims';
import { ontoBridges, waysSlowly, type Known } from './bridge-ways';
import { inItsArea } from './camp-ground';
import { fromPath } from './earth';
import { wholeHollow } from './hollow-whole';
import { moonsIn } from './moons';
import { withoutOlderPath } from './older-path';

const MARGIN = 4; // chunks grown past the edge of the world, so you never see it end
const APRON = 12; // the same past its first edges, where the land itself goes on there

type Moon = ReturnType<typeof moonsIn>[number];
export interface LandMaps { /** One point for each tile: how much of the Hollow, of the stone path and of earth is there, and how far inside the land it is. */ readonly place: Uint8Array; /** See `seaDots`. */ readonly sea: Uint8Array | null; readonly moons: readonly Moon[] }

/** What was found at the bridges of a land. */
const atBridges = new WeakMap<Wild, Known['ends']>();
/** The land as it is drawn. from: the same land before some of its paths changed, which was drawn already, and where they did. */
export const drawnWild = (wild: Wild, from?: { readonly wild: Wild; readonly near: Known['near'] }): Wild => finished(drawnSlowly(wild, from));
export function* drawnSlowly(wild: Wild, from?: { readonly wild: Wild; readonly near: Known['near'] }): Generator<void, Wild> {
  const ends = endingAtRims(wild), found: Known['ends'][number][] = [], known = from && atBridges.get(from.wild), ways = yield* waysSlowly(ends, known && { ends: known, near: from!.near }, found);
  atBridges.set(wild, found);
  return inItsArea(wholeHollow(withoutOlderPath(ontoBridges(ends, ways))));
}
/** How many chunks are grown before and after the land's first edges, and in all along each side. */
export const sizeOf = (map: WorldMap, wild: Wild) => { const margin = wild.apron ? APRON : MARGIN; return { margin, along: map.size / CHUNK + margin + MARGIN }; };
export const dirtAt = ({ earthen, path, shore }: Wild, x: number, z: number, far = shore) => fromPath((earthen ?? path)(x, z), far(x, z)) * 255;

const ahead = new WeakMap<WorldMap, LandMaps>();
/** What the build has made for this land. */
export function madeFor(map: WorldMap, maps: LandMaps) { ahead.set(map, maps); }

/** wild: what `drawnWild` gives for this land. */
export function mapsOf(map: WorldMap, wild: Wild): LandMaps {
  const made = ahead.get(map);
  // The path to the mountain is drawn into it later.
  if (made) return { ...made, place: made.place.slice() };
  const { size } = map, { margin, along } = sizeOf(map, wild), tiles = along * CHUNK, start = -margin * CHUNK;
  // Two things below ask how far the water is from the middle of every tile, which takes longer than all else they do. So each answer is kept until both have it.
  const far = new Float64Array(size * size).fill(NaN), shore = (x: number, z: number) => {
    if (!(x > 0 && z > 0 && x < size && z < size)) return wild.shore(x, z);
    const at = Math.floor(z) * size + Math.floor(x), known = far[at]!;
    return known === known ? known : far[at] = wild.shore(x, z);
  };
  const moons = moonsIn(map, wild.shore === map.wild!.shore ? shore : undefined), place = new Uint8Array(tiles * tiles * 4), { hollow, stony, coast } = wild;
  for (let i = 0; i < tiles * tiles; i++) {
    const x = (i % tiles) + start + 0.5, z = Math.floor(i / tiles) + start + 0.5;
    place[i * 4] = (hollow?.(x, z) ?? 0) * 255; place[i * 4 + 1] = (stony?.(x, z) ?? 0) * 255; place[i * 4 + 2] = dirtAt(wild, x, z, shore); place[i * 4 + 3] = coast ? Math.min(255, Math.max(0, (coast.land(x, z) + 10) * 255 / 16)) : 255;
  }
  return { place, sea: coast ? seaDots(wild, coast, tiles, start) : null, moons };
}

/** The file for a land: the length of its list, the list, and then the points. All reds come first, then all greens and so on, which packs to less. */
export function writeMaps(name: LandName): Uint8Array {
  const map = LANDS[name](), { place, sea, moons } = mapsOf(map, drawnWild(map.wild!)), list = new TextEncoder().encode(JSON.stringify({ name, points: place.length, moons, sea: !!sea })), file = new Uint8Array(4 + list.length + place.length + (sea?.length ?? 0));
  new DataView(file.buffer).setUint32(0, list.length); file.set(list, 4);
  let at = 4 + list.length;
  for (const dots of sea ? [place, sea] : [place]) for (let color = 0; color < 4; color++) for (let i = color; i < dots.length; i += 4) file[at++] = dots[i]!;
  return file;
}
export function readMaps(name: LandName, file: Uint8Array): LandMaps {
  const long = new DataView(file.buffer, file.byteOffset).getUint32(0), list = JSON.parse(new TextDecoder().decode(file.subarray(4, 4 + long))) as { name: LandName; points: number; moons: Moon[]; sea: boolean };
  if (list.name !== name) throw new Error(`This file is of ${list.name}`);
  let at = 4 + long;
  const dots = () => { const out = new Uint8Array(list.points); for (let color = 0; color < 4; color++) for (let i = color; i < out.length; i += 4) out[i] = file[at++]!; return out; };
  const place = dots(), sea = list.sea ? dots() : null;
  if (at !== file.length) throw new Error('This file is of another land');
  return { place, sea, moons: list.moons };
}
