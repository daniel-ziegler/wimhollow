// Where the shrines stand: three in each biome and a few spare ones, most of them early in the world, on open ground that people can walk to. In the forest and the Hollow they are picked by chance once for each world. Only levels.ts uses this.
import type { Adventure } from '../adventure';
import type { Land } from '../land';
import { tileAt, type Scenery } from '../map';
import { campCircles } from '../camps-land';
import { CLIMB_SHRINES } from '../climb';
import { fromMountain } from '../mountain';
import { hides, keepOut } from './gathering';
import { hedgeOf, toGrove } from './grove';
import { hardGround, levelThere } from '../hard-places';
import { smallRuinsOn } from '../small-ruins';
import { mistAt } from './mist';
import { GARDENS } from './puzzle-board';
import { far } from '../numbers';

interface Spot { x: number; z: number }
export interface Biome {
  /** Saved with its shrines, so never rename one. */
  readonly id: string;
  /** Whether a land has it, and whether a spot is well inside it. */
  has(land: Land): boolean;
  holds(land: Land, at: Spot): boolean;
  /** Where one of them has to be, in tiles from a spot. */
  readonly near?: Spot & { from: number; to: number };
  /** Whether people come here over bridges from the start. Its places are looked for past them. */
  readonly across?: true;
  /** Where all of them stand, for a biome that isn't made of tiles. Nothing is left to chance then. */
  readonly at?: (land: Land) => readonly Spot[];
  /** Instead of three anywhere in it: one in each of these parts of it, in their order. */
  readonly parts?: readonly ((land: Land, at: Spot) => boolean)[];
}
export const SHRINES_EACH = 3;
/** So close to a path a spare one stands, in tiles, so that people come by it. */
const IN_SIGHT = 14;
/** In the woods around the start, within so many tiles of a place that is this far from the Wartlock. By chance alone both spare ones often stood side by side. */
const inWoods = (dx: number, dz: number, within: number) => (land: Land, at: Spot) => hardGround(land, at.x, at.z) === 'woods' && !!land.map.boss && far(at, { x: land.map.boss.x + dx, z: land.map.boss.z + dz }) < within;
/** To add a biome, add a line. Its shrines come into worlds that are already played in too, and raise the highest level by three. */
export const BIOMES: readonly Biome[] = [
  { id: 'forest', has: land => land.map.wild !== undefined, holds: (land, { x, z }) => (land.map.wild!.hollow?.(x, z) ?? 0) === 0 && !land.beyond(x, z), near: { x: GARDENS[0]!.x, z: GARDENS[0]!.z, from: 7, to: 16 } },
  { id: 'hollow', has: land => land.map.wild?.hollow !== undefined, across: true, holds: ({ map }, { x, z }) => map.wild!.hollow!(x, z) >= 1 },
  // On the larger mountain at its foot, beside the lake and at the springs. On the older one two on the plateau, to both sides of the open ground in its middle, and one on the level below, which people come through on their way up.
  { id: 'mountain', has: land => land.map.mountain !== undefined, holds: (land, { x, z }) => land.beyond(x, z), at: ({ map }) => (map.mountain === 'climb' ? CLIMB_SHRINES : [fromMountain(0, 4), fromMountain(-9, -13), fromMountain(13.5, -12.5)]) },
  // Spare ones. Each shrine works again once someone has used all of them (rules/shrine-turns.ts). Becca asked for them, most of them early: one on the start plateau, one in the near woods on the way to the market, one in those on the other side, one in the easiest part of the Hollow.
  { id: 'spare', has: land => land.map.wild?.start !== undefined, across: true, holds: (land, { x, z }) => !land.beyond(x, z) && land.map.wild!.path(x, z) < IN_SIGHT, parts: [(land, { x, z }) => land.map.wild!.start!(x, z), inWoods(-180, -60, 65), inWoods(0, -75, 75), (land, { x, z }) => hardGround(land, x, z) === 'hollow'] },
];

