// Where floors end at slanting and curved walls. A floor beside such a wall goes on up to it, also into a tile that has no floor of its own, and none sticks out on its other side.
// A floor that is turned by 45 degrees covers half of four tiles. Curves cut it, and so do walls through its middle: what sticks out of the room behind them isn't drawn, see shownOf().
// Nothing about this is saved: it follows from the floors and walls that stand.
import { Cuts, enclosed } from './enclosed';
import { thingInfo, type Thing } from './things';
import { lifts } from './house';
import { isFlight, isOn, storyOf } from './flights';
import { isTurned } from './spots';
import { CURVE, DIAGONAL, formOf, isAcross, isAslant, isLarge, pathOf, tilesThrough, type Form } from './wall-forms';

const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, ALONG = [0.1, 0.3, 0.5, 0.65, 0.9];
const name = (x: number, z: number) => `${x},${z}`;
/**
 * What cuts the floors of each story. On the ground that is the walls there. Upstairs it is only the walls of the story below, as if they stood one story higher:
 * a floor up there always goes to the edge of the house and never past it, and walls that people build on it part nothing. So smaller rooms upstairs have a terrace around them.
 */
export function withBelow(things: Iterable<Thing>): Thing[] {
  const all = [...things], floored = new Set<number>();
  for (const t of all) if (storyOf(t) && t.kind === 'floor') floored.add(storyOf(t));
  if (!floored.size) return all;
  return all.flatMap(t => {
    if (thingInfo(t.kind).grid !== 'edge') return [t];
    const story = storyOf(t), up = floored.has(story + 1) ? [{ ...t, state: { ...t.state, story: story + 1 } }] : [];
    return story ? up : [...up, t];
  });
}
/** One side of a slanting or curved wall in a tile, whose lowest corner is at x and z. across: the side as isAcross() says it. from: the floor that goes on there, with its pattern and style. */
export interface FloorPart { x: number; z: number; wall: Thing; across: boolean; from?: Thing; halves?: Halves }
/** Whether a turned floor lies at the lower and at the higher of the two corners. Beyond both there is no floor to go on. */
type Halves = readonly [boolean, boolean];
/** How its boards lie: 0 as in a straight floor, else as in turned ones, whose middles are on two corners of the tile across from each other. 1: the lowest corner is one of them. 2: it isn't. */
const layOf = ({ x, z, from }: FloorPart) => (!from || !isTurned(from) ? 0 : (from.x + from.z - x - z) % 2 === 0 ? 1 : 2);

/** The four tiles that a turned floor lies in. */
const cornersOf = ({ x, z }: Thing) => [{ x, z }, { x: x - 1, z }, { x, z: z - 1 }, { x: x - 1, z: z - 1 }];
/** Which eighths of a turned floor show, two for each of those tiles: `shown` from shownOf(), and none where there is a curve, because there it is drawn as a part. */
export const wholeCorners = (floor: Thing, curved: (x: number, z: number) => boolean, shown = WHOLE) => cornersOf(floor).map(({ x, z }, i) => (curved(x, z) ? '00' : shown.slice(i * 2, i * 2 + 2))).join('');
export const WHOLE = '11111111';

// Both diagonals part a tile in four, and every floor and every wall that isn't curved goes along their edges. Sides: 0 to +x, 1 to -x, 2 to +z, 3 to -z.
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const, FACING = [1, 0, 3, 2] as const;
/** The two beside each side in its tile, and which turn of a diagonal wall stands between them. */
const BESIDE = [[[2, 1], [3, 0]], [[3, 1], [2, 0]], [[0, 1], [1, 0]], [[1, 1], [0, 0]]] as const;
/** The sides of the four tiles that a turned floor covers. */
const EIGHTHS = [[3, 1], [3, 0], [2, 1], [2, 0]] as const;
const quarter = (x: number, z: number, side: number) => `${x},${z},${side}`;
const quartersOf = (floor: Thing) => cornersOf(floor).flatMap(({ x, z }, i) => EIGHTHS[i]!.map(side => ({ x, z, side, key: quarter(x, z, side) })));
/** A room bigger than this many tiles counts as open ground. */
const LARGEST = 900;
/**
 * The turned floors that don't show as a whole, with a digit for each of their eighths: 1 where it shows. Three things take some away:
 * - Another turned floor that was there before and reaches under it: 2.
 * - Stairs that come up through it: 0.
 * - Walls through its middle: 0. Then only those sides show that are in a room or go on in a whole floor, so none sticks out behind a wall, whichever came first.
 */
