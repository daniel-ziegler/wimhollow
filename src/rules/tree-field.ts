// A quiet field where oaks stand alone, with woods around it. Only for choosing how trees look: nobody lives here.
import { forest } from './forest';
import type { Scenery, WorldMap } from './map';

const ACROSS = 0.7431, DOWN = 0.6691; // the screen's right is (ACROSS, -DOWN) along the ground, and its down (DOWN, ACROSS)
/** Right and up on the screen from where you begin, the version of the tree, and its size. */
const TREES = [[-1.1, 2.7, 1, 1.2], [7.4, 4.2, 2, 1.1], [-9.6, 5.2, 3, 1.05], [2.6, 11.5, 0, 1.2], [-10.5, -5.5, 2, 0.95], [11, -5.5, 1, 1]] as const;
const ROOM = 13;

export function treeField(): WorldMap {
  const base = forest(20261225), { size, spawn } = base, wild = base.wild!, chunk = 8;
  const far = (x: number, z: number) => Math.sqrt((x - spawn.x) ** 2 + (z - spawn.z) ** 2);
  const trees: Scenery[] = TREES.map(([right, up, look, big], i) => ({ id: 900_000 + i, kind: 'oak', look, x: spawn.x + right * ACROSS - up * DOWN, z: spawn.z - right * DOWN - up * ACROSS, radius: 0.35, size: big }));
  const scenery = (cx: number, cz: number) => [...trees.filter(t => Math.floor(t.x / chunk) === cx && Math.floor(t.z / chunk) === cz), ...wild.scenery(cx, cz).filter(s => far(s.x, s.z) > ROOM)];
  return {
    size, spawn, tiles: base.tiles.map((tile, i) => (far(i % size, Math.floor(i / size)) < ROOM + 9 ? 'grass' : tile)),
    scenery: [...trees, ...base.scenery.filter(s => far(s.x, s.z) > ROOM)],
    wild: { scenery, path: () => 99, shore: () => 99, woods: (x, z) => (far(x, z) < ROOM ? 0 : wild.woods(x, z)) },
  };
}
