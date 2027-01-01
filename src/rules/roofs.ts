// The shape of a roof. People lay it tile by tile, and it rises from its edges by itself, so a house gets a whole roof whatever its size.
// There are two kinds. A gable roof has two slopes and a ridge, and R turns the ridge in steps of 45 degrees. A hip roof has four slopes. Both can lie turned by 45 degrees, as floors do (spots.ts).
import { thingInfo, type Thing } from './things';
import { Cuts, enclosed } from './enclosed';
import { formOf } from './wall-forms';
import { around, covers, inside, isTurned, type Spot } from './spots';
import { storyOf } from './flights';

type Tile = Pick<Thing, 'x' | 'z' | 'state'>;
/** How far it looks for the edge, in tiles. Larger roofs are flat in their middle. */
const FAR = 8;
/** A number for the middle of a tile, which lies on halves. */
const key = (x: number, z: number, story: number) => ((story * 0x100000) + x * 2 + 0x80000) * 0x100000 + z * 2 + 0x80000;
/** What a roof is asked for again and again: where a step along its ridge leads, and which roof it belongs to. */
interface Lay { x: number; z: number; /** One step along the ridge. Across it is the same, turned by a quarter. */ c: number; s: number; story: number; turned: boolean; gable: boolean; /** Whether its ridge goes the other way. */ odd: boolean }
function layOf(roof: Tile): Lay {
  const way = wayOf(roof), turned = isTurned(roof), long = turned ? Math.SQRT2 : 1;
  return { x: roof.x, z: roof.z, c: Math.cos(way) * long, s: Math.sin(way) * long, story: storyOf(roof), turned, gable: isGable(roof), odd: (Number(roof.state.turn) || 0) % 2 !== 0 };
}
/** All tiles of roof, by their middle. */
export class Roofs {
  readonly at = new Map<number, Thing>();
  /** The same tiles, as the shape of the roof needs them. */
  readonly lays = new Map<number, Lay>();
  /** The words of the tiles that were asked for, because the mouse asks for the same ones many times in a picture. */
  readonly words = new Map<Tile, string>();
  constructor(roofs: Iterable<Thing> = []) { for (const roof of roofs) { const lay = layOf(roof), spot = key(roof.x, roof.z, lay.story); this.at.set(spot, roof); this.lays.set(spot, lay); } }
  get size() { return this.at.size; }
  /** The one over a spot of a story. */
  over(x: number, z: number, story = 0): Thing | undefined {
    if (!this.at.size) return undefined;
    const tx = Math.floor(x), tz = Math.floor(z);
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const turned = this.at.get(key(tx + dx, tz + dz, story)); if (turned && covers(turned, { x, z })) return turned; }
    return this.at.get(key(tx + 0.5, tz + 0.5, story));
  }
}
export const isGable = ({ state }: Pick<Thing, 'state'>) => state.gable === true;
/** Which way its ridge goes, in radians, as shapes are turned. */
const wayOf = (roof: Tile) => (Number(roof.state.turn) || 0) * Math.PI / 2 + (isTurned(roof) ? Math.PI / 4 : 0);
/** Whether two tiles belong to one roof, which has one shape. A ridge has no front, so half a turn is the same. */
const alike = (a: Tile, b: Tile) => isTurned(a) === isTurned(b) && isGable(a) === isGable(b) && (!isGable(a) || (Number(a.state.turn) || 0) % 2 === (Number(b.state.turn) || 0) % 2);
const same = (a: Lay, b: Lay) => a.turned === b.turned && a.gable === b.gable && (!a.gable || a.odd === b.odd);
const half = (n: number) => Math.round(n * 2) / 2;
/** The tile that lies this many steps along the ridge and across it. */
function next(roofs: Roofs, { x, z, c, s, story, turned }: Lay, along: number, across: number): Lay | undefined {
  const there = roofs.lays.get(key(half(x + along * c + across * s), half(z - along * s + across * c), story));
  return there?.turned === turned ? there : undefined;
}
/** Whether the same roof goes on there. A gap of one tile in it counts too, so the roof keeps its shape while its last tiles are laid. */
function goesOn(roofs: Roofs, roof: Lay, along: number, across: number): boolean {
  if (!along && !across) return true;
  const there = next(roofs, roof, along, across);
  if (there) return same(there, roof);
  const is = (a: number, b: number) => { if (!a && !b) return true; const near = next(roofs, roof, a, b); return near !== undefined && same(near, roof); };
  return (is(along - 1, across) && is(along + 1, across)) || (is(along, across - 1) && is(along, across + 1));
}
/** How long a roof can be for all of it to have one height. */
const LONG = 24;
/** How many tiles a gable roof goes on to each side of its ridge, from this tile and at this many steps along it. */
function runAt(roofs: Roofs, roof: Lay, along: number, from: number): readonly [number, number] {
  let low = from, high = from;
  while (from - low < FAR && goesOn(roofs, roof, along, low - 1)) low--;
  while (high - from < FAR && goesOn(roofs, roof, along, high + 1)) high++;
  return [low, high];
}
/** The same for the whole roof: where it is one row wider further along, that row is being laid, and this part is as high as if it had it already. A roof that is wider still is another part of the house. */
function widthOf(roofs: Roofs, roof: Lay, along = 0, own = runAt(roofs, roof, along, 0)): readonly [number, number] {
  let [low, high] = own;
  for (const way of [-1, 1]) for (let run = own, a = along + way; Math.abs(a - along) <= LONG; a += way) {
    let from = run[0];
    while (from <= run[1] && !goesOn(roofs, roof, a, from)) from++;
    if (from > run[1]) break;
    run = runAt(roofs, roof, a, from);
    if (run[0] === own[0] - 1) low = run[0];
    if (run[1] === own[1] + 1) high = run[1];
  }
  return [low, high];
}
/** The nine points of a tile where its height is known: rows across the ridge, each along it. */
const HALVES = [0, 0.5, 1] as const;
/** How far each of those points is from the edge, in halves of a tile, then on which sides it ends: without a neighbor (1), at another roof (2), where the ridge goes on at another height (3), or at a gap that is still to be filled (4). Tiles with the same word look the same. */
export function roofWord(roofs: Roofs, roof: Tile): string {
  let word = roofs.words.get(roof);
  if (word === undefined) roofs.words.set(roof, word = wordOf(roofs, roof));
  return word;
}
function wordOf(roofs: Roofs, roof: Tile): string {
  const away = Array<number>(9).fill(FAR), lay = layOf(roof), { gable } = lay, sides: number[] = [];
  const [low, high] = gable ? widthOf(roofs, lay) : [0, 0];
  if (gable) for (const side of [-1, 1]) {
    const n = side < 0 ? -low : high;
    sides.push(n);
    for (let i = 0; i < 9; i++) { const across = HALVES[Math.floor(i / 3)]!, far = n + (side < 0 ? across : 1 - across); away[i] = Math.min(away[i]!, far); }
  } else for (let dz = -FAR; dz <= FAR; dz++) for (let dx = -FAR; dx <= FAR; dx++) {
    if (goesOn(roofs, lay, dx, dz)) continue;
    for (let i = 0; i < 9; i++) { const px = HALVES[i % 3]!, pz = HALVES[Math.floor(i / 3)]!, far = Math.max(dx - px, px - dx - 1, dz - pz, pz - dz - 1, 0); if (far < away[i]!) away[i] = far; }
  }
  const ends = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([dx, dz]) => { const there = next(roofs, lay, dx, dz); if (!there) return goesOn(roofs, lay, dx, dz) ? 4 : 1;
    if (!same(there, lay)) return 2;
    if (!gable || !dx) return 0;
    const [l, h] = widthOf(roofs, lay, dx);
    return l === low && h === high ? 0 : 3; });
  // On straw a roll lies on the ridge. Where that is right between two tiles, this one draws it.
  const beyond = roof.state.style === 'thatch' && sides.length === 2 && sides[1] === sides[0]! + 1;
  return `${away.map(far => (far * 2).toString(36)).join('')}${ends.join('')}${gable ? 'g' : 'h'}${beyond ? 'r' : ''}${lay.turned ? 't' : ''}`;
}
/** Which way a tile falls, from how far its nine points are from the edge: in radians, 0 toward +z, or null on a ridge or a corner. */
export function fallsTo(away: readonly number[]): number | null {
  const x = away[3]! - away[5]!, z = away[1]! - away[7]!;
  return Math.abs(Math.abs(x) - Math.abs(z)) < 1e-6 ? null : Math.atan2(x, z);
}
/** The same for a tile of a roof that stands. */
export const fallOf = (roofs: Roofs, roof: Tile) => fallsTo([...roofWord(roofs, roof).slice(0, 9)].map(c => parseInt(c, 36)));
/** Which way what stands on a tile looks, down the slope, in eighths of a turn from 0 to 7. On a ridge or a corner it goes by the tile. */
export const facingOf = (roofs: Roofs, roof: Tile): number => ((Math.round((wayOf(roof) + (fallOf(roofs, roof) ?? 0)) / (Math.PI / 4)) % 8) + 8) % 8;
/** Every tile that hangs together with one of these. */
export function whole(roofs: Roofs, from: Iterable<Thing>, same: (a: Thing, b: Thing) => boolean = () => true): Set<Thing> {
  const found = new Set(from), todo = [...found], left = new Set(roofs.at.values());
  for (const t of found) left.delete(t);
  for (let at = todo.pop(); at; at = todo.pop()) for (const t of left) {
    if (storyOf(t) !== storyOf(at)) continue;
    const dx = Math.abs(t.x - at.x), dz = Math.abs(t.z - at.z);
    if ((isTurned(t) && isTurned(at) ? dx === 1 && dz === 1 : isTurned(t) || isTurned(at) ? dx + dz < 2 : dx + dz === 1) && same(at, t)) { found.add(t); left.delete(t); todo.push(t); }
  }
  return found;
}
/** A room bigger than this many parts of tiles counts as open ground. */
const LARGEST_ROOM = 900;
/**
 * The tiles of roof past the walls of the room that the rest of their roof is over. They aren't drawn, or they would hide most of the wall from the camera: a roof ends at the walls, as floors do.
 * A roof over no closed room stays whole, and so does a part of one that walls of its own hold, such as a porch.
 */
