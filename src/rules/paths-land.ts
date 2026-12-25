// Only for the dirt path concept page: a meadow with one winding path that forks, and room to see it.
import { noise } from './forest';
import type { Scenery, WorldMap } from './map';

const C = 64, R = [0.743, -0.669], D = [0.669, 0.743];
export const spot = (a: number, d: number) => ({ x: C + R[0]! * a + D[0]! * d, z: C + R[1]! * a + D[1]! * d });
const main = (a: number) => 1.9 * Math.sin(a * 0.23 + 0.5) + 0.7 * Math.sin(a * 0.47 + 2);
const side = (d: number) => 4.2 - (d - 0.5) * 0.35 + 1.1 * Math.sin(d * 0.42);

// kind, across, down the screen (in tiles), size, look
const THINGS: [Scenery['kind'], number, number, number, number?][] = [
  ['oak', -8.5, -8.2, 1.15], ['oak', -15, -5.5, 1.05], ['oak', 11.5, -7.8, 1.2], ['oak', 17.5, -4.6, 1.05], ['oak', -1.8, -13, 1.1], ['oak', -19, 9.5, 1.1], ['oak', 19, 12.5, 1.15],
  ['rock', 9.0, 3.3, 1.3], ['rock', 10.6, 4.3, 0.95], ['rock', -6.4, -2.7, 1.25], ['rock', -3.1, 5.2, 0.9], ['bush', 11.8, 2.6, 1], ['bush', -8.3, -3.6, 0.95], ['bush', -11.5, 6.2, 1.05], ['rock', 0.2, -5.4, 0.85],
];

export function pathsLand(old: WorldMap): WorldMap {
  const wild = old.wild!, { size } = old, CHUNK = 8;
  const local = (x: number, z: number) => [(x - C) * R[0]! + (z - C) * R[1]!, (x - C) * D[0]! + (z - C) * D[1]!] as const;
  const path = (x: number, z: number) => {
    const [a, d] = local(x, z), slope = 0.93, one = Math.abs(d - main(a)) * slope, two = d < main(a) + 0.4 ? Math.abs(a - side(d)) * 0.93 : 99;
    const h = Math.max(0, 1.1 - Math.abs(one - two)) / 1.1, both = Math.min(one, two) - h * h * 0.28;
    return Math.max(0, both * 0.84 + (noise(x * 0.5, z * 0.5, 77) - 0.5) * 0.5);
  };
  const made: Scenery[] = THINGS.map(([kind, a, d, s], i) => ({ id: 7000 + i * 13, kind, ...spot(a, d), radius: kind === 'oak' ? 0.4 : 0.55, size: s }));
  const scenery = (cx: number, cz: number) => [
    ...wild.scenery(cx, cz).filter(s => { const [a, d] = local(s.x, s.z); return (Math.abs(a) > 21 || d < -15 || d > 22) && path(s.x, s.z) > 2; }),
    ...made.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz)];
  const all: Scenery[] = [];
  for (let cz = 0; cz < size / CHUNK; cz++) for (let cx = 0; cx < size / CHUNK; cx++) all.push(...scenery(cx, cz));
  const tiles = old.tiles.map((_, i) => (path(i % size + 0.5, Math.floor(i / size) + 0.5) < 1 ? 'path' as const : 'grass' as const));
  return { ...old, tiles, scenery: all, spawn: spot(-1.5, main(-1.5)), wild: { path, shore: () => 99, woods: (x, z) => wild.woods(x, z) * 0.5, scenery } };
}
