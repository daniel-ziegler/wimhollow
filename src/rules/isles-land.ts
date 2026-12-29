// Small islands with one enemy camp each, for the page where camps are tried (/?test=camps). Only the ground is here. Who lives there and what happens is in features/isles/.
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
  /** A path of bare earth, from spot to spot. */
  readonly paths: readonly (readonly At[])[];
  /** Purple ground, like the Mushroom Hollow. */
  readonly hollow?: true;
  /** Its edge is of rocks, without trees. */
  readonly rocky?: true;
  /** Where the ground steps up, from the right end to the left one: a rock face, with stairs where a path crosses it. Everyone walks on flat ground, see drops.ts. */
  readonly rims?: readonly (readonly At[])[];
  readonly stands: readonly (readonly [right: number, up: number, kind: SceneryKind, size?: number])[];
}
export const ISLE_IDS = ['watch', 'puffcaps', 'lamps', 'causeway', 'sack', 'quiet', 'burrow'] as const;
export type IsleId = (typeof ISLE_IDS)[number];
export const isIsle = (value: unknown): value is IsleId => ISLE_IDS.some(id => id === value);

export const GROUNDS: { readonly [I in IsleId]: Ground } = {
  watch: {
    begins: [0, -25], ground: [[0, -25, 0, -20, 5.6], [0, -10, 0, -7, 10.6], [0, 0, 0, 6, 10.4], [0, 15, 0, 17, 9]],
    paths: [[[0, -29], [0, -13], [1.6, -8.6], [4.8, -5], [4.8, -0.6], [1.4, 3.6], [-4.8, 7.4], [-4.8, 12], [0, 15]]],
    rims: [[[10.9, -3.4], [6, -2.2], [0, -1.8], [-6, -2.3], [-10.9, -3.6]], [[10.4, 8.8], [5.4, 10.2], [0, 10.8], [-5.4, 10.4], [-10.4, 9]]],
    stands: [[-9.6, -4.6, 'rock', 1.2], [9.8, -4.5, 'rock', 1.3], [-9.4, 7.6, 'rock', 1.3], [9.5, 7.5, 'rock', 1.2], [-8.6, -11.6, 'bush'], [8.8, 0.6, 'bush'], [-7.4, 20.4, 'bush'], [7.6, 18, 'bush'], [-8.4, 12.6, 'rock', 0.8]],
  },
  puffcaps: { begins: [0, -23], hollow: true, ground: [[0, -22, 0, -18, 5], [-1, -10, 1, -9, 8.4], [2, 3, 4, 4, 8.6], [-3, 16, -1, 17, 8.4]], paths: [[[0, -25], [0, -12], [2, -2], [3, 6], [-1, 12], [-2, 18]]], stands: [[-8, -6, 'mushroom'], [8, -9, 'mushroom'], [11, 5, 'mushroom'], [-5, 5, 'mushroom'], [-10, 17, 'mushroom'], [6, 18, 'mushroom']] },
  lamps: { begins: [0, -23], ground: [[0, -22, 0, -14, 4.6], [0, 0, 0, 1, 10.6], [-13, -3, -17, -3, 6.4], [13, -3, 17, -3, 6.4], [0, 14, 0, 18, 6.8]], paths: [[[0, -25], [0, 0]], [[0, -2], [-16, -3]], [[0, -2], [16, -3]], [[0, 0], [0, 18]]], stands: [[-7, 7.4, 'rock'], [7.4, 7, 'rock']] },
  causeway: { begins: [-8, -24], rocky: true, ground: [[-8, -22, -8, -21, 5.6], [-8, -18, 6, -10, 2.5], [8, -9, 9, -8, 6.6], [6, -4, -7, 5, 2.5], [-9, 7, -10, 7, 7], [-6, 11, 3, 17, 2.7], [5, 20, 6, 20, 8]], paths: [[[-8, -26], [-8, -19], [7, -10], [7, -4], [-8, 6], [-5, 11], [5, 19]]], stands: [[-2.9, -13.7, 'rock', 1.25], [2.3, -13.6, 'rock', 1.25], [2.6, -3.1, 'rock', 1.25], [-2.8, 3.6, 'rock', 1.25], [-2.2, 12.1, 'rock', 1.2], [0.4, 16.7, 'rock', 1.2]] },
  sack: { begins: [-9, -23], ground: [[-9, -22, -9, -16, 6.6], [-6, -11, 0, -8, 3.4], [8, -7, 9, -6, 7.8], [8, 1, 2, 6, 3.4], [-6, 9, -8, 10, 8], [-1, 14, 4, 18, 3.4], [9, 20, 9, 20, 7]], paths: [[[-9, -25], [-9, -14], [0, -8], [8, -6], [7, 2], [-6, 9], [3, 17], [9, 20]]], stands: [[-14, -14, 'rock'], [14, -3, 'rock'], [-13, 13, 'rock']] },
  quiet: { begins: [0, -21], ground: [[0, -20, 0, -14, 4.6], [0, 1, 0, 3, 12.6]], paths: [[[0, -23], [0, 2]], [[-7, -2], [0, 2], [7, -2]], [[-7, 8], [0, 2], [7, 8]]], stands: [[-10.6, 3, 'bush'], [10.8, 3.4, 'bush']] },
  burrow: { begins: [0, -26], hollow: true, ground: [[0, -25, 0, -22, 5.4], [0, -13, 0, -12, 7.4], [0, 2, 0, 3, 8.4], [0, 18, 0, 18, 9]], paths: [[[0, -28], [0, 20]]], stands: [[-6, -9, 'mushroom'], [6.6, -8, 'mushroom'], [-7.4, 6, 'mushroom'], [7.8, 5, 'mushroom']] },
};