export function pastWalls(things: Iterable<Thing>): Set<Thing> {
  const stories = new Map<number, { roofs: Thing[]; edges: Thing[] }>(), past = new Set<Thing>();
  for (const t of things) {
    const { grid } = thingInfo(t.kind), story = storyOf(t);
    if (grid !== 'roof' && grid !== 'edge') continue;
    let there = stories.get(story); if (!there) stories.set(story, there = { roofs: [], edges: [] });
    (grid === 'roof' ? there.roofs : there.edges).push(t);
  }
  for (const { roofs, edges } of stories.values()) {
    if (!roofs.length || edges.length < 3) continue;
    const spot = (x: number, z: number) => `${x},${z}`, straight = new Map(edges.filter(t => !formOf(t.state)).map(t => [spot(t.x, t.z), t])), bent = edges.filter(t => formOf(t.state)), cuts = new Cuts(bent), rooms = new Set<string>(), open = new Set<string>(), walls = new Set<string>();
    const isIn = (at: Spot): boolean => {
      const part = cuts.at(at);
      if (rooms.has(part) || open.has(part)) return rooms.has(part);
      // Ground that is known to be open is not gone over again.
      const seen = [part]; let out = false;
      const room = enclosed(at, cuts, LARGEST_ROOM, (x, z) => straight.has(spot(x, z)), (x, z) => { const tx = Math.floor(x), tz = Math.floor(z); if (!cuts.on(tx, tz)) { seen.push(spot(tx, tz)); out ||= open.has(spot(tx, tz)); } return !out; });
      if (!room || out) { for (const s of seen) open.add(s); return false; }
      for (const p of room.parts) rooms.add(p);
      for (const wall of room.walls) walls.add(wall);
      return true;
    };
    const outside = roofs.filter(t => !inside(t).some(isIn));
    if (!outside.length || outside.length === roofs.length) continue;
    const all = new Roofs(roofs), covered = whole(all, roofs.filter(t => !outside.includes(t))), left = new Roofs(outside.filter(t => covered.has(t))), slants = new Map(bent.map(t => [spot(t.x, t.z), t]));
    /** Whether a wall that is not one of the room's stands under an edge of it. */
    const isHeld = (t: Thing) => around(t, 0).some(({ x, z }) => { const key = spot(Math.round(x * 2) / 2, Math.round(z * 2) / 2), slant = slants.get(key); return (straight.has(key) && !walls.has(key)) || (slant !== undefined && !walls.has(`#${slant.id}`)); });
    for (const t of left.at.values()) if (!past.has(t)) { const group = whole(left, [t]); if (![...group].some(isHeld)) for (const g of group) past.add(g); }
  }
  return past;
}
/** The tiles that turn along when one of them is laid another way: all of the same roof. */
export const turnsWith = (roofs: Iterable<Thing>, one: Thing): Set<Thing> => whole(new Roofs(roofs), [one], alike);

