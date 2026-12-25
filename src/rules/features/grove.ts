// The way into the forest: a path between brambles, from the first garden to the second and on to the clearing with the third.
// Brambles close it off all around. Those across the path draw back once the garden before them is solved.
import type { Land } from '../land';
import { GARDENS, toLand, type Garden } from './puzzle-board';

export interface Spot { x: number; z: number }
/** Each stretch begins at the brambles that open, and ends at the next garden. For the land called forest-1. */
const TRAILS: readonly { from: string; spots: readonly (readonly [x: number, z: number])[] }[] = [
  { from: 'first', spots: [[74.9, 45.2], [76.7, 44.9], [78.3, 43.9], [79.2, 42.3], [80.3, 41]] },
  { from: 'second', spots: [[84.75, 37.1], [85.7, 36.3], [87.6, 36.2], [89.4, 36.8], [91.1, 38.2]] },
];
const WIDE = 1.75; // from the middle of the path to the brambles
/** How far open ground reaches around the middle of a garden in the forest. */
const CLEARINGS: { readonly [garden: string]: number } = { second: 4.1, thicket: 7.4 };
export const BRAMBLE_RADIUS = 0.5;
const APART = 0.85; // nobody fits between two of these
/** Raise this when brambles should stand elsewhere, and saved worlds plant them again. */
export const PLANTED = 1;
/** The flag hops along the path this long after a garden is solved, and the path opens in front of it. */
export const FLAG = { wait: 1100, hop: 230, far: 1.1 };

const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const gardenOf = (id: string) => GARDENS.find(g => g.id === id)!;
const toSpot = ([x, z]: readonly [number, number]): Spot => ({ x, z });
export const trailFrom = (garden: string): readonly Spot[] => TRAILS.find(t => t.from === garden)?.spots.map(toSpot) ?? [];
/** Everything that a flag passes on its way from the end of one fence to the start of the next. */
export function flagWay(from: Garden, to: Garden): Spot[] {
  return [toLand(from, from.board.at[from.board.end]!), ...trailFrom(from.id), toLand(to, to.board.at[to.board.start]!)];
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
/** Tiles from the edge of the open ground between the brambles. Below 0 is inside. Corners are rounded a little. */
export function toGrove(at: Spot): number {
  const parts = Object.entries(CLEARINGS).map(([id, reach]) => far(at, gardenOf(id)) - reach);
  for (const { spots } of TRAILS) parts.push(Math.min(...spots.slice(1).map((b, i) => toLine(at, toSpot(spots[i]!), toSpot(b)))) - WIDE);
  return parts.reduce((a, b) => { const k = Math.max(0, 1 - Math.abs(a - b)); return Math.min(a, b) - k * k / 4; });
}
/** Whether a spot lies beyond the brambles that open last. */
const beyond = (at: Spot) => { const [a, b] = trailFrom('second') as [Spot, Spot]; return (at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z); };

/** Where each bramble stands, and which garden opens it, if any. */
export function bramblesOn(land: Land): (Spot & { gate: string })[] {
  const slope = ({ x, z }: Spot) => { const gx = toGrove({ x: x + 0.01, z }) - toGrove({ x: x - 0.01, z }), gz = toGrove({ x, z: z + 0.01 }) - toGrove({ x, z: z - 0.01 }), long = Math.hypot(gx, gz); return { x: gx / long, z: gz / long }; };
  const settle = (at: Spot) => { for (let i = 0; i < 4; i++) { const s = slope(at), off = toGrove(at); at = { x: at.x - s.x * off, z: at.z - s.z * off }; } return at; };
  const [mouth, next] = trailFrom('first') as [Spot, Spot], found: (Spot & { gate: string })[] = [];
  const into = { x: next.x - mouth.x, z: next.z - mouth.z };
  // Around the edge in small steps, back to where it began.
  const start = settle({ x: mouth.x - into.x, z: mouth.z - into.z });
  let at = start, since = APART;
  for (let steps = 0; steps < 5000; steps++) {
    if (since >= APART - 1e-6 && (!steps || far(at, start) > APART / 2 || steps < 50)) {
      found.push({ ...at, gate: (at.x - mouth.x) * into.x + (at.z - mouth.z) * into.z < 0 ? 'first' : '' });
      since = 0;
    }
    const s = slope(at);
    at = settle({ x: at.x - s.z * 0.05, z: at.z + s.x * 0.05 });
    since += 0.05;
    if (steps > 50 && far(at, start) < 0.05) break;
  }
  // Across the path on the far side of the second garden.
  const [a, b] = trailFrom('second') as [Spot, Spot], long = far(a, b), side = { x: -(b.z - a.z) / long, z: (b.x - a.x) / long };
  for (let i = -5; i <= 5; i++) { const spot = { x: a.x + side.x * i * 0.75, z: a.z + side.z * i * 0.75 }; if (toGrove(spot) < 0.1) found.push({ ...spot, gate: 'second' }); }
  // A trunk stops people just as well.
  return found.filter(spot => !land.standing(Math.floor(spot.x), Math.floor(spot.z)).some(s => far(s, spot) < s.radius + 0.15));
}
/** Whether someone here is shut in by brambles that haven't opened yet. */
export const isShutIn = (at: Spot, solved: (garden: string) => boolean) => toGrove(at) < 0 && (!solved('first') || (!solved('second') && beyond(at) > 0 && far(at, gardenOf('second')) > 3));

/** Oaks whose tops would hide a garden in the forest from the camera. */
export function hidingOaks(land: Land): number[] {
  return land.map.scenery.filter(({ kind, x, z, size }) => kind === 'oak' && GARDENS.some(({ id, wide, x: gx, z: gz }) => {
    // The middle of a treetop shows this far up the screen from its trunk, and covers a round part of it.
    const dx = x - gx, dz = z - gz, right = dx * 0.7431 - dz * 0.6691, down = dx * 0.6691 + dz * 0.7431 - 5.24 * size;
    return id in CLEARINGS && Math.hypot(right / (wide / 2 + 2.35 * size), down / (wide / 2 + 3.66 * size)) < 1;
  })).map(s => s.id);
}