/** Distances in tiles. `apart` is between any two shrines, and shrinks where a biome is too small for it. `open` is the room around one. */
const APART = 40, NEAREST = 25, OPEN = 1.3, FROM_PATH = 2.2, FROM_WATER = 2.5, FROM_THINGS = 7, FROM_BOSS = 14, FROM_ARENA = 5, MOST_MIST = -0.5;
/** A tall tree this much nearer to the camera would still hide it from whoever walks by. */
const TALL = 3;
/** The ring of a shrine reaches this far to the left and right on the screen, and neither end of it may stand in something. */
const ENDS = [0, -0.95, 0.95].map(side => ({ x: side * 0.743, z: side * -0.669 }));
/** The hardest ground for the second one, by the levels of the areas, and how far from the Wartlock it is at most, because people are at level 2 around then. */
const SECOND = { level: 2.5, boss: 160 } as const;
const TRIES = 4000, REST = 8, TILES = 300;
const tidy = ({ x, z }: Spot): Spot => ({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });

/** Every tile that people can walk to from the start, or from another spot. It rests after every so many, because the whole land takes up to a second, but not so often that the shrines come late: without them people read that they have the highest level. across: over bridges too, where nothing can be put (`isFree`). Many of those run slantwise and are narrow, so then it also goes from corner to corner, where the corner itself is open. */
function* walkable(land: Land, from: Spot = land.map.spawn, across = false): Generator<void, (at: Spot) => boolean> {
  const { size } = land.map, spawn = land.nearestFree(from.x, from.z), been = new Uint8Array(size * size), next = [Math.floor(spawn.z) * size + Math.floor(spawn.x)], ways = across ? [...SIDES, ...CORNERS] : SIDES;
  been[next[0]!] = 1;
  let looked = 0;
  for (let at = next.pop(); at !== undefined; at = next.pop()) { if (++looked % TILES === 0) yield; for (const [dx, dz] of ways) {
    const x = at % size + dx, z = Math.floor(at / size) + dz, to = z * size + x;
    if (x < 0 || z < 0 || x >= size || z >= size || been[to]) continue;
    // What is shut is asked about once and not from each side.
    if (!(across ? land.canWalk(x + 0.5, z + 0.5) : land.isFree(x + 0.5, z + 0.5))) { been[to] = 2; continue; }
    if (across && dx && dz && !land.canWalk(x + 0.5 - dx / 2, z + 0.5 - dz / 2)) continue;
    been[to] = 1; next.push(to);
  } }
  return ({ x, z }) => been[Math.floor(z) * size + Math.floor(x)] === 1;
}
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Just past the last gate of the first trail, which is still shut when a world begins. */
function beyondHedge(map: Land['map']): Spot | undefined {
  const door = map.places && hedgeOf(map).doors.find(d => d.gate === 'briar');
  return door && { x: door.at[0] + (door.to[0] - door.at[0]) * 3, z: door.at[1] + (door.to[1] - door.at[1]) * 3 };
}

