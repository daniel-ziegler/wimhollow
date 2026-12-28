// The line where the land ends, all around the island, in pieces that are worked out as somebody comes near.
import type { Coast } from '../../../rules/coast';

/** Tiles of coast in one piece. */
export const PIECE = 16;
/** Out here it is lost in the mist beside the mountain. */
export const LOST = 0.7;
/** Tiles between two points of the line as it is followed around the island, and along the squares in which the nearest one is looked up. */
const STEP = 0.5, CELL = 12;

export interface Rim { /** How far around the island it is, in tiles. */ readonly s: number; readonly x: number; readonly z: number; /** Out to sea. */ readonly nx: number; readonly nz: number }

export class CoastLine {
  readonly pieces: number;
  /** Points along the whole line, x and z in turn. */
  private readonly points: number[] = [];
  /** Makes the pieces fit exactly once around the island: tiles of `s` from one point to the next. */
  private readonly each: number;
  private readonly cells = new Map<string, number[]>();

  constructor(private readonly coast: Coast, size: number) {
    const slope = (x: number, z: number) => { const gx = coast.land(x + 0.2, z) - coast.land(x - 0.2, z), gz = coast.land(x, z + 0.2) - coast.land(x, z - 0.2), long = Math.hypot(gx, gz) || 1; return { gx: gx / long, gz: gz / long, steep: long / 0.4 }; };
    // In from the right until there is land, and then along its edge until the way comes round.
    let x = size + 70, z = size / 2;
    while (x > 0 && coast.land(x, z) < 0) x -= STEP;
    const { points } = this, set = () => { for (let k = 0; k < 3; k++) { const { gx, gz, steep } = slope(x, z), off = Math.max(-1, Math.min(1, coast.land(x, z) / Math.max(0.4, steep))); x -= gx * off; z -= gz * off; } };
    set(); points.push(x, z);
    for (let i = 0; i < 40_000; i++) {
      const { gx, gz } = slope(x, z);
      x += gz * STEP; z -= gx * STEP; set();
      if (i > 60 && Math.hypot(x - points[0]!, z - points[1]!) < STEP * 0.8) break;
      points.push(x, z);
    }
    const count = points.length / 2;
    let long = 0;
    for (let i = 0; i < count; i++) { const n = (i + 1) % count * 2; long += Math.hypot(points[n]! - points[i * 2]!, points[n + 1]! - points[i * 2 + 1]!); }
    this.pieces = Math.max(1, Math.round(long / PIECE)); this.each = this.pieces * PIECE / count;
    for (let i = 0; i < count; i++) { const key = `${Math.floor(points[i * 2]! / CELL)} ${Math.floor(points[i * 2 + 1]! / CELL)}`, list = this.cells.get(key); if (list) list.push(i); else this.cells.set(key, [i]); }
  }
  private point(i: number) { const count = this.points.length / 2, n = ((i % count) + count) % count * 2; return { x: this.points[n]!, z: this.points[n + 1]! }; }
  /** A place on the line, and the way out from there. */
  private at(s: number) {
    const on = s / this.each, i = Math.floor(on), t = on - i, a = this.point(i), b = this.point(i + 1), before = this.point(i - 2), after = this.point(i + 3), dx = after.x - before.x, dz = after.z - before.z, long = Math.hypot(dx, dz) || 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, nx: dz / long, nz: -dx / long };
  }

  /** How far around the island the nearest part of the line is. */
  near(x: number, z: number) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = 0, least = Infinity;
    for (let ring = 0; ring < 80 && (ring - 1) * CELL < least; ring++) for (let b = -ring; b <= ring; b++) for (let a = -ring; a <= ring; a += Math.abs(b) === ring ? 1 : Math.max(1, ring * 2))
      for (const i of this.cells.get(`${cx + a} ${cz + b}`) ?? []) { const d = Math.hypot(this.points[i * 2]! - x, this.points[i * 2 + 1]! - z); if (d < least) { least = d; best = i; } }
    const a = this.point(best - 1), b = this.point(best + 1), dx = b.x - a.x, dz = b.z - a.z, on = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
    const s = (best - 1 + on * 2) * this.each, all = this.pieces * PIECE;
    return ((s % all) + all) % all;
  }
  /** The middle of a piece. */
  middle(piece: number) { const { x, z } = this.at((piece + 0.5) * PIECE); return { x, z }; }

  /** The rim from one place to another, every `each` tiles. It goes round the island once and starts again. */
  between(from: number, count: number, each: number): Rim[] {
    const spots: { x: number; z: number; s: number; nx: number; nz: number }[] = [];
    for (let i = -4; i < count + 4; i++) {
      const s = from + i * each, at = this.at(s), land = (far: number) => this.coast.land(at.x + at.nx * far, at.z + at.nz * far);
      let low = -0.4, high = 0.4;
      for (let k = 0; k < 7; k++) { const mid = (low + high) / 2; if (land(mid) > 0) low = mid; else high = mid; }
      spots.push({ s, x: at.x + at.nx * low, z: at.z + at.nz * low, nx: at.nx, nz: at.nz });
    }
    return Array.from({ length: count }, (_, i) => {
      const a = spots[i]!, b = spots[i + 8]!, here = spots[i + 4]!, dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz) || 1, turn = dz * here.nx - dx * here.nz > 0 ? 1 : -1;
      return { s: here.s, x: here.x, z: here.z, nx: dz / long * turn, nz: -dx / long * turn };
    });
  }
}
