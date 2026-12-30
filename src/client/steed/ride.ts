// The spirit deer to ride, on a page for trying only: where it is, how it runs, and how someone gets on and off. The drawing and the buttons share it.
import type { Game } from '../game';
import { solidRadius } from '../../rules/things';
import { footingAt } from '../view/forest/soil';

const { PI, sin, cos, min, max, abs, exp, hypot, atan2 } = Math;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
/** Tiles and seconds. fast: at a gallop. */
export const RIDE = { fast: 8.1, gains: 6, slows: 8, near: 2.3, crouch: 0.15, leap: 0.56, off: 0.5, lands: 0.22, beside: 0.8, /** Backwards. */ back: 2.1 } as const;
/** Something that swings back to 0, or to wherever `to` is. */
export class Spring { v = 0; constructor(public x: number, readonly firm: number, readonly calm: number) {}
  go(to: number, dt: number) { for (let n = Math.ceil(dt / 0.008), h = dt / n; n > 0; n--) { this.v += ((to - this.x) * this.firm * this.firm - 2 * this.calm * this.firm * this.v) * h; this.x += this.v * h; } return this.x; } }

/** Rocks up to this size, about as large as those that people mine, are leapt over. */
const LOW = 1.12;
/** Whether it could be here if small rocks were not in the way. */
function passable(land: Game['land'], x: number, z: number) {
  if (land.isFree(x, z)) return true;
  if (!land.dry(x, z) || land.steep(x, z) || land.beyond(x, z)) return false;
  const cx = Math.floor(x), cz = Math.floor(z), low = new Set<number>();
  for (let tz = cz - 3; tz <= cz + 3; tz++) for (let tx = cx - 3; tx <= cx + 3; tx++) for (const s of land.standing(tx, tz)) if ((s.kind === 'rock' || s.kind === 'boulder') && s.size <= LOW) low.add(s.id);
  for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
    for (const s of land.roundOn(tx, tz) as readonly { x: number; z: number; radius: number; id?: number; of?: number; rail?: object }[]) if (hypot(s.x - x, s.z - z) < (s.rail ? 1.5 : s.radius + 0.3) && !low.has(s.of ?? s.id ?? -1)) return false;
    for (const thing of land.thingsOn(tx, tz)) { const wide = solidRadius(thing); if (wide > 0 && thing.kind !== 'ore_rock' && hypot(thing.x - x, thing.z - z) < max(wide, 0.6) + 0.3) return false; }
  }
  return true;
}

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

  /** The leap over small rocks that it is in: from where to where, how high, and how far it has come, from 0 to 1. */
  jump: { x: number; z: number; tx: number; tz: number; high: number; takes: number; u: number } | null = null;
  /** How high above the ground it is. */ up = 0;
  private backs = 0;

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
    if (this.jump) { this.leap(dt); this.finish(game, dt); return; }
    let off = much ? wrap(atan2(want.x, want.z) - this.facing) : 0; const quick = clamp(this.speed / RIDE.fast);
    // From a stand and pulled the other way, it steps backwards, for as long as there is no room to turn around in.
    if (much && this.speed < 1.8 && abs(off) > (this.backs > 0 ? 1.35 : 1.9) && (this.backs > 0 || this.speed > -0.01)) {
      this.backs += dt; if (this.backs < 0.55 || !this.roomy(land)) { this.back(land, off, much, dt); this.finish(game, dt); return; }
    } else if (this.backs > 0 && !much) { this.speed *= exp(-dt * 7); if (this.speed > -0.05) { this.speed = 0; this.backs = 0; } }
    if (much) this.backs = abs(off) > 1.35 && this.backs > 0 ? this.backs : 0;
    if (much && this.speed < 0) this.speed = 0;
    if (much && abs(off) < 0.75 && this.looksOver(land)) { this.leap(dt); this.finish(game, dt); return; }
    // It leans into its turns, tighter when it is slow, and slows down for a sharp one.
    const most = mix(5.4, 3.3, quick); this.turns += (clamp(off * 6, -most, most) * (0.4 + 0.6 * clamp(this.speed / 1.5)) - this.turns) * (1 - exp(-dt * 9)); this.facing = wrap(this.facing + this.turns * dt);
    const goal = much * RIDE.fast * (0.35 + 0.65 * clamp(cos(off * 0.8))), gap = goal - this.speed;
    if (this.speed >= 0) this.speed = max(0, this.speed + clamp(gap * 3.2, -RIDE.slows * (this.leaving ? 1.6 : 1), RIDE.gains) * dt);
    if (this.speed > 0.01) {
      // Around whatever is in the way: the first direction that is free.
      const far = this.speed * dt, ahead = (a: number, more: number) => land.isFree(this.x + sin(a) * (far + more), this.z + cos(a) * (far + more));
      let went = false;
      for (const turn of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.4, -1.4]) { const a = this.facing + turn; if (!ahead(a, 0) || !ahead(a, abs(turn) > 0.8 ? 0.8 : 0.32)) continue; const k = cos(turn); this.x += sin(a) * far * k; this.z += cos(a) * far * k; if (turn) { /* It follows what is in its way, but never lets that turn it around. */ const to = this.facing + turn * min(1, dt * 7); if (!much || abs(wrap(to - atan2(want.x, want.z))) < 1) this.facing = wrap(to); this.speed *= exp(-dt * abs(turn) * (abs(turn) > 0.8 ? 4 : 1.6)); } went = true; break; }
      if (!went) this.speed *= exp(-dt * 14);
    }
    this.finish(game, dt);
  }
  /** Whether there is room on all sides to turn around in. */
  private roomy(land: Game['land']) { for (let i = 0; i < 12; i++) if (!land.isFree(this.x + sin(i * PI / 6) * 1.25, this.z + cos(i * PI / 6) * 1.25)) return false; return true; }
  private back(land: Game['land'], off: number, much: number, dt: number) {
    // Its tail turns toward where it is to go.
    const swing = wrap(off + PI); this.turns += (clamp(swing * 3, -1.5, 1.5) - this.turns) * (1 - exp(-dt * 8)); this.facing = wrap(this.facing + this.turns * dt);
    this.speed += (-RIDE.back * much - this.speed) * (1 - exp(-dt * 5));
    const far = -this.speed * dt, way = this.facing + PI;
    for (const turn of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15]) { const x = this.x + sin(way + turn) * far, z = this.z + cos(way + turn) * far; if (!land.isFree(x, z) || !land.isFree(x + sin(way + turn) * 0.2, z + cos(way + turn) * 0.2)) continue; this.x = x; this.z = z; return; }
    this.speed *= exp(-dt * 14);
  }
  /** Whether only rocks that are small enough to leap over are in the way right ahead. Then it takes off. */
  private looksOver(land: Game['land']) {
    const s = sin(this.facing), c = cos(this.facing), free = (d: number) => land.isFree(this.x + s * d, this.z + c * d), reach = 0.5 + this.speed * 0.11;
    let near = 0.1; while (near <= reach && free(near)) near += 0.1;
    if (near > reach) return false;
    let far = near; for (; far < near + 3; far += 0.1) { if (!passable(land, this.x + s * far, this.z + c * far)) return false; if (free(far) && free(far + 0.2) && free(far + 0.4)) break; }
    if (far >= near + 3) return false;
    // It comes down a little behind them if there is room.
    while (far < near + 3 && far - near < 2.3 && free(far + 0.5)) far += 0.1;
    const pace = max(this.speed, 4.4); this.jump = { x: this.x, z: this.z, tx: this.x + s * far, tz: this.z + c * far, high: 0.8 + far * 0.1, takes: max(0.5, far / pace), u: 0 }; this.speed = max(this.speed, far / this.jump.takes * 0.9); this.dip.v -= 0.35; return true;
  }
  private leap(dt: number) {
    const j = this.jump!; j.u = min(1, j.u + dt / j.takes); this.x = mix(j.x, j.tx, j.u); this.z = mix(j.z, j.tz, j.u); this.up = j.high * 4 * j.u * (1 - j.u); this.turns *= exp(-dt * 8);
    if (j.u >= 1) { this.jump = null; this.up = 0; this.dip.v = -0.85; this.stride = 0.5; }
  }
  private finish(game: Game, dt: number) {
    this.ground += (footingAt(game.land.map, this.x, this.z) - this.ground) * (1 - exp(-dt * 14));
    this.gallop += (ease((this.speed - 2.4) / 3) - this.gallop) * (1 - exp(-dt * 6)); this.moves += (clamp(abs(this.speed) / 1.3) - this.moves) * (1 - exp(-dt * 8));
    this.stride = (this.stride + this.speed / mix(1.75, 4.9, this.gallop) * dt * (this.jump ? 0.15 : 1) + 1) % 1;
    this.dip.go(0, dt);
    if (this.leaving && this.mode === 'on' && this.speed < 0.7 && !this.jump) this.hopOff(game);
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
