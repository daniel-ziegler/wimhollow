// The shape of a roof. People lay it tile by tile, and it rises from its edges by itself, so a house gets a whole roof whatever its size.
// There are two kinds. A gable roof has two slopes and a ridge, and R turns the ridge in steps of 45 degrees. A hip roof has four slopes. Both can lie turned by 45 degrees, as floors do (spots.ts).
import { thingInfo, type Thing } from './things';
import { Cuts, enclosed } from './enclosed';
import { CURVE, DIAGONAL, formOf, isAcross, isLarge, pathOf } from './wall-forms';
import { styleOf } from './house';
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
  /** cuts: what slanting walls take off them, from cutsOf(). */
  constructor(roofs: Iterable<Thing> = [], readonly cuts: ReadonlyMap<Thing, readonly Cutoff[]> = new Map()) { for (const roof of roofs) { const lay = layOf(roof), spot = key(roof.x, roof.z, lay.story); this.at.set(spot, roof); this.lays.set(spot, lay); } }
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
  return `${away.map(far => (far * 2).toString(36)).join('')}${ends.join('')}${gable ? 'g' : 'h'}${beyond ? 'r' : ''}${lay.turned ? 't' : ''}${cutWord(roofs, roof, away)}`;
}
/** What is cut off this tile, and behind another line what is cut off others near enough to lower it too. Everything as seen from the tile, along its ridge and across it. */
function cutWord(roofs: Roofs, roof: Tile, away: readonly number[]): string {
  if (!roofs.cuts.size) return '';
  const own: string[] = [], others: string[] = [], long = isTurned(roof) ? Math.SQRT2 : 1, half = long / 2, way = wayOf(roof), c = Math.cos(way), s = Math.sin(way), n = (value: number) => String(Number(value.toFixed(4)) || 0), highest = Math.max(...away) * long;
  for (const [tile, cuts] of roofs.cuts) {
    if (Math.abs(tile.x - roof.x) + Math.abs(tile.z - roof.z) > FAR * 2 || roofs.at.get(key(tile.x, tile.z, storyOf(tile))) !== tile || storyOf(tile) !== storyOf(roof) || !alike(tile, roof)) continue;
    const isOwn = tile.x === roof.x && tile.z === roof.z, box = inTile(roof, tile);
    // A gable keeps its height: there the wall goes up to it instead.
    if (!isOwn && (isGable(roof) || Math.max(Math.abs(box.along), Math.abs(box.across)) > FAR * long)) continue;
    const seenTile = layOf({ x: tile.x, z: tile.z, state: roof.state }), ways = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, goesRound = ways.map(([dx, dz]) => { const there = next(roofs, seenTile, dx, dz), beside = there && roofs.at.get(key(there.x, there.z, there.story)); return beside !== undefined && roofs.cuts.get(beside)?.some(cut => cut.round) === true; }), on = ways.map(([dx, dz]) => goesOn(roofs, seenTile, dx, dz));
    for (const { planes, round } of cuts) {
      // What is cut off ends at the side of its tile where the roof goes on, and where it only has a corner there: that side is indoors, with no roof yet. On the others it goes on for one tile, and never further, or it would lower a part of the house beyond that.
      const meets = ways.map(([a, b]) => [-0.4, -0.2, 0, 0.2, 0.4].some(t => { const along = a * 0.49 - b * t, across = b * 0.49 + a * t, x = tile.x + along * seenTile.c + across * seenTile.s, z = tile.z - along * seenTile.s + across * seenTile.c; return cuts.some(cut => cut.planes.every(p => p.x * x + p.z * z < p.far)); }));
      const goes = on.map((is, i) => (is ? (round && goesRound[i] ? 0 : 1) : meets[i] ? 2 : 1));
      const seen = planes.map(p => ({ x: p.x * c - p.z * s, z: p.x * s + p.z * c, far: p.far - p.x * roof.x - p.z * roof.z, wall: p.wall, reach: p.reach, from: inTile(roof, p.from) }));
      const farAt = (x: number, z: number) => Math.max(...[x - box.along, box.along - x, z - box.across, box.across - z].flatMap((far, i) => (goes[i] ? [far - half - (goes[i]! - 1) * long] : [])), ...seen.map(p => p.x * x + p.z * z - p.far));
      const lowers = () => { if (farAt(0, 0) - half * Math.SQRT2 >= highest) return false; for (let i = 0; i <= 4; i++) for (let k = 0; k <= 4; k++) if (farAt((i / 2 - 1) * half, (k / 2 - 1) * half) < between(away, i / 2, k / 2) * long - 1e-6) return true; return false; };
      if (isOwn || lowers()) (isOwn ? own : others).push([`${n(box.along)},${n(box.across)},${goes.join('')}`, ...seen.map(p => `${n(p.x)},${n(p.z)},${n(p.far)},${n(p.from.along)},${n(p.from.across)},${n(p.reach)},${p.wall ?? '-'}`)].join('/'));
    }
  }
  return own.length || others.length ? `|${own.sort().join(';')}|${others.sort().join(';')}` : '';
}
/** One side of a cut, from where on it is taken off: where x * X + z * Z is less than far. wall: the style of the wall that stands there, if one does, which the roof reaches over a little. from: a spot on it, where its rows are counted from. */
interface Plane { x: number; z: number; far: number; wall: string | null; from: Spot; /** How far that wall goes on from there to each side. */ reach: number }
/** A piece without a dent in it that is taken off a tile of roof, as the walls around it part it from the rest. */
export interface Cutoff { planes: readonly Plane[]; /** It lies around a room in a curve, and goes on like that in the next tile with such a cut. */ round?: true }
/** The same in the word of a tile: the middle of the tile that it is taken off, where it ends to the right, left, front and back (1: at the side of that tile, 2: one tile further, 0: nowhere), and then the sides of the cut. */
export interface CutSeen { x: number; z: number; goes: readonly number[]; planes: { x: number; z: number; far: number; fromX: number; fromZ: number; reach: number; wall: string | null }[] }
/** Reads the cuts in a word: those of the tile itself, and those that only lower it. */
export const cutsIn = (word: string): readonly [CutSeen[], CutSeen[]] => {
  const read = (text = '') => text.split(';').filter(Boolean).map((cut): CutSeen => {
    const [at, ...planes] = cut.split('/'), [x, z, goes] = at!.split(',') as [string, string, string];
    return { x: Number(x), z: Number(z), goes: [...goes].map(Number), planes: planes.map(p => { const [px, pz, far, fromX, fromZ, reach, wall] = p.split(','); return { x: Number(px), z: Number(pz), far: Number(far), fromX: Number(fromX), fromZ: Number(fromZ), reach: Number(reach), wall: wall === '-' ? null : wall! }; }) };
  }), [, own, others] = word.split('|');
  return [read(own), read(others)];
};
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
const spotName = (x: number, z: number) => `${x},${z}`;
/** The squares of the grid that a tile lies in, by their lowest corner. */
const squaresOf = (roof: Tile) => (isTurned(roof) ? [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const : [[-0.5, -0.5]] as const).map(([dx, dz]) => ({ x: roof.x + dx, z: roof.z + dz }));
/**
 * What slanting and curved walls take off the tiles of roof that they go through, and straight walls off turned ones, so that a roof ends at every wall of a house. roofs: those that show.
 * The side in a closed room stays. Where nothing is closed yet, the larger side does. A side where the roof goes on over open ground, such as a porch, stays too.
 */
export function cutsOf(things: Iterable<Thing>, roofs: Iterable<Thing>): Map<Thing, Cutoff[]> {
  const found = new Map<Thing, Cutoff[]>(), stories = new Map<number, Thing[]>(), floors = new Map<number, Set<string>>();
  const cover = (t: Thing) => { let set = floors.get(storyOf(t)); if (!set) floors.set(storyOf(t), set = new Set()); for (const { x, z } of squaresOf(t)) set.add(spotName(x, z)); };
  for (const t of things) {
    const { grid } = thingInfo(t.kind), story = storyOf(t);
    if (grid === 'edge') { const there = stories.get(story); if (there) there.push(t); else stories.set(story, [t]); } else if (t.kind === 'floor') cover(t);
  }
  const all = [...roofs]; all.forEach(cover);
  for (const [story, edges] of stories) {
    const here = all.filter(t => storyOf(t) === story);
    if (!here.length) continue;
    const straight = new Map(edges.filter(t => !formOf(t.state)).map(t => [spotName(t.x, t.z), t])), cuts = new Cuts(edges.filter(t => formOf(t.state))), isWall = (x: number, z: number) => straight.has(spotName(x, z)), covered = floors.get(story)!;
    const rooms = new Map<string, boolean>(), styleAt = (wall: Thing | undefined) => (wall && (wall.kind === 'wall' || wall.kind === 'door') ? styleOf(wall.state) : 'gray');
    const isIn = (at: Spot): boolean => {
      const part = cuts.at(at), known = rooms.get(part);
      if (known !== undefined) return known;
      // Ground that is known to be open is not gone over again.
      const seen = [part]; let out = false;
      const room = enclosed(at, cuts, LARGEST_ROOM, isWall, (x, z) => { const tx = Math.floor(x), tz = Math.floor(z); if (!cuts.on(tx, tz)) { const name = spotName(tx, tz); seen.push(name); out ||= rooms.get(name) === false; } return !out; }), closed = room !== null && !out;
      for (const p of closed ? room.parts : seen) rooms.set(p, closed);
      return closed;
    };
    for (const roof of here) {
      const turned = isTurned(roof);
      // Most have no wall through them. One along the side of a turned tile takes nothing off.
      if (!squaresOf(roof).some(({ x, z }) => { const cut = cuts.on(x, z); return cut && !(turned && formOf(cut.state) === DIAGONAL && (Number(cut.state.turn) || 0) % 2 === (x - roof.x === z - roof.z ? 0 : 1)); })
        && !(turned && [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([dx, dz]) => isWall(roof.x + dx!, roof.z + dz!)))) continue;
      // The parts of squares that this tile lies over, each with a spot in it.
      const parts = new Map<string, { at: Spot; square: Spot; across: boolean | null; many: number; stays: boolean }>();
      for (const square of squaresOf(roof)) for (let i = 0; i < 10; i++) for (let k = 0; k < 10; k++) {
        const at = { x: square.x + (i + 0.37) / 10, z: square.z + (k + 0.61) / 10 };
        if (!covers(roof, at)) continue;
        const part = cuts.at(at), there = parts.get(part), cut = cuts.on(square.x, square.z);
        if (there) there.many++; else parts.set(part, { at, square, across: cut ? isAcross(cut, at) : null, many: 1, stays: true });
      }
      const pieces = [...parts].filter(([, p]) => p.many > 1);
      if (pieces.length < 2) continue;
      for (const [, p] of pieces) p.stays = isIn(p.at);
      if (!pieces.some(([, p]) => p.stays)) {
        const sides = pieces.map(([name, p]) => ({ name, p, room: enclosed(p.at, cuts, LARGEST_ROOM, isWall, (x, z) => covered.has(spotName(x - 0.5, z - 0.5)))?.parts })), most = sides.reduce((a, b) => ((b.room?.size ?? Infinity) > (a.room?.size ?? Infinity) ? b : a));
        for (const { name, p, room } of sides) p.stays = !room || room.size === most.room?.size || most.room?.has(name) === true;
      }
      const off: Cutoff[] = [];
      for (const [, { square, across, stays }] of pieces) if (!stays) {
        const planes: Plane[] = [], cut = cuts.on(square.x, square.z);
        // A turned tile lies around a corner of the grid, and the two edges from there on part it.
        if (turned) for (const [dx, dz] of [[1, 0], [0, 1]] as const) {
          const beyond = dx ? (square.x < roof.x ? 1 : -1) : square.z < roof.z ? 1 : -1, next = { x: square.x + dx * beyond, z: square.z + dz * beyond }, from = { x: dx ? roof.x : square.x + 0.5, z: dx ? square.z + 0.5 : roof.z }, wall = straight.get(spotName(from.x, from.z));
          planes.push({ x: dx * beyond, z: dz * beyond, far: dx ? roof.x * beyond : roof.z * beyond, wall: wall && pieces.some(([, p]) => p.stays && p.square.x === next.x && p.square.z === next.z) ? styleAt(wall) : null, from, reach: 0.5 });
        }
        const other = cut && pieces.some(([, p]) => p.stays && p.square === square);
        if (!cut || !other) { off.push({ planes }); continue; }
        const form = formOf(cut.state), path = pathOf(cut, form === DIAGONAL ? 1 : isLarge(form) ? 6 : 4), lines = path.slice(1).map((b, i): Plane => {
          const a = path[i]!, long = Math.hypot(b.x - a.x, b.z - a.z), from = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
          let x = (b.z - a.z) / long, z = (a.x - b.x) / long;
          if (isAcross(cut, { x: from.x + x * 0.2, z: from.z + z * 0.2 }) === across) { x = -x; z = -z; }
          return { x, z, far: x * from.x + z * from.z, wall: styleAt(cut), from, reach: long / 2 };
        });
        // Around a room in a curve each of its lines takes something off. A curve that bends into the room takes off one round piece.
        if (form >= CURVE && across) off.push(...lines.map(line => ({ planes: [...planes, line], round: true as const }))); else off.push({ planes: [...planes, ...lines] });
      }
      if (!off.length) continue;
      const porch = here.filter(t => t !== roof && Math.hypot(t.x - roof.x, t.z - roof.z) < 1.5 && !isIn(t) && !cuts.on(Math.floor(t.x), Math.floor(t.z)));
      const left = off.filter(({ planes }) => !porch.some(t => planes.every(p => p.x * t.x + p.z * t.z - p.far < -0.2)));
      if (left.length) found.set(roof, left);
    }
  }
  return found;
}

/** The tiles that turn along when one of them is laid another way: all of the same roof. */
export const turnsWith = (roofs: Iterable<Thing>, one: Thing): Set<Thing> => whole(new Roofs(roofs), [one], alike);

/** A spot in the measures of a tile: along its ridge and across it, from its middle. */
const inTile = (roof: Tile, { x, z }: { x: number; z: number }) => { const way = wayOf(roof), c = Math.cos(way), s = Math.sin(way), dx = x - roof.x, dz = z - roof.z; return { along: dx * c - dz * s, across: dx * s + dz * c }; };
/** Between the nine points of a tile: u along its ridge and v across it, from 0 to 2. */
function between(away: readonly number[], u: number, v: number): number {
  const i = Math.min(1, Math.floor(u)), k = Math.min(1, Math.floor(v)), p = (a: number, b: number) => away[(k + b) * 3 + i + a]!;
  return (p(0, 0) * (1 - (u - i)) + p(1, 0) * (u - i)) * (1 - (v - k)) + (p(0, 1) * (1 - (u - i)) + p(1, 1) * (u - i)) * (v - k);
}
/** How far a spot on a tile is from the edge of the roof, in tiles, which says how high the roof is there. */
export function awayAt(roofs: Roofs, roof: Tile, at: { x: number; z: number }): number {
  const { along, across } = inTile(roof, at), long = isTurned(roof) ? Math.SQRT2 : 1, away = [...roofWord(roofs, roof).slice(0, 9)].map(c => parseInt(c, 36) / 2 * long), clamp = (n: number) => Math.max(0, Math.min(2, (n / long + 0.5) * 2));
  return between(away, clamp(along), clamp(across));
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
