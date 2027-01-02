// The Spirit Mount to ride: where it is, how it runs, and how it comes and goes. The drawing and the buttons share it.
import type { Game } from '../game';
import { CLIMB_BRIDGE, fromMountain } from '../../rules/mountain';
import { around, CORNERS, crosses, onBridge, passable, stands, STEED_FAST, straight, treads } from '../../rules/steed';
import { footingAt } from '../view/forest/soil';
import { mountFrom } from '../../rules/professions';
import { hasKnack } from '../skills';
import { Follows } from './paths';

const { PI, sin, cos, min, max, abs, exp, hypot, atan2 } = Math;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
/** Tiles and seconds. fast: at a gallop. */
export const RIDE = { fast: STEED_FAST, gains: 6, slows: 8, /** When its rider reads something. */ stops: 32, /** Seconds: it comes up under someone, it dissolves, they drop to the ground, and they catch themselves. */ rises: 0.5, fades: 0.6, drops: 0.46, lands: 0.16 } as const;
/** It gallops in from behind, out of light, while they leap up, and runs on alone once they are down. In tiles and seconds. back, aside: from how far at most. takes: until it is under them. seated: when they land on it. beside: how far to its side they leap down. leaves: how fast it runs off at least, and veers: how far it turns away from them, in radians. */
export const COMES = { back: 2.3, aside: 0.55, takes: 0.36, seated: 0.42, beside: 0.85, leaves: 5.5, veers: 0.4 } as const;
/** How it turns to where its rider wants to go, in radians and seconds. stand: slow or standing it is right around in 0.4 seconds, also beside a wall or a tree. run: at a gallop it takes a wide turn, about 0.75. from, full: between these shares of its full speed the one becomes the other. most: how fast at most. goes: how firmly it heads there. eases: how soon it is that fast. sides: for more than this it keeps to the side it has begun with, or it would sway between left and right. */
const TURN = { stand: { most: 9.5, goes: 8, eases: 18 }, run: { most: 3.1, goes: 6, eases: 9 }, from: 0.35, full: 0.85, sides: 2.3 } as const;
/** The longest that a leap to the shore of a pond takes, in seconds. The rules take someone off after a little longer without news (QUIET in rules/features/steed.ts). */
const LEAPS = 1.2;
/** The rules hear where you are this often, in milliseconds, and sooner after a turn by this much, in radians, so that friends see it. */
const TELLS = 400, TURNED = { by: 0.6, after: 180 };
/** Something that swings back to 0, or to wherever `to` is. */
export class Spring { v = 0; constructor(public x: number, readonly firm: number, readonly calm: number) {}
  go(to: number, dt: number) { for (let n = Math.ceil(dt / 0.008), h = dt / n; n > 0; n--) { this.v += ((to - this.x) * this.firm * this.firm - 2 * this.calm * this.firm * this.v) * h; this.x += this.v * h; } return this.x; } }

