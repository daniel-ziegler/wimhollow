// The third and largest part of the Mushroom Hollow, down the screen from the others and to both sides. With it the Hollow has three times the ground.
// Everything that was in it stays where it is. The new ground has places of its own to find, with groves and open ground between them:
// a grove of giant mushrooms on the left, a garden of pools on the right, a third vine to walk under, a lake, a ring of boulders,
// a dense wood with a glade hidden in it, and a wide fairy ring at the far end.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { listsKnown } from './ahead';
import { CHUNK, noise, type Wild } from './forest';
import { FAMILIES, GREEN_TOP, lowParts, ODD_RADIUS, seenFrom, spotAt, TREE_LOOKS, VINE, VINE_WIDE, worn, type Spot } from './hollow';
import { BEYOND_FIRST, FAMILIES_BEYOND, VINE_BEYOND } from './hollow-beyond';
import { seeded, type Scenery, type Tile, type WorldMap } from './map';

/** The middle that everything here is measured from. */
export const MIDDLE: Spot = { x: 178, z: 168 };
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

// Spots are tiles to the right of the middle and up the screen from it, as in hollow.ts. The older parts lie around 10 to the right and 42 up, and reach 45 from there.
/** Round pieces that melt into one shape with bays. */
const PIECES: readonly (readonly [right: number, up: number, reach: number])[] = [[0, 4, 57], [-3, -35, 42], [57, 27, 36], [-61, 11, 36]];
/** How softly two of them join, in tiles. */
const MELT = 12;
/** Middle, half its width and half its depth. The ponds of the forest that lie here stay too. */
const POOLS: readonly (readonly [right: number, up: number, wide: number, deep: number])[] = [[19, -29, 9, 5.2], [27.5, -25.6, 4.4, 3], [54, 24, 4.2, 2.7], [63, 16.5, 3.2, 2.1], [52, 11.5, 2.6, 1.7], [66.5, 25, 2, 1.4], [-49, -4, 3.6, 2.3], [-14, -34, 2.4, 1.6]];
/** Ground that stays open, as wide to every side. */
const RING = { right: -5, up: -67.6, wide: 7.3 }, HIDDEN = { right: -25, up: -47, wide: 5 }, STONES = { right: 18, up: -50, wide: 7 };
const GLADES = [RING, HIDDEN, STONES, { right: 58, up: 19, wide: 4 }, { right: -57, up: 9, wide: 5 }, { right: -6, up: -21, wide: 6.5 }, { right: 40, up: -12, wide: 6 }, { right: -35, up: -20, wide: 5.5 }] as const;
/** Around the hidden glade trees stand close together, this far out. */
const DEEP_WOOD = 17;
/** The third vine, with three arches, the tallest in the middle. */
const VINE_WIDER: typeof VINE = [
  [-27.6, -9.4, -0.6], [-25.8, -9.8, 0.35], [-23.2, -10.6, 0.5], [-20.8, -10.4, 1.9], [-18.2, -9.6, 3.4], [-15.4, -9.4, 3.3], [-12.8, -10, 1.8], [-11, -11, 0.45], [-8.6, -11.4, 0.35], [-6.4, -10.8, 0.6], [-4, -9.8, 2.6],
  [-1, -9, 4.4], [2.2, -8.8, 4.9], [5.4, -9.2, 4.2], [8.2, -10.2, 2.3], [10, -11, 0.5], [12.6, -11.4, 0.35], [15.2, -11, 0.5], [17.6, -10, 1.8], [20.2, -9, 3.2], [22.8, -8.8, 3], [25.2, -9.6, 1.5], [27, -10.4, 0.4], [29.4, -10.6, 0.35], [31.2, -10, -0.6],
];
/** The same where a stone path runs across its left end, on the divided land: it comes out of the ground beside the path. Only the drawing uses this. What stood on the path before keeps its numbers and is taken away when a world starts (features/hollow.ts), so the land keeps its name. */
const VINE_BY_PATH: typeof VINE = [[-23, -10.6, -0.6], [-22.1, -10.6, 0.35], ...VINE_WIDER.slice(3)];
/** And the second vine, whose first arch there is a little wider, so that it comes down beside the stone path and not on its edge. */
const VINE_OVER_PATH: typeof VINE = VINE_BEYOND.map((p, i) => (i === 6 ? [p[0], p[1], 2.7] : i === 7 ? [p[0], p[1], 1.8] : p));
const ARCHES = [{ right: -16.8, up: -9.5, wide: 5 }, { right: 2, up: -8.9, wide: 8 }, { right: 21.4, up: -8.9, wide: 5 }];
/** Strange plants, by their number in ODD. */
const ODD_SPOTS: readonly (readonly [look: number, right: number, up: number, size: number])[] = [
  // One of each kind of place has its own: reeds by the lake, bells and coils in the garden of pools, a great star in the fairy ring.
  [4, RING.right, RING.up + 0.5, 1.5], [2, 9, -34.6, 1.15], [2, 28.6, -33, 1.05], [2, 12.6, -23.4, 0.95], [1, 49, 18.4, 1.15], [0, 59.4, 26, 1.1], [1, 68, 20, 1], [2, 57.4, 12, 1], [0, 47, 9, 0.95], [3, 62.6, 9, 1.05], [2, -53.6, -5.8, 1.05],
  [3, HIDDEN.right - 0.4, HIDDEN.up + 1.4, 1.15], [0, 40.6, -9.6, 1.1], [4, -35, -19, 0.95], [1, -6.4, -19, 1.15], [3, 31, -41, 1], [0, -15, -57, 1], [1, 35, -36, 1], [4, -44, 22, 0.95],
];
/** Mushrooms as big as trees: how wide their caps are. Most of them are the grove on the left. */
const MUSHROOMS: readonly (readonly [right: number, up: number, wide: number])[] = [
  [-57, 18, 2], [-64.6, 11.6, 1.5], [-49, 14, 1.45], [-65.4, 2, 1.7], [-50, 4.6, 1.2], [-58, -4, 1.6], [-70, 17, 1.25], [-46, 24, 1.3], [-57, 27, 1.35],
  [43, -20, 1.4], [7, -57.4, 1.35], [-20, -27, 1.3], [37, 1, 1.25], [-31, -4, 1.25], [14, -64, 1.3], [70, 9, 1.2],
];
/** Groups of small ones, where glowcaps grow. */
const FAMILIES_WIDER: typeof FAMILIES = [[-53, 10.4, 4, 0.44], [-61, 5.6, 4, 0.4], [-43, -12, 4, 0.42], [33, -21, 4, 0.42], [61.6, 21.4, 5, 0.44], [47, 15.6, 3, 0.38], [-11, -42, 4, 0.42], [-20, -38, 4, 0.4], [28, -38, 4, 0.42], [8, -20, 3, 0.38], [8.6, -43, 4, 0.4]];
/** Fireflies: middle, how many, and how far apart. */
export const SWARMS_WIDER: readonly (readonly [right: number, up: number, count: number, spread: number])[] = [[19, -29, 9, 6], [-57, 9, 8, 6], [57, 18, 8, 6], [2, -9, 5, 3], [RING.right, RING.up, 8, 5.5], [HIDDEN.right, HIDDEN.up, 6, 3], [40, -12, 4, 4], [-35, -20, 4, 4]];
/** Boulders in a wide, broken ring: from its middle, and how big. */
const BOULDERS: readonly (readonly [right: number, up: number, size: number])[] = [[-6.4, 1.6, 1.5], [-4.6, 5.2, 1.25], [-0.4, 7, 1.7], [4.4, 5.8, 1.3], [6.9, 2, 1.55], [6.4, -3.4, 1.2], [-6.6, -3.6, 1.1], [1.4, 1, 0.85]];

