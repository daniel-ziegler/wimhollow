// The Mushroom Hollow: a purple wood that takes the place of one round part of a forest. The rest of that forest keeps
// every tree and its number, so a world saved on it could move here.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { listsKnown } from './ahead';
import { CHUNK, noise, type Wild } from './forest';
import { seeded, type Scenery, type Tile, type WorldMap } from './map';

/** A spot in the Hollow as you see it: tiles to the right of its middle, and tiles up the screen from it. */
type Seen = readonly [right: number, up: number];
export interface Spot { x: number; z: number }

/** Where the middle of the Hollow has been: close to the start on forest-2 and forest-3, and a walk away since then. Everything in it moves along. */
export const NEAR: Spot = { x: 96, z: 90 }, FAR: Spot = { x: 140, z: 116 };
const RADIUS = 23;
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** In each of these, `at` is the middle of the Hollow: `wild.hollowAt` of a land that has one. */
export const spotAt = (at: Spot, right: number, up: number): Spot => ({ x: at.x + right * COS - up * SIN, z: at.z - right * SIN - up * COS });
export const seenFrom = (at: Spot, x: number, z: number): Seen => { const dx = x - at.x, dz = z - at.z; return [dx * COS - dz * SIN, -dx * SIN - dz * COS]; };
/** The same ragged edges wherever the Hollow is. */
const rough = (at: Spot, x: number, z: number, fine: number, salt: number) => noise((x - (at.x - NEAR.x)) * fine, (z - (at.z - NEAR.z)) * fine, salt) - 0.5;

/** Open places that other features use. Nothing solid stands in them, and nothing tall in front of them. */
export const placesIn = (at: Spot) => ({
  /** For the boss: open ground this far to every side, with a few things at its rim to hide behind. */
  boss: { ...spotAt(at, -3, -14.5), radius: 5.5 },
  /** For the cairn puzzle: flat ground this wide and deep, as you see it. */
  cairns: { ...spotAt(at, 12, -8), wide: 8, deep: 6 },
  chest: spotAt(at, 14.5, 5.5),
});

/** 1 in the Hollow and 0 far from it. Its edge, where the ground changes color, is at a half. */
export function hollowness(at: Spot, x: number, z: number): number {
  const far = length(x - at.x, z - at.z);
  // The noise moves its edge by 2.5 at most, so further out or in than this it changes nothing. Most of the land is.
  if (far > RADIUS + 4.6) return 0;
  if (far < RADIUS - 4.6) return 1;
  const ragged = rough(at, x, z, 0.16, 911) * 5;
  return Math.min(1, Math.max(0, (RADIUS + ragged - far) / 4 + 0.5));
}

/** Middle, half its width and half its depth. */
const POOLS: readonly (readonly [right: number, up: number, wide: number, deep: number])[] = [[-8.6, -2, 3.7, 2.8], [-0.6, -5.4, 2, 1.45]];
function pools(at: Spot, x: number, z: number) {
  const [r, u] = seenFrom(at, x, z), ragged = rough(at, x, z, 0.7, 921) * 0.7;
  return Math.min(...POOLS.map(([right, up, wide, deep]) => (length((r - right) / wide, (u - up) / deep) - 1) * deep)) + ragged;
}

// ---- the giant vine ----
/** Where the middle of the vine runs, and how high. It has a tall arch, a low one to duck under, and a loop. */
export const VINE: readonly (readonly [right: number, up: number, high: number])[] = [
  [-21.5, 10, -0.6], [-20, 9.2, 0.35], [-17, 8.4, 0.5], [-14.6, 7.4, 1.7], [-12.4, 6.6, 3.3], [-9.8, 6.1, 3.6], [-7.9, 5.2, 2.2], [-6.7, 4.4, 0.55], [-5.2, 3.6, 0.35], [-3.8, 4, 0.5], [-2.7, 4.3, 0.8],
  [-1.6, 4, 2], [0.3, 3.7, 2.2], [2, 4, 2], [3.1, 4.3, 0.7], [4.4, 3.8, 0.35], [6, 3.1, 0.8], [8, 2.8, 2], [8.6, 2.7, 3.7], [7.1, 2.9, 4.9], [5.4, 3.3, 4], [5.8, 3.9, 2.4], [8, 3.8, 1.35],
  [10, 2.5, 0.5], [11.6, 0.9, 0.35], [13, -0.6, 0.6], [15.2, -1.4, 0.9], [17.4, -2.6, 0.4], [20, -4, 0.35], [21.6, -5, -0.6],
];
/** A thin shoot that leaves the vine and curls up by itself. */
export const SHOOT: typeof VINE = [[-5.6, 3.9, 0.3], [-5.3, 2.7, 0.2], [-4.6, 1.5, 0.22], [-3.4, 0.9, 0.35], [-2.2, 1.1, 0.9], [-1.9, 1.3, 1.6], [-2.5, 1.4, 1.95], [-2.9, 1.3, 1.6], [-2.6, 1.3, 1.35]];
export const VINE_WIDE = 0.45;
export const HEADROOM = 1.1; // an arch lower than this can't be walked under