/** Lower ones it just steps over. At a run it leaps over the others. */
const STEP = 0.36;
/** Whether there is nothing here that it would have to leap over. */
const plain = (land: Game['land'], x: number, z: number) => { if (land.isFree(x, z)) return true; if (!passable(land, x, z)) return false; const { low, beds } = around(land, x, z); return !beds.length && low.every(s => s.high <= STEP); };
/** Leaps, in tiles and seconds. rocks, beds: how much of those it clears at most in one, so a whole row of planters. grazes: whoever passes this far from the middle of a planter and has room beside it goes around it, such as along a row. slowest: over planters it takes no longer, also from a stand, and no less than `quickest`. tucks: how far it pulls its legs up. */
const OVER = { rocks: 3, beds: 7.5, grazes: 0.52, slowest: 0.95, quickest: 0.6, tucks: 0.15 } as const;
/** The long one over to the mountain, which is a part of its land and not of the rivers'. */
const CLIMBS = (() => { const { foot, ends } = CLIMB_BRIDGE, a = fromMountain(foot.u, foot.v), b = fromMountain(ends.u, ends.v), far = hypot(b.x - a.x, b.z - a.z); return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, cos: (b.x - a.x) / far, sin: (a.z - b.z) / far, long: far / 2 - 1, wide: 1.6 }; })();
/** Where to head for whoever wants to go across a bridge that they are on or right in front of: along its middle, because it is narrow and people steer with eight directions. */
function across(land: Game['land'], x: number, z: number, want: { x: number; z: number }) {
  for (const d of [...(land.map.wild?.decks ?? []), ...(land.map.mountain === 'climb' ? [CLIMBS] : [])]) {
    if (!d.long || hypot(x - d.x, z - d.z) > d.long + 4) continue;
    const dx = x - d.x, dz = z - d.z, along = (want.x * d.cos - want.z * d.sin) / hypot(want.x, want.z), way = Math.sign(along), t = (dx * d.cos - dz * d.sin) * way, off = dx * d.sin + dz * d.cos, on = abs(t) < d.long + 1 && abs(off) < d.wide;
    if (abs(along) < (on ? 0.3 : 0.7) || abs(off) > 2.4 || t < -d.long - 3 || t > d.long + 0.5) continue;
    const to = (on ? t + 1.8 : max(t + 0.6, -d.long - 1)) * way; if (!on && t > -d.long) continue;
    return { x: d.x + d.cos * to - x, z: d.z - d.sin * to - z };
  }
  return want;
}
/** How high it has to lift itself to go over what lies here. */
const lifts = (land: Game['land'], x: number, z: number) => around(land, x, z, 0.55).low.reduce((most, s) => max(most, s.high * ease((s.radius + 0.55 - hypot(s.x - x, s.z - z)) / 0.5)), 0);

/** shown: it stands somewhere by itself, such as beside the old spirit that sells it. */
export type Mode = 'free' | 'up' | 'on' | 'down' | 'shown';
const owners = new WeakSet<Game>();
/** Whether you have bought it (rules/features/steed.ts). */
export const ownsSteed = (game: Game) => owners.has(game);
export const hearSteed = (game: Game, own: boolean) => { if (own) owners.add(game); else owners.delete(game); };
const names = new WeakMap<Game, string>();
/** What you call yours. null: it has no name yet. */
export const steedName = (game: Game) => names.get(game) ?? null;
export const hearSteedName = (game: Game, name: string | undefined) => { if (name) names.set(game, name); else names.delete(game); };
const riders = new WeakMap<Game, ReadonlySet<number>>();
const NOBODY: ReadonlySet<number> = new Set();
/** Who rides right now, by number, you included. */
export const ridersIn = (game: Game) => riders.get(game) ?? NOBODY;
export const hearRiders = (game: Game, ids: readonly number[]) => { riders.set(game, new Set(ids)); };
/** Who is on the way somewhere else on their mount, by magic: how much of both of them is gone, how high they float, and whether they are leaving. The drawings of the waystones and the Homeward Button say so, and that of the mount shows it. */
const taken = new WeakMap<Game, Map<number, { gone: number; lift: number; leaves: boolean }>>();
export const takenIn = (game: Game) => { let all = taken.get(game); if (!all) taken.set(game, all = new Map()); return all; };
export const isRidden = (game: Game, who: number) => (who === game.you ? steed.rides : ridersIn(game).has(who));
/** Friends may have picked what makes theirs faster, and theirs is shown as fast as it goes. */
const FASTEST = mountFrom(() => true);
export class Steed {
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
  /** Where someone was when it began, and where they come down. */
  from = { x: 0, y: 0, z: 0, facing: 0 }; launch = { x: 0, z: 0 }; /** How long the drop takes: longer when it goes to the shore of a pond. */ drops: number = RIDE.drops; leaving = false;
  /** How much of it is there: it comes out of mist and goes back into it. */ here = 0;
  /** How big it is as it pops up: a little too big for a moment. */ readonly pop = new Spring(1, 15, 0.62);
  /** Counts how often it came. */ calls = 0;
  private walks = { x: 0, z: 0 }; private last: { x: number; z: number } | null = null;
  private way = { dx: 0, dz: 0, at: -1e9 };
  private told = 0; private toldWay = 0;
  /** On a path it takes the curves by itself. */ private readonly follows = new Follows();

