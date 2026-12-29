// Small islands with one enemy camp each, for the page where camps are tried (/?test=camps). Only the ground is here. Who lives there and what happens is in features/isles/.
import type { LandmarkLook } from './things';
import type { Deck } from './decks';
import { atRockFace, stepDown } from './divided-land';
import { chance, CHUNK, noise } from './forest';
import { type Scenery, type SceneryKind, type Tile, type WorldMap } from './map';
import { meadow } from './meadow';
import { along } from './trail';

/** Each island has a square of its own in the sea, so many tiles wide, three in a row. */
export const CELL = 64;
/** How high the first step of a camp on a hill is, in tiles. Each further one is a little higher. */
const STEP_HIGH = 1.9;
const ROW = 3, SIZE = CELL * ROW;
/** So many tiles to the right on the screen, and so many up. */
export type At = readonly [right: number, up: number];
/** A strip of ground from one spot to another, this wide to each side. A round place has the same spot twice. */
type Strip = readonly [right: number, up: number, toRight: number, toUp: number, wide: number];
interface Ground {
  /** Where people arrive, at the lower end. */
  readonly begins: At;
  readonly ground: readonly Strip[];
  /** Water inside of it. */
  readonly ponds?: readonly Strip[];
  /** Boardwalks over the water, from spot to spot, each two tiles and a half wide. The camp lays the planks by itself. */
  readonly boards?: readonly (readonly [fromRight: number, fromUp: number, toRight: number, toUp: number])[];
  /** A path of bare earth, from spot to spot. */
  readonly paths: readonly (readonly At[])[];
  /** Purple ground, like the Mushroom Hollow. */
  readonly hollow?: true;
  /** The same in one place only, right, up and how far. */
  readonly darkness?: readonly [right: number, up: number, radius: number];
  /** Its edge is of rocks, without trees. */
  readonly rocky?: true;
  /** Where the ground steps up, from the right end to the left one: a rock face, with stairs where a path crosses it. Everyone walks on flat ground, see drops.ts. */
  readonly rims?: readonly (readonly At[])[];
  /** What the stairs of each rim are made of, by whoever lives there. */
  readonly stairs?: readonly LandmarkLook[];
  /** Where no bush or tree grows by itself, such as along a palisade. */
  readonly bare?: readonly Strip[];
  /** What grows or lies there. The camp puts up the mushrooms, because only the Mushroom Hollow itself has them as scenery. */
  readonly stands: readonly (readonly [right: number, up: number, kind: SceneryKind, size?: number])[];
}
export const ISLE_IDS = ['watch', 'lamps', 'quiet', 'harbour', 'terraces', 'den', 'court'] as const;
export type IsleId = (typeof ISLE_IDS)[number];
export const isIsle = (value: unknown): value is IsleId => ISLE_IDS.some(id => id === value);