export function shownOf(things: Iterable<Thing>): Map<number, string> {
  const stories: Thing[][] = [[]], found = new Map<number, string>();
  const flights: Thing[] = [];
  for (const t of things) { (stories[storyOf(t)] ??= []).push(t); if (isFlight(t)) flights.push(t); }
  for (const story of stories) if (story) shownOn(story, found);
  for (const stairs of flights) for (const f of stories[storyOf(stairs) + 1] ?? []) if (f.kind === 'floor' && isTurned(f) && Math.hypot(f.x - stairs.x, f.z - stairs.z) < 4) {
    const was = found.get(f.id) ?? WHOLE, digits = quartersOf(f).map(({ x, z, side }, i) => { const [dx, dz] = SIDES[side]!; return isOn(stairs, { x: x + 0.5 + dx / 3, z: z + 0.5 + dz / 3 }) ? '0' : was[i]!; }).join('');
    if (digits !== was) found.set(f.id, digits);
  }
  return found;
}
function shownOn(things: readonly Thing[], found: Map<number, string>) {
  const turned: Thing[] = [], straight: Thing[] = [], edges = new Set<string>(), bent: Thing[] = [], slants = new Map<string, number>(), curved = new Set<string>();
  for (const t of things) {
    const { grid } = thingInfo(t.kind);
    if (grid === 'floor' && !lifts(t)) (isTurned(t) ? turned : straight).push(t);
    else if (grid === 'edge') {
      const form = formOf(t.state);
      if (!form) { edges.add(name(t.x, t.z)); continue; }
      bent.push(t);
      if (form === DIAGONAL) slants.set(name(Math.floor(t.x), Math.floor(t.z)), (Number(t.state.turn) || 0) % 2); else for (const { x, z } of tilesThrough(t)) curved.add(name(x, z));
    }
  }
  if (!turned.length) return;
  turned.sort((a, b) => a.id - b.id);
  const owner = new Map<string, Thing>();
  for (const f of turned) for (const { key } of quartersOf(f)) if (!owner.has(key)) owner.set(key, f);
  /** How many walls end in the middle of a turned floor. Two or more part it. */
  const crossing = ({ x, z }: Thing) => SIDES.filter(([dx, dz]) => edges.has(name(x + dx / 2, z + dz / 2))).length + cornersOf({ x, z } as Thing).filter((c, i) => slants.get(name(c.x, c.z)) === (i === 0 || i === 3 ? 1 : 0) || curved.has(name(c.x, c.z))).length;
  const walls = new Map(turned.map(f => [f, crossing(f)])), parted = turned.filter(f => walls.get(f)! > 1), whole = new Set<string>(), covered = new Set<string>();
  // Where a wall ends in a floor, both sides of it are not taken for one.
  if (parted.length) {
    for (const f of turned) if (walls.get(f) !== 1) for (const { x, z, key } of quartersOf(f)) if (!curved.has(name(x, z))) { covered.add(key); if (!walls.get(f)) whole.add(key); }
    for (const f of straight) { const x = Math.floor(f.x), z = Math.floor(f.z), at = name(x, z); if (!curved.has(at)) for (const side of FACING) { const key = quarter(x, z, side); covered.add(key); if (!slants.has(at)) whole.add(key); } }
  }
  const cuts = new Cuts(bent), groups = new Map<string, { size: number; stays: boolean }>();
  const groupOf = (from: { x: number; z: number; side: number; key: string }) => {
    const there = groups.get(from.key);
    if (there) return there;
    const group = { size: 0, stays: false }, todo = [from];
    groups.set(from.key, group);
    for (const { x, z, side, key } of todo) {
      group.size++; if (whole.has(key)) group.stays = true;
      const go = (nx: number, nz: number, to: number) => { const next = quarter(nx, nz, to); if (covered.has(next) && !groups.has(next)) { groups.set(next, group); todo.push({ x: nx, z: nz, side: to, key: next }); } };
      for (const [to, turn] of BESIDE[side]!) if (slants.get(name(x, z)) !== turn) go(x, z, to);
      const [dx, dz] = SIDES[side]!;
      if (!edges.has(name(x + 0.5 + dx / 2, z + 0.5 + dz / 2))) go(x + dx, z + dz, FACING[side]!);
    }
    const [dx, dz] = SIDES[from.side]!;
    group.stays ||= enclosed({ x: from.x + 0.5 + dx / 3, z: from.z + 0.5 + dz / 3 }, cuts, LARGEST, (x, z) => edges.has(name(x, z)), () => true) !== null;
    return group;
  };
  const isParted = new Set(parted);
  for (const f of turned) {
    const all = quartersOf(f), groupsOf = isParted.has(f) ? all.map(q => (curved.has(name(q.x, q.z)) ? null : groupOf(q))) : null;
    const any = groupsOf?.some(g => g?.stays), most = groupsOf ? Math.max(...groupsOf.map(g => g?.size ?? 0)) : 0;
    // Walls that close in nothing yet: the side with more floor stays.
    const digits = all.map((q, i) => { const group = groupsOf?.[i]; return group && !(any ? group.stays : group.size === most) ? 0 : owner.get(q.key) === f ? 1 : 2; }).join('');
    if (digits !== WHOLE) found.set(f.id, digits);
  }
}

