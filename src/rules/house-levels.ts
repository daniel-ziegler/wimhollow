// What makes a building a house, how its level grows with what people put into it, and what each of them can take along when they leave home. Becca asked for all of it.
// Finding the houses of a world, and who lives in which, is in features/houses.ts.
import { Cuts } from './enclosed';
import { isFlight, storyOf, tilesUnder } from './flights';
import type { Buffs } from './food';
import { isBasic, isPieceId, packOf, partOf, type PieceId } from './furniture';
import type { Land } from './land';
import { roomAt } from './rooms';
import { covers, floorAt, type Spot } from './spots';
import { thingInfo, type Thing } from './things';
import { formOf } from './wall-forms';

/** How many tiles of floor the smallest house has. */
export const SMALLEST = 9;
/** The points that each level begins at. A house is at level 1 as soon as it is one. */
export const HOUSE_FROM = [0, 15, 30, 50, 75, 100] as const;
export const TOP_HOUSE = HOUSE_FROM.length;
export const houseLevelAt = (points: number) => HOUSE_FROM.filter(from => points >= from).length;

/** What the first, second and further things of one sort give. After that more of it give nothing, so a room full of the same chair is no palace. Every color and style of a chair is the same sort. */
const WORTH = { furniture: [4, 2, 1, 1], flowers: [3, 2, 2, 1, 1, 1], windows: [2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1] } as const;
/** tiles: so many more tiles of floor on the ground are one point, and `most` points at most. upstairs: for each story over the ground, with at least `least` tiles of floor. */
const SIZE = { tiles: 2, most: 20, upstairs: 12, stories: 2, least: 6 } as const;
/** How far outside a wall flowers still belong to the house, in tiles. */
const GARDEN = 1.6;
/** A roof, or the floors of the story above, may leave out this part of a large house, where slanting walls leave corners that no roof fits on. */
const OPEN_ROOF = 0.1;

export const COUNTS = { furniture: 'Furniture', flowers: 'Flowers and plants', windows: 'Windows', size: 'Size', upstairs: 'Upper floors' } as const;
export type Count = keyof typeof COUNTS;
export const COUNT_IDS = Object.keys(COUNTS) as Count[];
/** What a building still lacks to be a house. */
export type HouseLacks = 'small' | 'roof';
export interface House {
  /** The parts of tiles inside its walls, see enclosed.ts. */
  parts: ReadonlySet<string>; cuts: Cuts;
  /** The middle of one of its tiles. It always finds the same house again while that tile is inside. */
  at: Spot; lacks: HouseLacks | null; tiles: number;
  /** How many more tiles need a roof or an upper floor over them, and whether any has one. */
  bare: number; begun: boolean;
  /** Points, and how many of each there are. */
  points: number; gives: Readonly<Record<Count, number>>; many: Readonly<Record<Count, number>>;
}
export const isIn = ({ parts, cuts }: Pick<House, 'parts' | 'cuts'>, at: Spot) => parts.has(cuts.at(at));
/** Whether a spot is inside or so many tiles outside. */
export const isBy = (house: Pick<House, 'parts' | 'cuts'>, at: Spot, far: number): boolean => isIn(house, at) || [0, 1, 2, 3, 4, 5, 6, 7].some(i => [far / 2, far].some(r => isIn(house, { x: at.x + r * Math.cos(i * Math.PI / 4), z: at.z + r * Math.sin(i * Math.PI / 4) })));

const FLOWERY: readonly string[] = ['flowerbox', 'pot', 'shrub', 'trough', 'barrel'], PLANTED: readonly PieceId[] = ['leaf_deco', 'mush_deco', 'shore_deco'];
const isFlowery = (id: PieceId) => FLOWERY.includes(partOf(id)) || PLANTED.includes(id) || (isBasic(packOf(id)) && partOf(id) === 'small');
/** What else furnishes a home. */
const USEFUL: readonly Thing['kind'][] = ['workbench', 'cooking_fire', 'storage_chest', 'lantern', 'spirit_lamp'];
const near = (x: number, z: number) => [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]].map(([dx, dz]) => ({ x: x + dx!, z: z + dz! }));