export const GROUNDS: { readonly [I in IsleId]: Ground } = {
  watch: {
    begins: [0, -25], ground: [[0, -25, 0, -20, 5.6], [0, -10, 0, -7, 10.6], [0, 0, 0, 6, 10.4], [0, 15, 0, 16.6, 8.4]],
    paths: [[[0, -29], [0, -13], [1.6, -8.6], [4.8, -5], [4.8, -0.6], [1.4, 3.6], [-4.8, 7.4], [-4.8, 12], [-1.6, 14.4], [1.6, 14.2], [1.6, 16.6], [-1.6, 16.6]]],
    stairs: ['stairlogs', 'stairlogs'],
    rims: [[[10.9, -3.4], [6, -2.2], [0, -1.8], [-6, -2.3], [-10.9, -3.6]], [[10.4, 8.8], [5.4, 10.2], [0, 10.8], [-5.4, 10.4], [-10.4, 9]]],
    stands: [[-9.6, -4.6, 'rock', 1.2], [9.8, -4.5, 'rock', 1.3], [-9.4, 7.6, 'rock', 1.3], [9.5, 7.5, 'rock', 1.2], [-8.6, -11.6, 'bush'], [8.8, 0.6, 'bush'], [-7.4, 20.4, 'bush'], [7.6, 18, 'bush'], [-8.4, 12.6, 'rock', 0.8]],
  },
  lamps: {
    begins: [0, -25],
    // Where they land, a ledge of rock at the left, an island at the right, a dark hollow far up, and the leader's hill between them. Narrow ways join them, so that one can go round.
    ground: [[0, -25, 0, -20, 4.8], [0, -14, 0, -12, 7.2], [-6, -13, -15, -13, 3.8], [-18, -5, -17.4, -2, 6.6], [-16.6, 2, -14.6, 8, 2.4], [-14, 13, -13, 14, 6.6], [-9, 11, -5, 9, 2.4], [5, -12, 15, -10, 1.9], [19, -9, 20, -7, 6.4], [18, -4, 8, 5, 1.9], [0.2, 1.6, 0.4, 8, 8]],
    paths: [[[0, -28], [0, -12], [0, 5], [-1.6, 6.2], [1.6, 6.2], [1.6, 8.6], [-1.6, 8.6]], [[0, -13], [-9, -13.4], [-16, -12.6], [-16.4, -4], [-15, 5], [-13.5, 13], [-6, 9.6], [0, 6]], [[0, -12.4], [14, -10.3], [19, -8], [16.6, -3], [9, 4], [0, 5]]],
    stairs: ['stairstones', 'stairlogs'],
    rims: [[[-11.4, -7.4], [-14.6, -8.1], [-19.6, -8.2], [-22.8, -7.6]], [[7.4, -3.6], [3.6, -4.1], [-3.6, -4.1], [-7.4, -3.6]]],
    darkness: [-14, 14, 8],
    stands: [[-22, -2.4, 'rock', 1.2], [-13, -5.6, 'rock', 1.1], [-21, -9.8, 'rock', 0.9], [-17.6, 17, 'mushroom', 1.2], [-9.4, 17, 'mushroom', 1.1], [-18.6, 11.6, 'mushroom'], [-10.4, 10.4, 'mushroom', 0.8], [24, -4.6, 'bush'], [-6.6, -9.6, 'bush'], [6.6, -7.6, 'rock', 1.1], [-5.8, 3, 'rock', 1.1], [7.4, 9.6, 'bush']],
  },
  quiet: {
    begins: [0, -25], bare: [[-9, -15.8, 9, -15.8, 2.4]], ground: [[0, -25, 0, -20, 5], [0, -9.4, 0, -6, 9.8], [-10, -4, -13, -3.4, 5.2], [10, -4, 13, -3.4, 5.2], [0, 6, 0, 13, 8.8]],
    paths: [[[0, -28], [0, -4], [0, 11], [-1.6, 11.8], [1.6, 11.8], [1.6, 14.2], [-1.6, 14.2]], [[-12, -4.6], [0, -5.4], [12, -4.6]]], stairs: ['stairlogs'], rims: [[[9.8, 3.4], [5, 4.1], [0, 4.3], [-5, 4.1], [-9.8, 3.4]]],
    stands: [[-8.8, -12.6, 'bush'], [8.8, -13, 'bush'], [-16.6, -1.4, 'rock', 1.1], [16.8, -1.6, 'bush'], [-8.4, 1.6, 'rock', 1.1], [8.6, 1.4, 'rock', 1.1], [-8, 15.4, 'bush'], [8, 14.8, 'bush']],
  },
  harbour: {
    begins: [-5, -24],
    ground: [[-8, -23, -2, -22, 5.2], [7.4, -6.4, 9.6, -4.4, 5.4], [-6, 12.6, -2.6, 13.6, 4.8], [12, 4, 12.2, 4.4, 2.8], [13, 16, 15, 17, 6.6]],
    // Over the water: to the yard, to the market and its three rows, on to the smokehouse and the ship, and the short way over the small island.
    boards: [[0.6, -18.6, 5.4, -10], [3.6, -5, -5.6, -3.6], [-14, -3.6, -5.6, -3.6], [-14, -0.7, -5.6, -0.7], [-14, 2.2, -5.6, 2.2], [-8, 2.8, -6.6, 9.4], [1, 13.4, 8.4, 15], [9.6, -0.6, 11.4, 2.4], [12.4, 6, 13, 10.6]],
    paths: [[[-6, -26], [-2, -21], [0.8, -18.4]], [[5.4, -10], [8, -6], [3.6, -5]], [[8, -6], [9.6, -0.6]], [[-6.8, 9], [-4.4, 12.6], [1, 13.4]], [[8.4, 15], [13.6, 16.4]], [[13, 10.4], [13.6, 16]]],
    stands: [[-12.4, -24, 'bush'], [2.4, -20.4, 'rock', 0.9], [13.6, -4, 'bush'], [4.2, -2.6, 'rock', 0.9], [-9.8, 11, 'rock', 1], [20, 16.4, 'bush'], [8.4, 11.8, 'rock', 0.9]],
  },
  terraces: {
    begins: [3, -26],
    // It winds up the hill: each step reaches out to the other side than the one below, so that people look down on where they have been.
    ground: [[3, -26, 3, -20, 4.8], [0, -13, 6, -12.6, 5.6], [-9, -3.6, 0, -3.4, 5.4], [1, 5, 9, 5.4, 5.4], [-3, 15, 2.6, 15, 5.8], [-1, 16, -1, 18.6, 8]],
    paths: [[[3, -29], [3, -17], [4, -13], [0, -11], [-2.6, -8.4], [-4, -5], [-8, -3.8], [-4, -2.6], [1.6, 0.6], [4, 3.6], [8.4, 5], [4.6, 7.2], [1, 9.7], [-0.6, 13], [-1, 19.4]]], stairs: ['staircombs', 'staircombs', 'staircombs'],
    rims: [[[7, -6.6], [3, -8], [0, -8.3], [-4, -8.4], [-7.6, -9.6]], [[9.5, -0.9], [7, -0.6], [4, 0.4], [1, 0.9], [-2, 1.2], [-6, 2.8]], [[9, 11.4], [5, 10], [2, 9.7], [-2, 9.7], [-6.4, 10.8]]],
    stands: [[-3.6, -16, 'bush'], [10.6, -12, 'bush'], [-13, -5.4, 'bush'], [-13.2, -1.4, 'rock', 1.1], [13.2, 3.4, 'bush'], [12.6, 7.4, 'rock', 1.1], [-8.4, 14.6, 'bush'], [7, 15.6, 'bush']],
  },
  den: {
    begins: [0, -26], rocky: true,
    // Around a tarn between the two ledges.
    ground: [[0, -26, 0, -20, 4.8], [0, -10, 0, -9, 8.6], [-5, -3, -9, 3, 6.4], [5, -3, 9, 3, 6.4], [-6, 8, 6, 8, 3.4], [0, 13, 0, 17, 8.8]], ponds: [[-1, -9.6, 0.6, -9, 1.5], [0, -1, 0, 3.6, 2.2]],
    paths: [[[0, -29], [0, -14], [-4.4, -10], [-7, -5], [-8.6, 2], [-5, 8.4], [0, 9.4], [0, 18]], [[0, -14], [4.4, -10], [7, -5], [8.8, 2], [5, 8.4], [0, 9.4]]],
    stairs: ['stairstones', 'stairstones', 'stairstones'],
    rims: [[[-2.4, -3.6], [-6.4, -3.9], [-10.4, -3.6], [-13.6, -2.8]], [[13.6, -2.8], [10.4, -3.6], [6.4, -3.9], [2.4, -3.6]], [[9, 11], [4.6, 11.7], [0, 12], [-4.6, 11.7], [-9, 11]]],
    stands: [[-8, -11.6, 'rock', 1.3], [8.4, -10.4, 'rock', 1.2], [-3.4, -4.8, 'rock', 1.3], [3.4, -4.8, 'rock', 1.2], [-13.6, 6.2, 'rock', 1.3], [13.8, 6, 'rock', 1.2], [-7.8, 13.4, 'rock', 1.2], [7.8, 13, 'rock', 1.1], [-3.4, 22.6, 'rock', 1.3], [3.6, 22.8, 'rock', 1.3], [-7.6, 19.4, 'bush']],
  },
  court: {
    begins: [0, -26], hollow: true,
    ground: [[0, -26, 0, -20, 4.8], [0, -13.6, 0, -13, 6.4], [0, -1, 0, 0, 10.4], [-9, 1, -13, 3, 2.6], [-16.6, 4.4, -16, 4.6, 6], [9, 1, 13, 3, 2.6], [16.6, 4.4, 16, 4.6, 6], [0, 14, 0, 18.6, 8.8]],
    paths: [[[0, -29], [0, -9]], [[-8, 0], [-14, 3.4]], [[8, 0], [14, 3.4]], [[0, 5], [0, 19]]],
    stairs: ['stairroots'],
    rims: [[[9.6, 9.6], [5, 10.4], [0, 10.7], [-5, 10.4], [-9.6, 9.6]]],
    stands: [[-5.4, -11, 'mushroom', 1.1], [5.6, -10.8, 'mushroom', 1.1], [-20.4, 1.4, 'mushroom', 1.1], [20.6, 1.2, 'mushroom'], [-12.6, 0, 'mushroom', 0.8], [12.6, 0, 'mushroom', 0.8], [-7.6, 21.6, 'mushroom', 1.2], [7.6, 21.8, 'mushroom', 1.1], [-8.8, 7.4, 'mushroom', 0.8], [8.8, 7.4, 'mushroom', 0.8]],
  },
};