/** The parts of tiles with floor in them, for every tile that a slanting or curved wall goes through. */
export function floorParts(things: Iterable<Thing>): FloorPart[] {
  const stories: Thing[][] = [[]];
  for (const t of things) (stories[storyOf(t)] ??= []).push(t);
  return stories.flatMap((story, level) => inRooms(story, partsOn(story), !level));
}
/** Of those parts, the ones in rooms: where only one side of a wall is closed in, nothing shows on the other, whatever lies in that tile. On the ground it shows if a floor goes on there, such as a terrace. Upstairs `things` has the walls below, see withBelow(). */
function inRooms(things: readonly Thing[], parts: FloorPart[], ground: boolean): FloorPart[] {
  if (!parts.length) return parts;
  const walls = things.filter(t => thingInfo(t.kind).grid === 'edge'), cuts = new Cuts(walls.filter(t => formOf(t.state))), edges = new Set(walls.filter(t => !formOf(t.state)).map(t => name(t.x, t.z))), known = new Map<string, boolean>();
  const isIn = ({ x, z, wall }: FloorPart, across: boolean): boolean => {
    const key = `${x},${z}${across ? '+' : '-'}`, there = known.get(key);
    if (there !== undefined) return there;
    // A spot of that side, just inside the edge of the tile.
    const at = WAYS.flatMap(([dx, dz]) => ALONG.map(s => (dx ? { x: x + 0.5 + dx * 0.49, z: z + s } : { x: x + s, z: z + 0.5 + dz * 0.49 }))).find(spot => isAcross(wall, spot) === across), room = at ? enclosed(at, cuts, LARGEST, (ex, ez) => edges.has(name(ex, ez)), () => true) : null;
    known.set(key, room !== null);
    for (const part of room?.parts ?? []) known.set(part, true);
    return room !== null;
  };
  const floors = new Set(things.filter(t => t.kind === 'floor' && !isTurned(t)).map(t => name(Math.floor(t.x), Math.floor(t.z))));
  const goesOn = ({ x, z, wall, across }: FloorPart) => WAYS.some(([dx, dz]) => floors.has(name(x + dx, z + dz)) && !cuts.on(x + dx, z + dz) && !edges.has(name(x + 0.5 + dx / 2, z + 0.5 + dz / 2)) && ALONG.some(s => isAcross(wall, dx ? { x: x + 0.5 + dx / 2, z: z + s } : { x: x + s, z: z + 0.5 + dz / 2 }) === across));
  const shown = (part: FloorPart) => {
    const other = { ...part, across: !part.across };
    if (isIn(part, part.across)) return true;
    if (isIn(part, other.across)) return ground && goesOn(part);
    // Walls that close in nothing yet: upstairs the side with more floor stays.
    return ground || goesOn(part) || !goesOn(other);
  };
  const shows = new Map<string, FloorPart>(), add = (part: FloorPart) => { const key = `${part.x},${part.z},${part.across}`; if (!shows.has(key)) shows.set(key, part); }, outside: FloorPart[] = [];
  for (const part of parts) if (shown(part)) add(part); else outside.push(part);
  // A floor of that tile itself fills the side that is in the room instead.
  for (const part of outside) if (part.from && !isTurned(part.from) && Math.floor(part.from.x) === part.x && Math.floor(part.from.z) === part.z) add({ ...part, across: !part.across });
  return [...shows.values()];
}
function partsOn(things: readonly Thing[]): FloorPart[] {
  const floors = new Map<string, Thing>(), edges = new Set<string>(), bent: Thing[] = [], turned: Thing[] = [];
  for (const t of things) {
    const { grid } = thingInfo(t.kind);
    // Raised floors and stairs stay whole.
    if (grid === 'floor' && lifts(t)) continue;
    if (grid === 'floor') { if (isTurned(t)) turned.push(t); else floors.set(name(Math.floor(t.x), Math.floor(t.z)), t); }
    else if (grid === 'edge') { if (formOf(t.state)) bent.push(t); else edges.add(name(t.x, t.z)); }
  }
  if (!bent.length || !(floors.size || turned.length)) return [];
  const cuts = new Cuts(bent), tiles = bent.flatMap(wall => tilesThrough(wall).map(({ x, z }) => ({ x, z, wall }))), found = new Map<string, FloorPart>(), todo: FloorPart[] = [];
  const reach = (part: FloorPart) => {
    // A turned floor fits along diagonal walls as it is.
    if (part.from && isTurned(part.from) && formOf(part.wall.state) === DIAGONAL) return;
    const key = `${part.x},${part.z},${part.across}`; if (!found.has(key)) { found.set(key, part); todo.push(part); } };
  /** Goes over each edge of a tile that no wall stands on, with the spots along it. */
  const around = (x: number, z: number, visit: (nx: number, nz: number, at: { x: number; z: number }) => void) => {
    for (const [dx, dz] of WAYS) {
      const ex = x + 0.5 + dx / 2, ez = z + 0.5 + dz / 2;
      if (!edges.has(name(ex, ez))) for (const s of ALONG) visit(x + dx, z + dz, dx ? { x: ex, z: z + s } : { x: x + s, z: ez });
    }
  };
  const spread = () => {
    for (let part = todo.pop(); part; part = todo.pop()) {
      const { x, z, wall, across, from } = part;
      around(x, z, (nx, nz, at) => { const next = cuts.on(nx, nz); if (next && isAcross(wall, at) === across) reach({ x: nx, z: nz, wall: next, across: isAcross(next, at), from: floors.get(name(nx, nz)) ?? from }); });
    }
  };
  // Turned ones first, because they lie in the tile itself.
  for (const floor of turned) for (const { x, z } of cornersOf(floor)) { const wall = cuts.on(x, z); if (wall && !floors.has(name(x, z)) && formOf(wall.state) >= CURVE) reach({ x, z, wall, across: isAcross(wall, floor), from: floor }); }
  for (const { x, z, wall } of tiles) around(x, z, (nx, nz, at) => { const from = floors.get(name(nx, nz)); if (!cuts.on(nx, nz) && from) reach({ x, z, wall, across: isAcross(wall, at), from: floors.get(name(x, z)) ?? from }); });
  // A curve turned by 45 degrees takes only a little off its tile, so a floor of its own always fills the rest.
  for (const { x, z, wall } of tiles) { const from = floors.get(name(x, z)); if (from && isAslant(formOf(wall.state))) reach({ x, z, wall, across: true, from }); }
  spread();
  // A floor with no whole one beside it: inside a curve, and on both sides of a diagonal.
  for (const { x, z, wall } of tiles) { const from = floors.get(name(x, z)); if (from && !found.has(`${x},${z},true`) && !found.has(`${x},${z},false`)) {
    reach({ x, z, wall, across: false, from });
    if (formOf(wall.state) === DIAGONAL) reach({ x, z, wall, across: true, from });
    spread();
  } }
  const middles = new Set(turned.map(t => name(t.x, t.z)));
  return [...found.values()].map(part => {
    const lay = layOf(part), { x, z, wall } = part;
    if (!lay) return part;
    // Where the ends of the curve are on the edge of the floor, it fills all of the bend. Otherwise the curve only cuts what is there.
    const along = ((Number(wall.state.turn) || 0) % 2 === 0) === (lay === 1), low = lay === 1 ? 0 : 1;
    return { ...part, halves: along ? [true, true] : [middles.has(name(x, z + low)), middles.has(name(x + 1, z + 1 - low))] };
  });
}