/** New spots for a biome's shrines. `others` are the shrines that stand already. It rests again and again, because looking for them takes up to half a second. */
export function* shrineSpots(adventure: Adventure, biome: Biome, others: readonly Spot[]): Generator<void, Spot[]> {
  if (biome.at) return biome.at(adventure.land).map(tidy);
  const { land } = adventure, { map } = land, { wild, boss, arena, mantis, keyChest, size } = map, out = map.places && biome.near ? hedgeOf(map).doors.find(d => d.gate === 'briar') : undefined, reachable = yield* walkable(land, beyondHedge(map), biome.across), shut = [...keepOut(adventure), ...campCircles(map), ...smallRuinsOn(map).map(({ x, z, wide }) => ({ x, z, radius: wide }))];
  const things = [...adventure.things.values()], brambles = things.some(t => t.kind === 'bramble'), lying = things.filter(t => t.kind === 'pickup'), big = things.filter(t => t.kind !== 'pickup' && t.kind !== 'bramble');
  const trees = new Map<string, Scenery[]>(), cell = (n: number) => n >> 3;
  for (const s of map.scenery) { const key = `${cell(s.x)},${cell(s.z)}`, list = trees.get(key); if (list) list.push(s); else trees.set(key, [s]); }
  const covered = (at: Spot) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const s of trees.get(`${cell(at.x) + a},${cell(at.z) + b}`) ?? []) if (!land.felled.has(s.id) && (hides(s, at.x, at.z) || hides(s, at.x + TALL * 0.669, at.z + TALL * 0.743))) return true; return false; };
  const fits = (at: Spot) => land.isFree(at.x, at.z, OPEN) && biome.holds(land, at) && mistAt(map, at.x, at.z) < MOST_MIST && tileAt(map, at.x, at.z) === 'grass'
    && (!wild || (wild.path(at.x, at.z) > FROM_PATH && wild.shore(at.x, at.z) > FROM_WATER)) && (!boss || far(at, boss) > FROM_BOSS) && (!arena || far(at, arena) > arena.radius + FROM_ARENA) && (!mantis || far(at, mantis) > mantis.radius + FROM_ARENA) && (!keyChest || far(at, keyChest) > FROM_THINGS)
    && (!brambles || toGrove(map, at) > 2) && !shut.some(k => far(k, at) < k.radius + 1.5) && !lying.some(t => far(t, at) < 1.5) && !big.some(t => far(t, at) < (t.kind === 'cairn_slab' || t.kind === 'cairns' || t.kind === 'ruin' ? FROM_THINGS : 5)) && reachable(at) && ENDS.every(end => { const there = { x: at.x + end.x, z: at.z + end.z }; return land.isFree(there.x, there.z, 0.4) && !covered(there); });
  const found: Spot[] = [];
  let looked = 0;
  // Meanwhile something else may have come to lie there.
  const taken = (at: Spot) => { for (const t of adventure.things.values()) if (t.kind !== 'bramble' && far(t, at) < (t.kind === 'pickup' ? 1.5 : 5)) return true; return false; };
  function* throwDarts(dart: () => Spot, apart: number, most: number, where = (_: Spot) => true): Generator<void, void> {
    for (let i = 0; i < TRIES && found.length < most; i++) { const at = dart(); if (at.x > 1 && at.z > 1 && at.x < size - 1 && at.z < size - 1 && ![...others, ...found].some(o => far(o, at) < apart) && where(at)) { if (++looked % REST === 0) yield; if (fits(at) && !taken(at)) found.push(at); } }
  }
  yield;
  // On the wide land the first one waits outside the first trail, and they stand twice as far apart.
  const near = out ? { x: out.at[0], z: out.at[1], from: 6, to: 22 } : biome.near;
  if (near) yield* throwDarts(() => { const way = adventure.random() * Math.PI * 2, r = near.from + adventure.random() * (near.to - near.from); return { x: near.x + Math.sin(way) * r, z: near.z + Math.cos(way) * r }; }, 0, 1);
  const wide = map.places ? APART * 2.6 : APART, anywhere = () => ({ x: adventure.random() * size, z: adventure.random() * size });
  if (biome.parts) {
    // Where a part has no room, it gets none.
    for (const part of biome.parts) { const most = found.length + 1; for (let apart = wide; apart > NEAREST && found.length < most; apart *= 0.8) yield* throwDarts(anywhere, apart, most, at => biome.holds(land, at) && part(land, at)); }
    return found.map(tidy);
  }
  // The second one is on easy ground too where areas have levels. By chance alone one world in four had none but far among enemies of level 4 and up, and that is too much for whoever has just reached level 2.
  if (near && map.wild?.start) yield* throwDarts(anywhere, wide, 2, at => { const level = levelThere(land, at.x, at.z) ?? 1; return level > 1 && level <= SECOND.level && (!boss || far(at, boss) < SECOND.boss); });
  for (let apart = wide; apart > 8 && found.length < SHRINES_EACH; apart *= 0.8) yield* throwDarts(anywhere, apart, SHRINES_EACH);
  return found.map(tidy);
}
