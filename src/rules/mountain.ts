// The mountain up the screen from the first corner of the forest: a bridge over the clouds, two small islands, and stairs up to a wide plateau.
// It lies past the edge of the map, so its places have x and z below 0. What it looks like is painted ahead, see client/view/mountain/.
// Here is only where people can walk. `concept/` draws it, and "python3 concept/pack.py" writes mountain-room.json from that.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must walk the same.
import { listsKnown } from './ahead';
import { PLAYER_RADIUS } from './config';
import type { Wild } from './forest';
import type { Scenery, WorldMap } from './map';
import climb from './climb-room.json';
import climbTrees from './climb-trees.json';
import grid from './mountain-room.json';

/** Right and down on the screen, along the ground. */
const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
/** Where the forest ends and the bridge begins, on the map and in the mountain's own tiles, right and down on the screen from its middle. */
export const GATE = { x: 5, z: 12.5, u: -11.2, v: 41 } as const;
export const onMountain = (x: number, z: number) => { const dx = x - GATE.x, dz = z - GATE.z; return { u: GATE.u + dx * RIGHT.x + dz * RIGHT.z, v: GATE.v + dx * DOWN.x + dz * DOWN.z }; };
export const fromMountain = (u: number, v: number) => { const a = u - GATE.u, b = v - GATE.v; return { x: GATE.x + a * RIGHT.x + b * DOWN.x, z: GATE.z + a * RIGHT.z + b * DOWN.z }; };
/** Where people can walk, as the drawing's packers write it down. */
interface Grid { readonly left: number; readonly back: number; readonly each: number; readonly wide: number; readonly deep: number; readonly step: number; readonly room: string }
/** What differs between the two mountains. All of it is in the mountain's own tiles. */
interface Shape {
  /** Whether a place is past the end of the forest. */
  beyond(u: number, v: number): boolean;
  /** Whether a place is on the forest's side of that line, but so close that the cliffs past it keep people off. */
  rim(u: number, v: number): boolean;
  /** How much of the mist at the edge of the world is gone there, from 0 to 1. */
  clearing(u: number, v: number): number;
  /** How thick the mist over the way there is, see `veilAt`. */
  veil(u: number, v: number): number;
  /** In front of that mist. */
  readonly before: { readonly u: number; readonly v: number };
}

/** The widest trunk up there and the room that the map keeps around it, in tiles. */
const TRUNK = 0.75;
const tileOf = (i: number, j: number) => j * 4096 + i;
/** One mountain: where it begins, and where people can walk on it. */
export class Mountains {
  private readonly levels: Uint8Array;
  /** The most that `roomAt` knows. */
  private readonly most: number;
  /** In front of the mist over the way there, where people wake up who lost themselves in it. */
  readonly beforeVeil: { x: number; z: number };
  /** Its trees, by tile. */
  private readonly trees = new Map<number, (readonly [u: number, v: number])[]>();
  constructor(private readonly grid: Grid, private readonly shape: Shape, trees: readonly (readonly number[])[] = []) {
    for (const [u, v] of trees) { const key = tileOf(Math.floor(u!), Math.floor(v!)), there = this.trees.get(key); if (there) there.push([u!, v!]); else this.trees.set(key, [[u!, v!]]); }
    const { wide, deep, step, room } = grid; this.levels = new Uint8Array(wide * deep); this.most = 15 * step;
    let k = 0;
    for (const [, level, many] of room.matchAll(/([a-z])(\d*)/g)) { const n = many ? Number(many) : 1; this.levels.fill(level!.charCodeAt(0) - 97, k, k + n); k += n; }
    this.beforeVeil = fromMountain(shape.before.u, shape.before.v);
  }
  isBeyond(x: number, z: number) { const { u, v } = onMountain(x, z); return this.shape.beyond(u, v); }
  nearRim(x: number, z: number) { const { u, v } = onMountain(x, z); return this.shape.rim(u, v); }
  clearing(x: number, z: number) { const { u, v } = onMountain(x, z); return this.shape.clearing(u, v); }
  /** How thick the mist over the way there is: 0 or less is clear, and from 1 nobody stays awake in it. */
  veilAt(x: number, z: number) { const { u, v } = onMountain(x, z); return this.shape.veil(u, v); }
  /** The same as `roomAt`, in the mountain's own tiles. */
  roomIn(u: number, v: number) {
    const { levels } = this, { left, back, each, wide, deep, step } = this.grid;
    const a = Math.min(wide - 1.001, Math.max(0, (u - left) / each - 0.5)), b = Math.min(deep - 1.001, Math.max(0, (v - back) / each - 0.5)), i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = j * wide + i;
    return ((levels[k]! * (1 - x) + levels[k + 1]! * x) * (1 - y) + (levels[k + wide]! * (1 - x) + levels[k + wide + 1]! * x) * y) * step;
  }
  /** Tiles from a place on the mountain to the nearest cliff, tree or stone there, at most about 0.9. 0 is inside one, or in the clouds. */
  roomAt(x: number, z: number) { const { u, v } = onMountain(x, z); return this.roomIn(u, v); }
  hasRoom(x: number, z: number, radius: number) { return this.roomAt(x, z) >= Math.min(this.most, radius) - 0.02; }
  /** Whether what keeps people off here is the trunk of a tree. */
  atTree(x: number, z: number) {
    const { u, v } = onMountain(x, z), a = Math.floor(u), b = Math.floor(v);
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) for (const [tu, tv] of this.trees.get(tileOf(i, j)) ?? []) if ((tu - u) * (tu - u) + (tv - v) * (tv - v) < TRUNK * TRUNK) return true;
    return false;
  }
  /** Moves a spot out of whatever it is too close to, so that people slide along it. */
  /** room: in place of `roomIn`, for whoever may go where it says there is none (pools.ts). */
  keepClear(at: { x: number; z: number }, room = (u: number, v: number) => this.roomIn(u, v)) {
    let { u, v } = onMountain(at.x, at.z);
    const e = this.grid.each / 2;
    for (let i = 0; i < 4; i++) {
      const here = room(u, v);
      if (here >= PLAYER_RADIUS) break;
      const a = room(u + e, v) - room(u - e, v), b = room(u, v + e) - room(u, v - e), l = Math.sqrt(a * a + b * b);
      if (l < 1e-5) break;
      u += a / l * (PLAYER_RADIUS - here); v += b / l * (PLAYER_RADIUS - here);
    }
    Object.assign(at, fromMountain(u, v));
  }
}
const held = (n: number) => Math.min(1, Math.max(0, n));

