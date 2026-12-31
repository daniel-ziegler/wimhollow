// The spirit deer to ride, on a page for trying only: where it is, how it runs, and how it comes and goes. The drawing and the buttons share it.
import type { Game } from '../game';
import { nearestOn, solidRadius, type Thing } from '../../rules/things';
import { GATE, HEAPS, ruinOf, toRuin, WALLS } from '../../rules/features/ruin';
import { footingAt } from '../view/forest/soil';

const { PI, sin, cos, min, max, abs, exp, hypot, atan2 } = Math;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v)), ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
/** Tiles and seconds. fast: at a gallop. */
export const RIDE = { fast: 8.1, gains: 6, slows: 8, /** Seconds: it comes up under someone, it dissolves, they drop to the ground, and they catch themselves. */ rises: 0.5, fades: 0.65, drops: 0.46, lands: 0.16, /** Backwards. */ back: 2.1 } as const;
/** Something that swings back to 0, or to wherever `to` is. */
export class Spring { v = 0; constructor(public x: number, readonly firm: number, readonly calm: number) {}
  go(to: number, dt: number) { for (let n = Math.ceil(dt / 0.008), h = dt / n; n > 0; n--) { this.v += ((to - this.x) * this.firm * this.firm - 2 * this.calm * this.firm * this.v) * h; this.x += this.v * h; } return this.x; } }

