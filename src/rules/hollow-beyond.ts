// The newer part of the Mushroom Hollow, around the first one and away from the start. It makes the Hollow about twice as wide and deep.
// Everything in the first part stays where it is. There is more room between things here, for walking and for whoever lives there.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { listsKnown } from './ahead';
import { CHUNK, noise, type Wild } from './forest';
import { GREEN_TOP, lowParts, ODD_RADIUS, seenFrom, spotAt, TREE_LOOKS, VINE_WIDE, worn, type Spot, type VINE } from './hollow';
import { seeded, type Scenery, type Tile, type WorldMap } from './map';

/** From the middle of the first part to the middle of all of it: straight down the screen, and how far it reaches from there. */
const AWAY = { x: 17.5, z: 14 }, REACH = 45;
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

// Spots are tiles to the right of the middle and up the screen from it, as in hollow.ts. The first part lies around 3.6 to the left and 22 up.
/** Middle, half its width and half its depth. */
const POOLS: readonly (readonly [right: number, up: number, wide: number, deep: number])[] = [[-19, -5, 4.6, 3], [13, -21, 6, 3.7], [27, 9, 2.5, 1.7], [-7, -36, 3.1, 2.1]];
/** Ground that stays open, as wide to every side. A ring of mushrooms grows around the first. */
const RING = { right: -22, up: -22, wide: 4.6 }, GLADES = [RING, { right: 30, up: -14, wide: 6 }, { right: -4, up: -24, wide: 5 }, { right: -35, up: -6, wide: 4.5 }, { right: 31, up: 22, wide: 4.5 }] as const;
/** The second vine, with two arches to walk under. */
export const VINE_BEYOND: typeof VINE = [
  [-9.4, -14.6, -0.6], [-7.6, -13.6, 0.35], [-5, -12.9, 0.55], [-2.4, -12, 1.8], [0.2, -11.2, 3.3], [2.8, -11, 3.5], [5.2, -10, 2.1], [6.8, -9, 0.5], [9, -8.6, 0.35], [11.4, -9.4, 0.5], [13.4, -9.2, 1.7],
  [15.6, -8, 3.4], [18.2, -7.4, 4], [20.8, -7, 3.1], [22.8, -5.8, 1.1], [24.6, -5, 0.35], [27, -5.4, 0.5], [29, -4.4, 0.35], [30.6, -3.4, -0.6],
];
const ARCHES = [{ right: 1.5, up: -11.1, wide: 5 }, { right: 18, up: -7.4, wide: 5.4 }];
/** Strange plants, by their number in ODD. */
const ODD_SPOTS: readonly (readonly [look: number, right: number, up: number, size: number])[] = [
  [2, -14.2, -9, 1.05], [0, -25, -2, 1.15], [4, -17, -11.5, 0.9], [2, 20, -23.6, 1.1], [3, 5.6, -24, 1], [1, 9, -14.4, 1.1], [0, 23.4, -13, 1], [2, 30.4, 7.4, 0.95], [4, 24, 14, 0.9], [1, -30, 5, 1.05], [3, -30, -13, 1], [0, -12, -33, 1.05], [4, -2, -38, 0.85], [1, 21, -33, 1], [3, 36, 2, 0.95],
];
/** Mushrooms as big as trees: how wide their caps are. */
const MUSHROOMS: readonly (readonly [right: number, up: number, wide: number])[] = [[-10, -3, 1.45], [24, 2.6, 1.3], [-28, -31, 1.5], [6, -31, 1.25], [35, -23, 1.4], [-37, 3, 1.2], [27, 27, 1.2]];
/** Groups of small ones, where glowcaps grow. */
export const FAMILIES_BEYOND: readonly (readonly [right: number, up: number, count: number, size: number])[] = [[-25.5, -8.6, 4, 0.42], [7, -4.4, 4, 0.4], [20.6, -17, 5, 0.46], [-14, -27, 4, 0.4], [14, -30, 4, 0.42], [36.4, -8, 3, 0.38], [28.5, 14, 4, 0.4], [-33, 12, 3, 0.36]];
/** Fireflies: middle, how many, and how far apart. */
export const SWARMS_BEYOND: readonly (readonly [right: number, up: number, count: number, spread: number])[] = [[-19, -5, 6, 3], [13, -20, 7, 4], [-22, -22, 5, 3], [30, -14, 4, 4], [2, -11, 4, 2.4], [27, 9, 3, 2], [-7, -35, 4, 2.6]];