/** A smooth curve through all the points, at 0 to 1 along it. */
export function along(middle: Spot, points: typeof VINE, t: number): [x: number, y: number, z: number] {
  const at = Math.min(points.length - 1.000001, Math.max(0, t * (points.length - 1))), i = Math.floor(at), k = at - i;
  const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
  const mix = (n: 0 | 1 | 2) => b[n] + 0.5 * k * (c[n] - a[n] + k * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + k * (3 * (b[n] - c[n]) + d[n] - a[n])));
  const { x, z } = spotAt(middle, mix(0), mix(1));
  return [x, mix(2), z];
}

/** The arch that people have to duck under, which runs from side to side as you see it, and the one they walk under upright. */
const LOW_ARCH = { right: 0.3, up: 3.8, wide: 3.4 }, TALL_ARCH = { right: -11.2, up: 6.3, wide: 5 };
/** The ground under these arches is worn bare, which shows that people can go through. */
export function worn(at: Spot, under = [LOW_ARCH, TALL_ARCH]) {
  // No arch wears the ground further out than this, whatever the noise says.
  const arches = under.map(({ right, up, wide }) => ({ ...spotAt(at, right, up), wide, reach: 1.76 * Math.max(wide * 0.42, 2.5) }));
  return (x: number, z: number): number => {
    if (!arches.some(a => Math.abs(x - a.x) < a.reach && Math.abs(z - a.z) < a.reach)) return 0;
    const ragged = rough(at, x, z, 1.3, 931) * 0.5;
    return Math.min(1, Math.max(0, ...arches.map(a => {
      const dx = x - a.x, dz = z - a.z;
      return 1.5 - length((dx * COS - dz * SIN) / (a.wide * 0.42), (dx * SIN + dz * COS) / 2.5) + ragged;
    })));
  };
}
/** From 0 to 1: how far someone here has to duck. Only for looks. */
export function ducking(at: Spot, x: number, z: number): number {
  const [r, u] = seenFrom(at, x, z);
  return Math.abs(r - LOW_ARCH.right) > LOW_ARCH.wide / 2 ? 0 : Math.min(1, Math.max(0, (1.25 - Math.abs(u - LOW_ARCH.up)) / 0.5));
}

// ---- what stands here ----
/** The strange plants, by the number that `look` gives them. */
export const ODD = ['lullcoil', 'gulpbell', 'moonreed', 'pipes', 'starmaw'] as const;
export const ODD_RADIUS = [0.3, 0.6, 0.4, 0.6, 0.7] as const;
const ODD_SPOTS: readonly (readonly [look: number, right: number, up: number, size: number])[] = [
  [0, -14, -2.5, 1.1], [0, 5.5, 13, 0.9], [1, 2.6, -0.6, 1.2], [2, -3.2, -0.9, 1.05], [2, -9, 13.5, 0.9], [3, 8.4, -1, 1.05], [4, 3.2, -4.6, 0.95], [4, -13.5, -12.5, 0.85],
];
/** Caps this wide, and their stems this tall. */
const MUSHROOMS: readonly (readonly [right: number, up: number, wide: number])[] = [[3.4, 8, 1.6], [-8.9, 2.5, 1.2], [-9.5, -18, 1], [16.8, 8, 1.15]];
export const FAMILIES: readonly (readonly [right: number, up: number, count: number, size: number])[] =
  [[-13.2, 3.8, 3, 0.36], [11.4, 6.6, 4, 0.42], [5.6, -10.4, 4, 0.4], [-14.4, -7.4, 5, 0.46], [-10.8, 9.6, 4, 0.4], [-1.2, 14.5, 4, 0.4], [16.4, 3.2, 3, 0.34], [-8.8, -10.6, 3, 0.38]];
/** Trees that make the picture around the vine: right, up, shape and size. The rest are scattered. */
const TREES: readonly (readonly [right: number, up: number, look: number, size: number])[] = [
  [-18.4, 3, 3, 1.15], [-14.2, 12.4, 1, 1.25], [-7, 10.6, 6, 1.2], [-1.4, 9.8, 4, 1.1], [7.4, 10.8, 8, 1.2], [13.2, 10.6, 7, 1.2], [18.2, 3.8, 5, 1.1], [-17.6, -4.6, 2, 1.15], [4.8, -13.6, 7, 0.95], [-11.6, -15, 5, 1],
];

