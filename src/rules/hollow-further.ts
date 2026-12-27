// The Mushroom Hollow as hollow-wide.ts made it, further from the start and in a wider forest. The Wartlock lives deeper in it.
// The Hollow moves as one piece, by whole chunks. Where it was, the forest grows as it does everywhere else, and what stands there keeps its number.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { listsKnown } from './ahead';
import { CHUNK, noise, type Wild } from './forest';
import { GREEN_TOP, seenFrom, spotAt, type Spot } from './hollow';
import type { Scenery, Tile, WorldMap } from './map';

const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** How far the Hollow goes, away from the start. */
export const FURTHER: Spot = { x: 16, z: 16 };
/** Where the Wartlock lives, from the middle of the Hollow's second part as you see it, and how far the ground around it is open. Just past the second vine. */
const HOME = { right: -5, up: -19, radius: 5.5 };
/** The open ground beside it for the fight, measured from its home. */
const ARENA = { right: 0.5, up: -6.5, radius: 7.5 };
/** Rocks at the rim, to hide behind. */
const ROCKS: readonly (readonly [right: number, up: number, size: number])[] = [[-6.3, 2.2, 1.3], [-3.4, 5.9, 1.2], [3.8, 5.6, 1.35], [6.6, 1, 1.15], [-6.9, -2.4, 1.1]];
/** How far up the screen a treetop hides what is behind it, and how far to the sides. */
const HIDES = 4.5, CROWN = 0.8;
/** Numbers of rocks that lay in the forest before the Hollow took them along, and of those at the Wartlock's home. */
const TAKEN = 195_000, AT_HOME = 199_000;
/** Numbers of the rocks in shore-rocks.ts. One whose pond went with the Hollow doesn't stay behind. */
const SHORE_ROCKS = [130_000, 140_000] as const;

/** `green` with the Hollow of `from` in it, moved `by` whole chunks. `way` is how far the path of stones is, which everything keeps clear of. */
export function withHollowFurther(green: WorldMap, from: WorldMap, way: (x: number, z: number) => number, by = FURTHER): WorldMap {
  const old = green.wild!, was = from.wild!, { size } = green, chunks = size / CHUNK;
  const moved = ({ x, z }: Spot): Spot => ({ x: x + by.x, z: z + by.z });
  const hollow = (x: number, z: number) => was.hollow!(x - by.x, z - by.z);
  // At the edge, ponds of either side end in a round shore.
  const shore = (x: number, z: number) => {
    const h = hollow(x, z);
    return h <= 0 ? old.shore(x, z) : h >= 1 ? was.shore(x - by.x, z - by.z) : Math.min(old.shore(x, z) + h * 10, was.shore(x - by.x, z - by.z) + (1 - h) * 10);
  };
  const dry = (of: (x: number, z: number) => number) => (x: number, z: number) => (hollow(x, z) > 0 && shore(x, z) < 0.9 ? 99 : of(x, z));

  const second = moved(was.hollowBeyond!), home = spotAt(second, HOME.right, HOME.up), middle = spotAt(home, ARENA.right, ARENA.up);
  const open = (s: Scenery) => [{ ...home, radius: HOME.radius }, { ...middle, radius: ARENA.radius }].some(({ radius, ...at }) => {
    const [right, up] = seenFrom(at, s.x, s.z);
    // The nearest that any part of a tree comes, from its foot to its top.
    return s.kind === 'hollowtree' ? length(right, up > 0 ? up : Math.min(0, up + HIDES)) < radius + CROWN : length(right, up) < radius + s.radius * 0.5;
  });
  /** Whether it stands on the path, or its treetop hides it. */
  const inTheWay = (s: Scenery) => {
    const isTree = s.kind === 'oak' || s.kind === 'hollowtree';
    if (way(s.x, s.z) < (isTree ? 2.1 : 1.5)) return true;
    if (isTree) for (let up = 2; up <= 5; up++) if (way(s.x - SIN * up, s.z - COS * up) < 1.7) return true;
    return false;
  };
  const ofHollow = from.scenery.filter(s => s.look !== undefined).map((s, i): Scenery => ({ ...s, ...moved(s), id: s.id < 100_000 || (s.id >= 120_000 && s.id < 180_000) ? TAKEN + i : s.id })).filter(s => !open(s) && (s.kind === 'vine' || !inTheWay(s)));
  ROCKS.forEach(([right, up, rock], i) => ofHollow.push({ id: AT_HOME + i, kind: 'rock', ...spotAt(home, right, up), radius: 0.5 * rock, size: rock, look: 0 }));
  const byChunk = new Map<string, Scenery[]>();
  for (const s of ofHollow) { const key = `${Math.floor(s.x / CHUNK)},${Math.floor(s.z / CHUNK)}`, list = byChunk.get(key); if (list) list.push(s); else byChunk.set(key, [s]); }
  const stays = (s: Scenery) => hollow(s.x, s.z) < 0.3 && (s.kind !== 'oak' || hollow(s.x - SIN * GREEN_TOP, s.z - COS * GREEN_TOP) < 0.3) && (hollow(s.x, s.z) <= 0 || shore(s.x, s.z) > 0.7)
    && !(s.id >= SHORE_ROCKS[0] && s.id < SHORE_ROCKS[1] && old.shore(s.x, s.z) > 2.5) && !inTheWay(s);

  const inside = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx < chunks && cz < chunks;
  const wild: Wild = {
    ...old, hollow, shore, path: dry(old.path), ...(old.earthen && { earthen: dry(old.earthen) }), hollowAt: moved(was.hollowAt!), hollowBeyond: second, hollowWider: moved(was.hollowWider!),
    bare: (x, z) => Math.max(was.bare!(x - by.x, z - by.z), Math.min(1, Math.max(0, (ARENA.radius - 0.6 - length(x - middle.x, z - middle.z)) / 2 + 0.5 + (noise(x * 0.6, z * 0.6, 971) - 0.5) * 1.2))),
    woods: (x, z) => { const h = hollow(x, z); return h <= 0 ? old.woods(x, z) : old.woods(x, z) * (1 - h) + was.woods(x - by.x, z - by.z) * h; },
    scenery: (cx, cz) => (inside(cx, cz) ? [...old.scenery(cx, cz).filter(stays), ...(byChunk.get(`${cx},${cz}`) ?? [])] : old.scenery(cx, cz)),
  };
  const tiles = green.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    return hollow(x, z) <= 0 ? tile : shore(x, z) < -0.1 ? 'water' : wild.path(x, z) < 1 ? 'path' : 'grass';
  }), scenery: Scenery[] = [];
  if (!listsKnown()) for (let cz = 0; cz < chunks; cz++) for (let cx = 0; cx < chunks; cx++) scenery.push(...wild.scenery(cx, cz));
  return { ...green, tiles, scenery, wild, keyChest: moved(from.keyChest!), boss: { ...home, radius: HOME.radius }, arena: { ...middle, radius: ARENA.radius } };
}
