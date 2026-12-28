// The flight of a thrown shield as this browser works it out, the same as features/shield-throw.ts does on the server, so nothing about it is sent.
import { throwsTo } from '../rules/features/shield-throw';
import { homeWay, outTime, outWay, THROW } from '../rules/features/shield';
import type { ItemId } from '../rules/items';

interface Spot { x: number; z: number }
/** The piece of its way since the last picture. dir: which way it goes. back: it is on its way home. */
export interface Piece { from: Spot; to: Spot; dir: number; back: boolean }

export class ShieldFlight {
  /** Where it is, and how long it has been flying, in milliseconds. */
  readonly at: Spot; age = 0; back = false;
  /** They pulled it back to block, so it comes much faster. */
  pulled = false;
  /** So much further it has turned because of that, in milliseconds. */
  hurried = 0;
  /** Whom it has hit on this way. */
  readonly met = new Set<number>();
  private readonly far: number;
  /** How far it has come back so far, if nobody pulled it. */
  private gone = 0;
  constructor(readonly item: ItemId, private readonly from: Spot, readonly dir: number, big: number, land: Parameters<typeof throwsTo>[0]) { this.at = { ...from }; this.far = throwsTo(land, from, dir, THROW.far * big); }
  /** It turns around wherever it is. Returns whether that is new. */
  pull(): boolean { if (this.pulled) return false; if (!this.back) this.met.clear(); return this.back = this.pulled = true; }
  /** Whether it is on its way home and this close to it, in tiles. */
  near(home: Spot, within: number): boolean { return this.back && Math.hypot(home.x - this.at.x, home.z - this.at.z) <= within; }
  /** home: whoever threw it. */
  fly(ms: number, home: Spot): Piece {
    const from = { ...this.at }, { dir } = this;
    this.age += ms; if (this.pulled) this.hurried += ms * 1.5;
    if (!this.back) {
      const on = outWay(this.far, this.age);
      this.at.x = this.from.x + Math.sin(dir) * on; this.at.z = this.from.z + Math.cos(dir) * on;
      if (this.age >= outTime(this.far)) { this.back = true; this.met.clear(); }
      return { from, to: { ...this.at }, dir, back: false };
    }
    const dx = home.x - from.x, dz = home.z - from.z, gap = Math.hypot(dx, dz), way = homeWay(this.age - outTime(this.far)), goes = Math.min(gap, this.pulled ? THROW.pull * ms / 1000 : way - this.gone);
    this.gone = way;
    if (gap > 0.01) { this.at.x += dx / gap * goes; this.at.z += dz / gap * goes; }
    return { from, to: { ...this.at }, dir: gap > 0.01 ? Math.atan2(dx, dz) : dir, back: true };
  }
}