/** How far to each side of the way to the bridge the mist stays away, and over how many tiles it then thickens. */
const WAY = { wide: 3.2, soft: 2.4 };
/** The mist over the first island, which is in the way of whoever has no light (`features/mist.ts`). It ends at the middle of the bridge to the next, bigger island, because Becca wants none on the bigger ones. In the mountain's own tiles: where it begins on the first bridge, where it ends on the second, and behind the first island, and how far it takes to get so thick that you lose yourself. */
export const VEIL = { from: 39.3, right: -6.7, behind: 21, thickens: 6, side: 2 } as const;
/** The mountain of every land before the divided one: small islands and a plateau. */
const ISLANDS = new Mountains(grid, {
  beyond: (_, v) => v < GATE.v,
  rim: (_, v) => v >= GATE.v && v < GATE.v + PLAYER_RADIUS + 0.05,
  clearing: (u, v) => (v < GATE.v ? 1 : held(1 - (Math.abs(u - GATE.u) - WAY.wide) / WAY.soft)),
  veil: (u, v) => Math.max(-4, Math.min((VEIL.from - v) / VEIL.thickens, (VEIL.right - u) / VEIL.side, (v - VEIL.behind) / VEIL.side)),
  before: { u: GATE.u, v: GATE.v + 5 },
});
/** The much larger one of the divided land: one climb of eight areas, most of them joined by steps. `concept/massif.js` draws it, and "python3 concept/pack-climb.py" writes climb-room.json from that.
 * Its only bridge from the start runs from `foot` to `ends`. `half`: so far to each side of it nothing of the forest counts, and `line`: up the screen from here everything is the mountain's. */
export const CLIMB_BRIDGE = { foot: { u: -15.6, v: 20.3 }, ends: { u: -19.7, v: -4.3 }, half: 1.9, line: 8 } as const;
/** To each side of the middle of that bridge. */
export const besideBridge = (u: number, v: number) => { const { foot, ends } = CLIMB_BRIDGE; return Math.abs(u - foot.u - (ends.u - foot.u) * (v - foot.v) / (ends.v - foot.v)); };
/** The mist over it. It ends before the foot of the mountain, because Becca wants none on the bigger islands. */
export const CLIMB_VEIL = { from: 17.5, to: -1.5, thickens: 4 } as const;
const inClimb = (u: number, v: number) => v < CLIMB_BRIDGE.line || (v < CLIMB_BRIDGE.foot.v && besideBridge(u, v) < CLIMB_BRIDGE.half);
const CLIMB = new Mountains(climb, {
  beyond: inClimb,
  // The plateau's own cliffs keep people off there.
  rim: (u, v) => !inClimb(u, v) && v < CLIMB_BRIDGE.foot.v + PLAYER_RADIUS + 0.05 && besideBridge(u, v) < CLIMB_BRIDGE.half + PLAYER_RADIUS + 0.05,
  clearing: () => 1,
  veil: (u, v) => Math.max(-4, Math.min((CLIMB_VEIL.from - v) / CLIMB_VEIL.thickens, (v - CLIMB_VEIL.to) / 1.5, (7 - besideBridge(u, v)) / 2)),
  before: { u: CLIMB_BRIDGE.foot.u + 0.5, v: CLIMB_BRIDGE.foot.v + 4 },
}, climbTrees);
/** The mountain of a land that has one. */
export const mountainOf = ({ mountain }: Pick<WorldMap, 'mountain'>) => (mountain === 'climb' ? CLIMB : ISLANDS);

