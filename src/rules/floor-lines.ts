// Turned floors that lie half a tile off from each other become one floor. They lie around corners of the grid, in one of two lines: where x + z is even, or where it is odd.
// Two in different lines never fit side by side: their boards jump and the edge gets a step. So floors of one look that touch all go into the line of most of them, see straighten().
import type { Adventure } from './adventure';
import { planOrWhy } from './features/building-plan';
import { Cuts, enclosed } from './enclosed';
import { outlineOf, shownOf, WHOLE, withBelow } from './floor-parts';
import { storyOf, TOP_STORY } from './flights';
import { finishOf, lifts, skinOf } from './house';
import { holdsTurned, isTurned, OVER_TURNED, pieceAt, roofsFor } from './spots';
import { thingInfo, type Thing } from './things';
import { CURVE, DIAGONAL, endsOf, formOf, meets, pathOf } from './wall-forms';

interface Spot { x: number; z: number }
/** In which of the two lines a turned floor lies. */
export const lineOf = ({ x, z }: Spot) => Math.abs(Math.round(x + z)) % 2;
/** The ways to those that a turned floor overlaps, each with the two eighths that it shares (shownOf in floor-parts.ts), and to those beside it. */
const OVER = [[1, 0, 0, 4], [-1, 0, 2, 6], [0, 1, 1, 3], [0, -1, 5, 7]] as const, BESIDE = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const spot = (x: number, z: number) => `${x},${z}`;

/** The turned floors that touch each other and look alike, where some are out of line: those, and the walls of their story. `things` is from withBelow(). */
function mixed(things: Iterable<Thing>): { off: Thing[]; line: number; walls: Thing[] }[] {
  const stories = new Map<number, { floors: Map<string, Thing>; walls: Thing[]; lines: Set<number> }>();
  for (const t of things) {
    const { grid } = thingInfo(t.kind), isFloor = grid === 'floor' && isTurned(t) && !lifts(t);
    if (!isFloor && grid !== 'edge') continue;
    let story = stories.get(storyOf(t));
    if (!story) stories.set(storyOf(t), story = { floors: new Map(), walls: [], lines: new Set() });
    if (isFloor) { story.floors.set(spot(t.x, t.z), t); story.lines.add(lineOf(t)); } else story.walls.push(t);
  }
  return [...stories.values()].flatMap(({ floors, walls, lines }) => {
    if (lines.size < 2) return [];
    const groups: { off: Thing[]; line: number; walls: Thing[] }[] = [], seen = new Set<Thing>();
    for (const first of floors.values()) {
      if (seen.has(first)) continue;
      const group = [first], skin = skinOf(first);
      seen.add(first);
      for (const f of group) for (const [dx, dz] of [...OVER, ...BESIDE]) {
        const next = floors.get(spot(f.x + dx, f.z + dz));
        if (next && !seen.has(next) && skinOf(next) === skin && !isParted(walls, f, dx, dz)) { seen.add(next); group.push(next); }
      }
      const odd = group.filter(lineOf), even = group.filter(f => !lineOf(f));
      if (!odd.length || !even.length) continue;
      // As many of each: the line of the one that was there first.
      const line = odd.length === even.length ? lineOf(group.reduce((a, b) => (b.id < a.id ? b : a))) : odd.length > even.length ? 1 : 0;
      groups.push({ off: line ? even : odd, line, walls });
    }
    return groups;
  });
}
/** Whether a wall stands between the middle of a floor and a spot this far from it. One right through the middle doesn't count: it has the floor on both sides. */
const isParted = (walls: readonly Thing[], from: Spot, dx: number, dz: number, least = 0) => {
  const far = Math.hypot(dx, dz);
  return walls.some(w => formOf(w.state) >= least && Math.abs(w.x - from.x) < 3 && Math.abs(w.z - from.z) < 3 && (at => at !== null && at > 0.02 && at < far - 0.02)(meets(w, from, dx / far, dz / far)));
};

/** The turned floors whose pattern is drawn half a tile further, so that it goes on from the others. These are the few that straighten() had no room for. */
export const shiftedOf = (walled: Iterable<Thing>): Set<number> => new Set(mixed(walled).flatMap(({ off }) => off.map(f => f.id)));