/** Where the vine is too low to walk under: the middles of circles along it. */
export function* lowParts(at: Spot, points: typeof VINE, wide: number): Generator<Spot> {
  let last: readonly [number, number] = [0, 0];
  for (let i = 0; i <= 600; i++) {
    const [x, y, z] = along(at, points, i / 600);
    if (y < -0.3 || y - wide > HEADROOM || length(x - last[0], z - last[1]) < wide) continue;
    last = [x, z];
    yield { x, z };
  }
}

/** Numbers from here on belong to the Hollow. */
export const HOLLOW_FIRST = 100_000;
/** Everything solid in the Hollow. Numbers start far above those of the forest, so that a felled oak never counts as something here. */
function furnish(at: Spot, path: Wild['path']): Scenery[] {
  const FIRST = HOLLOW_FIRST, random = seeded(4242), found: Scenery[] = [];
  const add = (kind: Scenery['kind'], right: number, up: number, radius: number, size: number, look = 0) => found.push({ id: FIRST + found.length, kind, ...spotAt(at, right, up), radius, size, look });
  const { boss, cairns, chest } = placesIn(at), [bossR, bossU] = seenFrom(at, boss.x, boss.z), [cairnR, cairnU] = seenFrom(at, cairns.x, cairns.z), [chestR, chestU] = seenFrom(at, chest.x, chest.z);
  /** Whether something this wide and tall keeps clear of the open places and of what you see in them. */
  const clear = (r: number, u: number, wide: number, tall: number) => {
    const hides = tall * 1.19; // how far up the screen something this tall reaches
    const box = (right: number, up: number, w: number, d: number) => Math.abs(r - right) < w / 2 + wide && u > up - d / 2 - hides - wide * 0.6 && u < up + d / 2 + wide * 0.6;
    return length(r - bossR, u - bossU) > boss.radius + 0.6 && !box(bossR, bossU, boss.radius * 1.7, boss.radius * 1.7) && !box(cairnR, cairnU, cairns.wide, cairns.deep) && !box(chestR, chestU, 2.4, 2.4)
      && POOLS.every(([right, up, w, d]) => !box(right, up, w * 1.2, d * 1.2));
  };
  const room = (x: number, z: number, need: number) => found.every(s => length(s.x - x, s.z - z) > s.radius + need);

  for (const [points, wide] of [[VINE, VINE_WIDE], [SHOOT, 0.2]] as const)
    for (const { x, z } of lowParts(at, points, wide)) found.push({ id: FIRST + found.length, kind: 'vine', x, z, radius: wide + 0.05, size: 1, look: 0 });
  for (const [look, r, u, size] of ODD_SPOTS) add('odd', r, u, ODD_RADIUS[look]! * size, size, look);
  for (const [r, u, wide] of MUSHROOMS) add('mushroom', r, u, wide * 0.3, wide);
  for (const [r, u, count, size] of FAMILIES) for (let i = 0; i < count; i++) {
    // Around the biggest one, a third of a turn and a bit apart.
    const [dx, dz] = ([[0, 0], [-0.74, 0.68], [0.09, -1], [0.61, 0.79], [-0.98, -0.17]] as const)[i]!, away = i ? 0.7 + 0.4 * random() : 0, wide = i ? size * (0.45 + 0.35 * random()) : size;
    add('mushroom', r + dx * away, u + dz * away, wide * 0.35, wide, 1 + (i % 3));
  }
  for (const [r, u, look, size] of TREES) add('hollowtree', r, u, 0.42 * size, size, look);
  // More trees, close together, wherever they don't stand in front of something.
  for (let tries = 0; tries < 2600; tries++) {
    const r = (random() * 2 - 1) * 26, u = (random() * 2 - 1) * 26, look = Math.floor(random() * TREE_LOOKS), size = 0.95 + random() * 0.35, { x, z } = spotAt(at, r, u);
    if (hollowness(at, x, z) < 0.55 || path(x, z) < 2.4 || pools(at, x, z) < 1.8 || !clear(r, u, 2, 4.6)) continue;
    if (!room(x, z, 1.5) || found.some(s => s.kind === 'hollowtree' && length(s.x - x, s.z - z) < 4.3)) continue;
    // The vine and the big mushrooms stay in view, with a way up to them.
    if ((r > -14.5 && r < 10.5 && u < 7 && u > -5.5) || found.some(s => (s.kind === 'odd' || (s.kind === 'mushroom' && s.size > 0.9)) && hiddenBy(at, s, x, z))) continue;
    add('hollowtree', r, u, 0.42 * size, size, look);
  }
  for (let tries = 0, bushes = 0; tries < 900 && bushes < 46; tries++) {
    const r = (random() * 2 - 1) * 25, u = (random() * 2 - 1) * 25, size = 0.8 + random() * 0.45, { x, z } = spotAt(at, r, u);
    // Fewer in the middle, so there is ground to walk on.
    if (length(r, u) < 14 && random() < 0.75) continue;
    if (hollowness(at, x, z) < 0.6 || path(x, z) < 1.9 || pools(at, x, z) < 1.5 || !clear(r, u, 0.9, 0.9) || !room(x, z, 1.35) || (Math.abs(r) < 2.6 && u < 6 && u > -3)) continue;
    add('bush', r, u, 0.45 * size, size, 1 + Math.floor(random() * 3));
    bushes++;
  }
  // Something to hide behind around the boss: stones to the sides and above, where they hide nothing.
  for (const [r, u, size] of [[-5.6, 2.6, 1.3], [-3.2, 5.4, 1.2], [3.6, 5, 1.35], [5.9, 1.2, 1.15], [-6.2, -2, 1.1]] as const) if (room(spotAt(at, bossR + r, bossU + u).x, spotAt(at, bossR + r, bossU + u).z, 0.6)) add('rock', bossR + r, bossU + u, 0.5 * size, size);
  return found;
}
/** How many different trees there are: eight shapes, and each mirrored in another shade. */
export const TREE_LOOKS = 16;
/** Whether a treetop at a spot would hide something behind it. */
function hiddenBy(at: Spot, s: Scenery, x: number, z: number) { const [r, u] = seenFrom(at, x, z), [right, up] = seenFrom(at, s.x, s.z); return Math.abs(r - right) < 2.8 && up > u && up - u < 8; }

