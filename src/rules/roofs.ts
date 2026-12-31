// The shape of a roof. People lay it tile by tile, and it rises from its edges by itself, so a house gets a whole roof whatever its size.
// There are two kinds. A gable roof has two slopes and a ridge, and R turns the ridge in steps of 45 degrees. A hip roof has four slopes. Both can lie turned by 45 degrees, as floors do (spots.ts).
import type { Thing } from './things';
import { covers, isTurned } from './spots';
import { storyOf } from './flights';

type Tile = Pick<Thing, 'x' | 'z' | 'state'>;
/** How far it looks for the edge, in tiles. Larger roofs are flat in their middle. */
const FAR = 8;
const key = (x: number, z: number, story: number) => `${x},${z},${story}`;
/** All tiles of roof, by their middle. */
export class Roofs {
  readonly at = new Map<string, Thing>();
  constructor(roofs: Iterable<Thing> = []) { for (const roof of roofs) this.at.set(key(roof.x, roof.z, storyOf(roof)), roof); }
  get size() { return this.at.size; }
  /** The one over a spot of a story. */
  over(x: number, z: number, story = 0): Thing | undefined {
    if (!this.at.size) return undefined;
    const tx = Math.floor(x), tz = Math.floor(z);
    for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { const turned = this.at.get(key(tx + dx, tz + dz, story)); if (turned && covers(turned, { x, z })) return turned; }
    return this.at.get(key(tx + 0.5, tz + 0.5, story));
  }
}
export const hasRoof = (roofs: Roofs, x: number, z: number) => roofs.over(x, z) !== undefined;
export const isGable = ({ state }: Pick<Thing, 'state'>) => state.gable === true;
/** Which way its ridge goes, in radians, as shapes are turned. */
const wayOf = (roof: Tile) => (Number(roof.state.turn) || 0) * Math.PI / 2 + (isTurned(roof) ? Math.PI / 4 : 0);
/** Whether two tiles belong to one roof, which has one shape. A ridge has no front, so half a turn is the same. */
const alike = (a: Tile, b: Tile) => isTurned(a) === isTurned(b) && isGable(a) === isGable(b) && (!isGable(a) || (Number(a.state.turn) || 0) % 2 === (Number(b.state.turn) || 0) % 2);
/** The tile that lies this many steps along the ridge and across it. */
function next(roofs: Roofs, { x, z, state }: Tile, along: number, across: number): Thing | undefined {
  const way = wayOf({ x, z, state }), long = isTurned({ state }) ? Math.SQRT2 : 1, c = Math.cos(way) * long, s = Math.sin(way) * long, half = (n: number) => Math.round(n * 2) / 2;
  const there = roofs.at.get(key(half(x + along * c + across * s), half(z - along * s + across * c), storyOf({ state })));
  return there && isTurned(there) === isTurned({ state }) ? there : undefined;
}
/** The nine points of a tile where its height is known: rows across the ridge, each along it. */
const HALVES = [0, 0.5, 1] as const;
/** How far each of those points is from the edge, in halves of a tile, then on which sides it ends: without a neighbor (1), or at another roof (2). Tiles with the same word look the same. */
export function roofWord(roofs: Roofs, roof: Tile): string {
  const away = Array<number>(9).fill(FAR), gable = isGable(roof), sides: number[] = [];
  if (gable) for (const side of [-1, 1]) {
    for (let n = 1; n <= FAR; n++) {
      const there = next(roofs, roof, 0, n * side);
      if (there && alike(there, roof)) continue;
      sides.push(n - 1);
      for (let i = 0; i < 9; i++) { const across = HALVES[Math.floor(i / 3)]!, far = n - 1 + (side < 0 ? across : 1 - across); away[i] = Math.min(away[i]!, far); }
      break;
    }
  } else for (let dz = -FAR; dz <= FAR; dz++) for (let dx = -FAR; dx <= FAR; dx++) {
    const there = next(roofs, roof, dx, dz);
    if ((there && alike(there, roof)) || (!dx && !dz)) continue;
    for (let i = 0; i < 9; i++) { const px = HALVES[i % 3]!, pz = HALVES[Math.floor(i / 3)]!, far = Math.max(dx - px, px - dx - 1, dz - pz, pz - dz - 1, 0); if (far < away[i]!) away[i] = far; }
  }
  const ends = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([dx, dz]) => { const there = next(roofs, roof, dx, dz); return there ? (alike(there, roof) ? 0 : 2) : 1; });
  // On straw a roll lies on the ridge. Where that is right between two tiles, this one draws it.
  const beyond = roof.state.style === 'thatch' && sides.length === 2 && sides[1] === sides[0]! + 1;
  return `${away.map(far => (far * 2).toString(36)).join('')}${ends.join('')}${gable ? 'g' : 'h'}${beyond ? 'r' : ''}${isTurned(roof) ? 't' : ''}`;
}
/** Which way a tile falls, from how far its nine points are from the edge: in radians, 0 toward +z, or null on a ridge or a corner. */
export function fallsTo(away: readonly number[]): number | null {
  const x = away[3]! - away[5]!, z = away[1]! - away[7]!;
  return Math.abs(Math.abs(x) - Math.abs(z)) < 1e-6 ? null : Math.atan2(x, z);
}
/** The same for a tile of a roof that stands. */
export const fallOf = (roofs: Roofs, roof: Tile) => fallsTo([...roofWord(roofs, roof).slice(0, 9)].map(c => parseInt(c, 36)));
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
/** The tiles that turn along when one of them is laid another way: all of the same roof. */
export const turnsWith = (roofs: Iterable<Thing>, one: Thing): Set<Thing> => whole(new Roofs(roofs), [one], alike);
