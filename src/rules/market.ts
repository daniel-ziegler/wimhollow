// The ruined market: what is left of an old village, shut in by cliffs beside the Giant Trees. A door of stone with a hollow in the shape of a moon is the only way in, and a path winds from it to the ruins.
// Like the mountain it is painted ahead, see client/view/market/, and has tiles of its own: right (`r`) and down (`u`) on the screen from its middle. Here is only where people can walk.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must walk the same.
import { PLAYER_RADIUS } from './config';
import type { Wild } from './forest';
import type { Scenery, Solid, Tile, WorldMap } from './map';
import { westBy } from './moved';
import usual from './market-room.json';
import large from './market-room-divided.json';
import mended from './market-room-mended.json';

const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
/** Where its middle lies on the map. */
const MIDDLE = { x: -8, z: 283 } as const;
/** By how much it stands somewhere else on newer land (`westBy` in moved.ts). */
type By = { readonly x: number; readonly z: number };
const HERE: By = { x: 0, z: 0 };
export const onMarket = (x: number, z: number, by = HERE) => { const dx = x - by.x - MIDDLE.x, dz = z - by.z - MIDDLE.z; return { r: dx * RIGHT.x + dz * RIGHT.z, u: dx * DOWN.x + dz * DOWN.z }; };
export const fromMarket = (r: number, u: number, by = HERE) => ({ x: MIDDLE.x + r * RIGHT.x + u * DOWN.x + by.x, z: MIDDLE.z + r * RIGHT.z + u * DOWN.z + by.z });

/** The front of the door, in its own tiles. The slab stands a little behind it, where it stops people. */
export const DOOR = { r: 24, u: 74.4 } as const;
const SLAB = 1.15;
export const doorSpot = (by = HERE) => fromMarket(DOOR.r, DOOR.u - SLAB, by);
/** Open ground in front of the door, down the screen from it. */
const YARD = { u: DOOR.u + 5, radius: 7.5 };
/** Two carved stones beside it. */
const POSTS = [[DOOR.r - 3.7, 75.6], [DOOR.r + 3.7, 75.6]] as const;
/** Where the foot of the cliff's front stands on the ground, to the left and right of the door: along the screen, down it. The painted rock leans out over it. */
const FEET = [
  [[8, 75], [9, 75.6], [10, 76.2], [11, 76.5], [13, 76.4], [15, 76], [16, 76.3], [18, 76.5], [19, 76.8], [20, 76], [21, 75.1]],
  [[27.5, 75], [28.5, 75.6], [29.5, 75.7], [30.5, 75.6], [31.3, 75.4], [32, 74.7], [31.8, 74], [31.5, 73], [31.3, 71], [31, 69]],
] as const, FOOT = 0.55;
/** The same land with those feet solid, as round spots along them, so that nobody walks into the rock. The last ones run up its right end. For land with the larger market. */
export function withCliffFeet(land: WorldMap): WorldMap {
  const by = westBy(land), feet = FEET.flatMap(line => line.slice(1).flatMap(([r, u], i) => {
    const [a, b] = line[i]!, many = Math.ceil(Math.sqrt((r - a) * (r - a) + (u - b) * (u - b)) / 0.4), up = b > u && r < 32.1 && r >= 30.9 && b < 74.8;
    // A second row where the foot comes out far, or a small hollow stays free behind the first.
    return Array.from({ length: many }, (_, k) => k / many).flatMap(t => [FOOT, FOOT * 2.4].filter((_, row) => row === 0 || (!up && b > 75.9)).map((deep): Solid => ({ ...fromMarket(a + (r - a) * t - (up ? deep : 0), b + (u - b) * t - (up ? 0 : deep), by), radius: FOOT })));
  }));
  return { ...land, solids: [...land.solids ?? [], ...feet] };
}

/** Where the way through the cliffs ends and the ruins can be seen. */
export const ARRIVES = { r: 1.2, u: 38.5, radius: 5 } as const;

/** Where the light floats that clears the mist on the mountain: in the middle of the round temple, in front of the tree. */
/** Where Wim waits to show how the market was, in front of the way into the temple. */
export const REMEMBERS_AT = fromMarket(0.35, -7);
export const LIGHT_AT = fromMarket(-0.5, -15.6);

/** The old lantern tower on the open square between the way in and the temple, which the pearl of the Tollstorm lights (features/tower.ts). */
export const TOWER = { r: 0.5, u: 13 } as const;
export const towerSpot = (by = HERE) => fromMarket(TOWER.r, TOWER.u, by);

