// The spirit deer to ride, on a page for trying only: where it is, how it runs, and how someone gets on and off. The drawing and the buttons share it.
import type { Game } from '../game';
import { footingAt } from '../view/forest/soil';

const { PI, sin, cos, min, max, abs, exp, hypot, atan2 } = Math;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
/** Tiles and seconds. fast: at a gallop. */
export const RIDE = { fast: 9, gains: 6.5, slows: 8, near: 2.3, crouch: 0.15, leap: 0.56, off: 0.5, lands: 0.22, beside: 0.8 } as const;
/** Something that swings back to 0, or to wherever `to` is. */
export class Spring { v = 0; constructor(public x: number, readonly firm: number, readonly calm: number) {}
  go(to: number, dt: number) { for (let n = Math.ceil(dt / 0.008), h = dt / n; n > 0; n--) { this.v += ((to - this.x) * this.firm * this.firm - 2 * this.calm * this.firm * this.v) * h; this.x += this.v * h; } return this.x; } }

export type Mode = 'free' | 'up' | 'on' | 'down';
class Steed {
  x = 0; z = 0; facing = 0.9; speed = 0; turns = 0; ground = 0; placed = false;
  mode: Mode = 'free'; /** Seconds in this mode. */ t = 0;
  /** Where it is in its stride, from 0 to 1, and how much of it is a gallop. */
  stride = 0; gallop = 0; moves = 0;
  /** It gives way when someone lands on it. */
  readonly dip = new Spring(0, 13, 0.42);
  /** Where the seat is right now. The drawing says so. */
  readonly seat = { x: 0, y: 1.2, z: 0 };
  /** Where whoever rides it is, how high, and how they are turned. */
  readonly rider = { x: 0, y: 0, z: 0, facing: 0 };
  from = { x: 0, y: 0, z: 0, facing: 0 }; launch = { x: 0, z: 0 }; walk = 0.1; side = 1; leaving = false;
  private way = { dx: 0, dz: 0, at: -1e9 };
  private told = 0;

  put(x: number, z: number) { this.x = x; this.z = z; this.placed = true; }
  steer(move: { dx: number; dz: number } | null) { this.way = { dx: move?.dx ?? 0, dz: move?.dz ?? 0, at: performance.now() }; }
  beside(side: number, far = RIDE.beside as number) { return { x: this.x + cos(this.facing) * side * far - sin(this.facing) * 0.12, z: this.z - sin(this.facing) * side * far - cos(this.facing) * 0.12 }; }
  get inReach() { return this.mode === 'free'; }
  far(at: { x: number; z: number }) { return hypot(at.x - this.x, at.z - this.z); }
  getOn(game: Game) {
    if (this.mode !== 'free') return;
    const { x, z } = game.drawnAt, facing = game.me?.shown.facing ?? 0;
    this.side = (x - this.x) * cos(this.facing) - (z - this.z) * sin(this.facing) >= 0 ? 1 : -1;
    this.from = { x, y: 0, z, facing }; this.launch = this.beside(this.side); this.walk = max(0.08, hypot(x - this.launch.x, z - this.launch.z) / 4.4); this.mode = 'up'; this.t = 0; this.leaving = false; this.speed = 0;
  }
  getOff() { if (this.mode === 'on') this.leaving = true; }

  update(game: Game, dt: number) {
    this.t += dt; const { land } = game;
    let want = { x: 0, z: 0 }, much = 0;
    if (this.mode === 'on' && !this.leaving && performance.now() - this.way.at < 160) { const { dx, dz } = this.way; much = min(1, hypot(dx, dz)); if (much > 0.05) want = { x: dx, z: dz }; else much = 0; }
    const off = much ? wrap(atan2(want.x, want.z) - this.facing) : 0, quick = this.speed / RIDE.fast;
    // It leans into its turns, tighter when it is slow, and slows down for a sharp one.
    const most = mix(5.4, 3.3, quick); this.turns += (clamp(off * 6, -most, most) * (0.25 + 0.75 * clamp(this.speed / 1.5)) - this.turns) * (1 - exp(-dt * 9)); this.facing = wrap(this.facing + this.turns * dt);
    const goal = much * RIDE.fast * (0.35 + 0.65 * clamp(cos(off * 0.8))), gap = goal - this.speed;
    this.speed = max(0, this.speed + clamp(gap * 3.2, -RIDE.slows * (this.leaving ? 1.6 : 1), RIDE.gains) * dt);
    if (this.speed > 0.01) {
      // Around whatever is in the way: the first direction that is free.
      const far = this.speed * dt, ahead = (a: number, more: number) => land.isFree(this.x + sin(a) * (far + more), this.z + cos(a) * (far + more));
      let went = false;
      for (const turn of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.4, -1.4]) { const a = this.facing + turn; if (!ahead(a, 0) || !ahead(a, 0.32)) continue; const k = cos(turn); this.x += sin(a) * far * k; this.z += cos(a) * far * k; if (turn) { this.facing = wrap(this.facing + turn * min(1, dt * 7)); this.speed *= exp(-dt * abs(turn) * 1.6); } went = true; break; }
      if (!went) this.speed *= exp(-dt * 14);
    }
    this.ground += (footingAt(game.land.map, this.x, this.z) - this.ground) * (1 - exp(-dt * 14));
    this.gallop += (ease((this.speed - 2.4) / 3) - this.gallop) * (1 - exp(-dt * 6)); this.moves += (clamp(this.speed / 1.3) - this.moves) * (1 - exp(-dt * 8));
    this.stride = (this.stride + this.speed / mix(1.75, 4.9, this.gallop) * dt) % 1;
    this.dip.go(0, dt);
    if (this.leaving && this.mode === 'on' && this.speed < 0.7) this.hopOff(game);
    if (this.mode === 'free') return;
    if (this.mode === 'up' && this.t >= this.walk + RIDE.crouch + RIDE.leap) { this.mode = 'on'; this.t = 0; this.dip.v = -1.15; }
    if (this.mode === 'down' && this.t >= RIDE.off + RIDE.lands) { this.mode = 'free'; this.t = 0; this.tell(true); }
    this.tell();
  }
  private hopOff(game: Game) {
    const free = (s: number) => { const p = this.beside(s, 0.95); return game.land.isFree(p.x, p.z); }, side = free(this.side) || !free(-this.side) ? this.side : -this.side, at = this.beside(side, 0.95);
    this.side = side; this.launch = game.land.isFree(at.x, at.z) ? at : { x: this.x, z: this.z };
    this.from = { x: this.rider.x, y: this.rider.y, z: this.rider.z, facing: this.facing }; this.mode = 'down'; this.t = 0; this.leaving = false; this.dip.v = -0.7;
  }
  /** The rules of the page have to know where you are, too. */
  private tell(now = false) { const t = performance.now(); if (!now && t - this.told < 400) return; this.told = t; (globalThis as unknown as { goTo?(x: number, z: number): void }).goTo?.(this.mode === 'free' ? this.launch.x : this.x, this.mode === 'free' ? this.launch.z : this.z); }
}
export const steed = new Steed();