/** Every building in which one can go through a door into a room, also those that lack something to be a house. Rooms that share a wall are one building. `things`: what may count, all that people build and put up. */
export function buildingsIn(land: Land, things: readonly Thing[]): House[] {
  const ground = things.filter(t => !storyOf(t)), cuts = new Cuts(ground.filter(t => thingInfo(t.kind).grid === 'edge' && formOf(t.state)));
  const rooms: { parts: Set<string>; walls: Set<string> }[] = [], open = new Set<string>();
  for (const door of ground) if (door.kind === 'door' || door.kind === 'stone_gate') for (const at of near(door.x, door.z)) {
    const part = cuts.at(at);
    if (open.has(part) || rooms.some(r => r.parts.has(part))) continue;
    const room = roomAt(land, at);
    if (typeof room === 'string') { open.add(part); continue; }
    const beside = rooms.filter(r => [...r.walls].some(wall => room.walls.has(wall)));
    for (const r of beside) { rooms.splice(rooms.indexOf(r), 1); for (const p of r.parts) room.parts.add(p); for (const w of r.walls) room.walls.add(w); }
    rooms.push(room);
  }
  return rooms.map(({ parts }) => measure(land, things, parts, cuts));
}

function measure(land: Land, things: readonly Thing[], parts: ReadonlySet<string>, cuts: Cuts): House {
  const tiles = [...parts].map(part => { const [x, z] = part.split(',').map(word => parseInt(word, 10)) as [number, number]; return { x: x + 0.5, z: z + 0.5, whole: !cuts.on(x, z) }; }), whole = tiles.filter(t => t.whole), house = { parts, cuts };
  const size = tiles.reduce((sum, t) => sum + (t.whole ? 1 : 0.5), 0), roofs = things.filter(t => t.kind === 'roof');
  // What lies over the ground floor: a roof, or the floor of the story above, which may be a terrace under the open sky. Large stairs need the opening over them.
  const above = land.on(1), stairs = new Set(things.filter(t => isFlight(t) && !storyOf(t)).flatMap(tilesUnder).map(t => `${t.x},${t.z}`));
  const open = whole.filter(t => !floorAt(above, t) && !roofs.some(roof => Math.abs(roof.x - t.x) < 1.1 && Math.abs(roof.z - t.z) < 1.1 && covers(roof, t))), gaps = open.filter(t => !stairs.has(`${t.x - 0.5},${t.z - 0.5}`)).length;
  const bare = Math.max(0, gaps - Math.floor(whole.length * OPEN_ROOF));
  const sorts: Record<keyof typeof WORTH, Map<string, number>> = { furniture: new Map(), flowers: new Map(), windows: new Map() }, count = (what: keyof typeof WORTH, sort: string) => sorts[what].set(sort, (sorts[what].get(sort) ?? 0) + 1);
  for (const t of things) {
    const { piece } = t.state;
    if (t.kind === 'wall') { if (t.state.pane === true && near(t.x, t.z).some(at => isIn(house, at))) count('windows', ''); }
    else if (t.kind === 'roof') { if (t.state.cut && isIn(house, t)) { if (t.state.cut === 'dormer') count('windows', ''); else count('furniture', 'chimney'); } }
    else if (t.kind === 'planter') { if (isBy(house, t, GARDEN)) count('flowers', 'planter'); }
    else if (t.kind === 'furniture' && isPieceId(piece)) { if (isFlowery(piece)) { if (isBy(house, t, GARDEN)) count('flowers', partOf(piece)); } else if (isIn(house, t)) count('furniture', partOf(piece)); }
    else if (USEFUL.includes(t.kind) && isIn(house, t)) count('furniture', t.kind);
  }
  const sum = (what: keyof typeof WORTH) => [...sorts[what].values()].reduce((all, n) => all + WORTH[what].slice(0, n).reduce((a, b) => a + b, 0), 0), many = (what: keyof typeof WORTH) => [...sorts[what].values()].reduce((a, b) => a + b, 0);
  let stories = 0;
  while (stories < SIZE.stories && whole.filter(t => floorAt(land.on(stories + 1), t)).length >= SIZE.least) stories++;
  const gives = { furniture: sum('furniture'), flowers: sum('flowers'), windows: sum('windows'), size: Math.min(SIZE.most, Math.max(0, Math.floor((size - SMALLEST) / SIZE.tiles))), upstairs: stories * SIZE.upstairs };
  const first = whole[0] ?? tiles[0]!;
  return { ...house, at: { x: first.x, z: first.z }, lacks: size < SMALLEST ? 'small' : bare ? 'roof' : null, tiles: size, bare, begun: open.length < whole.length, points: COUNT_IDS.reduce((all, id) => all + gives[id], 0), gives, many: { furniture: many('furniture'), flowers: many('flowers'), windows: many('windows'), size: Math.floor(size), upstairs: stories } };
}