/** The middle of the large clearing on the plateau, where the Bellwether sleeps in worlds with gear. */
const RAM_AT = { u: 3, v: -13, radius: 10 };
/** Trees and rocks make way for the bridge, so far to each side and down the screen. */
const GLADE = { wide: 5.2, deep: 16 };
/** The same land with the mountain. Everything that stays keeps its place and number. */
export function withMountain(land: WorldMap): WorldMap {
  const old = land.wild!, stays = ({ x, z }: Scenery) => { const { u, v } = onMountain(x, z); return v > GATE.v + 0.6 && (Math.abs(u - GATE.u) > GLADE.wide || v > GATE.v + GLADE.deep); };
  const gone = new Set(land.scenery.filter(s => !stays(s)).map(s => s.id));
  const wild: Wild = {
    ...old, beyond: (x, z) => ISLANDS.isBeyond(x, z),
    bare: (x, z) => (ISLANDS.isBeyond(x, z) ? 1 : old.bare?.(x, z) ?? 0),
    scenery: (cx, cz) => old.scenery(cx, cz).filter(stays),
  };
  return { ...land, scenery: land.scenery.filter(s => !gone.has(s.id)), ...(land.solids && { solids: land.solids.filter(s => !ISLANDS.isBeyond(s.x, s.z) && (s.of === undefined || !gone.has(s.of))) }), wild, mountain: true, ram: { ...fromMountain(RAM_AT.u, RAM_AT.v), radius: RAM_AT.radius } };
}

const spotOf = (u: number, v: number): readonly [number, number] => { const { x, z } = fromMountain(u, v); return [x, z]; };
/** The clearing in the High Peaks where it sleeps on the larger mountain. */
const CLIMB_RAM = { u: -31.6, v: -227.6, radius: 10 };
/** Numbers of what grows past the edge of the map there. Saves hold them. */
const APRON = 1_300_000, CHUNKS = 14;
/** The same land with the larger mountain. */
export function withClimb(land: WorldMap): WorldMap {
  const old = land.wild!, { foot } = CLIMB_BRIDGE;
  const stays = ({ x, z }: Scenery) => { const { u, v } = onMountain(x, z); return !inClimb(u, v) && (Math.abs(u - foot.u) > GLADE.wide - 1 || v > foot.v + GLADE.deep || v < foot.v - 6); };
  const gone = new Set(land.scenery.filter(s => !stays(s)).map(s => s.id));
  const wild: Wild = { ...old, beyond: (x, z) => CLIMB.isBeyond(x, z), scenery: (cx, cz) => old.scenery(cx, cz).filter(stays) };
  return { ...land, scenery: land.scenery.filter(s => !gone.has(s.id)), ...(land.solids && { solids: land.solids.filter(s => s.of === undefined || !gone.has(s.of)) }), wild, mountain: 'climb', ram: { ...fromMountain(CLIMB_RAM.u, CLIMB_RAM.v), radius: CLIMB_RAM.radius } };
}
/** Two puzzles lie up there: portals at the springs, where the ground is as low as in the forest, because a garden's own ground can't lie higher, which bring what wakes the boss, and the hardest cairns in the ravine. */
export const withClimbPuzzles = (land: WorldMap): WorldMap => (land.places ? { ...land, places: { ...land.places, gardens: { ...land.places.gardens, 'mole-1': spotOf(187.2, -29.2) }, cairns: { ...land.places.cairns, cairns4: spotOf(240.2, -147.8) } } } : land);
/** What grows past the first edges of the map counts there, because people walk there. */
export function withApron(land: WorldMap): WorldMap {
  const old = land.wild!, grown = new Map<string, Scenery[]>(), all: Scenery[] = [], last = land.size / 8;
  let id = APRON;
  if (!listsKnown()) for (let cz = -CHUNKS; cz < last; cz++) for (let cx = -CHUNKS; cx < (cz < 0 ? last : 0); cx++) { const here = old.scenery(cx, cz).filter(s => s.kind !== 'grand' && s.x + s.z < 200).map(s => ({ ...s, id: id++ })); grown.set(`${cx} ${cz}`, here); all.push(...here); }
  return { ...land, scenery: [...land.scenery, ...all], wild: { ...old, scenery: (cx, cz) => (cx < 0 || cz < 0 ? grown.get(`${cx} ${cz}`) ?? [] : old.scenery(cx, cz)) } };
}