/** Numbers from here on belong to this part. */
export const WIDER_FIRST = 180_000;
/** The low parts of the third and the second vine that lay on the stone path of the divided land, where neither is drawn low any more. */
export const VINE_ON_PATH = [...Array.from({ length: 10 }, (_, i) => WIDER_FIRST + i), ...[14, 15, 16, 17].map(i => BEYOND_FIRST + i)];

/** The parts of the Hollow that a land has, oldest first: the middle of each, and the mushroom families, vines and fireflies that are measured from it. */
export const partsOf = ({ hollowAt, hollowBeyond, hollowWider, drops }: Pick<Wild, 'hollowAt' | 'hollowBeyond' | 'hollowWider' | 'drops'> = {}) => [
  ...(hollowAt ? [{ at: hollowAt, families: FAMILIES, vine: VINE }] : []), ...(hollowBeyond ? [{ at: hollowBeyond, families: FAMILIES_BEYOND, vine: drops ? VINE_OVER_PATH : VINE_BEYOND }] : []), ...(hollowWider ? [{ at: hollowWider, families: FAMILIES_WIDER, vine: drops ? VINE_BY_PATH : VINE_WIDER }] : []),
];

/** Further from its middle than this, a spot is far outside every piece, however softly they join. */
const FAR_OUT = Math.max(...PIECES.map(([right, up, reach]) => length(right, up) + reach)) + PIECES.length * MELT * 0.25 + 10;
/** Tiles from a spot out to the edge of the new shape. Below 0 is outside it, and -99 far away. */
function depth(x: number, z: number): number {
  if (length(x - MIDDLE.x, z - MIDDLE.z) > FAR_OUT) return -99;
  const [r, u] = seenFrom(MIDDLE, x, z);
  let deep = -99;
  for (const [right, up, reach] of PIECES) {
    const here = reach - length(r - right, u - up), mix = Math.max(0, MELT - Math.abs(deep - here)) / MELT;
    deep = Math.max(deep, here) + mix * mix * MELT * 0.25;
  }
  return deep;
}