// ---- what people take along ----
/** rests: how long someone has to be at home and out of a fight before what they take along is ready again. lasts: how long it then works once they leave, at levels 1 to 6. In milliseconds. */
export const AWAY = { rests: 10_000, lasts: [180_000, 180_000, 240_000, 240_000, 300_000, 300_000] } as const;
export const lastsAt = (level: number) => AWAY.lasts[Math.max(1, Math.min(TOP_HOUSE, level)) - 1]!;
/** heals: so much more from all healing they give. walks: so much faster on foot. saves: once, when they would fall, they stay up with this part of their health. warms: so much health for them and friends close by, every `WARM.every`. */
interface Does { buffs?: Buffs; heals?: number; walks?: number; saves?: number; warms?: number }
export const WARM = { every: 5000, reach: 8 } as const;
/** At each of these levels people pick one, all of which then work together. role: whom it suits. Saved by name, so never rename one. */
export const COMFORTS = {
  thick_walls: { at: 2, name: 'Thick Walls', role: 'Tank', does: { buffs: { armor: 15 } } },
  kind_hands: { at: 2, name: 'Kind Hands', role: 'Healer', does: { heals: 0.15 } },
  sharp_edge: { at: 2, name: 'Sharp Edge', role: 'Damage', does: { buffs: { strikes: 0.06 } } },
  brisk_walk: { at: 2, name: 'Brisk Walk', role: 'Explorer', does: { walks: 0.1 } },
  full_heart: { at: 4, name: 'Full Heart', role: 'Tank', does: { buffs: { hearts: 1 } } },
  clear_head: { at: 4, name: 'Clear Head', role: 'Healer', does: { buffs: { flow: 0.2 } } },
  warm_fingers: { at: 4, name: 'Warm Fingers', role: 'Damage', does: { buffs: { quick: 0.08 } } },
  lucky_doormat: { at: 4, name: 'Lucky Doormat', role: 'Explorer', does: { buffs: { luck: 0.3 } } },
  home_calls: { at: 6, name: 'Home Calls', role: 'Tank', does: { saves: 0.25 } },
  hearth_glow: { at: 6, name: 'Hearth Glow', role: 'Healer', does: { warms: 1 } },
  keen_eye: { at: 6, name: 'Keen Eye', role: 'Damage', does: { buffs: { crits: 0.08 } } },
  light_slippers: { at: 6, name: 'Light Slippers', role: 'Explorer', does: { buffs: { dash: 0.2 } } },
} as const satisfies Record<string, { at: number; name: string; role: string; does: Does }>;
export type ComfortId = keyof typeof COMFORTS;
export const COMFORT_IDS = Object.keys(COMFORTS) as ComfortId[];
export const isComfort = (value: unknown): value is ComfortId => typeof value === 'string' && Object.hasOwn(COMFORTS, value);
export const PICKS_AT = [2, 4, 6] as const;
/** What all of these do together. Each buff is in only one of them. */
export function doneBy(ids: readonly ComfortId[]): { buffs: Buffs; heals: number; walks: number; saves: number; warms: number } {
  const all = ids.map((id): Does => COMFORTS[id].does), sum = (what: 'heals' | 'walks' | 'saves' | 'warms') => all.reduce((n, d) => n + (d[what] ?? 0), 0);
  return { buffs: Object.assign({}, ...all.map(d => d.buffs)) as Buffs, heals: sum('heals'), walks: sum('walks'), saves: sum('saves'), warms: sum('warms') };
}
