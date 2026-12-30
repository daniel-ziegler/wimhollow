// The places on the ground where a boss is about to hit. The rules decide hits with the same shapes that everyone sees.
import { far } from '../../numbers';
export interface Spot { x: number; z: number }
export interface Rock extends Spot { radius: number }
export type Mark =
  | { shape: 'spot'; x: number; z: number; radius: number }
  /** A strip that begins at x, z. `wide` is to each side. */
  | { shape: 'lane'; x: number; z: number; way: number; long: number; wide: number }
  /** `arc` is to each side. */
  | { shape: 'wedge'; x: number; z: number; way: number; radius: number; arc: number }
  /** All around, except behind a rock. */
  | { shape: 'ring'; x: number; z: number; radius: number; rocks: Rock[] }
  /** Every other square of a quilt, all whose middle is within `radius`. The middle of one square is at x, z, and `odd` says which half: 0 with that one, 1 the others. */
  | { shape: 'quilt'; x: number; z: number; radius: number; size: number; odd: 0 | 1 };
/** Between two squares of a quilt, to each side, in tiles. */
export const QUILT_GAP = 0.15;

/** Whoever has a foot in a mark is hit, and not only whoever has their middle in it. */
export const EDGE = 0.25;
export const wayTo = (a: Spot, b: Spot) => Math.atan2(b.x - a.x, b.z - a.z);
export const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
export const ahead = ({ x, z }: Spot, way: number, long: number): Spot => ({ x: x + Math.sin(way) * long, z: z + Math.cos(way) * long });

/** How far a ring gets this way before a rock stops it. */
export function reachOf(from: Spot, way: number, most: number, rocks: readonly Rock[]): number {
  let reach = most;
  for (const rock of rocks) {
    const away = far(from, rock), off = turnTo(way, wayTo(from, rock)), aside = Math.abs(Math.sin(off)) * away;
    if (Math.cos(off) > 0 && aside < rock.radius) reach = Math.min(reach, Math.cos(off) * away);
  }
  return reach;
}
/** How far along a lane someone is, and how far to its side. */
export const inLane = (from: Spot, way: number, p: Spot) => { const dx = p.x - from.x, dz = p.z - from.z; return { along: dx * Math.sin(way) + dz * Math.cos(way), aside: dx * Math.cos(way) - dz * Math.sin(way) }; };

/** Whether someone stands in it, give or take `edge`. */
export function isIn(m: Mark, p: Spot, edge = EDGE): boolean {
  switch (m.shape) {
    case 'spot': return far(m, p) < m.radius + edge;
    case 'lane': { const { along, aside } = inLane(m, m.way, p); return along > -edge && along < m.long + edge && Math.abs(aside) < m.wide + edge; }
    case 'wedge': return far(m, p) < m.radius && Math.abs(turnTo(m.way, wayTo(m, p))) < m.arc;
    case 'quilt': {
      const half = m.size / 2 - QUILT_GAP + edge, i = Math.round((p.x - m.x) / m.size), j = Math.round((p.z - m.z) / m.size);
      // Its own square, or one beside it that reaches over.
      for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) if (((a + b) & 1) === m.odd && Math.hypot(a, b) * m.size <= m.radius && Math.abs(p.x - m.x - a * m.size) < half && Math.abs(p.z - m.z - b * m.size) < half) return true;
      return false;
    }
    case 'ring': return far(m, p) < reachOf(m, wayTo(m, p), m.radius, m.rocks);
  }
}
/** Which way leads out of it. */
export function outOf(m: Mark, p: Spot): number {
  if (m.shape === 'lane') return m.way + (inLane(m, m.way, p).aside < 0 ? -1 : 1) * Math.PI / 2;
  if (m.shape === 'quilt') { const dx = p.x - m.x - Math.round((p.x - m.x) / m.size) * m.size, dz = p.z - m.z - Math.round((p.z - m.z) / m.size) * m.size; return Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? -1 : 1) * Math.PI / 2 : dz < 0 ? Math.PI : 0; }
  return wayTo(m, p);
}
/** Whether two straight lines on the ground cross. */
export function cross(a: Spot, b: Spot, c: Spot, d: Spot): boolean {
  const side = (p: Spot, q: Spot, r: Spot) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}