/** Tiles to the shore of the nearest pool of this part, also where an older part begins and doesn't draw it. */
export const poolsAt = (x: number, z: number) => {
  const [r, u] = seenFrom(MIDDLE, x, z);
  return Math.min(...POOLS.map(([right, up, wide, deep]) => (length((r - right) / wide, (u - up) / deep) - 1) * deep)) + (noise(x * 0.6, z * 0.6, 1021) - 0.5) * 1.1;
};

/** The same land with the widest Hollow. */
export function withWiderHollow(land: WorldMap): WorldMap {
  const at = MIDDLE, pools = poolsAt, old = land.wild!, { size } = land, chunks = size / CHUNK, first = old.hollow!;
  const wider = (x: number, z: number) => {
    const deep = depth(x, z);
    // The noise moves its edge by 3.5 at most, so further out or in than this it changes nothing.
    return deep < -5.6 ? 0 : deep > 5.6 ? 1 : Math.min(1, Math.max(0, (deep + (noise(x * 0.14, z * 0.14, 1011) - 0.5) * 7) / 4 + 0.5));
  };
  const hollow = (x: number, z: number) => Math.max(first(x, z), wider(x, z));
  const shore = (x: number, z: number) => (first(x, z) > 0 || wider(x, z) <= 0 ? old.shore(x, z) : Math.min(old.shore(x, z), pools(x, z)));

  // ---- what stands here ----
  const random = seeded(6161), found: Scenery[] = [];
  const add = (kind: Scenery['kind'], right: number, up: number, radius: number, big: number, look = 0) => found.push({ id: WIDER_FIRST + found.length, kind, ...spotAt(at, right, up), radius, size: big, look });
  for (const { x, z } of lowParts(at, VINE_WIDER, VINE_WIDE)) found.push({ id: WIDER_FIRST + found.length, kind: 'vine', x, z, radius: VINE_WIDE + 0.05, size: 1, look: 0 });
  for (const [look, r, u, big] of ODD_SPOTS) add('odd', r, u, ODD_RADIUS[look]! * big, big, look);
  for (const [r, u, wide] of MUSHROOMS) add('mushroom', r, u, wide * 0.3, wide);
  for (const [r, u, count, big] of FAMILIES_WIDER) for (let i = 0; i < count; i++) {
    const [dx, dz] = ([[0, 0], [-0.74, 0.68], [0.09, -1], [0.61, 0.79], [-0.98, -0.17]] as const)[i]!, away = i ? 0.7 + 0.4 * random() : 0, wide = i ? big * (0.45 + 0.35 * random()) : big;
    add('mushroom', r + dx * away, u + dz * away, wide * 0.35, wide, 1 + (i % 3));
  }
  // The fairy ring, uneven, with gaps wide enough to walk through.
  for (const [dx, dz] of [[1, 0.04], [0.88, 0.46], [0.52, 0.85], [0.03, 1.02], [-0.47, 0.9], [-0.87, 0.52], [-1.02, 0], [-0.84, -0.5], [-0.5, -0.88], [0.06, -0.98], [0.5, -0.84], [0.9, -0.45]] as const) { const wide = 0.42 + 0.3 * random(); add('mushroom', RING.right + dx * (RING.wide - 0.9), RING.up + dz * (RING.wide - 0.9), wide * 0.35, wide, 1 + Math.floor(random() * 3)); }
  for (const [r, u, big] of BOULDERS) add('rock', STONES.right + r, STONES.up + u, 0.5 * big, big);

  const isGreen = (s: Scenery) => s.look === undefined;
  /** Rocks of the forest stay where they lie, as rocks of the Hollow, unless something new stands there. */
  const turned = land.scenery.filter(s => isGreen(s) && s.kind === 'rock' && hollow(s.x, s.z) >= 0.3 && pools(s.x, s.z) > 0.6 && found.every(o => length(o.x - s.x, o.z - s.z) > o.radius + s.radius + 1.2)
    && GLADES.every(g => { const [r, u] = seenFrom(at, s.x, s.z); return length(r - g.right, u - g.up) > g.wide; })).map((s): Scenery => ({ ...s, look: 0 }));
  const known = [...turned, ...land.scenery.filter(s => !isGreen(s) && wider(s.x, s.z) > 0)];
  /** Whether something this wide and tall keeps clear of the open places, and of what you see in them. */
  const clear = (r: number, u: number, wide: number, tall: number) => {
    const hides = tall * 1.19, box = (right: number, up: number, w: number, d: number) => Math.abs(r - right) < w + wide && u > up - d - hides - wide * 0.6 && u < up + d + wide * 0.6;
    return POOLS.every(([right, up, w, d]) => !box(right, up, w * 0.9, d * 0.8)) && GLADES.every(g => length(r - g.right, u - g.up) > g.wide + 0.8 && !box(g.right, g.up, g.wide * 0.85, g.wide * 0.85)) && ARCHES.every(a => !box(a.right, a.up, a.wide * 0.5, 2.5));
  };
  const room = (x: number, z: number, need: number) => { const free = (s: Scenery) => length(s.x - x, s.z - z) > s.radius + need; return found.every(free) && known.every(free); };
  /** Only on the new ground, and off the path. */
  const open = (x: number, z: number) => wider(x, z) > 0.55 && first(x, z) < 0.4 && old.path(x, z) > 2.4;
  /** A spot by chance anywhere in the new part. */
  const dart = () => ({ r: (random() * 2 - 1) * 86, u: -80 + random() * 135 });
  const showy = found.filter(s => s.kind === 'odd' || (s.kind === 'mushroom' && s.size > 0.9)).map(s => ({ up: seenFrom(at, s.x, s.z)[1], right: seenFrom(at, s.x, s.z)[0], wide: 2.6 + (s.kind === 'mushroom' ? s.size * 0.8 : 0) }));
  const trees = known.filter(s => s.kind === 'hollowtree');
  for (let tries = 0; tries < 15000 && !listsKnown(); tries++) {
    const { r, u } = dart(), look = Math.floor(random() * TREE_LOOKS), big = 0.95 + random() * 0.4, { x, z } = spotAt(at, r, u);
    if (!open(x, z) || shore(x, z) < 1.8 || !clear(r, u, 2, 4.6)) continue;
    // Close together along the rim and in the deep wood. Elsewhere there are groves, and open ground between them.
    const dense = depth(x, z) < 7 || length(r - HIDDEN.right, u - HIDDEN.up) < DEEP_WOOD, apart = dense ? 4.5 : 5 + 5.5 * noise(x * 0.06, z * 0.06, 1031);
    if (trees.some(s => length(s.x - x, s.z - z) < apart) || showy.some(({ right, up, wide }) => Math.abs(r - right) < wide && up > u && up - u < 7) || !room(x, z, 1.5)) continue;
    add('hollowtree', r, u, 0.42 * big, big, look);
    trees.push(found.at(-1)!);
  }
  for (let tries = 0, bushes = 0; tries < 3000 && bushes < 120 && !listsKnown(); tries++) {
    const { r, u } = dart(), big = 0.8 + random() * 0.45, { x, z } = spotAt(at, r, u);
    if (!open(x, z) || shore(x, z) < 1.5 || !clear(r, u, 0.9, 0.9) || !room(x, z, 1.35)) continue;
    add('bush', r, u, 0.45 * big, big, 1 + Math.floor(random() * 3));
    bushes++;
  }

  const lying = new Map(turned.map(s => [s.id, s])), byChunk = new Map<string, Scenery[]>();
  for (const s of found) { const key = `${Math.floor(s.x / CHUNK)},${Math.floor(s.z / CHUNK)}`, list = byChunk.get(key); if (list) list.push(s); else byChunk.set(key, [s]); }
  /** Green trees and bushes make way. Whatever belongs to the older parts stays. */
  const stays = (s: Scenery) => !isGreen(s) || (hollow(s.x, s.z) < 0.3 && (s.kind !== 'oak' || hollow(s.x - SIN * GREEN_TOP, s.z - COS * GREEN_TOP) < 0.3));
  const under = worn(at, ARCHES), inside = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < chunks && cz < chunks;
  const wild: Wild = {
    ...old, hollow, shore, hollowWider: at,
    bare: (x, z) => Math.max(old.bare?.(x, z) ?? 0, under(x, z)),
    woods: (x, z) => { const h = wider(x, z); return first(x, z) > 0 ? old.woods(x, z) : old.woods(x, z) * (1 - h) + 0.8 * h; },
    // Past the edge of the world numbers can match those of real rocks.
    scenery: (cx, cz) => (inside(cx, cz) ? [...old.scenery(cx, cz).flatMap(s => { const rock = lying.get(s.id); return rock ? [rock] : stays(s) ? [s] : []; }), ...(byChunk.get(`${cx},${cz}`) ?? [])] : old.scenery(cx, cz)),
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    return wider(x, z) <= 0 || first(x, z) > 0 || tile !== 'grass' ? tile : shore(x, z) < -0.1 ? 'water' : tile;
  }), scenery: Scenery[] = [];
  if (!listsKnown()) for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) scenery.push(...wild.scenery(cx, cz));
  return { ...land, tiles, scenery, wild };
}