/** A corner of an outline, from the lowest corner of its tile. */
export type Corner = readonly [x: number, z: number];
/** The same for a curve turned by 45 degrees, whose ends are on one edge of its tiles. */
function besideAslant({ x, z, wall, across }: FloorPart, x0: number, x1: number, z0: number, z1: number): Corner[] | null {
  const form = formOf(wall.state), all = pathOf(wall, 48).map(at => ({ x: at.x - x, z: at.z - z })), a = all[0]!, b = all.at(-1)!, inX = (a.x + b.x) / 2, inZ = (a.z + b.z) / 2;
  // Which way it bends, 1 long.
  const bend = { x: Math.round((all[24]!.x - inX) * 4) && Math.sign(all[24]!.x - inX), z: Math.round((all[24]!.z - inZ) * 4) && Math.sign(all[24]!.z - inZ) };
  // A large one has half of it in each of its tiles.
  const first = isLarge(form) && all[12]!.x > 0 && all[12]!.x < 1 && all[12]!.z > 0 && all[12]!.z < 1, path = !isLarge(form) ? all : first ? all.slice(0, 25) : all.slice(24).reverse();
  const end = path[0]!, foot = isLarge(form) ? { x: inX, z: inZ } : b, line: Corner[] = path.map(p => [p.x, p.z]);
  line.push(...(across ? [[foot.x + bend.x, foot.z + bend.z], [end.x + bend.x, end.z + bend.z]] as Corner[] : isLarge(form) ? [[foot.x, foot.z]] as Corner[] : []));
  let left = line;
  for (const [dx, dz, from] of [[1, 0, x0], [-1, 0, -x1], [0, 1, z0], [0, -1, -z1]] as const) left = left.flatMap((q, i): Corner[] => {
    const p = left.at(i - 1)!, dp = p[0] * dx + p[1] * dz - from, dq = q[0] * dx + q[1] * dz - from, t = dp / (dp - dq);
    return [...(dp * dq < -1e-12 ? [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as Corner] : []), ...(dq >= -1e-9 ? [q] : [])];
  });
  const area = left.reduce((sum, [px, pz], i) => { const [qx, qz] = left.at(i - 1)!; return sum + qx * pz - px * qz; }, 0) / 2;
  return left.length > 2 && Math.abs(area) > 1e-4 ? left : null;
}
/** The outline of what a part covers of a board in its tile, which goes from x0 to x1 and from z0 to z1, each from 0 to 1. Null if it covers nothing. */
export function outlineOf({ x, z, wall, across }: FloorPart, x0 = 0, x1 = 1, z0 = 0, z1 = 1): Corner[] | null {
  if (isAslant(formOf(wall.state))) return besideAslant({ x, z, wall, across }, x0, x1, z0, z1);
  // Every one of these walls crosses each line along z at most once in a tile, so what is on one side of it is a single stretch there.
  const path = pathOf(wall, formOf(wall.state) >= CURVE ? 48 : 2).map(at => ({ x: at.x - x, z: at.z - z })), up = path[0]!.x < path.at(-1)!.x ? path : [...path].reverse();
  // Also where it crosses the ends of the board, or the tip there would be cut off.
  const crossed = up.slice(1).flatMap((b, i) => { const a = up[i]!; return [z0, z1].filter(end => (a.z - end) * (b.z - end) < 0).map(end => a.x + (b.x - a.x) * (end - a.z) / (b.z - a.z)); });
  const xs = [x0, ...[...up.map(p => p.x), ...crossed].filter(at => at > x0 + 1e-4 && at < x1 - 1e-4).sort((a, b) => a - b), x1], low: Corner[] = [], high: Corner[] = [];
  let most = 0;
  const wallAt = (at: number) => { for (let i = 1; i < up.length; i++) { const a = up[i - 1]!, b = up[i]!; if (at <= b.x + 1e-9 && at >= a.x - 1e-9 && b.x - a.x > 1e-9) return a.z + (b.z - a.z) * (at - a.x) / (b.x - a.x); } return null; };
  // Which side that is, from just beside the middle of the wall in this tile.
  const off = (at: { x: number; z: number }) => Math.hypot(at.x - 0.5, at.z - 0.5), mid = up.reduce((a, b) => (off(b) < off(a) ? b : a)), isLow = isAcross(wall, { x: x + mid.x, z: z + mid.z - 0.01 }) === across;
  for (const at of xs) {
    const cut = wallAt(at) ?? (at < up[0]!.x ? up[0]!.z : up.at(-1)!.z), from = Math.max(z0, isLow ? z0 : cut), to = Math.min(z1, isLow ? cut : z1);
    if (to < from - 1e-6) continue;
    low.push([at, from]); most = Math.max(most, to - from);
    if (to > from + 1e-4) high.push([at, to]);
  }
  return most > 0.002 && low.length > 1 ? [...low, ...high.reverse()] : null;
}
/** The same parts for drawing: how the wall stands and which of its tiles it is, so that all that look the same share a shape. */
export const partName = (part: FloorPart) => { const { x, z, wall, across } = part; return `${formOf(wall.state)},${Number(wall.state.turn) || 0},${x - wall.x},${z - wall.z},${across ? 1 : 0},${layOf(part)}${(part.halves ?? []).map(Number).join('')}`; };
export function partNamed(word: string): FloorPart & { lay: number } {
  const [form, turn, x, z, across] = word.split(',').map(Number) as [Form, number, number, number, number], [lay, low, high] = word.split(',')[5]!;
  return { lay: Number(lay), halves: [low === '1', high === '1'], x, z, wall: { id: 0, kind: 'wall', x: 0, z: 0, state: { form, turn } }, across: across === 1 };
}
