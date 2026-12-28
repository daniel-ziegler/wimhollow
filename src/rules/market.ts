// The ruined market: what is left of an old village, shut in by cliffs beside the Giant Trees. A door of stone with a hollow in the shape of a moon is the only way in, and a path winds from it to the ruins.
// Like the mountain it is painted ahead, see client/view/market/, and has tiles of its own: right (`r`) and down (`u`) on the screen from its middle. Here is only where people can walk.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must walk the same.
import { PLAYER_RADIUS } from './config';
import type { Wild } from './forest';
import type { Scenery, Solid, Tile, WorldMap } from './map';
import grid from './market-room.json';

const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
/** Where its middle lies on the map. */
const MIDDLE = { x: -8, z: 283 } as const;
export const onMarket = (x: number, z: number) => { const dx = x - MIDDLE.x, dz = z - MIDDLE.z; return { r: dx * RIGHT.x + dz * RIGHT.z, u: dx * DOWN.x + dz * DOWN.z }; };
export const fromMarket = (r: number, u: number) => ({ x: MIDDLE.x + r * RIGHT.x + u * DOWN.x, z: MIDDLE.z + r * RIGHT.z + u * DOWN.z });

/** The front of the door, in its own tiles. The slab stands a little behind it, where it stops people. */
export const DOOR = { r: 24, u: 74.4 } as const;
const SLAB = 1.15;
export const doorSpot = () => fromMarket(DOOR.r, DOOR.u - SLAB);
/** Open ground in front of the door, down the screen from it. */
const YARD = { u: DOOR.u + 5, radius: 7.5 };
/** Two carved stones beside it. */
const POSTS = [[DOOR.r - 3.7, 75.6], [DOOR.r + 3.7, 75.6]] as const;
/** Where the way through the cliffs ends and the ruins can be seen. */
export const ARRIVES = { r: 1.2, u: 38.5, radius: 5 } as const;

/** Where the light floats that clears the mist on the mountain: in the middle of the round temple, in front of the tree. */
export const LIGHT_AT = fromMarket(-0.5, -15.6);

/** Its squares: where the first begins, how wide each is, and how many there are. */
export const MARKET_GRID = { left: grid.left, back: grid.back, each: grid.each, wide: grid.wide, deep: grid.deep } as const;
const { left, back, each, wide, deep, step } = grid, unpack = (runs: string) => { const into = new Uint8Array(wide * deep); let k = 0; for (const [, level, many] of runs.matchAll(/([a-z])(\d*)/g)) { const n = many ? Number(many) : 1; into.fill(level!.charCodeAt(0) - 97, k, k + n); k += n; } return into; };
const levels = unpack(grid.room), zone = unpack(grid.zone), MOST = 15 * step;
function roomIn(r: number, u: number) {
  const a = Math.min(wide - 1.001, Math.max(0, (r - left) / each - 0.5)), b = Math.min(deep - 1.001, Math.max(0, (u - back) / each - 0.5)), i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = j * wide + i;
  return ((levels[k]! * (1 - x) + levels[k + 1]! * x) * (1 - y) + (levels[k + wide]! * (1 - x) + levels[k + wide + 1]! * x) * y) * step;
}
/** Whether a place is on its cliffs or between them. */
export function inMarket(x: number, z: number) {
  const { r, u } = onMarket(x, z), i = Math.floor((r - left) / each), j = Math.floor((u - back) / each);
  return i >= 0 && j >= 0 && i < wide && j < deep && zone[j * wide + i] === 1;
}
/** Tiles to the nearest rock or wall there, at most 0.9. 0 is inside one. */
export const marketRoom = (x: number, z: number) => { const { r, u } = onMarket(x, z); return roomIn(r, u); };
export const hasMarketRoom = (x: number, z: number, radius: number) => marketRoom(x, z) >= Math.min(MOST, radius) - 0.02;
/** Moves a spot out of whatever it is too close to, so that people slide along it. */
export function keepInMarket(at: { x: number; z: number }) {
  let { r, u } = onMarket(at.x, at.z);
  const e = 0.2;
  for (let i = 0; i < 4; i++) {
    const room = roomIn(r, u);
    if (room >= PLAYER_RADIUS) break;
    const a = roomIn(r + e, u) - roomIn(r - e, u), b = roomIn(r, u + e) - roomIn(r, u - e), l = Math.sqrt(a * a + b * b);
    if (l < 1e-5) break;
    r += a / l * (PLAYER_RADIUS - room); u += b / l * (PLAYER_RADIUS - room);
  }
  Object.assign(at, fromMarket(r, u));
}

/** How far around it nothing grows, in tiles, and how far a treetop reaches up the screen. */
const AROUND = 1.2, TREETOP = 6;
/** The same land with the market in it. Everything that stays keeps its place and number. */
export function withMarket(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land;
  const near = (x: number, z: number, far: number) => inMarket(x, z) || inMarket(x + far, z) || inMarket(x - far, z) || inMarket(x, z + far) || inMarket(x, z - far);
  const stays = ({ x, z, kind }: Scenery) => {
    const { r, u } = onMarket(x, z);
    if (Math.abs(r) > 66 || u < -64 || u > 96) return true;
    const a = r - DOOR.r, b = u - YARD.u, tree = kind === 'oak' || kind === 'hollowtree' || kind === 'grand', clear = YARD.radius + (tree ? 2 : 0);
    if (a * a + b * b < clear * clear || (tree && Math.abs(a) < 5 && b > 0 && b < clear + TREETOP)) return false;
    return !near(x, z, tree ? AROUND * 2.5 : AROUND);
  };
  const gone = new Set(land.scenery.filter(s => !stays(s)).map(s => s.id));
  const wild: Wild = { ...old, bare: (x, z) => (inMarket(x, z) ? 1 : old.bare?.(x, z) ?? 0), scenery: (cx, cz) => old.scenery(cx, cz).filter(stays) };
  // Nothing that looks for a place on the land finds one in here.
  const tiles = land.tiles.map((tile, i): Tile => { const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5; if (x > 110 || z < 220 || z > 350) return tile; const { r, u } = onMarket(x, z), step = Math.abs(r - DOOR.r) < 3 && u > DOOR.u - 2; return near(x, z, 0.7) && !step ? 'water' : tile; });
  const posts = POSTS.map(([r, u]): Solid => ({ ...fromMarket(r, u), radius: 0.5 }));
  return { ...land, tiles, scenery: land.scenery.filter(s => !gone.has(s.id)), solids: [...(land.solids ?? []).filter(s => s.of === undefined ? !inMarket(s.x, s.z) : !gone.has(s.of)), ...posts], wild, market: true };
}