export const middleOf = (id: IsleId) => { const i = ISLE_IDS.indexOf(id); return { x: (i % ROW + 0.5) * CELL, z: (Math.floor(i / ROW) + 0.5) * CELL }; };
/** A spot of an island by how it looks on the screen. */
export const onIsle = (id: IsleId, [right, up]: At) => { const { x, z } = middleOf(id); return { x: x + 0.743 * right - 0.669 * up, z: z - 0.669 * right - 0.743 * up }; };
/** Which way that is on the land, in radians. */
export const wayOf = (right: number, up: number) => Math.atan2(0.743 * right - 0.669 * up, -0.669 * right - 0.743 * up);
/** The island in whose square a place is, or null out at sea. */
export const isleAt = (x: number, z: number): IsleId | null => (x < 0 || z < 0 || x >= SIZE ? null : ISLE_IDS[Math.floor(z / CELL) * ROW + Math.floor(x / CELL)] ?? null);
/** How far up the screen a place of an island is. */
export const upOf = (id: IsleId, { x, z }: { x: number; z: number }) => localOf(id, x, z)[1];
const localOf = (id: IsleId, x: number, z: number): At => { const m = middleOf(id), dx = x - m.x, dz = z - m.z; return [0.743 * dx - 0.669 * dz, -0.669 * dx - 0.743 * dz]; };