/**
 * Lays floors that are out of line again, in line with those they touch. What was covered stays covered, so an outer edge may move out by half a tile.
 * Where a tree or the water leaves no room for that, a floor stays as it is. Tiles beyond as many as there were are `spare`: nobody paid for them, so nobody gets anything back.
 */
export function straighten(adventure: Adventure): void {
  const { land } = adventure;
  for (let story = 0; story <= TOP_STORY; story++) {
    const groups = mixed(withBelow(adventure.things.values())).filter(g => storyOf(g.off[0]!) === story);
    if (!groups.length) continue;
    const on = land.on(story), shown = shownOf(withBelow(adventure.things.values()));
    for (const { off, walls } of groups) {
      const gone: Thing[] = [], cells = new Map<string, Spot & { like: Thing }>();
      for (const f of off) {
        const digits = shown.get(f.id) ?? WHOLE, isThere = (at: Spot) => pieceAt(on, 'floor', at) !== undefined, all = OVER.map(([dx, dz, a, b]) => ({ x: f.x + dx, z: f.z + dz, shows: (digits[a] === '1' || digits[b] === '1') && !isParted(walls, f, dx / 2, dz / 2, CURVE) }));
        const needs = all.filter(at => at.shows);
        if (!needs.length && !all.every(isThere)) continue;
        const fresh = needs.filter(at => !isThere(at));
        if (!fresh.every(at => {
          const floor = { kind: 'floor' as const, x: at.x, z: at.z, state: { form: DIAGONAL, story } };
          if (story) return holdsTurned(on, floor) && !roofsFor(on, floor).length;
          const plan = planOrWhy(on, [], 'floor', at.x, at.z, DIAGONAL, 0, finishOf(f.state));
          return typeof plan !== 'function' || plan() === OVER_TURNED;
        })) continue;
        gone.push(f);
        for (const { x, z } of fresh) cells.set(spot(x, z), { x, z, like: f });
      }
      let paid = gone.filter(f => !f.state.spare).length;
      for (const f of gone) adventure.remove(f);
      for (const { x, z, like } of cells.values()) { const { spare: _, ...state } = like.state; adventure.add('floor', x, z, { ...state, ...(paid-- <= 0 && { spare: true }) }); }
    }
  }
}

// ---- a floor that a wall on it parts ----
type Line = readonly (readonly [number, number])[];
/** A part of a floor that looks like another one: its outline, from the middle of the floor. */
export interface Split { floor: Thing; line: Line; like: Thing }
/** What lies on one side of a straight line through a and b: where `side` is 1 or -1. */
const halfOf = (line: Line, a: Spot, b: Spot, side: number): Line => {
  const off = ([x, z]: readonly [number, number]) => ((x - a.x) * (b.z - a.z) - (z - a.z) * (b.x - a.x)) * side;
  return line.flatMap((q, i) => { const p = line.at(i - 1)!, dp = off(p), dq = off(q), t = dp / (dp - dq); return [...(dp * dq < -1e-9 ? [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as const] : []), ...(dq >= -1e-9 ? [q] : [])]; });
};
const areaOf = (line: Line) => Math.abs(line.reduce((sum, [x, z], i) => { const [a, b] = line.at(i - 1)!; return sum + a * z - x * b; }, 0)) / 2;
const middleOf = (line: Line): Spot => ({ x: line.reduce((n, [x]) => n + x, 0) / line.length, z: line.reduce((n, [, z]) => n + z, 0) / line.length });
const shapeOf = (f: Thing): Line => (isTurned(f) ? [[0, -1], [1, 0], [0, 1], [-1, 0]] : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]).map(([x, z]) => [f.x + x!, f.z + z!] as const);
/** Whether a wall goes through a floor and not only along its edge. */
const goesThrough = (w: Thing, f: Thing) => Math.abs(w.x - f.x) < 3 && Math.abs(w.z - f.z) < 3 && pathOf(w, 9).some(({ x, z }) => (isTurned(f) ? Math.abs(x - f.x) + Math.abs(z - f.z) < 0.9 : Math.max(Math.abs(x - f.x), Math.abs(z - f.z)) < 0.45));
const LARGEST = 900, NEXT = 2.3;