/** A spot in the measures of a tile: along its ridge and across it, from its middle. */
const inTile = (roof: Tile, { x, z }: { x: number; z: number }) => { const way = wayOf(roof), c = Math.cos(way), s = Math.sin(way), dx = x - roof.x, dz = z - roof.z; return { along: dx * c - dz * s, across: dx * s + dz * c }; };
/** How far a spot on a tile is from the edge of the roof, in tiles, which says how high the roof is there. */
export function awayAt(roofs: Roofs, roof: Tile, at: { x: number; z: number }): number {
  const { along, across } = inTile(roof, at), long = isTurned(roof) ? Math.SQRT2 : 1, away = [...roofWord(roofs, roof).slice(0, 9)].map(c => parseInt(c, 36) / 2 * long), clamp = (n: number) => Math.max(0, Math.min(2, (n / long + 0.5) * 2)), u = clamp(along), v = clamp(across), i = Math.min(1, Math.floor(u)), k = Math.min(1, Math.floor(v)), p = (a: number, b: number) => away[(k + b) * 3 + i + a]!;
  return (p(0, 0) * (1 - (u - i)) + p(1, 0) * (u - i)) * (1 - (v - k)) + (p(0, 1) * (1 - (u - i)) + p(1, 1) * (u - i)) * (v - k);
}
/** Whether a place without a roof is a gap in one: it is on at least three of its sides. */
export const isGap = (roofs: Roofs, place: Tile): boolean => { const lay = layOf(place); return [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([a, b]) => next(roofs, lay, a!, b!)).length > 2; };
/**
 * The style of the wall under each end of a gable tile, for what fills the gable: left, right, back and front, or '-' without any wall near there.
 * Where that is a door or nothing, it goes by the next wall in the same row, and then by those further in or out. wall: the style of the wall in the middle of an edge.
 */
export function wallsUnder(roof: Tile, wall: (x: number, z: number) => string | undefined): string {
  if (!isGable(roof)) return '';
  const long = isTurned(roof) ? Math.SQRT2 : 1, way = wayOf(roof), c = Math.cos(way) * long, s = Math.sin(way) * long, half = (n: number) => Math.round(n * 2) / 2;
  const at = (along: number, across: number) => wall(half(roof.x + along * c + across * s), half(roof.z - along * s + across * c));
  return ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([a, b]) => {
    for (const inward of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) for (let n = 0; n <= FAR; n++) for (const side of n ? [-1, 1] : [1]) { const found = at(a * (0.5 - inward) + (a ? 0 : n * side), b * (0.5 - inward) + (b ? 0 : n * side)); if (found !== undefined) return found; }
    return '-';
  }).join(',');
}
