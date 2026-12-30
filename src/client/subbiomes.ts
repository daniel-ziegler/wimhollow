// The middle of every subbiome of a land, for the buttons that jump there (ui/go-to.ts). Everything is worked out from the land itself, so a changed or new land needs nothing here.
// A new area shows by itself once it is in AREAS (rules/areas-map.ts), in REGIONS (rules/wide-map.ts), or an island of the mountain in areas.json, which also needs its name in ISLANDS. Those of the larger mountain are in CLIMB.
import { AREAS } from '../rules/areas-map';
import { entranceOf } from '../rules/camps-land';
import { CAMPS } from '../rules/features/camp-grounds';
import { mistAt } from '../rules/features/mist';
import { traderSpot } from '../rules/features/trader';
import type { Land } from '../rules/land';
import type { WorldMap } from '../rules/map';
import { fromMarket } from '../rules/market';
import { CLIMB_AREAS, type ClimbId } from '../rules/climb';
import { fromMountain, mountainOf } from '../rules/mountain';
import islands from './view/mountain/areas.json';

interface Spot { readonly x: number; readonly z: number }
export interface Subbiome { readonly name: string; readonly part: string; readonly at: Spot }

const ISLANDS: Readonly<Record<string, string>> = { pillars: 'The Old Bridges', larch: 'The Golden Larches', springs: 'The Hot Springs', firs: 'The Snowy Firs', crystal: 'The Crystal Ravine', lake: 'The Frozen Lake' };
/** The first part of the mountain, in its own tiles, and the islands around it. */
const FOOT = { name: 'Foot of the Mountain', u: -2, v: -8 };
/** The areas of the larger mountain (rules/climb.ts), from the foot up. */
const CLIMB: Readonly<Record<ClimbId, string>> = { foot: 'Foot of the Mountain', larch: 'The Golden Larches', bridges: 'The Old Bridges', springs: 'The Hot Springs', firs: 'The Snowy Firs', lake: 'The Frozen Lake', crystal: 'The Crystal Ravine', peaks: 'The High Peaks' };
/** In tiles: how finely the land is looked at, how far from a boss people arrive, and how much ground they must be able to walk to. */
const FINE = 4, BOSS = 14, OPEN = 500;

/** The spot most like the middle of some cells: deep inside them, and of those the one nearest to the middle of all. */
function middleOf(cells: readonly (readonly [i: number, j: number])[]): readonly [number, number] | null {
  const key = (i: number, j: number) => i * 4096 + j, deep = new Map(cells.map(([i, j]) => [key(i, j), 0]));
  let rim = cells.filter(([i, j]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !deep.has(key(i + a!, j + b!)))), most = 0;
  for (const [i, j] of rim) deep.set(key(i, j), 1);
  for (let d = 1; rim.length; d++) {
    most = d;
    const next: (readonly [number, number])[] = [];
    for (const [i, j] of rim) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (deep.get(key(i + a, j + b)) === 0) { deep.set(key(i + a, j + b), d + 1); next.push([i + a, j + b]); }
    rim = next;
  }
  const mid = cells.reduce((sum, [i, j]) => [sum[0] + i / cells.length, sum[1] + j / cells.length] as const, [0, 0] as const);
  let best: readonly [number, number] | null = null, least = Infinity;
  for (const cell of cells) { const far = Math.hypot(cell[0] - mid[0], cell[1] - mid[1]); if (deep.get(key(...cell))! >= most * 0.7 && far < least) { least = far; best = cell; } }
  return best;
}

/** Whether there is room to walk around from here, and not only a gap between trees or an islet. */
function isOpen(land: Land, { x, z }: Spot) {
  const seen = new Set(['0,0']), next: [number, number][] = [[0, 0]];
  for (let n = 0; n < next.length && next.length < OPEN; n++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const i = next[n]![0] + a, j = next[n]![1] + b, k = `${i},${j}`;
    if (!seen.has(k)) { seen.add(k); if (land.isFree(x + i, z + j)) next.push([i, j]); }
  }
  return next.length >= OPEN;
}

