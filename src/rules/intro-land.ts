// The land of worlds with the longer first trail (`intro`): the wide land with one dirt path that leads people through all of it, from the waterfall past the first puzzle to the ruin,
// up through the forest to the two puzzles there, and on to the stone path. features/guide-steps.ts says what happens where.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { CHUNK, type Wild } from './forest';
import type { Scenery, Tile, WorldMap } from './map';
import { apart, stretches } from './redrawn-land';
import { along } from './trail';
import { WIDE_GARDENS, WIDE_PLACES, type Places } from './wide-map';

type Point = readonly [x: number, z: number];
const PATHS: readonly (readonly Point[])[] = [
  // From the waterfall to where the old path begins.
  [[53, 66.8], [57.4, 65.2], [63, 66.4]],
  // From the ruin in a curve up through the forest, below both puzzles, to the stone path.
  [[87.4, 88.9], [91.4, 83.4], [92.8, 76], [90.6, 69], [86.2, 62.6], [82.8, 56], [81.6, 49.8], [83.8, 44.6], [88.4, 40], [94.2, 35.4], [100.6, 33.4], [106.6, 35.8]],
];
/** Where the things of the trail go: your first camp beside the ruin, a big rock on the way up, and the old workbenches below the two puzzles. */
export const INTRO_SPOTS = { camp: [86.2, 84.4], rock: [95.4, 77.4], benches: [[79.2, 45.4], [103.4, 29.4]] } as const satisfies Record<string, Point | readonly Point[]>;
/** The easy puzzle lies further down the path, so that nobody has it on the screen as they wake up. The small one at the end of the old dirt path isn't there, because the easy one shows the same. */
const INTRO_PLACES: Places = { ...WIDE_PLACES, gardens: { ...WIDE_GARDENS, dawn: [73.2, 70.6] }, without: ['first'] };

const PIECES = 6, FAR = 99;
/** How near a trunk, a bush or a rock may stand, and how near the middle of a treetop may be on the screen, in tiles. */
const TRUNK = 2.1, LOW = 1.5, CROWN = 1.7;
const COS = 0.7431, SIN = 0.6691; // the camera is turned by 42 degrees

export function withIntroTrail(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land, lines = stretches(PATHS.map(points => along(points, PIECES)));
  const trail = (x: number, z: number) => {
    let near = FAR * FAR;
    for (const { west, east, north, south, pieces } of lines) if (x > west - 8.1 && x < east + 8.1 && z > north - 8.1 && z < south + 8.1) for (const one of pieces) { const far = apart(one, x, z); if (far < near) near = far; }
    return near > 64 || old.shore(x, z) < 0.9 ? FAR : Math.sqrt(near) * 0.85;
  };
  const inTheWay = (s: Scenery) => {
    const tree = s.kind === 'oak' || s.kind === 'hollowtree';
    if (s.kind === 'vine' || s.kind === 'grand') return false;
    if (trail(s.x, s.z) < (tree ? TRUNK : LOW)) return true;
    // The middle of the treetop, as far up the screen as it reaches over the ground behind the tree.
    if (tree) for (let up = 2; up <= 5; up++) if (trail(s.x - SIN * up, s.z - COS * up) < CROWN) return true;
    return false;
  };
  const gone = new Set(land.scenery.filter(inTheWay).map(s => s.id)), stays = (s: Scenery) => !gone.has(s.id), inside = (cx: number, cz: number) => cx >= 0 && cz >= 0 && cx * CHUNK < size && cz * CHUNK < size;
  const path = (x: number, z: number) => Math.min(old.path(x, z), trail(x, z)), { earthen = old.path } = old;
  const wild: Wild = { ...old, path, earthen: (x, z) => Math.min(earthen(x, z), trail(x, z)), scenery: (cx, cz) => (inside(cx, cz) ? old.scenery(cx, cz).filter(stays) : old.scenery(cx, cz)) };
  const tiles = land.tiles.map((tile, i): Tile => (tile === 'grass' && trail((i % size) + 0.5, Math.floor(i / size) + 0.5) < 1 ? 'path' : tile));
  return { ...land, wild, tiles, scenery: land.scenery.filter(stays), ...(land.solids && { solids: land.solids.filter(s => s.of === undefined || !gone.has(s.of)) }), places: INTRO_PLACES };
}