/** Where glowcaps grow: beside the mushroom families, on the side that you look from. */
export function glowcapSpots(at: Spot, isFree: (x: number, z: number) => boolean, families = FAMILIES): Spot[] {
  const found: Spot[] = [];
  for (const [r, u] of families) for (const [dr, du] of [[-0.9, -1.5], [1.1, -1.3], [0.1, -1.9], [1.7, -0.4], [-1.8, -0.3]] as const) {
    const spot = spotAt(at, r + dr, u + du);
    if (found.filter(f => length(f.x - spot.x, f.z - spot.z) < 4).length < 2 && isFree(spot.x, spot.z)) found.push(spot);
  }
  return found;
}

export const GREEN_TOP = 6; // oaks end this far below the Hollow, or their green tops would stand in the purple
/** The same forest with the Hollow in it. */
export function withHollow(forest: WorldMap, at: Spot): WorldMap {
  const { size, spawn } = forest, old = forest.wild!, chunks = size / CHUNK, inside = listsKnown() ? [] : furnish(at, old.path);
  const byChunk = new Map<number, Scenery[]>(), key = (cx: number, cz: number) => cz * 1000 + cx;
  for (const s of inside) { const k = key(Math.floor(s.x / CHUNK), Math.floor(s.z / CHUNK)), list = byChunk.get(k); if (list) list.push(s); else byChunk.set(k, [s]); }
  const wild: Wild = {
    path: old.path, hollowAt: at, bare: worn(at), hollow: (x, z) => hollowness(at, x, z),
    shore: (x, z) => (hollowness(at, x, z) > 0 ? pools(at, x, z) : old.shore(x, z)),
    woods: (x, z) => { const h = hollowness(at, x, z); return h > 0 ? old.woods(x, z) * (1 - h) + 0.8 * h : old.woods(x, z); },
    scenery: (cx, cz) => [...old.scenery(cx, cz).filter(s => hollowness(at, s.x, s.z) < 0.3 && (s.kind !== 'oak' || hollowness(at, s.x - SIN * GREEN_TOP, s.z - COS * GREEN_TOP) < 0.3)), ...(byChunk.get(key(cx, cz)) ?? [])],
  };
  const tiles: Tile[] = forest.tiles.map((tile, i) => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    return hollowness(at, x, z) <= 0 ? tile : pools(at, x, z) < -0.1 ? 'water' : old.path(x, z) < 1 ? 'path' : 'grass';
  }), scenery: Scenery[] = [];
  if (!listsKnown()) for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) scenery.push(...wild.scenery(cx, cz));
  const { chest, boss } = placesIn(at);
  return { size, tiles, scenery, spawn, wild, keyChest: chest, boss };
}