function away(r: number, u: number, a: At, b: At) {
  const dr = b[0] - a[0], du = b[1] - a[1], along = Math.max(0, Math.min(1, ((r - a[0]) * dr + (u - a[1]) * du) / (dr * dr + du * du || 1)));
  return Math.hypot(r - a[0] - dr * along, u - a[1] - du * along);
}
const within = (strips: readonly Strip[], r: number, u: number) => Math.max(-99, ...strips.map(([ar, au, br, bu, wide]) => wide - away(r, u, [ar, au], [br, bu])));

export function islesLand(): WorldMap {
  const land = meadow();
  const shore = (x: number, z: number) => {
    const id = isleAt(x, z);
    if (!id) return -30;
    const { ground, ponds = [] } = GROUNDS[id], [r, u] = localOf(id, x, z);
    return Math.max(-30, Math.min(within(ground, r, u), -within(ponds, r, u))) + (noise(x * 0.5, z * 0.5, 611) - 0.5) * 1.2;
  };
  const path = (x: number, z: number) => {
    const id = isleAt(x, z);
    if (!id) return 99;
    const [r, u] = localOf(id, x, z);
    return Math.min(99, ...GROUNDS[id].paths.flatMap(p => p.slice(1).map((b, i) => away(r, u, p[i]!, b)))) + (noise(x * 0.7, z * 0.7, 613) - 0.5) * 0.8;
  };
  const purple = (x: number, z: number) => { 
    const id = isleAt(x, z), { hollow, darkness } = id ? GROUNDS[id] : {};
    if (!id || !darkness) return hollow ? 1 : 0;
    const [r, u] = localOf(id, x, z);
    return Math.max(0, Math.min(1, (darkness[2] - Math.hypot(r - darkness[0], u - darkness[1])) / 1.5));
  };
  /** Whether somebody stands on planks there. */
  const onBoards = (x: number, z: number) => { const id = isleAt(x, z), boards = id && GROUNDS[id].boards; if (!boards) return false; const [r, u] = localOf(id, x, z); return boards.some(b => away(r, u, [b[0], b[1]], [b[2], b[3]]) < 1.15); };
  const decks = ISLE_IDS.flatMap(id => (GROUNDS[id].boards ?? []).flatMap(([a, b, r, u]) => { const parts = Math.ceil(Math.hypot(r - a, u - b) / 0.9); return Array.from({ length: parts + 1 }, (_, n): Deck => ({ ...onIsle(id, [a + (r - a) * n / parts, b + (u - b) * n / parts]), cos: 1, sin: 0, long: 0, wide: 1.9, high: 0.2 })); }));
  const tiles = Array.from({ length: SIZE * SIZE }, (_, i): Tile => { const x = (i % SIZE) + 0.5, z = Math.floor(i / SIZE) + 0.5; return shore(x, z) < -0.1 && !onBoards(x, z) ? 'water' : 'grass'; });
  /** Each rim, as far as there is land above and below it. */
  const rimsOf = (id: IsleId) => (GROUNDS[id].rims ?? []).map(rim => {
    const fine = along(rim.map(at => [...at] as const), 6), holds = ([r, u]: readonly [number, number]) => { const o = onIsle(id, [r, u]), below = onIsle(id, [r, u - 2]); return shore(o.x, o.z) > 0.2 && shore(below.x, below.z) > 0; }, from = fine.findIndex(holds), to = fine.findLastIndex(holds);
    return fine.slice(from, to + 1);
  });
  const steps = ISLE_IDS.flatMap(id => rimsOf(id).map(rim => stepDown(rim.map(at => { const { x, z } = onIsle(id, at); return [x, z] as const; }), STEP_HIGH, [], path))), drops = steps.map(s => ({ ...s.drop, own: true as const }));
  const scenery: Scenery[] = [], put = (kind: SceneryKind, at: { x: number; z: number }, size: number) => { scenery.push({ id: scenery.length, kind, ...at, radius: kind === 'rock' ? 0.55 * size : kind === 'bush' ? 0.45 : 0.35, size }); };
  for (const id of ISLE_IDS) {
    const { stands, rocky } = GROUNDS[id], salt = 620 + ISLE_IDS.indexOf(id);
    for (const [r, u, kind, size = 1] of stands) if (kind !== 'mushroom') put(kind, onIsle(id, [r, u]), size);
    // Rocks where a step ends at the water, so that it doesn't look cut off.
    for (const rim of rimsOf(id)) for (const [side, end] of [[1, rim[0]!], [-1, rim.at(-1)!]] as const) for (const [out, down, size] of [[0.1, 2.5, 1.5], [0.3, 1.4, 1.35], [0.1, 0.3, 1.15]] as const) put('rock', onIsle(id, [end[0] + out * side, end[1] - down]), size);
    // Trees along its edge, but only where it ends up the screen from them, so that no treetop hides anybody.
    for (let u = -30, n = 0; u < 30; u += 2.1) for (let r = -28; r < 28; r += 2.1, n++) {
      const at = onIsle(id, [r + (chance(n, 1, salt) - 0.5) * 1.3, u + (chance(n, 2, salt) - 0.5) * 1.3]), here = shore(at.x, at.z), up = onIsle(id, [r, u + 2.2]), dry = here > 0.75 && here < 2;
      if (!dry || atRockFace(drops, at.x, at.z) || within(GROUNDS[id].bare ?? [], ...localOf(id, at.x, at.z)) > 0 || path(at.x, at.z) < 2.2 || scenery.some(s => Math.hypot(s.x - at.x, s.z - at.z) < 2)) continue;
      const behind = shore(up.x, up.z) < here - 1.4, roll = chance(n, 3, salt), size = 0.85 + chance(n, 4, salt) * 0.3;
      const dark = purple(at.x, at.z) > 0.5;
      if (behind && !rocky) { if (roll < 0.85) put(dark ? 'hollowtree' : roll < 0.4 ? 'pine' : 'oak', at, size); } else if (roll < (rocky ? 0.3 : 0.2)) put(rocky || roll < 0.08 || dark ? 'rock' : 'bush', at, rocky ? size : 0.9);
    }
  }
  const chunks = new Map<number, Scenery[]>();
  for (const s of scenery) { const key = Math.floor(s.z / CHUNK) * 1000 + Math.floor(s.x / CHUNK); chunks.set(key, [...chunks.get(key) ?? [], s]); }
  return { ...land, size: SIZE, tiles, scenery, solids: [...land.solids ?? [], ...steps.flatMap(s => s.faces)], spawn: onIsle('watch', GROUNDS.watch.begins), calm: true, wild: { ...land.wild!, drops, decks, shore, path, hollow: purple, area: () => -1, deep: () => 99, scenery: (cx, cz) => chunks.get(cz * 1000 + cx) ?? [], trees: true } };
}
