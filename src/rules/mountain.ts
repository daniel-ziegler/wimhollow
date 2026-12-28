// The mountain up the screen from the first corner of the forest: a bridge over the clouds, two small islands, and stairs up to a wide plateau.
// It lies past the edge of the map, so its places have x and z below 0. What it looks like is painted ahead, see client/view/mountain/.
// Here is only where people can walk. `concept/` draws it, and "python3 concept/pack.py" writes mountain-room.json from that.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must walk the same.
import { PLAYER_RADIUS } from './config';
import type { Wild } from './forest';
import type { Scenery, WorldMap } from './map';
import grid from './mountain-room.json';

/** Right and down on the screen, along the ground. */
const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
/** Where the forest ends and the bridge begins, on the map and in the mountain's own tiles, right and down on the screen from its middle. */
export const GATE = { x: 5, z: 12.5, u: -11.2, v: 41 } as const;
export const onMountain = (x: number, z: number) => { const dx = x - GATE.x, dz = z - GATE.z; return { u: GATE.u + dx * RIGHT.x + dz * RIGHT.z, v: GATE.v + dx * DOWN.x + dz * DOWN.z }; };
export const fromMountain = (u: number, v: number) => { const a = u - GATE.u, b = v - GATE.v; return { x: GATE.x + a * RIGHT.x + b * DOWN.x, z: GATE.z + a * RIGHT.z + b * DOWN.z }; };
/** Whether a place is past the end of the forest. */
export const isBeyond = (x: number, z: number) => (x - GATE.x) * DOWN.x + (z - GATE.z) * DOWN.z < 0;
/** Whether a place is on the forest's side of that line, but so close that the cliffs past it keep people off. */
export const nearRim = (x: number, z: number) => { const past = (x - GATE.x) * DOWN.x + (z - GATE.z) * DOWN.z; return past >= 0 && past < PLAYER_RADIUS + 0.05; };

const { left, back, each, wide, deep, step } = grid, levels = new Uint8Array(wide * deep);
{ let k = 0; for (const [, level, many] of grid.room.matchAll(/([a-z])(\d*)/g)) { const n = many ? Number(many) : 1; levels.fill(level!.charCodeAt(0) - 97, k, k + n); k += n; } }
/** The most that `roomAt` knows. */
const MOST = 15 * step;
/** The same as `roomAt`, in the mountain's own tiles. */
export function roomIn(u: number, v: number) {
  const a = Math.min(wide - 1.001, Math.max(0, (u - left) / each - 0.5)), b = Math.min(deep - 1.001, Math.max(0, (v - back) / each - 0.5)), i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = j * wide + i;
  return ((levels[k]! * (1 - x) + levels[k + 1]! * x) * (1 - y) + (levels[k + wide]! * (1 - x) + levels[k + wide + 1]! * x) * y) * step;
}
/** Tiles from a place on the mountain to the nearest cliff, tree or stone there, at most `MOST`. 0 is inside one, or in the clouds. */
export function roomAt(x: number, z: number) { const { u, v } = onMountain(x, z); return roomIn(u, v); }
export const hasRoom = (x: number, z: number, radius: number) => roomAt(x, z) >= Math.min(MOST, radius) - 0.02;

/** Moves a spot out of whatever it is too close to, so that people slide along it. */
export function keepClear(at: { x: number; z: number }) {
  let { u, v } = onMountain(at.x, at.z);
  const e = 0.1;
  for (let i = 0; i < 4; i++) {
    const room = roomIn(u, v);
    if (room >= PLAYER_RADIUS) break;
    const a = roomIn(u + e, v) - roomIn(u - e, v), b = roomIn(u, v + e) - roomIn(u, v - e), l = Math.sqrt(a * a + b * b);
    if (l < 1e-5) break;
    u += a / l * (PLAYER_RADIUS - room); v += b / l * (PLAYER_RADIUS - room);
  }
  Object.assign(at, fromMountain(u, v));
}

/** How far to each side of the way to the bridge the mist stays away, and over how many tiles it then thickens. */
const WAY = { wide: 3.2, soft: 2.4 };
/** How much of the mist at the edge of the world is gone here, from 0 to 1: on the way to the bridge, and past it. */
export function clearing(x: number, z: number) {
  const { u, v } = onMountain(x, z);
  return v < GATE.v ? 1 : Math.min(1, Math.max(0, 1 - (Math.abs(u - GATE.u) - WAY.wide) / WAY.soft));
}

/** The mist over the first island, which is in the way of whoever has no light (`features/mist.ts`). It ends at the middle of the bridge to the next, bigger island, because Becca wants none on the bigger ones. In the mountain's own tiles: where it begins on the first bridge, where it ends on the second, and behind the first island, and how far it takes to get so thick that you lose yourself. */
export const VEIL = { from: 39.3, right: -6.7, behind: 21, thickens: 6, side: 2 } as const;
/** How thick that mist is: 0 or less is clear, and from 1 nobody stays awake in it. */
export function veilAt(x: number, z: number) {
  const { u, v } = onMountain(x, z);
  return Math.max(-4, Math.min((VEIL.from - v) / VEIL.thickens, (VEIL.right - u) / VEIL.side, (v - VEIL.behind) / VEIL.side));
}
/** In front of the bridge, where people wake up who lost themselves in it. */
export const BEFORE_VEIL = fromMountain(GATE.u, GATE.v + 5);

/** The middle of the large clearing on the plateau, where the Bellwether sleeps in worlds with gear. */
const RAM_AT = { u: 3, v: -13, radius: 10 };
/** Trees and rocks make way for the bridge, so far to each side and down the screen. */
const GLADE = { wide: 5.2, deep: 16 };
/** The same land with the mountain. Everything that stays keeps its place and number. */
export function withMountain(land: WorldMap): WorldMap {
  const old = land.wild!, stays = ({ x, z }: Scenery) => { const { u, v } = onMountain(x, z); return v > GATE.v + 0.6 && (Math.abs(u - GATE.u) > GLADE.wide || v > GATE.v + GLADE.deep); };
  const gone = new Set(land.scenery.filter(s => !stays(s)).map(s => s.id));
  const wild: Wild = {
    ...old, beyond: isBeyond,
    bare: (x, z) => (isBeyond(x, z) ? 1 : old.bare?.(x, z) ?? 0),
    scenery: (cx, cz) => old.scenery(cx, cz).filter(stays),
  };
  return { ...land, scenery: land.scenery.filter(s => !gone.has(s.id)), ...(land.solids && { solids: land.solids.filter(s => !isBeyond(s.x, s.z) && (s.of === undefined || !gone.has(s.of))) }), wild, mountain: true, ram: { ...fromMountain(RAM_AT.u, RAM_AT.v), radius: RAM_AT.radius } };
}