  /** The leap over small rocks that it is in: from where to where, how high, and how far it has come, from 0 to 1. */
  jump: { x: number; z: number; tx: number; tz: number; high: number; takes: number; u: number } | null = null;
  /** How high above the ground it is: the higher of its leap and its step over low stones. */ up = 0;
  private high = 0; private readonly lift = new Spring(0, 13, 0.95); /** Its front is higher than its back, or lower, on low stones. */ readonly tilt = new Spring(0, 11, 0.95);
  /** Which way around it turns. */ private side = 0;
  /** Whoever rides it reads something or is on the way to a waystone, so it stops at once and stays. */ waits = false;

  /** How far behind and beside where it will be it begins its run, right now from 1 to 0, and how fast that run is. */ readonly start = { back: 0, aside: 0 }; get comes() { if (this.mode !== 'up') return 0; const u = clamp(this.t / COMES.takes); return (1 - u) * (1 - u * 0.55); }
  get rushes() { return this.mode === 'up' && this.t < COMES.takes ? this.start.back * (1.55 - 1.1 * clamp(this.t / COMES.takes)) / COMES.takes : 0; }
  /** Which way it goes once they have leapt off. */ private parts: { facing: number; fast: number } | null = null;
  /** From behind, on the side with more room, and never out of a wall. */
  private runsIn(land: Game['land']) {
    const s = sin(this.facing), c = cos(this.facing); this.start.back = this.start.aside = 0;
    for (const side of [1, -1]) { let far = 0; while (far < 1 && passable(land, this.x - (s * COMES.back - c * side * COMES.aside) * (far + 0.1), this.z - (c * COMES.back + s * side * COMES.aside) * (far + 0.1))) far += 0.1; if (far * COMES.back > this.start.back + 0.01) Object.assign(this.start, { back: far * COMES.back, aside: far * side * COMES.aside }); }
  }
  /** They dash as soon as they are down. */ hurries = false;
  steer(move: { dx: number; dz: number } | null) { this.way = { dx: move?.dx ?? 0, dz: move?.dz ?? 0, at: performance.now() }; }
  /** Someone wants to go somewhere right now. */
  private get wanted() { return performance.now() - this.way.at < 160 && hypot(this.way.dx, this.way.dz) > 0.05; }
  /** It comes up right under whoever calls it and goes on the way they were going. */
  call(game: Game) {
    if (this.rides || !this.placed) return;
    const { x, z } = game.drawnAt, { land } = game, facing = game.me?.shown.facing ?? 0, pace = hypot(this.walks.x, this.walks.z), walks = pace > 1;
    let at = { x, z };
    // Right beside a wall or a tree there is no room for it, so it comes up a step away.
    find: if (!treads(land, x, z)) for (let far = 0.2; far < 2; far += 0.2) for (let i = 0; i < 16; i++) { const p = { x: x + sin(i * PI / 8) * far, z: z + cos(i * PI / 8) * far }; if (treads(land, p.x, p.z) && land.reaches({ x, z }, p)) { at = p; break find; } }
    this.x = at.x; this.z = at.z; this.from = { x: x - at.x, y: 0, z: z - at.z, facing }; this.facing = walks ? atan2(this.walks.x, this.walks.z) : facing; this.ground = footingAt(land.map, at.x, at.z);
    this.speed = walks ? min(pace * 1.1, RIDE.fast * mountFrom(hasKnack)) : 0; this.moves = walks ? 1 : 0; this.gallop = ease((this.speed - 2.4) / 3); this.turns = this.side = this.up = this.high = 0; this.jump = null; this.lift.x = this.lift.v = this.tilt.x = this.tilt.v = this.dip.x = this.dip.v = 0;
    this.here = 0; this.pop.x = 0.9; this.pop.v = 0; this.calls++; this.mode = 'up'; this.t = 0; this.leaving = false; this.starts(); this.runsIn(land);
  }
  /** From here on the rules know where it is. */
  private starts() { this.heard = this.sure = { x: this.x, z: this.z }; this.corners = []; }
  /** Someone is on it, or about to be, or on the way down. */
  get rides() { return this.mode !== 'free' && this.mode !== 'shown'; }
  /** It comes out of the ground here, for people to look at. */
  show(land: Game['land'], x: number, z: number, facing: number) {
    if (this.mode !== 'free') return;
    Object.assign(this, { x, z, facing, speed: 0, turns: 0, moves: 0, gallop: 0, up: 0, high: 0, side: 0, jump: null, here: 0, t: 0, leaving: false, mode: 'shown' }); this.ground = footingAt(land.map, x, z);
    for (const spring of [this.lift, this.tilt, this.dip]) spring.x = spring.v = 0; this.pop.x = 0.2; this.pop.v = 0; this.calls++;
  }
  hide() { if (this.mode === 'shown') { this.mode = 'free'; this.t = 0; } }
  /** At once and without a leap, such as when they lost their last heart or the rules put them somewhere else. */
  end() { if (this.rides) { this.falls = { high: max(0, this.rider.y - this.ground), t: 0 }; this.mode = 'free'; this.t = 0; this.leaving = false; this.jump = null; } }
  /** The rules have taken it somewhere else, with whoever rides it. */
  arrive(game: Game, { x, z, way }: { x: number; z: number; way: number }) {
    if (!this.rides || this.mode === 'down') return;
    Object.assign(this, { x, z, facing: way, speed: 0, turns: 0, moves: 0, gallop: 0, up: 0, high: 0, side: 0, jump: null, leaving: false }); this.starts(); this.ground = footingAt(game.land.map, x, z); this.way.at = -1e9;
    for (const spring of [this.lift, this.tilt, this.dip]) spring.x = spring.v = 0; this.calls++;
  }
  /** Whoever was on it as it was suddenly gone falls from so high. */ falls: { high: number; t: number } | null = null;
  getOff() { if (this.mode === 'on' || this.mode === 'up') this.leaving = true; }