/** The nearest good place to stand: out of the water, with some room around it, and not beside a sleeping boss. */
function standing(land: Land, { x, z }: Spot): Spot {
  const { map } = land, { wild, boss, mantis, ram } = map, bosses = [boss, mantis, ram].filter(b => b !== undefined);
  const good = (at: Spot, room: number) => land.isFree(at.x, at.z, room) && (land.beyond(at.x, at.z) || (wild?.shore(at.x, at.z) ?? 9) > 1.5) && bosses.every(b => Math.hypot(b.x - at.x, b.z - at.z) > BOSS);
  for (const room of [1.5, 0.7]) for (let far = 0; far < 40; far += 1.5) for (let k = 0, all = Math.max(1, Math.round(far * 3)); k < all; k++) {
    const at = { x: x + Math.sin(k / all * Math.PI * 2) * far, z: z + Math.cos(k / all * Math.PI * 2) * far };
    if (good(at, room) && isOpen(land, at)) return at;
  }
  return land.nearestFree(x, z);
}

/** Which part of the land each spot of the forest is in. The mountain and the market lie elsewhere. */
function partsOf(map: WorldMap) {
  const parts = new Map<string, [number, number][]>(), { size, wild } = map;
  if (!wild) return parts;
  for (let i = 0; i < size / FINE; i++) for (let j = 0; j < size / FINE; j++) {
    const x = (i + 0.5) * FINE, z = (j + 0.5) * FINE;
    if (wild.beyond?.(x, z) || (wild.coast?.land(x, z) ?? 9) < 2 || mistAt(map, x, z) > -0.3) continue;
    const id = AREAS[wild.area?.(x, z) ?? -1]?.id ?? ((wild.hollow?.(x, z) ?? 0) > 0.5 ? 'hollow' : wild.start?.(x, z) ? 'start' : 'woods'), cells = parts.get(id);
    if (cells) cells.push([i, j]); else parts.set(id, [[i, j]]);
  }
  return parts;
}

/** Every subbiome that this land has, in the order of the list. It takes a moment, so ask once. */
export function subbiomesOn(land: Land, gear: boolean): Subbiome[] {
  const { map } = land, parts = partsOf(map), found: Subbiome[] = [];
  const add = (part: string, name: string, at: Spot | null) => { if (at) found.push({ part, name, at: standing(land, at) }); };
  const middle = (id: string) => { const cell = middleOf(parts.get(id) ?? []); return cell && { x: (cell[0] + 0.5) * FINE, z: (cell[1] + 0.5) * FINE }; };
  const areas = (hollow: boolean) => { for (const { id, name, hollow: purple } of AREAS) if (purple === hollow) add(hollow ? 'Mushroom Hollow' : 'Meadow', name, middle(id)); };
  add('Meadow', 'The Start', map.spawn);
  if (map.wild?.start) add('Meadow', 'The Start Plateau', middle('start'));
  add('Meadow', map.wild?.start ? 'The Near Woods' : 'The Meadow', middle('woods'));
  areas(false);
  if (gear) add('Meadow', 'The Trader’s Beach', traderSpot(map));
  if (map.market) add('Meadow', 'The Ruined Market', fromMarket(0, 0));
  add('Mushroom Hollow', 'The Mushroom Hollow', middle('hollow'));
  areas(true);
  if (map.mountain === 'climb') for (const id of Object.keys(CLIMB) as ClimbId[]) add('Mountain', CLIMB[id], fromMountain(CLIMB_AREAS[id].u, CLIMB_AREAS[id].v));
  else if (map.mountain) {
    const all = [FOOT, ...Object.entries(islands).map(([id, { at }]) => ({ name: ISLANDS[id] ?? id, u: at.u, v: at.v }))], cells = all.map((): [number, number][] => []);
    // Each place up there belongs to the part whose middle is nearest. The way there from the forest is no part.
    for (let u = -40; u < 190; u += 2) for (let v = -60; v < 21; v += 2) if (mountainOf(map).roomIn(u, v) > 0.3) {
      const far = all.map(a => Math.hypot(a.u - u, a.v - v)), nearest = far.indexOf(Math.min(...far));
      if (far[nearest]! < 30) cells[nearest]!.push([u / 2, v / 2]);
    }
    all.forEach(({ name }, n) => { const cell = middleOf(cells[n]!); add('Mountain', name, cell && fromMountain(cell[0] * 2, cell[1] * 2)); });
  }
  if (gear) for (const { name, x, z } of map.places?.regions ?? []) add('Small areas', name, { x, z });
  if (gear) for (const site of map.camps ?? []) add('Enemy camps', CAMPS[site.id].name, entranceOf(site));
  return found;
}