/** Numbers from here on belong to this part. */
export const BEYOND_FIRST = 110_000;

/** The same land with the bigger Hollow. */
export function withHollowBeyond(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land, chunks = size / CHUNK, first = old.hollow!, at: Spot = { x: old.hollowAt!.x + AWAY.x, z: old.hollowAt!.z + AWAY.z };
  const beyond = (x: number, z: number) => {
    const far = length(x - at.x, z - at.z);
    // The noise moves its edge by 3 at most, so further out or in than this it changes nothing.
    return far > REACH + 5.1 ? 0 : far < REACH - 5.1 ? 1 : Math.min(1, Math.max(0, (REACH + (noise(x * 0.16, z * 0.16, 951) - 0.5) * 6 - far) / 4 + 0.5));
  };
  const hollow = (x: number, z: number) => Math.max(first(x, z), beyond(x, z));
  const pools = (x: number, z: number) => {
    const [r, u] = seenFrom(at, x, z);
    return Math.min(...POOLS.map(([right, up, wide, deep]) => (length((r - right) / wide, (u - up) / deep) - 1) * deep)) + (noise(x * 0.7, z * 0.7, 961) - 0.5) * 0.9;
  };
  const shore = (x: number, z: number) => {
    if (first(x, z) > 0) return old.shore(x, z);
    const h = beyond(x, z);
    // A lake of the forest that reaches in here ends in a round shore.
    return h <= 0 ? old.shore(x, z) : h < 1 ? Math.min(pools(x, z), old.shore(x, z) + h * 10) : pools(x, z);
  };

  // ---- what stands here ----
  const random = seeded(5151), found: Scenery[] = [], known = land.scenery.filter(s => first(s.x, s.z) > 0);
  const add = (kind: Scenery['kind'], right: number, up: number, radius: number, big: number, look = 0) => found.push({ id: BEYOND_FIRST + found.length, kind, ...spotAt(at, right, up), radius, size: big, look });
  for (const { x, z } of lowParts(at, VINE_BEYOND, VINE_WIDE)) found.push({ id: BEYOND_FIRST + found.length, kind: 'vine', x, z, radius: VINE_WIDE + 0.05, size: 1, look: 0 });
  for (const [look, r, u, big] of ODD_SPOTS) add('odd', r, u, ODD_RADIUS[look]! * big, big, look);
  for (const [r, u, wide] of MUSHROOMS) add('mushroom', r, u, wide * 0.3, wide);
  for (const [r, u, count, big] of FAMILIES_BEYOND) for (let i = 0; i < count; i++) {
    const [dx, dz] = ([[0, 0], [-0.74, 0.68], [0.09, -1], [0.61, 0.79], [-0.98, -0.17]] as const)[i]!, away = i ? 0.7 + 0.4 * random() : 0, wide = i ? big * (0.45 + 0.35 * random()) : big;
    add('mushroom', r + dx * away, u + dz * away, wide * 0.35, wide, 1 + (i % 3));
  }
  // The ring, with gaps wide enough to walk through.
  for (const [dx, dz] of [[1, 0], [0.7, 0.71], [0.05, 1], [-0.68, 0.73], [-1, 0.08], [-0.75, -0.66], [0.02, -1], [0.72, -0.69]] as const) { const wide = 0.42 + 0.2 * random(); add('mushroom', RING.right + dx * RING.wide, RING.up + dz * RING.wide, wide * 0.35, wide, 1 + Math.floor(random() * 3)); }

  /** Whether something this wide and tall keeps clear of the open places, and of what you see in them. */
  const clear = (r: number, u: number, wide: number, tall: number) => {
    const hides = tall * 1.19, box = (right: number, up: number, w: number, d: number) => Math.abs(r - right) < w + wide && u > up - d - hides - wide * 0.6 && u < up + d + wide * 0.6;
    return POOLS.every(([right, up, w, d]) => !box(right, up, w * 0.6, d * 0.6)) && GLADES.every(g => length(r - g.right, u - g.up) > g.wide + 0.8 && !box(g.right, g.up, g.wide * 0.6, g.wide * 0.6)) && ARCHES.every(a => !box(a.right, a.up, a.wide * 0.4, 0.8));
  };
  const all = () => [...known, ...found], room = (x: number, z: number, need: number) => all().every(s => length(s.x - x, s.z - z) > s.radius + need);
  /** Only on the new ground: not where the first part already is, and not on the path. */
  const open = (x: number, z: number) => beyond(x, z) > 0.55 && first(x, z) < 0.4 && old.path(x, z) > 2.4;
  const shows = (s: Scenery) => s.kind === 'odd' || (s.kind === 'mushroom' && s.size > 0.9);
  for (let tries = 0; tries < 5200 && !listsKnown(); tries++) {
    const r = (random() * 2 - 1) * 48, u = (random() * 2 - 1) * 48, look = Math.floor(random() * TREE_LOOKS), big = 0.95 + random() * 0.4, { x, z } = spotAt(at, r, u);
    if (!open(x, z) || pools(x, z) < 1.8 || !clear(r, u, 2, 4.6) || !room(x, z, 1.5)) continue;
    // Close together along the rim, so that it is a wood you go into, and farther apart inside.
    const apart = length(x - at.x, z - at.z) > REACH - 8 ? 4.4 : 6;
    if (all().some(s => s.kind === 'hollowtree' && length(s.x - x, s.z - z) < apart)) continue;
    if (found.some(s => { if (!shows(s)) return false; const [right, up] = seenFrom(at, s.x, s.z); return Math.abs(r - right) < 2.8 && up > u && up - u < 7; })) continue;
    add('hollowtree', r, u, 0.42 * big, big, look);
  }
  for (let tries = 0, bushes = 0; tries < 1600 && bushes < 70 && !listsKnown(); tries++) {
    const r = (random() * 2 - 1) * 47, u = (random() * 2 - 1) * 47, big = 0.8 + random() * 0.45, { x, z } = spotAt(at, r, u);
    if (!open(x, z) || pools(x, z) < 1.5 || !clear(r, u, 0.9, 0.9) || !room(x, z, 1.35)) continue;
    add('bush', r, u, 0.45 * big, big, 1 + Math.floor(random() * 3));
    bushes++;
  }
  for (let tries = 0, rocks = 0; tries < 300 && rocks < 12 && !listsKnown(); tries++) {
    const r = (random() * 2 - 1) * 42, u = (random() * 2 - 1) * 42, big = 0.9 + random() * 0.45, { x, z } = spotAt(at, r, u);
    if (!open(x, z) || pools(x, z) < 1.2 || !clear(r, u, 0.7, 0.7) || !room(x, z, 1.2)) continue;
    add('rock', r, u, 0.5 * big, big);
    rocks++;
  }

  const byChunk = new Map<string, Scenery[]>();
  for (const s of found) { const key = `${Math.floor(s.x / CHUNK)},${Math.floor(s.z / CHUNK)}`, list = byChunk.get(key); if (list) list.push(s); else byChunk.set(key, [s]); }
  /** Green trees and stones make way for it. Whatever belongs to the first part stays. */
  const stays = (s: Scenery) => s.look !== undefined || (hollow(s.x, s.z) < 0.3 && (s.kind !== 'oak' || hollow(s.x - SIN * GREEN_TOP, s.z - COS * GREEN_TOP) < 0.3));
  const under = worn(at, ARCHES);
  const wild: Wild = {
    ...old, hollow, shore, hollowBeyond: at,
    bare: (x, z) => Math.max(old.bare?.(x, z) ?? 0, under(x, z)),
    woods: (x, z) => { const h = beyond(x, z); return first(x, z) > 0 ? old.woods(x, z) : old.woods(x, z) * (1 - h) + 0.8 * h; },
    scenery: (cx, cz) => [...old.scenery(cx, cz).filter(stays), ...(byChunk.get(`${cx},${cz}`) ?? [])],
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    return beyond(x, z) <= 0 || first(x, z) > 0 ? tile : shore(x, z) < -0.1 ? 'water' : tile === 'path' ? 'path' : 'grass';
  }), scenery: Scenery[] = [];
  if (!listsKnown()) for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) scenery.push(...wild.scenery(cx, cz));
  return { ...land, tiles, scenery, wild };
}
