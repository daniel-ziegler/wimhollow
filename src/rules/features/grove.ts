// The way into the forest: a path between brambles, from the first garden to the second and on to the clearing with the third.
// Brambles close it off all around. Those across the path draw back once the garden before them is solved.
import { CLEARING } from '../grove-land';
import type { Land } from '../land';
import type { WorldMap } from '../map';
import type { Hedge } from '../wide-map';
import { GARDENS, toLand, type Garden } from './puzzle-board';
import { far } from '../numbers';

export interface Spot { x: number; z: number }
/** The hedge of every land without places of its own. The trees around it are in grove-land.ts. The last garden there has a clearing of its own, and people may come out of the hedge only where they went in. */
const TO_GARDENS: Hedge = {
  /** Raise this when brambles should stand elsewhere, and saved worlds plant them again. */
  planted: 2,
  clearings: [{ x: 82.9, z: 39.4, reach: 4.8, stage: 1 }, { ...CLEARING, stage: 2 }],
  trails: [
    { from: 'first', stage: 1, spots: [[74.9, 45.2], [76.7, 44.9], [78.3, 43.9], [79.2, 42.3], [80.3, 41]] },
    { from: 'pen', stage: 2, spots: [[85.8, 37.2], [87.2, 36.1], [88.6, 34.4], [90, 32.6], [91.6, 31.2]] },
  ],
  doors: [],
};
/** The hedge of a land, see Hedge in wide-map.ts. */
export const hedgeOf = ({ places }: On): Hedge => places?.hedge ?? TO_GARDENS;
type On = Pick<WorldMap, 'places'>;
const WIDE = 1.75; // from the middle of the path to the brambles
const APART = 0.85; // nobody fits between two of these
/** The flag hops along the path this long after a garden is solved, and the path opens in front of it. */
export const FLAG = { wait: 1100, hop: 230, far: 1.1 };

const toSpot = ([x, z]: readonly [number, number]): Spot => ({ x, z });
export const trailFrom = (map: On, gate: string): readonly Spot[] => hedgeOf(map).trails.find(t => t.from === gate)?.spots.map(toSpot) ?? [];
/** Where each gate is, and where it leads. */
export const gatesOf = (map: On): { gate: string; at: Spot; to: Spot }[] => {
  const { trails, doors } = hedgeOf(map);
  return [...trails.filter(t => t.from).map(({ from, spots: [at, to] }) => ({ gate: from, at: toSpot(at!), to: toSpot(to!) })), ...doors.map(({ gate, at, to }) => ({ gate, at: toSpot(at), to: toSpot(to) }))];
};
/** Everything that a flag passes on its way from the end of one fence to the start of the next. */
export function flagWay(map: On, from: Garden, to: Garden): Spot[] {
  return [toLand(from, from.board.at[from.board.end]!), ...trailFrom(map, from.id), toLand(to, to.board.at[to.board.start]!)];
}
/** The spot this far along a line. */
export function spotAlong(way: readonly Spot[], tiles: number): Spot {
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1]!, b = way[i]!, long = far(a, b);
    if (tiles <= long) { const t = Math.max(0, tiles) / (long || 1); return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
    tiles -= long;
  }
  return way.at(-1)!;
}
export const lengthOf = (way: readonly Spot[]) => way.reduce((sum, spot, i) => sum + (i ? far(way[i - 1]!, spot) : 0), 0);

function toLine(at: Spot, a: Spot, b: Spot) {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(a.x + dx * t - at.x, a.z + dz * t - at.z);
}
/** The parts of the open ground between the brambles, each path as spots. Kept, because lining up the brambles asks for them many thousand times whenever a world starts. */
const grounds = new WeakMap<Hedge, { clearings: Hedge['clearings']; trails: { spots: Spot[]; stage: number }[] }>();
function groundOf(hedge: Hedge) {
  let ground = grounds.get(hedge);
  if (!ground) grounds.set(hedge, ground = { clearings: hedge.clearings, trails: hedge.trails.map(({ spots, stage }) => ({ spots: spots.map(toSpot), stage })) });
  return ground;
}
/** How far each part is. */
function parts(map: On, at: Spot) {
  const { clearings, trails } = groundOf(hedgeOf(map)), all = clearings.map(c => ({ gap: far(at, c) - c.reach, stage: c.stage }));
  for (const { spots, stage } of trails) {
    let near = Infinity;
    for (let i = 1; i < spots.length; i++) near = Math.min(near, toLine(at, spots[i - 1]!, spots[i]!));
    all.push({ gap: near - WIDE, stage });
  }
  return all;
}
/** The square around all of it, because most of a wide land is nowhere near. */
const boxes = new WeakMap<Hedge, { x: number; z: number; toX: number; toZ: number }>();
function toBox(map: On, at: Spot): number {
  const hedge = hedgeOf(map);
  let box = boxes.get(hedge);
  if (!box) {
    const all = [...hedge.clearings, ...hedge.trails.flatMap(t => t.spots.map(s => ({ ...toSpot(s), reach: WIDE })))];
    boxes.set(hedge, box = { x: Math.min(...all.map(a => a.x - a.reach)), z: Math.min(...all.map(a => a.z - a.reach)), toX: Math.max(...all.map(a => a.x + a.reach)), toZ: Math.max(...all.map(a => a.z + a.reach)) });
  }
  return Math.max(box.x - at.x, at.x - box.toX, box.z - at.z, at.z - box.toZ);
}
/** Tiles from the edge of that ground. Below 0 is inside. Corners are rounded a little. Far away it may say too little, but never less than 8. */
export function toGrove(map: On, at: Spot): number {
  const off = toBox(map, at);
  if (off > 8) return off;
  // Without a list of the parts, because a world that starts asks this a hundred thousand times.
  const { clearings, trails } = groundOf(hedgeOf(map)), join = (a: number, b: number) => { const k = Math.max(0, 1 - Math.abs(a - b)); return Math.min(a, b) - k * k / 4; };
  let all = Infinity;
  for (const c of clearings) all = join(all, far(at, c) - c.reach);
  for (const { spots } of trails) {
    // Whatever is a tile further than the nearest so far changes nothing. So most lines only need a look at the square around them, and the answer stays the same to the last digit.
    let near = all + WIDE + 1.001;
    for (let i = 1; i < spots.length; i++) {
      const a = spots[i - 1]!, b = spots[i]!, low = near + 1e-6;
      if ((a.x < b.x ? a.x : b.x) - at.x > low || at.x - (a.x > b.x ? a.x : b.x) > low || (a.z < b.z ? a.z : b.z) - at.z > low || at.z - (a.z > b.z ? a.z : b.z) > low) continue;
      near = Math.min(near, toLine(at, a, b));
    }
    all = join(all, near - WIDE);
  }
  return all;
}
/** The part that a spot is in, or the closest one. */
const partAt = (map: On, at: Spot) => parts(map, at).reduce((a, b) => (b.gap < a.gap ? b : a));
/** How many gates have to be open for people to be here, on land with a first trail. */
export function stageAt(map: On, at: Spot): number {
  if (toBox(map, at) > 1) return OUTSIDE;
  const near = partAt(map, at);
  return near.gap < 0.5 ? near.stage : OUTSIDE;
}
/** The stage of everything outside the first trail. */
export const OUTSIDE = 4;
/** Whether a spot lies beyond the brambles that open last. */
const beyond = (at: Spot) => { const [a, b] = trailFrom({}, 'pen') as [Spot, Spot]; return (at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z); };