/** Which of its two shapes a land has. `true` is the older one, close around the ruins. `large` is the divided land's, with open ground between the ruins and the cliffs. The ruins, the door and the way are the same on both. */
export type MarketShape = true | 'large';
export interface MarketGround {
  /** Its squares: where the first begins, how wide each is, and how many there are. */
  readonly grid: { readonly left: number; readonly back: number; readonly each: number; readonly wide: number; readonly deep: number };
  /** Whether a place is on its cliffs or between them. */
  has(x: number, z: number): boolean;
  /** Tiles to the nearest rock or wall there, at most 0.9. 0 is inside one. */
  room(x: number, z: number): number;
  hasRoom(x: number, z: number, radius: number): boolean;
  /** Moves a spot out of whatever it is too close to, so that people slide along it. */
  keepIn(at: { x: number; z: number }): void;
}
function groundOf({ left, back, each, wide, deep, step, room: rooms, zone: zones }: typeof usual, by: By): MarketGround {
  const unpack = (runs: string) => { const into = new Uint8Array(wide * deep); let k = 0; for (const [, level, many] of runs.matchAll(/([a-z])(\d*)/g)) { const n = many ? Number(many) : 1; into.fill(level!.charCodeAt(0) - 97, k, k + n); k += n; } return into; };
  const levels = unpack(rooms), zone = unpack(zones), most = 15 * step;
  const roomIn = (r: number, u: number) => {
    const a = Math.min(wide - 1.001, Math.max(0, (r - left) / each - 0.5)), b = Math.min(deep - 1.001, Math.max(0, (u - back) / each - 0.5)), i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = j * wide + i;
    return ((levels[k]! * (1 - x) + levels[k + 1]! * x) * (1 - y) + (levels[k + wide]! * (1 - x) + levels[k + wide + 1]! * x) * y) * step;
  };
  const room = (x: number, z: number) => { const { r, u } = onMarket(x, z, by); return roomIn(r, u); };
  return {
    grid: { left, back, each, wide, deep }, room,
    has(x, z) {
      const { r, u } = onMarket(x, z, by), i = Math.floor((r - left) / each), j = Math.floor((u - back) / each);
      return i >= 0 && j >= 0 && i < wide && j < deep && zone[j * wide + i] === 1;
    },
    hasRoom: (x, z, radius) => room(x, z) >= Math.min(most, radius) - 0.02,
    keepIn(at) {
      let { r, u } = onMarket(at.x, at.z, by);
      const e = 0.2;
      for (let i = 0; i < 4; i++) {
        const room = roomIn(r, u);
        if (room >= PLAYER_RADIUS) break;
        const a = roomIn(r + e, u) - roomIn(r - e, u), b = roomIn(r, u + e) - roomIn(r, u - e), l = Math.sqrt(a * a + b * b);
        if (l < 1e-5) break;
        r += a / l * (PLAYER_RADIUS - room); u += b / l * (PLAYER_RADIUS - room);
      }
      Object.assign(at, fromMarket(r, u, by));
    },
  };
}
const made = new Map<string, MarketGround>();
function ground(name: 'older' | 'larger' | 'rebuilt', by: By) {
  const key = `${name} ${by.x} ${by.z}`;
  let all = made.get(key);
  if (!all) made.set(key, all = groundOf(name === 'older' ? usual : name === 'larger' ? large : { ...large, room: mended.room }, by));
  return all;
}
/** Where people can walk in it. */
export const marketOf = (shape: MarketShape, by = HERE): MarketGround => ground(shape === 'large' ? 'larger' : 'older', by);

/** The larger one once half of the city stands again (features/mending.ts): the same cliffs, and other walls. */
export const mendedMarket = (by = HERE): MarketGround => ground('rebuilt', by);

/** How far around it nothing grows, in tiles, and how far a treetop reaches up the screen. */
const AROUND = 1.2, TREETOP = 6;
/** The same land with the market in it. Everything that stays keeps its place and number. */
export function withMarket(land: WorldMap, shape: MarketShape = true): WorldMap {
  const { has: inMarket, grid } = marketOf(shape), right = grid.left + grid.wide * grid.each, [east, north, south] = shape === 'large' ? [115, 160, 425] : [110, 220, 350]; // no part of it lies past these
  const old = land.wild!, { size } = land;
  const near = (x: number, z: number, far: number) => inMarket(x, z) || inMarket(x + far, z) || inMarket(x - far, z) || inMarket(x, z + far) || inMarket(x, z - far);
  const stays = ({ x, z, kind }: Scenery) => {
    const { r, u } = onMarket(x, z);
    if (r < grid.left - 4 || r > right + 4 || u < grid.back - 8 || u > 96) return true;
    const a = r - DOOR.r, b = u - YARD.u, tree = kind === 'oak' || kind === 'hollowtree' || kind === 'grand', clear = YARD.radius + (tree ? 2 : 0);
    if (a * a + b * b < clear * clear || (tree && Math.abs(a) < 5 && b > 0 && b < clear + TREETOP)) return false;
    return !near(x, z, tree ? AROUND * 2.5 : AROUND);
  };
  const gone = new Set(land.scenery.filter(s => !stays(s)).map(s => s.id));
  const wild: Wild = { ...old, bare: (x, z) => (inMarket(x, z) ? 1 : old.bare?.(x, z) ?? 0), scenery: (cx, cz) => old.scenery(cx, cz).filter(stays) };
  // Nothing that looks for a place on the land finds one in here.
  const tiles = land.tiles.map((tile, i): Tile => { const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5; if (x > east || z < north || z > south) return tile; const { r, u } = onMarket(x, z), step = Math.abs(r - DOOR.r) < 3 && u > DOOR.u - 2; return near(x, z, 0.7) && !step ? 'water' : tile; });
  const posts = POSTS.map(([r, u]): Solid => ({ ...fromMarket(r, u), radius: 0.5 }));
  return { ...land, tiles, scenery: land.scenery.filter(s => !gone.has(s.id)), solids: [...(land.solids ?? []).filter(s => s.of === undefined ? !inMarket(s.x, s.z) : !gone.has(s.of)), ...posts], wild, market: shape };
}
