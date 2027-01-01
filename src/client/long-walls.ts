// In a house that stands turned by 45 degrees to the grid, as most do because that looks straight on the screen, a wall that slants on the screen is a straight one in the rules.
// One of those is only half as long as a square of such a house is from corner to corner, so the tray puts up two in line as one piece: Becca wants one press to cover the whole square.
// Nothing of it is saved. Which two belong together follows from what stands around them, so it also holds for older houses.
import { storyOf } from '../rules/flights';
import { edgeAt, isTurned, pieceAt } from '../rules/spots';
import type { Land } from '../rules/land';
import { thingInfo, type Thing } from '../rules/things';
import { DIAGONAL, endsOf, formOf } from '../rules/wall-forms';

interface Spot { x: number; z: number }
/** How far around a spot it looks for what the house is like, and how long a row of walls it follows. */
const AROUND = 2.6, LONGEST = 40;
/** What a wall that ends right where the piece does is worth, in tiles nearer to the mouse, and what being out of line with the floors costs. */
const JOINS = 0.45, ODD = 0.3;
const stepOf = (turn: number): Spot => (turn % 2 ? { x: 0, z: 1 } : { x: 1, z: 0 });
const isEdge = (t: Thing) => thingInfo(t.kind).grid === 'edge';

function near(land: Land, at: Spot, far: number): Thing[] {
  const found: Thing[] = [], r = Math.ceil(far), x = Math.floor(at.x), z = Math.floor(at.z);
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) for (const t of land.thingsOn(x + dx, z + dz)) if (Math.hypot(t.x - at.x, t.z - at.z) <= far) found.push(t);
  return found;
}
/** Whether the house here stands turned, so that a straight wall slants in it. The nearest floor says it, else most of its walls, and on open ground it will be. */
export function isSlantedHere(land: Land, at: Spot): boolean {
  for (const on of land.level ? [land, land.on(land.level - 1)] : [land]) {
    const all = near(on, at, AROUND), floors = all.filter(t => t.kind === 'floor').sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
    if (floors[0]) return isTurned(floors[0]);
    const walls = all.filter(isEdge);
    // Two straight ones are one slanting piece, so they count half.
    if (walls.length) return walls.reduce((sum, t) => sum + (formOf(t.state) === DIAGONAL ? 1 : formOf(t.state) ? 0 : -0.5), 0) >= 0;
  }
  return true;
}
/** How many walls end in a corner of the grid, other than those that go along this way. */
const joinsAt = (land: Land, at: Spot, turn: number) => near(land, at, 1.5).filter(t => isEdge(t) && (formOf(t.state) || (Number(t.state.turn) || 0) % 2 !== turn % 2) && endsOf(t).some(e => e.x === at.x && e.z === at.z)).length;

/**
 * Where a slanting piece goes that is meant for this spot: the middle of two walls in line, or null where one by itself closes the gap exactly.
 * inLine: the middle of the square under the mouse, in line with the floors and walls around it.
 */
export function middleFor(land: Land, at: Spot, turn: number, inLine: Spot): Spot | null {
  const { x: sx, z: sz } = stepOf(turn), joins = (p: Spot, far: number) => [-far, far].filter(s => joinsAt(land, { x: p.x + sx * s, z: p.z + sz * s }, turn) > 0).length;
  let best = inLine, least = Infinity, most = 0;
  const x = Math.round(at.x), z = Math.round(at.z), odd = (p: Spot) => Math.abs(p.x + p.z - inLine.x - inLine.z) % 2;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const p = { x: x + dx, z: z + dz }, ends = joins(p, 1), far = Math.hypot(p.x - at.x, p.z - at.z) - ends * JOINS + (odd(p) ? ODD : 0);
    if (far > 1.2 || (odd(p) && !ends)) continue;
    if (far < least) { least = far; best = p; most = ends; }
  }
  const one = turn % 2 ? { x: Math.round(at.x), z: Math.floor(at.z) + 0.5 } : { x: Math.floor(at.x) + 0.5, z: Math.round(at.z) };
  return most < 2 && joins(one, 0.5) === 2 ? null : best;
}
/** The two places of a piece around its middle. */
export const halvesOf = (middle: Spot, turn: number): readonly [Spot, Spot] => { const { x, z } = stepOf(turn); return [{ x: middle.x - x / 2, z: middle.z - z / 2 }, { x: middle.x + x / 2, z: middle.z + z / 2 }]; };
/** The other half of a slanting piece that stands, or null for one by itself. A longer row is parted in twos from its end. */
export function otherHalf(land: Land, wall: Thing): Thing | null {
  if (!isEdge(wall) || formOf(wall.state) || storyOf(wall) !== land.level || !isSlantedHere(land, wall)) return null;
  const turn = edgeAt(wall.x, wall.z).turn, { x: sx, z: sz } = stepOf(turn);
  const row = (way: number) => {
    const found: Thing[] = [];
    for (let i = 1, from: Thing = wall; i < LONGEST; i++) {
      if (joinsAt(land, { x: from.x + sx * way / 2, z: from.z + sz * way / 2 }, turn)) break;
      const next = pieceAt(land, 'edge', { x: wall.x + sx * way * i, z: wall.z + sz * way * i });
      if (!next || formOf(next.state)) break;
      found.push(from = next);
    }
    return found;
  };
  const before = row(-1), after = row(1);
  if ((before.length + after.length) % 2 === 0) return null;
  return (before.length % 2 ? before[0] : after[0]) ?? null;
}