const lined = new WeakMap<WorldMap, (Spot & { gate: string })[]>();
/** Where each bramble stands, and which gate it belongs to, if any. */
export function bramblesOn(land: Land): (Spot & { gate: string })[] {
  const work = linedUp(land.map);
  let next = work.next();
  while (!next.done) next = work.next();
  const all = next.value;
  // A trunk stops people just as well.
  return all.filter(spot => !land.standing(Math.floor(spot.x), Math.floor(spot.z)).some(s => far(s, spot) < s.radius + 0.15));
}
/** The same without a look at the trees, and in small parts the first time, for a loading screen that goes on moving. */
export function* linedUp(map: WorldMap): Generator<void, readonly (Spot & { gate: string })[]> {
  let all = lined.get(map);
  if (!all) lined.set(map, all = yield* lineUp(map));
  return all;
}
function* lineUp(map: WorldMap): Generator<void, (Spot & { gate: string })[]> {
  const { doors, trails, from: stageFrom } = hedgeOf(map), edge = (at: Spot) => toGrove(map, at);
  const slope = ({ x, z }: Spot) => { const gx = edge({ x: x + 0.01, z }) - edge({ x: x - 0.01, z }), gz = edge({ x, z: z + 0.01 }) - edge({ x, z: z - 0.01 }), long = Math.hypot(gx, gz); return { x: gx / long, z: gz / long }; };
  const settle = (at: Spot) => { for (let i = 0; i < 4; i++) { const s = slope(at), off = edge(at); at = { x: at.x - s.x * off, z: at.z - s.z * off }; } return at; };
  const [mouth, next] = trailFrom(map, 'first'), found: (Spot & { gate: string })[] = [];
  // Land without the first trail, such as that of some test pages, has no brambles either.
  if (!mouth || !next) return found;
  const into = { x: next.x - mouth.x, z: next.z - mouth.z };
  const gateAt = (at: Spot) => (map.places ? doors.find(d => far(at, toSpot(d.at)) < d.reach)?.gate ?? '' : (at.x - mouth.x) * into.x + (at.z - mouth.z) * into.z < 0 ? 'first' : '');
  // Around the edge in small steps, back to where it began.
  const start = settle(map.places ? toSpot(doors[0]!.at) : { x: mouth.x - into.x, z: mouth.z - into.z });
  let at = start, since = APART;
  for (let steps = 0; steps < 9000; steps++) {
    if (steps % 50 === 49) yield;
    if (since >= APART - 1e-6 && (!steps || far(at, start) > APART / 2 || steps < 50)) {
      found.push({ ...at, gate: gateAt(at) });
      since = 0;
    }
    const s = slope(at);
    at = settle({ x: at.x - s.z * 0.05, z: at.z + s.x * 0.05 });
    since += 0.05;
    if (steps > 50 && far(at, start) < 0.05) break;
  }
  // Across the paths between its parts.
  for (const { from } of trails) {
    if (!from || (from === 'first' && !map.places)) continue;
    const [a, b] = trailFrom(map, from) as [Spot, Spot], long = far(a, b), side = { x: -(b.z - a.z) / long, z: (b.x - a.x) / long };
    for (let i = -5; i <= 5; i++) { const spot = { x: a.x + side.x * i * 0.75, z: a.z + side.z * i * 0.75 }; if (edge(spot) < 0.1) found.push({ ...spot, gate: from }); }
  }
  if (stageFrom === undefined) return found;
  // Those beside a gate stay too, so that nobody slips past its end.
  const gates = found.filter(f => f.gate && partAt(map, f).stage >= stageFrom);
  return found.filter(f => partAt(map, f).stage >= stageFrom || gates.some(g => far(g, f) < APART * 1.2));
}
/** Whether someone here is shut in by brambles that haven't opened yet. */
export const isShutIn = (at: Spot, solved: (garden: string) => boolean) => toGrove({}, at) < 0 && (!solved('first') || (!solved('pen') && beyond(at) > 0 && far(at, GARDENS.find(g => g.id === 'pen')!) > 3));