/** Rocks up to this size, which are all but the big boulders, are no hindrance to it. */
const LOW = 1.32;
/** Lower ones it just steps over. At a run it leaps over the others. */
const STEP = 0.36;
const ruins = new WeakMap<object, Thing>();
/** How high a stone of the ruin is where the deer may go over it, or 0 for what stands upright: walls, gate, tablet and stairs. */
function rubble(land: Game['land'], stone: Thing) {
  const ruin = ruins.get(land) ?? ruinOf(land.things.values()); if (!ruin) return 0; ruins.set(land, ruin);
  const { x, z } = toRuin(ruin, stone), wide = solidRadius(stone), on = ({ from, to }: { from: readonly [number, number]; to: readonly [number, number] }) => x > from[0] - 0.1 && x < to[0] + 0.1 && z > from[1] - 0.1 && z < to[1] + 0.1;
  if (Object.values(WALLS).some(on) || (abs(abs(x) - GATE.x) < 0.1 && abs(z - GATE.z) < 0.1) || (abs(x) < 0.8 && z > -0.45 && z < 0.2) || (x > 4 && z > -0.6 && z < 0.9)) return 0;
  const heap = HEAPS.find(h => hypot(h[0] - x, h[1] - z) < 0.1); return heap ? heap[3] : wide > 0.32 ? 0.5 : 0.28;
}
interface Low { x: number; z: number; radius: number; high: number }
/** What is so near a place that it matters there: whether anything stops the deer, and the low stones that it goes over. */
function around(land: Game['land'], x: number, z: number, reach = 0.3) {
  const cx = Math.floor(x), cz = Math.floor(z), low: Low[] = [], rocks = new Map<number, number>(); let stops = false;
  for (let tz = cz - 3; tz <= cz + 3; tz++) for (let tx = cx - 3; tx <= cx + 3; tx++) for (const s of land.standing(tx, tz)) if ((s.kind === 'rock' || s.kind === 'boulder') && s.size <= LOW) rocks.set(s.id, s.size * 0.7);
  for (let tz = cz - 1; tz <= cz + 1; tz++) for (let tx = cx - 1; tx <= cx + 1; tx++) {
    for (const s of land.roundOn(tx, tz) as readonly { x: number; z: number; radius: number; id?: number; of?: number; rail?: object }[]) {
      const far = hypot(s.x - x, s.z - z), high = rocks.get(s.of ?? s.id ?? -1);
      if (high !== undefined) { if (far < s.radius + reach) low.push({ x: s.x, z: s.z, radius: s.radius, high }); } else if (far < (s.rail ? 1.5 : s.radius + 0.3)) stops = true;
    }
    for (const thing of land.thingsOn(tx, tz)) {
      const wide = solidRadius(thing); if (wide <= 0) continue;
      const at = nearestOn(thing, { x, z }), far = hypot(at.x - x, at.z - z), high = thing.kind === 'ore_rock' ? 0.55 : thing.kind === 'ruin_stone' ? rubble(land, thing) : 0;
      if (high) { if (far < wide + reach) low.push({ ...at, radius: wide, high }); } else if (far < wide + 0.3) stops = true;
    }
  }
  return { stops, low };
}
/** The ponds of a map, which it runs over: water with land all around it. The sea and rivers go on to the edge of the map, or a river's course runs through them. Larger waters around a place, like a moat, don't count either. */
const LARGEST = 300, ponds = new WeakMap<object, Uint8Array>();
function pondsOf(map: Game['land']['map']) {
  let all = ponds.get(map); if (all) return all;
  const { size, tiles, wild } = map, seen = new Uint8Array(size * size), rivers = [...(wild?.river ? [wild.river] : []), ...(wild?.also ?? [])]; all = new Uint8Array(size * size); ponds.set(map, all);
  for (let i = 0; i < seen.length; i++) if (tiles[i] === 'water' && !seen[i]) {
    const pond = [i]; let shut = true; seen[i] = 1;
    for (let n = 0; n < pond.length; n++) { const x = pond[n]! % size, z = (pond[n]! - x) / size; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const tx = x + dx, tz = z + dz, k = tz * size + tx; if (tx < 0 || tz < 0 || tx >= size || tz >= size) shut = false; else if (tiles[k] === 'water' && !seen[k]) { seen[k] = 1; pond.push(k); } } }
    if (!shut || pond.length > LARGEST || pond.some(k => rivers.some(r => r.course.some(p => hypot(p[0] - k % size - 0.5, p[1] - Math.floor(k / size) - 0.5) < r.aside)))) continue;
    for (const k of pond) all[k] = 1;
  }
  return all;
}
const pondAt = (map: Game['land']['map'], x: number, z: number) => x >= 0 && z >= 0 && x < map.size && z < map.size && pondsOf(map)[Math.floor(z) * map.size + Math.floor(x)] === 1;
/** On dry ground or on a pond. */
const holds = (land: Game['land'], x: number, z: number) => [[0.2, 0.2], [0.2, -0.2], [-0.2, 0.2], [-0.2, -0.2]].every(([dx, dz]) => { const px = x + dx!, pz = z + dz!, tile = land.map.tiles[Math.floor(pz) * land.map.size + Math.floor(px)]; return tile !== undefined && (tile !== 'water' || pondAt(land.map, px, pz)); });
/** Whether it can be here, on top of low stones too. */
const passable = (land: Game['land'], x: number, z: number) => land.isFree(x, z) || (holds(land, x, z) && !land.steep(x, z) && !land.beyond(x, z) && !around(land, x, z).stops);
/** Whether there is nothing here that it would have to leap over. */
const plain = (land: Game['land'], x: number, z: number) => { if (land.isFree(x, z)) return true; if (!passable(land, x, z)) return false; return around(land, x, z).low.every(s => s.high <= STEP); };
/** How high it has to lift itself to go over what lies here. */
const lifts = (land: Game['land'], x: number, z: number) => around(land, x, z, 0.55).low.reduce((most, s) => max(most, s.high * ease((s.radius + 0.55 - hypot(s.x - x, s.z - z)) / 0.5)), 0);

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
  /** Where someone was when it began, and where they come down. */
  from = { x: 0, y: 0, z: 0, facing: 0 }; launch = { x: 0, z: 0 }; /** How long the drop takes: longer when it goes to the shore of a pond. */ drops: number = RIDE.drops; leaving = false;
  /** How much of it is there: it comes out of mist and goes back into it. */ here = 0;
  /** How big it is as it pops up: a little too big for a moment. */ readonly pop = new Spring(1, 15, 0.62);
  /** Counts how often it came. */ calls = 0;
  private walks = { x: 0, z: 0 }; private last: { x: number; z: number } | null = null;
  private way = { dx: 0, dz: 0, at: -1e9 };
  private told = 0;

  /** The leap over small rocks that it is in: from where to where, how high, and how far it has come, from 0 to 1. */
  jump: { x: number; z: number; tx: number; tz: number; high: number; takes: number; u: number } | null = null;
  /** How high above the ground it is: the higher of its leap and its step over low stones. */ up = 0;
  private high = 0; private readonly lift = new Spring(0, 13, 0.95); /** Its front is higher than its back, or lower, on low stones. */ readonly tilt = new Spring(0, 11, 0.95);
  private backs = 0;

  steer(move: { dx: number; dz: number } | null) { this.way = { dx: move?.dx ?? 0, dz: move?.dz ?? 0, at: performance.now() }; }
  /** Someone wants to go somewhere right now. */
  private get wanted() { return performance.now() - this.way.at < 160 && hypot(this.way.dx, this.way.dz) > 0.05; }
  /** It comes up right under whoever calls it and goes on the way they were going. */
  call(game: Game) {
    if (this.mode !== 'free' || !this.placed) return;
    const { x, z } = game.drawnAt, { land } = game, facing = game.me?.shown.facing ?? 0, pace = hypot(this.walks.x, this.walks.z), walks = pace > 1;
    let at = { x, z };
    // Right beside a wall or a tree there is no room for it, so it comes up a step away.
    find: if (!passable(land, x, z)) for (let far = 0.2; far < 2; far += 0.2) for (let i = 0; i < 16; i++) { const p = { x: x + sin(i * PI / 8) * far, z: z + cos(i * PI / 8) * far }; if (passable(land, p.x, p.z)) { at = p; break find; } }
    this.x = at.x; this.z = at.z; this.from = { x: x - at.x, y: 0, z: z - at.z, facing }; this.facing = walks ? atan2(this.walks.x, this.walks.z) : facing; this.ground = footingAt(land.map, at.x, at.z);
    this.speed = walks ? min(pace * 1.1, RIDE.fast) : 0; this.moves = walks ? 1 : 0; this.gallop = ease((this.speed - 2.4) / 3); this.turns = this.backs = this.up = this.high = 0; this.jump = null; this.lift.x = this.lift.v = this.tilt.x = this.tilt.v = this.dip.x = this.dip.v = 0;
    this.here = 0; this.pop.x = 0.2; this.pop.v = 0; this.calls++; this.mode = 'up'; this.t = 0; this.leaving = false;
  }
  getOff() { if (this.mode === 'on' || this.mode === 'up') this.leaving = true; }

  update(game: Game, dt: number) {
    this.t += dt; const { land } = game;
    this.here = clamp(this.here + (this.mode === 'up' || this.mode === 'on' ? dt / RIDE.rises * 1.15 : -dt / RIDE.fades)); this.pop.go(1, dt);
    if (this.mode === 'free') { const { x, z } = game.drawnAt, k = 1 - exp(-dt * 14); if (this.last) { this.walks.x += (clamp((x - this.last.x) / dt, -9, 9) - this.walks.x) * k; this.walks.z += (clamp((z - this.last.z) / dt, -9, 9) - this.walks.z) * k; } this.last = { x, z }; if (!this.here) return; } else this.last = null;
    let want = { x: 0, z: 0 }, much = 0;
    if ((this.mode === 'on' || this.mode === 'up') && !this.leaving && performance.now() - this.way.at < 160) { const { dx, dz } = this.way; much = min(1, hypot(dx, dz)); if (much > 0.05) want = { x: dx, z: dz }; else much = 0; }
    if (this.jump) { this.leap(dt); this.finish(game, dt); return; }
    // As it comes up it turns at once to wherever someone wants to go.
    if (much && this.mode === 'up') this.facing = wrap(this.facing + wrap(atan2(want.x, want.z) - this.facing) * (1 - exp(-dt * 14)));
    let off = much ? wrap(atan2(want.x, want.z) - this.facing) : 0; const quick = clamp(this.speed / RIDE.fast);
    // From a stand and pulled the other way, it steps backwards, for as long as there is no room to turn around in.
    if (much && this.mode !== 'up' && this.speed < 1.8 && abs(off) > (this.backs > 0 ? 1.35 : 1.9) && (this.backs > 0 || this.speed > -0.01)) {
      this.backs += dt; if (this.backs < 0.55 || !this.roomy(land)) { this.back(land, off, much, dt); this.finish(game, dt); return; }
    } else if (this.backs > 0 && !much) { this.speed *= exp(-dt * 7); if (this.speed > -0.05) { this.speed = 0; this.backs = 0; } }
    if (much) this.backs = abs(off) > 1.35 && this.backs > 0 ? this.backs : 0;
    if (much && this.speed < 0) this.speed = 0;
    if (much && abs(off) < 0.75 && this.looksOver(land)) { this.leap(dt); this.finish(game, dt); return; }
    // It leans into its turns, tighter when it is slow, and slows down for a sharp one.
    const most = mix(5.4, 3.3, quick); this.turns += (clamp(off * 6, -most, most) * (0.4 + 0.6 * clamp(this.speed / 1.5)) - this.turns) * (1 - exp(-dt * 9)); this.facing = wrap(this.facing + this.turns * dt);
    const goal = much * RIDE.fast * (0.35 + 0.65 * clamp(cos(off * 0.8))), gap = goal - this.speed;
    if (this.speed >= 0) this.speed = max(0, this.speed + clamp(gap * 3.2, -RIDE.slows, RIDE.gains) * dt);
    if (this.speed > 0.01) {
      // Around whatever is in the way: the first direction that is free.
      const far = this.speed * dt, ahead = (a: number, more: number) => passable(land, this.x + sin(a) * (far + more), this.z + cos(a) * (far + more));
      let went = false;
      for (const turn of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.4, -1.4]) { const a = this.facing + turn; if (!ahead(a, 0) || !ahead(a, abs(turn) > 0.8 ? 0.8 : 0.32)) continue; const k = cos(turn); this.x += sin(a) * far * k; this.z += cos(a) * far * k; if (turn) { /* It follows what is in its way, but never lets that turn it around. */ const to = this.facing + turn * min(1, dt * 7); if (!much || abs(wrap(to - atan2(want.x, want.z))) < 1) this.facing = wrap(to); this.speed *= exp(-dt * abs(turn) * (abs(turn) > 0.8 ? 4 : 1.6)); } went = true; break; }
      if (!went) this.speed *= exp(-dt * 14);
    }
    this.finish(game, dt);
  }
  /** Whether there is room on all sides to turn around in. */
  private roomy(land: Game['land']) { for (let i = 0; i < 12; i++) if (!passable(land, this.x + sin(i * PI / 6) * 1.25, this.z + cos(i * PI / 6) * 1.25)) return false; return true; }
  private back(land: Game['land'], off: number, much: number, dt: number) {
    // Its tail turns toward where it is to go.
    const swing = wrap(off + PI); this.turns += (clamp(swing * 3, -1.5, 1.5) - this.turns) * (1 - exp(-dt * 8)); this.facing = wrap(this.facing + this.turns * dt);
    this.speed += (-RIDE.back * much - this.speed) * (1 - exp(-dt * 5));
    const far = -this.speed * dt, way = this.facing + PI;
    for (const turn of [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15]) { const x = this.x + sin(way + turn) * far, z = this.z + cos(way + turn) * far; if (!passable(land, x, z) || !passable(land, x + sin(way + turn) * 0.2, z + cos(way + turn) * 0.2)) continue; this.x = x; this.z = z; return; }
    this.speed *= exp(-dt * 14);
  }
  /** Whether only rocks that are small enough to leap over are in the way right ahead. Then it takes off. */
  private looksOver(land: Game['land']) {
    const s = sin(this.facing), c = cos(this.facing), free = (d: number) => plain(land, this.x + s * d, this.z + c * d), reach = 0.95 + this.speed * 0.17;
    let near = 0.1; while (near <= reach && free(near)) near += 0.1;
    if (near > reach) return false;
    let far = near; for (; far < near + 3; far += 0.1) { if (!passable(land, this.x + s * far, this.z + c * far)) return false; if (free(far) && free(far + 0.2) && free(far + 0.4)) break; }
    if (far >= near + 3) return false;
    // It comes down well behind them if there is room.
    const glides = 0.45 + this.speed * 0.11; for (let more = 0; more < glides && free(far + 0.5); more += 0.1) far += 0.1;
    let tallest = 0.3; for (let d = near; d < far; d += 0.4) tallest = max(tallest, lifts(land, this.x + s * d, this.z + c * d));
    const pace = max(this.speed * 0.9, 4.2); this.jump = { x: this.x, z: this.z, tx: this.x + s * far, tz: this.z + c * far, high: 0.42 + min(far, 5) * 0.12 + 0.5 * tallest, takes: max(0.5, far / pace), u: 0 }; this.speed = max(this.speed, far / this.jump.takes * 0.9); this.dip.v -= 0.6; return true;
  }
  private leap(dt: number) {
    const j = this.jump!; j.u = min(1, j.u + dt / j.takes); this.x = mix(j.x, j.tx, j.u); this.z = mix(j.z, j.tz, j.u); /* Up quickly, a long glide, and down. */ this.high = j.high * (1 - Math.pow(abs(2 * j.u - 1), 2.4)); this.turns *= exp(-dt * 8);
    if (j.u >= 1) { this.jump = null; this.high = 0; this.dip.v = -0.95; this.stride = 0.5; }
  }
  private finish(game: Game, dt: number) {
    // Over low stones it rises a little ahead of them, so that its feet never go through.
    const ahead = max(0, this.speed) * 0.07, s = sin(this.facing), c = cos(this.facing), high = (d: number) => lifts(game.land, this.x + s * d, this.z + c * d), over = this.jump && this.jump.u < 0.6 ? 0 : 1;
    const front = high(0.5 + ahead) * over, hind = high(-0.4 + ahead) * over, to = max((front + hind) / 2, high(ahead) * over * 0.6) * mix(0.75, 1, this.moves); this.tilt.go(clamp((front - hind) * 0.7, -0.45, 0.45), dt);
    this.lift.go(to, dt); this.up = max(this.high, this.lift.x, 0);
    this.ground += (footingAt(game.land.map, this.x, this.z) - this.ground) * (1 - exp(-dt * 14));
    this.gallop += (ease((this.speed - 2.4) / 3) - this.gallop) * (1 - exp(-dt * 6)); this.moves += (clamp(abs(this.speed) / 1.3) - this.moves) * (1 - exp(-dt * 8));
    this.stride = (this.stride + this.speed / mix(1.75, 4.9, this.gallop) * dt * (this.jump ? 0.15 : 1) + 1) % 1;
    this.dip.go(0, dt);
    if (this.leaving && this.mode === 'on' && !this.jump) this.drop(game);
    if (this.mode === 'free') return;
    if (this.mode === 'up' && this.t >= RIDE.rises) { this.mode = 'on'; this.t = 0; }
    if (this.mode === 'down' && this.t >= this.drops + (this.wanted ? 0 : RIDE.lands)) { this.mode = 'free'; this.t = 0; this.tell(true); }
    if (this.mode !== 'down') this.tell();
  }
  /** It dissolves under them, and they drop onto the ground a little further along their way. */
  private drop(game: Game) {
    const { land } = game, { x, y, z } = this.rider, s = sin(this.facing), c = cos(this.facing); let at: { x: number; z: number } | null = null;
    for (let far = this.speed * RIDE.drops * 0.75; far > -0.25 && !at; far -= 0.25) { const p = { x: x + s * max(far, 0), z: z + c * max(far, 0) }; if (land.isFree(p.x, p.z)) at = p; }
    // Among stones, the nearest place where a person can stand.
    find: if (!at) for (let far = 0.3; far < 10; far += 0.3) for (let i = 0; i < 16; i++) { const p = { x: x + sin(i * PI / 8) * far, z: z + cos(i * PI / 8) * far }; if (land.isFree(p.x, p.z)) { at = p; break find; } }
    // From the middle of a pond it is a longer leap, and they look where they land.
    this.launch = at ?? { x, z }; const away = max(0, hypot(this.launch.x - x, this.launch.z - z) - 2); this.drops = RIDE.drops + away * 0.09; this.from = { x, y, z, facing: away ? atan2(this.launch.x - x, this.launch.z - z) : this.facing }; this.mode = 'down'; this.t = 0; this.leaving = false; this.walks = { x: 0, z: 0 }; this.tell(true);
  }
  /** The rules of the page have to know where you are, too. */
  private tell(now = false) { const t = performance.now(); if (!now && t - this.told < 400) return; this.told = t; (globalThis as unknown as { goTo?(x: number, z: number): void }).goTo?.(...(this.mode === 'free' || this.mode === 'down' ? [this.launch.x, this.launch.z] as const : [this.x, this.z] as const)); }
}
export const steed = new Steed();
