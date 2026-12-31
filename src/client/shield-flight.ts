// The flight of a thrown shield as this browser works it out, the same as features/shield-throw.ts does on the server, so nothing about it is sent.
import { throwsTo } from '../rules/features/shield-throw';
import { homeWay, outTime, outWay, THROWS, type Thrown } from '../rules/features/shield';

interface Spot { x: number; z: number }
/** The piece of its way since the last picture. dir: which way it goes. back: it is on its way home. */
export interface Piece { from: Spot; to: Spot; dir: number; back: boolean }

export class ShieldFlight {
  /** Where it is, and how long it has been flying, in milliseconds. */
  readonly at: Spot; age = 0; back = false;
  /** Whom it has hit on this way. */
  readonly met = new Set<number>();
  private readonly far: number;
  /** How far it has come back so far. */
  private gone = 0;
  constructor(readonly item: Thrown, private readonly from: Spot, readonly dir: number, big: number, land: Parameters<typeof throwsTo>[0]) { this.at = { ...from }; this.far = throwsTo(land, from, dir, THROWS[item].far * big); }
  /** Whether it is on its way home and this close to it, in tiles. */
  near(home: Spot, within: number): boolean { return this.back && Math.hypot(home.x - this.at.x, home.z - this.at.z) <= within; }
  /** home: whoever threw it. */
  fly(ms: number, home: Spot): Piece {
    const from = { ...this.at }, { dir } = this, own = THROWS[this.item];
    this.age += ms;
    if (!this.back) {
      const on = outWay(own, this.far, this.age);
      this.at.x = this.from.x + Math.sin(dir) * on; this.at.z = this.from.z + Math.cos(dir) * on;
      if (this.age >= outTime(own, this.far)) { this.back = true; this.met.clear(); }
      return { from, to: { ...this.at }, dir, back: false };
    }
    const dx = home.x - from.x, dz = home.z - from.z, gap = Math.hypot(dx, dz), way = homeWay(own, this.age - outTime(own, this.far)), goes = Math.min(gap, way - this.gone);
    this.gone = way;
    if (gap > 0.01) { this.at.x += dx / gap * goes; this.at.z += dz / gap * goes; }
    return { from, to: { ...this.at }, dir: gap > 0.01 ? Math.atan2(dx, dz) : dir, back: true };
  }
}