export const middleOf = (id: IsleId) => { const i = ISLE_IDS.indexOf(id); return { x: (i % ROW + 0.5) * CELL, z: (Math.floor(i / ROW) + 0.5) * CELL }; };
/** A spot of an island by how it looks on the screen. */
export const onIsle = (id: IsleId, [right, up]: At) => { const { x, z } = middleOf(id); return { x: x + 0.743 * right - 0.669 * up, z: z - 0.669 * right - 0.743 * up }; };
/** Which way that is on the land, in radians. */
export const wayOf = (right: number, up: number) => Math.atan2(0.743 * right - 0.669 * up, -0.669 * right - 0.743 * up);
/** The island in whose square a place is, or null out at sea. */
export const isleAt = (x: number, z: number): IsleId | null => (x < 0 || z < 0 || x >= SIZE ? null : ISLE_IDS[Math.floor(z / CELL) * ROW + Math.floor(x / CELL)] ?? null);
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
  const tiles = Array.from({ length: SIZE * SIZE }, (_, i): Tile => (shore((i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5) < -0.1 ? 'water' : 'grass'));
  const steps = ISLE_IDS.flatMap(id => (GROUNDS[id].rims ?? []).map((rim, n) => stepDown(along(rim.map(at => { const { x, z } = onIsle(id, at); return [x, z] as const; }), 6), STEP_HIGH + n * 0.2, [], path))), drops = steps.map(s => s.drop);
  const scenery: Scenery[] = [], put = (kind: SceneryKind, at: { x: number; z: number }, size: number) => { scenery.push({ id: scenery.length, kind, ...at, radius: kind === 'rock' ? 0.55 * size : kind === 'bush' ? 0.45 : 0.35, size }); };
  for (const id of ISLE_IDS) {
    const { stands, hollow, rocky } = GROUNDS[id], salt = 620 + ISLE_IDS.indexOf(id);
    for (const [r, u, kind, size = 1] of stands) put(kind, onIsle(id, [r, u]), size);
    // Trees along its edge, but only where it ends up the screen from them, so that no treetop hides anybody.
    for (let u = -30, n = 0; u < 30; u += 2.1) for (let r = -28; r < 28; r += 2.1, n++) {
      const at = onIsle(id, [r + (chance(n, 1, salt) - 0.5) * 1.3, u + (chance(n, 2, salt) - 0.5) * 1.3]), here = shore(at.x, at.z), up = onIsle(id, [r, u + 2.2]), dry = here > 0.75 && here < 2;
      if (!dry || atRockFace(drops, at.x, at.z) || path(at.x, at.z) < 2.2 || scenery.some(s => Math.hypot(s.x - at.x, s.z - at.z) < 2)) continue;
      const behind = shore(up.x, up.z) < here - 1.4, roll = chance(n, 3, salt), size = 0.85 + chance(n, 4, salt) * 0.3;
      if (behind && !rocky) { if (roll < 0.85) put(hollow ? 'hollowtree' : roll < 0.4 ? 'pine' : 'oak', at, size); } else if (roll < (rocky ? 0.3 : 0.2)) put(rocky || roll < 0.08 ? 'rock' : hollow ? 'mushroom' : 'bush', at, rocky ? size : 0.9);
    }
  }
  const chunks = new Map<number, Scenery[]>();
  for (const s of scenery) { const key = Math.floor(s.z / CHUNK) * 1000 + Math.floor(s.x / CHUNK); chunks.set(key, [...chunks.get(key) ?? [], s]); }
  const purple = (x: number, z: number) => { const id = isleAt(x, z); return id && GROUNDS[id].hollow ? 1 : 0; };
  return { ...land, size: SIZE, tiles, scenery, solids: [...land.solids ?? [], ...steps.flatMap(s => s.faces)], spawn: onIsle('watch', GROUNDS.watch.begins), calm: true, wild: { ...land.wild!, drops, shore, path, hollow: purple, area: () => -1, deep: () => 99, scenery: (cx, cz) => chunks.get(cz * 1000 + cx) ?? [], trees: true } };
}
