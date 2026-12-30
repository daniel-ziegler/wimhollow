// Ondalo's beach at the end of the river, shut off from the forest: a cliff runs from the river's bank to the sea, with one gap in it. The gate in that gap only opens from the beach (features/beach-gate.ts), and the canoe is the first way in.
// The cliff is a step up and down again around two pieces of higher ground, drawn like the other steps of the divided land (`Drop` in divided-land.ts).
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer shape needs a new name in lands.ts.
import { SEEN_DOWN, type Drop } from './divided-land';
import { CHUNK, noise, type Wild } from './forest';
import type { Scenery, Solid, Tile, WorldMap } from './map';
import { westBy } from './moved';
import { along } from './trail';

type Point = readonly [x: number, z: number];
const HIGH = 2.6, DOWN = { x: 0.6691 * HIGH * SEEN_DOWN, z: 0.7431 * HIGH * SEEN_DOWN };
/** The two pieces of higher ground: one at the river, and one that runs out into the sea. The front of each stands in the strip that is seen below it. */
const HEIGHTS: readonly (readonly Point[])[] = [
  [[27.9, 213.4], [29.6, 212.9], [31.4, 213.2], [32.8, 213.9], [32.6, 215], [31, 215.5], [29.2, 215.3], [27.9, 214.8]],
  [[28.4, 221.9], [30, 221.6], [31.2, 222.4], [31, 224], [29.6, 225.6], [28.4, 227.4], [26.8, 229.2], [24.4, 230], [21, 229], [22, 227], [25, 225.6], [27, 223.8]],
];
/** Boulders at the river's bank, out into the water, so that nobody wades around the end of the cliff. And a row on the southern piece, because its edge towards the gate is turned away and would look like open grass. */
const BOULDERS = [{ x: 28.4, z: 212.4, size: 1.5, shape: 1 }, { x: 30.2, z: 211.9, size: 1.9, shape: 3 }, { x: 32.2, z: 212.2, size: 1.7, shape: 5 }, { x: 33.9, z: 212.9, size: 1.4, shape: 2 },
  { x: 30.2, z: 223.3, size: 2.5, shape: 0 }, { x: 28.4, z: 224.3, size: 2.7, shape: 2 }, { x: 26.6, z: 225.7, size: 2.4, shape: 4 }, { x: 24.9, z: 227.2, size: 2.5, shape: 10 }, { x: 31.7, z: 224.7, size: 1.6, shape: 7 }] as const;
const FIRST_BOULDER = 996_000;
/** All of these are for the older land. Newer land has the beach further west (`inWest` in moved.ts). */
/** The gate stands across the way through, which leads along x: its middle, and half of how wide it is. */
export const BEACH_GATE = { x: 29.9, z: 219.6, half: 1.95 } as const;
/** Where people stand to open it, and right outside. */
export const INSIDE_GATE = { x: 28.3, z: 219.6 } as const, OUTSIDE_GATE = { x: 32.4, z: 219.9 } as const;
/** The dirt path through it, from the sand a little way into the forest. */
const WAY: readonly Point[] = [[22.6, 218.4], [26, 219.3], [30, 219.6], [34, 220.4], [38.5, 221.6], [43, 224.6]];
/** Three heaps of rocks that lie right behind the two old stones there, in the middle of the way between the sand and the gate. Becca wants them gone. They shut nothing off. They are taken away when a world starts (features/beach-gate.ts), so the land keeps its name. */
export const IN_THE_WAY = [785_018, 785_020, 785_021] as const;
/** What the cliff, the river and the sea shut in. */
const SHUT_IN: readonly Point[] = [[0, 205.8], [17, 205.8], [24, 209.5], [31, 211.5], [30.4, 214], [BEACH_GATE.x, 217], [BEACH_GATE.x, 222], [28.6, 224], [25, 228], [0, 228]];

function within(corners: readonly Point[], x: number, z: number) {
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) { const [a, b] = corners[i]!, [c, d] = corners[j]!; if (b > z !== d > z && x < a + (z - b) / (d - b) * (c - a)) inside = !inside; }
  return inside;
}
/** Whether a place is on the beach side of the gate. Ask only on land that has it (`map.beachGate`). */
export const onTraderBeach = (x: number, z: number, map?: WorldMap) => { const by = westBy(map); return within(SHUT_IN, x - by.x, z - by.z); };

