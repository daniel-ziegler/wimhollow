// The line where the land ends, all around the island, in pieces that are worked out as somebody comes near.
import type { Coast } from '../../../rules/coast';

/** Tiles inside the edge of the map from which the line is looked for, and how round it goes around the corners there. */
const INSET = 26, ROUND = 20, CORNER = (Math.PI / 2) * 36;
/** Tiles of coast in one piece. */
export const PIECE = 16;
/** Out here it is lost in the mist beside the mountain. */
export const LOST = 0.7;

export interface Rim { /** How far around the island it is, in tiles. */ readonly s: number; readonly x: number; readonly z: number; /** Out to sea. */ readonly nx: number; readonly nz: number }

export class CoastLine {
  readonly pieces: number;
  private readonly straight: number;
  private readonly around: number;
  /** Makes the pieces fit exactly once around the island. */
  private readonly scale: number;
  constructor(private readonly coast: Coast, private readonly size: number) {
    this.straight = size - 2 * (INSET + ROUND); this.around = 4 * (this.straight + CORNER); this.pieces = Math.round(this.around / PIECE); this.scale = this.around / (this.pieces * PIECE);
  }
  /** A place on the even line inside, and the way out from there. */
  private inside(s: number) {
    s *= this.scale; s = ((s % this.around) + this.around) % this.around;
    const side = Math.floor(s / (this.straight + CORNER)), on = s - side * (this.straight + CORNER), half = this.size / 2, flat = half - INSET;
    let x: number, z: number, nx = 0, nz = 1; // the side down the screen, from its left end
    if (on < this.straight) { x = on - this.straight / 2; z = flat; }
    else { const a = (on - this.straight) / CORNER * Math.PI / 2; nx = Math.sin(a); nz = Math.cos(a); x = this.straight / 2 + nx * ROUND; z = this.straight / 2 + nz * ROUND; }
    for (let i = 0; i < side; i++) { [x, z] = [z, -x]; [nx, nz] = [nz, -nx]; }
    return { x: x + half, z: z + half, nx, nz };
  }
  /** How far around the island the nearest part of that line is. */
  near(x: number, z: number) {
    const half = this.size / 2, end = this.straight / 2;
    let a = x - half, b = z - half, side = 0;
    // Turned until it lies on the first side or the corner after it.
    while (side < 3 && !(b > 0 && a > -end && (b >= a || (a > end && b > end)))) { [a, b] = [-b, a]; side++; }
    const on = a <= end ? a + end : this.straight + Math.atan2(a - end, Math.max(1e-6, b - end)) / (Math.PI / 2) * CORNER;
    return (side * (this.straight + CORNER) + Math.max(0, on)) / this.scale;
  }
  /** The middle of a piece, about where the land ends. */
  middle(piece: number) { const { x, z, nx, nz } = this.inside((piece + 0.5) * PIECE); return { x: x + nx * 15, z: z + nz * 15 }; }

  /** The rim from one place to another, every `each` tiles. It goes round the island once and starts again. */
  between(from: number, count: number, each: number): Rim[] {
    const { coast } = this, spots: { x: number; z: number; s: number; nx: number; nz: number }[] = [];
    let last = -1;
    for (let i = -4; i < count + 4; i++) {
      const s = from + i * each, at = this.inside(s), land = (far: number) => coast.land(at.x + at.nx * far, at.z + at.nz * far);
      let far = last < 0 ? 0 : Math.max(0, last - 1);
      while (far > 0 && land(far) < 0) far = Math.max(0, far - 1);
      while (far < 80 && land(far) > 0) far += 0.5;
      let low = far - 0.5, high = far;
      for (let k = 0; k < 6; k++) { const mid = (low + high) / 2; if (land(mid) > 0) low = mid; else high = mid; }
      last = low; spots.push({ s, x: at.x + at.nx * low, z: at.z + at.nz * low, nx: at.nx, nz: at.nz });
    }
    return Array.from({ length: count }, (_, i) => {
      const a = spots[i]!, b = spots[i + 8]!, here = spots[i + 4]!, dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz) || 1, turn = dz * here.nx - dx * here.nz > 0 ? 1 : -1;
      return { s: here.s, x: here.x, z: here.z, nx: dz / long * turn, nz: -dx / long * turn };
    });
  }
}