  update(game: Game, dt: number) {
    this.t += dt; const { land } = game;
    this.here = clamp(this.here + (this.mode === 'up' || this.mode === 'on' || this.mode === 'shown' ? dt / RIDE.rises * 1.15 : -dt / RIDE.fades)); this.pop.go(1, dt);
    if (this.mode === 'free') { const { x, z } = game.drawnAt, k = 1 - exp(-dt * 14); if (this.last) { this.walks.x += (clamp((x - this.last.x) / dt, -9, 9) - this.walks.x) * k; this.walks.z += (clamp((z - this.last.z) / dt, -9, 9) - this.walks.z) * k; } this.last = { x, z }; if (!this.here) return; } else this.last = null;
    let want = { x: 0, z: 0 }, much = 0;
    if ((this.mode === 'on' || this.mode === 'up') && !this.leaving && performance.now() - this.way.at < 160) { const { dx, dz } = this.way; much = min(1, hypot(dx, dz)); if (much > 0.05) { const along = this.follows.go(land, this, { x: dx, z: dz }); want = across(land, this.x, this.z, along); this.follows.went(want, want !== along); } else much = 0; }
    if (!much) this.follows.stop();
    if (this.jump) { /* As it comes down it turns already. */ if (much && this.jump.u > 0.6) this.turn(wrap(atan2(want.x, want.z) - this.facing), dt); else this.turns *= exp(-dt * 8); this.leap(dt); this.finish(game, dt); return; }
    // As it comes up it turns at once to wherever someone wants to go.
    if (much && this.mode === 'up') this.facing = wrap(this.facing + wrap(atan2(want.x, want.z) - this.facing) * (1 - exp(-dt * 14)));
    const parts = this.mode === 'down' || this.mode === 'free' ? this.parts : null, off = much ? wrap(atan2(want.x, want.z) - this.facing) : parts ? wrap(parts.facing - this.facing) : 0;
    if (much && abs(off) < 0.75 && this.looksOver(land)) { this.leap(dt); this.finish(game, dt); return; }
    // It leans into its turns, and slows down for a sharp one.
    this.turn(off, dt);
    const goal = parts ? parts.fast : much * RIDE.fast * mountFrom(hasKnack) * (0.35 + 0.65 * clamp(cos(off * 0.8))), gap = goal - this.speed;
    if (this.speed >= 0) this.speed = max(0, this.speed + clamp(gap * (this.waits ? 12 : 3.2), this.waits ? -RIDE.stops : abs(off) > 1.2 ? -RIDE.slows * (2 - this.wide) : -RIDE.slows, parts ? 22 : RIDE.gains) * dt);
    if (this.speed > 0.01) {
      // Around whatever is in the way: the first direction that is free.
      const far = this.speed * dt, ahead = (a: number, more: number) => treads(land, this.x + sin(a) * (far + more), this.z + cos(a) * (far + more));
      let went = false;
      for (const turn of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.4, -1.4]) { const a = this.facing + turn; if (!ahead(a, 0) || !ahead(a, abs(turn) > 0.8 ? 0.8 : 0.32)) continue; const k = cos(turn); this.x += sin(a) * far * k; this.z += cos(a) * far * k; if (turn) { /* It follows what is in its way, but never lets that turn it around. */ const to = this.facing + turn * min(1, dt * 7); if (!much || (abs(off) < 1 && abs(wrap(to - atan2(want.x, want.z))) < 1)) this.facing = wrap(to); this.speed *= exp(-dt * abs(turn) * (abs(turn) > 0.8 ? 4 : 1.6)); } went = true; break; }
      if (!went) this.speed *= exp(-dt * 14);
    }
    this.finish(game, dt);
  }
  /** Under someone else: it goes wherever they are shown, and comes and goes as the rules say. */
  follow(game: Game, at: { x: number; z: number; facing: number }, on: boolean, dt: number) {
    this.t += dt;
    if (on && this.mode === 'free') { const { x, z, facing } = at; Object.assign(this, { x, z, facing, from: { x: 0, y: 0, z: 0, facing }, speed: 0, turns: 0, here: 0, t: 0, mode: 'up' }); this.ground = footingAt(game.land.map, x, z); this.pop.x = 0.9; this.pop.v = 0; this.calls++; this.runsIn(game.land); }
    else if (on && this.mode === 'down') { this.mode = 'up'; this.t = 0; this.from = { x: 0, y: 0, z: 0, facing: at.facing }; this.runsIn(game.land); }
    // They leap down while the rules take them to where they land.
    else if (!on && (this.mode === 'up' || this.mode === 'on')) { const { x, y, z } = this.rider; this.from = { x, y, z, facing: this.facing }; this.drops = RIDE.drops; this.mode = 'down'; this.t = dt; }
    else if (this.mode === 'down' && this.t >= this.drops + RIDE.lands) { this.mode = 'free'; this.t = 0; }
    this.here = clamp(this.here + (on ? dt / RIDE.rises * 1.15 : -dt / RIDE.fades)); this.pop.go(1, dt);
    if (!this.here) return;
    if (on) {
      const dx = at.x - this.x, dz = at.z - this.z, far = hypot(dx, dz), pace = far > 3 ? 0 : min(RIDE.fast * FASTEST * 1.4 /* A friend who catches up is faster for a moment, and the hooves go along. */, far / max(dt, 0.004)); this.x = at.x; this.z = at.z;
      if (far > 5) { this.jump = null; this.high = 0; this.facing = at.facing; this.ground = footingAt(game.land.map, at.x, at.z); this.speed = 0; this.calls++; }
      this.speed += (pace - this.speed) * (1 - exp(-dt * 7));
      // News of where they face comes only a few times a second, so at a run it looks where it goes.
      const off = wrap((this.speed > 2 && far > 0.01 ? atan2(dx, dz) : at.facing) - this.facing), was = this.facing; this.facing = wrap(this.facing + off * (1 - exp(-dt * 12)));
      this.turns += (clamp(wrap(this.facing - was) / max(dt, 0.004), -4, 4) - this.turns) * (1 - exp(-dt * 8));
      this.leaps(game.land, dt);
    } else { this.speed += (max(this.speed, COMES.leaves) - this.speed) * (1 - exp(-dt * 9)); this.x += sin(this.facing) * this.speed * dt; this.z += cos(this.facing) * this.speed * dt; this.jump = null; this.high = 0; this.launch.x = at.x; this.launch.z = at.z; }
    this.finish(game, dt);
  }
  /** How much it turns as at a gallop and not as from a stand. */
  private get wide() { return ease((this.speed / RIDE.fast - TURN.from) / (TURN.full - TURN.from)); }
  /** off: how far it is from where it is to look. */
  private turn(off: number, dt: number) {
    if (abs(off) < TURN.sides) this.side = 0; else this.side ||= Math.sign(abs(this.turns) > 1 ? this.turns : off);
    const { stand, run } = TURN, { wide } = this, most = mix(stand.most, run.most, wide), goes = mix(stand.goes, run.goes, wide), to = this.side ? this.side * most : clamp(off * goes, -most, most);
    this.turns += (to - this.turns) * (1 - exp(-dt * mix(stand.eases, run.eases, wide))); this.facing = wrap(this.facing + this.turns * dt);
  }
  /** Whether only rocks that are small enough to leap over, or planters, are in the way right ahead. Then it takes off. other: someone else's mount, which shows its leap over planters only. */
  private looksOver(land: Game['land'], other = false) {
    const s = sin(this.facing), c = cos(this.facing), free = (d: number) => plain(land, this.x + s * d, this.z + c * d), reach = 0.95 + this.speed * 0.17;
    let near = 0.1; while (near <= reach && free(near)) near += 0.1;
    if (near > reach) return false;
    let far = near, bed = 0, graze = 9; for (; far < near + (bed ? OVER.beds : OVER.rocks); far += 0.1) { const x = this.x + s * far, z = this.z + c * far; if (!passable(land, x, z)) return false; for (const b of around(land, x, z).beds) { bed = max(bed, b.high); graze = min(graze, hypot(b.x - x, b.z - z)); } if (free(far) && free(far + 0.2) && free(far + 0.4)) break; }
    if (far >= near + (bed ? OVER.beds : OVER.rocks) || (other && !bed)) return false;
    if (graze > OVER.grazes && graze < 9 && [0.3, -0.3, 0.65, -0.65].some(turn => { for (let d = 0.2; d < near + 0.5; d += 0.2) if (!treads(land, this.x + sin(this.facing + turn) * d, this.z + cos(this.facing + turn) * d)) return false; return true; })) return false;
    // It comes down well behind them if there is room.
    const glides = 0.45 + this.speed * 0.11; for (let more = 0; more < glides && free(far + 0.5); more += 0.1) far += 0.1;
    let tallest = 0.3; for (let d = near; d < far; d += 0.4) tallest = max(tallest, lifts(land, this.x + s * d, this.z + c * d));
    const pace = max(this.speed * 0.9, 4.2, bed ? min(far / OVER.slowest, RIDE.fast) : 0); this.jump = { x: this.x, z: this.z, tx: this.x + s * far, tz: this.z + c * far, high: max(0.42 + min(far, 5) * 0.12 + 0.5 * tallest, bed - OVER.tucks), takes: max(bed ? OVER.quickest : 0.5, far / pace), u: 0 }; if (!other) this.speed = max(this.speed, far / this.jump.takes * 0.9); this.dip.v -= 0.6; return true;
  }
  /** Someone else's leap: as far as they have come along it. If they don't, it comes down by itself. */
  private leaps(land: Game['land'], dt: number) {
    if (!this.jump && !(this.speed > 2 && this.looksOver(land, true))) return;
    const j = this.jump!, dx = j.tx - j.x, dz = j.tz - j.z, far = hypot(dx, dz), on = ((this.x - j.x) * dx + (this.z - j.z) * dz) / far, off = abs((this.x - j.x) * dz - (this.z - j.z) * dx) / far;
    j.u = min(1, max(j.u + dt / 3, on / far, off > 1 ? j.u + dt / 0.3 : 0)); this.rise();
  }
  private leap(dt: number) {
    const j = this.jump!; j.u = min(1, j.u + dt / j.takes); this.x = mix(j.x, j.tx, j.u); this.z = mix(j.z, j.tz, j.u); this.rise();
  }
  private rise() {
    const j = this.jump!; /* Up quickly, a long glide, and down. */ this.high = j.high * (1 - Math.pow(abs(2 * j.u - 1), 2.4));
    if (j.u >= 1) { this.jump = null; this.high = 0; this.dip.v = -0.95; this.stride = 0.5; }
  }
  private finish(game: Game, dt: number) {
    // Over low stones it rises a little ahead of them, so that its feet never go through.
    const ahead = max(0, this.speed) * 0.07, s = sin(this.facing), c = cos(this.facing), high = (d: number) => lifts(game.land, this.x + s * d, this.z + c * d), over = this.jump && this.jump.u < 0.6 ? 0 : 1;
    const front = high(0.5 + ahead) * over, hind = high(-0.4 + ahead) * over, to = max((front + hind) / 2, high(ahead) * over * 0.6) * mix(0.75, 1, this.moves);
    // A bridge goes up and down like a hill, and so does it.
    const rises = onBridge(game.land, this.x, this.z) ? atan2(footingAt(game.land.map, this.x + s * 0.5, this.z + c * 0.5) - footingAt(game.land.map, this.x - s * 0.5, this.z - c * 0.5), 1) : 0;
    this.tilt.go(clamp((front - hind) * 0.7, -0.45, 0.45) + rises, dt);
    this.lift.go(to, dt); this.up = max(this.high, this.lift.x, 0);
    this.ground += (footingAt(game.land.map, this.x, this.z) - this.ground) * (1 - exp(-dt * 14));
    this.gallop += (ease((this.speed - 2.4) / 3) - this.gallop) * (1 - exp(-dt * 6)); this.moves += (clamp(abs(this.speed) / 1.3 + abs(this.turns) * 0.12) - this.moves) * (1 - exp(-dt * 8));
    this.stride = (this.stride + max(this.speed, this.rushes, abs(this.turns) * 0.35 /* It steps around on the spot. */) / mix(1.75, 4.9, this.gallop) * dt * (this.jump ? 0.15 : 1) + 1) % 1;
    this.dip.go(0, dt);
    if (this.mode === 'up' || this.mode === 'on') this.keeps(game.land);
    if (this.leaving && this.mode === 'on') this.drop(game, dt);
    if (!this.rides) return;
    if (this.mode === 'up' && this.t >= RIDE.rises) { this.mode = 'on'; this.t = 0; }
    if (this.mode === 'down' && this.t >= this.drops + (this.wanted || this.hurries ? 0 : RIDE.lands)) { this.mode = 'free'; this.t = 0; this.tell(true); if (this === steed) game.setDown(this.launch.x, this.launch.z, performance.now()); }
    if (this.mode !== 'down') this.tell();
  }
  /** It dissolves under them, and they drop onto the ground a little further along their way. */
  private drop(game: Game, dt: number) {
    const { land } = game, { x, y, z } = this.rider, s = sin(this.facing), c = cos(this.facing); let at: { x: number; z: number } | null = null;
    // Not behind a wall or a fence: the rules only let them get off where it could have gone.
    const lands = (p: { x: number; z: number }) => stands(land, p.x, p.z) && crosses(land, this.sure, p);
    // To its side, so that it can run on without going through them: to the one that the view is from, where it doesn't hide them, if there is room.
    const near = c - s > 0 ? 1 : -1; let side = 0;
    find: for (let far = this.speed * RIDE.drops * 0.75; far > -0.25; far -= 0.25) for (const a of [near, -near, near * 0.5, -near * 0.5, 0]) { const on = max(far, 0), to = a * COMES.beside, p = { x: x + s * on + c * to, z: z + c * on - s * to }; if (lands(p)) { at = p; side = a; break find; } }
    this.parts = { facing: this.facing - Math.sign(side) * COMES.veers, fast: max(this.speed, COMES.leaves) };
    // Among stones, the nearest place where a person can stand.
    find: if (!at) for (let far = 0.3; far < 40; far += 0.3) for (let i = 0; i < 16; i++) { const p = { x: x + sin(i * PI / 8) * far, z: z + cos(i * PI / 8) * far }; if (lands(p)) { at = p; break find; } }
    this.tell(true); // from here, so that the rules see the same way down
    // From the middle of a pond it is a longer leap, and they look where they land.
    this.launch = at ?? this.sure; const away = max(0, hypot(this.launch.x - x, this.launch.z - z) - 3); this.drops = min(RIDE.drops + away * 0.09, LEAPS); this.from = { x, y, z, facing: away ? atan2(this.launch.x - x, this.launch.z - z) : this.facing }; this.mode = 'down'; this.t = dt /* or they would hang still for one picture */; this.leaving = false; this.walks = { x: 0, z: 0 };
    this.tells?.({ ...this.launch, lands: this.drops });
  }
  /** Tells the rules where you are, a few times a second (rules/features/steed.ts). */
  tells: ((at: { x: number; z: number; way: number; by?: number[][] } | { lands: number; x: number; z: number } | { off: true; x: number; z: number }) => void) | null = null;
  /** Where it was last that the rules let it be: a leap can go over the edge of something where it couldn't stand. */ private sure = { x: 0, z: 0 };
  /** What the rules heard last, and where it has turned since then because something was in between. */ private heard = { x: 0, z: 0 }; private corners: { x: number; z: number }[] = [];
  private keeps(land: Game['land']) {
    if (!passable(land, this.x, this.z)) return;
    const at = { x: this.x, z: this.z }, from = this.corners.at(-1) ?? this.heard;
    if (from !== this.sure && !straight(land, from, at)) { this.corners.push(this.sure); if (this.corners.length >= CORNERS) this.told = -1e9; }
    this.sure = at;
  }
  private tell(now = false) { const t = performance.now(); if (!now && t - this.told < (abs(wrap(this.facing - this.toldWay)) > TURNED.by ? TURNED.after : TELLS)) return; this.told = t; this.toldWay = this.facing; this.tells?.(this.mode === 'free' || this.mode === 'down' ? { off: true, x: this.launch.x, z: this.launch.z } : { ...this.sure, way: this.facing, ...(this.corners.length && { by: this.corners.map(p => [p.x, p.z]) }) }); this.heard = this.sure; this.corners = []; }
}
export const steed = new Steed();
/** How much farther away whoever rides can read something: the mount is long, so they sit a step behind where they would stand. */
export const readsFarther = () => (steed.rides ? 0.8 : 0);
/** How far someone may get from where they began to read before the view moves out again, in tiles. The mount takes a few steps until it stands. */
export const readsWithin = () => (steed.rides ? 4 : 0.3);