const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** A rim around one of them, a little rough, that ends where it began and goes on a little further so that no gap shows. The lower ground is on its left. */
function rimOf(corners: readonly Point[]): Point[] {
  const round = along(corners, 6, true).map(([x, z]): Point => [x + 1.1 * (noise(x / 2.2 + 60, z / 2.2 + 60, 961) - 0.5), z + 1.1 * (noise(x / 2.2 + 60, z / 2.2 + 60, 962) - 0.5)]);
  let area = 0;
  round.forEach(([x, z], i) => { const [a, b] = round[(i + 1) % round.length]!; area += x * b - a * z; });
  const way = area > 0 ? round : [...round].reverse();
  return [...way, ...way.slice(1, 4)];
}

export function withTraderBeach(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land, rims = HEIGHTS.map(rimOf), drops: Drop[] = rims.map(rim => ({ rim, high: HIGH, stairs: [] }));
  /** On one of them, or where the front below it is seen. */
  const inCliff = (x: number, z: number) => x > 18 && x < 38 && z > 210 && z < 236 && [0, 0.2, 0.4, 0.6, 0.8, 1].some(share => rims.some(rim => within(rim, x - DOWN.x * share, z - DOWN.z * share)));
  const solids: Solid[] = BOULDERS.map(({ x, z, size: big }) => ({ x, z, radius: big * 0.5 }));
  for (let i = 0; i < 50; i++) for (let j = 0; j < 64; j++) { const x = 18 + i * 0.4, z = 210 + j * 0.4; if (inCliff(x, z)) solids.push({ x, z, radius: 0.34 }); }
  const trod = along(WAY, 8), toWay = (x: number, z: number) => {
    if (x < 14 || x > 52 || z < 210 || z > 234) return 99;
    const far = trod.reduce((least, [a, b]) => Math.min(least, length(a - x, b - z)), 99);
    // It fades out where the forest begins.
    return far * (0.9 + 0.35 * noise(x / 3, z / 3, 963)) + Math.max(0, x - 39) * 0.35;
  };
  const stays = ({ x, z, kind }: Scenery) => {
    if (x < 14 || x > 52 || z < 205 || z > 240) return true;
    const tree = kind === 'oak' || kind === 'hollowtree' || kind === 'grand', room = tree ? 1.6 : 0.8;
    if (toWay(x, z) < (tree ? 2.4 : 1.5)) return false;
    if ([[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].some(([a, b]) => inCliff(x + a!, z + b!))) return false;
    // No treetop hides the cliff or the gate.
    return !tree || ![2, 3, 4, 5, 6, 7, 8, 9].some(up => inCliff(x - 0.669 * up, z - 0.743 * up) || length(x - 0.669 * up - BEACH_GATE.x, z - 0.743 * up - BEACH_GATE.z) < 3.6);
  };
  const boulders = BOULDERS.map(({ x, z, size: big, shape }, i): Scenery => ({ id: FIRST_BOULDER + i, kind: 'rock', x, z, radius: Math.min(0.95, 0.5 * big), size: big, shape }));
  const gone = new Set<number>(), scenery = land.scenery.filter(s => stays(s) || (gone.add(s.id), false)), known = new Map<number, Scenery[]>();
  const wild: Wild = {
    ...old, drops: [...old.drops ?? [], ...drops],
    path: (x, z) => Math.min(old.path(x, z), toWay(x, z)), earthen: (x, z) => Math.min((old.earthen ?? old.path)(x, z), toWay(x, z)),
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = [...old.scenery(cx, cz).filter(stays), ...boulders.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz)]); return all; },
  };
  const tiles = land.tiles.map((tile, i): Tile => { const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5; return tile === 'grass' && x < 60 && toWay(x, z) < 1 ? 'path' : tile; });
  return { ...land, tiles, scenery: land.scenery.length ? [...scenery, ...boulders] : scenery, solids: [...(land.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), ...solids], wild, beachGate: true };
}