/**
 * Where a wall goes right across a floor, each side of it looks like the floor that lies on that side, so that none peeks out behind the wall of a room:
 * what is outside always, and what is inside if the floor itself is the one from outside. `things` are all, and `shown` is from shownOf().
 */
export function splitsOf(things: readonly Thing[], shown: ReadonlyMap<number, string>): Split[] {
  const found: Split[] = [], stories = new Map<number, { floors: Thing[]; walls: Thing[] }>();
  for (const t of things) {
    const { grid } = thingInfo(t.kind), isFloor = grid === 'floor' && t.kind === 'floor' && !lifts(t);
    if (!isFloor && grid !== 'edge') continue;
    let story = stories.get(storyOf(t));
    if (!story) stories.set(storyOf(t), story = { floors: [], walls: [] });
    (isFloor ? story.floors : story.walls).push(t);
  }
  for (const [story, { floors, walls }] of stories) {
    if (walls.length < 3 || new Set(floors.map(skinOf)).size < 2) continue;
    const across = new Map(floors.map(f => [f, walls.filter(w => goesThrough(w, f))])), whole = floors.filter(f => !across.get(f)!.length);
    if (whole.length === floors.length) continue;
    const cuts = new Cuts(walls.filter(w => formOf(w.state))), edges = new Set(walls.filter(w => !formOf(w.state)).map(w => spot(w.x, w.z))), below = stories.get(story - 1)?.walls ?? [];
    const isIn = (at: Spot) => enclosed(at, cuts, LARGEST, (x, z) => edges.has(spot(x, z)), () => true) !== null;
    for (const [f, through] of across) {
      if (!through.length) continue;
      let pieces: Line[] = [shapeOf(f)];
      const bend = through.find(w => formOf(w.state) >= CURVE);
      if (bend) {
        if (isTurned(f)) continue;
        const x = f.x - 0.5, z = f.z - 0.5;
        pieces = [true, false].flatMap(side => { const line = outlineOf({ x, z, wall: bend, across: side }); return line ? [line.map(([a, b]) => [x + a, z + b] as const)] : []; });
      } else for (const w of [...through, ...below.filter(w => formOf(w.state) < CURVE && goesThrough(w, f))]) { const [a, b] = endsOf(w); pieces = pieces.flatMap(line => [1, -1].map(side => halfOf(line, a, b, side)).filter(half => half.length > 2 && areaOf(half) > 0.01)); }
      const digits = shown.get(f.id) ?? WHOLE, sides = pieces.flatMap(line => {
        // Of a curved piece, a spot near its edge that is surely on that side.
        const at = bend ? { x: line[0]![0] * 0.02 + middleOf(line).x * 0.98, z: line[0]![1] * 0.02 + middleOf(line).z * 0.98 } : middleOf(line), dx = at.x - f.x, dz = at.z - f.z;
        if (isTurned(f) && digits[(dz < 0 ? 4 : 0) + (dx < 0 ? 2 : 0) + (Math.abs(dz) > Math.abs(dx) ? 1 : 0)] !== '1') return [];
        return [{ line, at, inside: isIn(at) }];
      });
      if (!sides.some(s => s.inside) || sides.every(s => s.inside)) continue;
      const nearTo = ({ at, inside }: { at: Spot; inside: boolean }) => whole.map(g => ({ g, far: Math.hypot(g.x - at.x, g.z - at.z) })).filter(({ far }) => far < NEXT).sort((a, b) => a.far - b.far).find(({ g }) => isIn(g) === inside && !isParted(walls, at, g.x - at.x, g.z - at.z))?.g;
      const likes = sides.map(side => ({ ...side, like: nearTo(side) })), own = skinOf(f), isOuter = likes.some(s => !s.inside && s.like && skinOf(s.like) === own);
      for (const { line, like, inside } of likes) if (like && skinOf(like) !== own && (!inside || isOuter)) found.push({ floor: f, line: line.map(([x, z]) => [x - f.x, z - f.z] as const), like });
    }
  }
  return found;
}
