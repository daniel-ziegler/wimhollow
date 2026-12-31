// The smallest land there is: open grass with nothing on it, for trying one thing at a time. The page only makes what stands on a land,
// so whatever is added here makes every test link slower. Nobody's save stands on it.
import { CHUNK, forest, noise } from './forest';
import type { Scenery, Tile, WorldMap } from './map';
import { withoutLake } from './wider-land';

const SIZE = 64, MIDDLE = { x: SIZE / 2, z: SIZE / 2 };
/** One thicket out of sight of the middle, for what tall plants do. */
export const FERNS = { x: 14, z: 46 };
/** A pond beside them, for what blows do to water. Whoever stands between the two has both in the picture. */
const POND = { x: 23.6, z: 49.2, radius: 2.9 };
/** Two trees, a rock and two bushes on the other side of the pond, for what falls out of them when they are struck, and what a blade does in bark and stone. Only in the world `grove`: the pictures of trees make every page slower to open. */
const GROVE: readonly Scenery[] = ([['oak', 26.4, 44.4, 1], ['oak', 31.5, 44, 0.9], ['bush', 24.3, 44.2, 1.1], ['bush', 28.4, 49.4, 1.2], ['rock', 25, 46.2, 1.1]] as const)
  .map(([kind, x, z, size], i) => ({ id: 900_001 + i, kind, x, z, radius: kind === 'oak' ? 0.36 : kind === 'rock' ? 0.48 : 0.5, size }));
/** wet: with the pond. Lands that are made out of this one have water of their own. grown: with the trees too. */
export function meadow(wet = false, grown = false): WorldMap {
  const { wild, solids: _, ...land } = withoutLake(forest(20261227, SIZE), MIDDLE);
  const shore = wet ? (x: number, z: number) => Math.hypot(x - POND.x, z - POND.z) - POND.radius + (noise(x * 0.6, z * 0.6, 77) - 0.5) * 0.9 : () => 99;
  return { ...land, tiles: land.tiles.map((_, i): Tile => (shore((i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5) < -0.1 ? 'water' : 'grass')), scenery: grown ? GROVE : [], spawn: MIDDLE, wild: { ...wild!, path: () => 99, shore, woods: () => 0, scenery: grown ? (cx, cz) => GROVE.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz) : () => [], plain: true, ...(grown && { trees: true as const }), ferns: (x: number, z: number) => Math.hypot(x - FERNS.x, z - FERNS.z) < 6.5 }, empty: true };
}
