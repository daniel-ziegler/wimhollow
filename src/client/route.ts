// A way to somewhere far off, along the paths where there are any. It is searched a little in each picture, so that no picture waits for it.
import type { Land } from '../rules/land';
import { campAt, type CampSite } from '../rules/camps-land';
import { PLAYER_RADIUS } from '../rules/config';
import { tileAt } from '../rules/map';

interface Spot { x: number; z: number }
interface Step extends Spot { from: Step | null; cost: number; left: number }
/** How many tiles it looks at before it asks how late it is, and at most in all, how much longer a way through the grass and through shallow water counts, and how close to the place it ends, in tiles. */
const EACH = 20, MOST = 200_000, GRASS = 1.4, WADE = 3, CLOSE = 1.6;
/** How much longer a way through an enemy camp counts, and how close to its ground that begins, in tiles. So it goes around a camp, unless the place is in there or nothing else leads to it. */
const CAMP = 8, CAMP_NEAR = 4;
/** A way that ends further from the place than this doesn't lead there. Some places, such as a chest, can't be stood on. */
const ENDS = 5;
/** After this many tiles it also looks back from the place, and at how many at most. Behind a shut door those are few, and then it needn't search the whole land, which went on for half a minute and began anew every few steps. */
const LOOKS_BACK = 2_000, BACK = 12_000;
/** How many tiles a straight piece of the way is long at most, and how far it may be from the way that was found, in tiles. */
const LONG = 14, STRAY = 1.5;
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

const paths = new Map<string, boolean>();
function isPath(tile: string): boolean { let is = paths.get(tile); if (is === undefined) paths.set(tile, is = /path|bridge/.test(tile)); return is; }

const tileOf = (s: Spot) => Math.floor(s.x) * 4096 + Math.floor(s.z);

/** Whether someone can walk there in a straight line, through shallow water too. */
function walks(land: Land, from: Spot, to: Spot): boolean {
  const parts = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.3);
  for (let i = 1; i < parts; i++) if (!land.canWalk(from.x + (to.x - from.x) * i / parts, from.z + (to.z - from.z) * i / parts)) return false;
  return true;
}
/** What is at least this wide around its middle, in tiles, is large enough that Wim goes around it too. It flies past trunks and small stones, because dodging each one looked like zigzagging. */
const LARGE = 0.9;
/** Whether people could be here, but for trunks and small things: no cliff, no deep water, no wall and nothing large. */
function isOpen(land: Land, x: number, z: number): boolean {
  if (land.beyond(x, z) ? !land.hasRoom(x, z, 0.05) : land.steep(x, z) || !(land.dry(x, z) || (land.map.wild !== undefined && tileAt(land.map, x, z) !== undefined && land.wading(x, z) < 1))) return false;
  return !land.wallAt(x, z, 0.05) && !land.roundAround(Math.floor(x), Math.floor(z))?.some(s => s.radius >= LARGE && Math.hypot(s.x - x, s.z - z) < s.radius);
}
/** Whether Wim can fly straight from one to the other and stay where people can walk, but for trunks and small things. */
export function isOver(land: Land, from: Spot, to: Spot): boolean {
  const parts = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.35));
  for (let i = 1; i <= parts; i++) if (!isOpen(land, from.x + (to.x - from.x) * i / parts, from.z + (to.z - from.z) * i / parts)) return false;
  return true;
}
/** Whether someone who walks straight there arrives, with at most a step around one thing in between. A row of stones, or a corner of a cliff, stops them. */
export function strolls(land: Land, from: Spot, to: Spot): boolean {
  if (walks(land, from, to)) return true;
  const x = to.x - from.x, z = to.z - from.z, long = Math.hypot(x, z) || 1;
  return [1.1, -1.1].some(side => { const by = { x: from.x + x / 2 - z / long * side, z: from.z + z / 2 + x / long * side }; return land.canWalk(by.x, by.z) && walks(land, from, by) && walks(land, by, to); });
}
/** How wide someone is for that: a little less than in truth, because people slide past what they only graze. */
const SLIM = PLAYER_RADIUS - 0.03;
/** Whether a straight piece of the way passes all of them. */
function passes(round: readonly { x: number; z: number; radius: number }[], a: Spot, b: Spot): boolean {
  const x = b.x - a.x, z = b.z - a.z, long = x * x + z * z;
  for (const s of round) {
    const t = Math.max(0, Math.min(1, ((s.x - a.x) * x + (s.z - a.z) * z) / long)), dx = a.x + x * t - s.x, dz = a.z + z * t - s.z, need = s.radius + SLIM;
    if (need > 0 && dx * dx + dz * dz < need * need) return false;
  }
  return true;
}
/** What a tile is to someone who walks: nothing to stand on, water to wade through, a place of its own such as the mountain, or plain ground. */
const NONE = 1, WET = 2, OTHER = 3, PLAIN = 4;
/** Steps about a tile apart on a straight line, without its beginning. */
export function between(a: Spot, b: Spot): Spot[] {
  const parts = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z)));
  return Array.from({ length: parts }, (_, n) => ({ x: a.x + (b.x - a.x) * (n + 1) / parts, z: a.z + (b.z - a.z) * (n + 1) / parts }));
}
/** Whether all steps between two of them lie close to the straight line from one to the other. */
function isNear(steps: readonly Spot[], from: number, to: number): boolean {
  const a = steps[from]!, b = steps[to]!, x = b.x - a.x, z = b.z - a.z, long = Math.hypot(x, z) || 1;
  return steps.slice(from + 1, to).every(s => Math.abs((s.x - a.x) * z - (s.z - a.z) * x) / long <= STRAY);
}

/** A way that is known already, step by step, or one that comes out on another at one of its steps. */
export interface Way { readonly steps: readonly Spot[]; readonly on?: { readonly way: Way; readonly at: number } }
/** How many tiles a stretch around something new on a known way may take to find, how near a known way has to come to the place, in tiles, and how much further than to the first step of one it looks for a better one. */
const AROUND = 6_000, PASSES = 3, FURTHER = { times: 1.4, tiles: 8 };

export class Route {
  /** About one step for each tile. Empty until it is found. */
  steps: readonly Spot[] = [];
  private open: Step[] = [];
  private readonly seen = new Map<number, number>();
  private readonly first: Step; private best: Step; private looked = 0; /** How far the best one is from the place. */ private least: number; private over = false;
  private readonly ground = new Map<number, number>();
  private readonly camps = new Map<number, boolean>(); private readonly into: CampSite | null;
  /** Where one gets onto a known way, by tile, and how many steps are left from there. */
  private readonly joins = new Map<number, { way: Way; at: number; left: number }>();
  private join: { step: Step; to: { way: Way; at: number }; all: number } | null = null; private furthest = Infinity;
  /** Once the search is over: what it found and how much of that is straight already, the known steps that follow and how many of them are looked at, and a stretch around something that stands there now. */
  private rest: { found: readonly Spot[]; i: number; line: Spot[]; on: readonly Spot[]; j: number; around: Route | null } | null = null;

  /** ends: where it may end at all, for whoever needs more than to be close. known: ways to the same place, or past it. It only looks for the way to one of them, because searching across the whole land takes many seconds. */
  constructor(private readonly land: Land, from: Spot, readonly to: Spot, known: readonly Way[] = [], private readonly most = MOST, private readonly ends?: (at: Spot) => boolean) {
    // You wake up on a rock, where nothing else would be free to stand.
    const { x, z } = land.canWalk(from.x, from.z) ? from : land.nearestFree(from.x, from.z);
    this.first = this.best = { x, z, from: null, cost: 0, left: this.far({ x, z }) };
    this.least = !ends || ends(this.first) ? this.first.left : Infinity;
    this.into = campAt(land.map, to.x, to.z, CAMP_NEAR);
    const lefts = new Map<Way, number | null>();
    // How many steps it is from the first step of a way to the place, or null if that way doesn't come past it.
    const leftOf = (way: Way): number | null => {
      let left = lefts.get(way);
      if (left === undefined) {
        const near = way.steps.reduce((best, s, i) => (this.far(s) < this.far(way.steps[best]!) ? i : best), 0), on = way.on && leftOf(way.on.way);
        left = way.steps.length && this.far(way.steps[near]!) < PASSES ? near : way.on && typeof on === 'number' && on >= way.on.at ? way.steps.length + on - way.on.at : null;
        lefts.set(way, left);
      }
      return left;
    };
    for (const way of known) { const all = leftOf(way); if (all !== null) way.steps.forEach((s, at) => { if (all - at >= 0) this.joins.set(tileOf(s), { way, at, left: all - at }); }); }
    this.begin();
  }
  /** Everything from where one gets to the place, as far as it was looked at. Null while it isn't needed, or once it is clear that it says nothing. */
  private back: { seen: Set<number>; open: Spot[]; next: number } | null = null; private looksBack = true;
  /** Goes on looking back from the place, and says whether nobody gets there from the first step. */
  private shutOff(): boolean {
    const { land, to } = this;
    if (!this.back) {
      this.back = { seen: new Set(), open: [], next: 0 };
      for (let dx = -ENDS - 1; dx <= ENDS + 1; dx++) for (let dz = -ENDS - 1; dz <= ENDS + 1; dz++) { const s = { x: Math.floor(to.x) + dx + 0.5, z: Math.floor(to.z) + dz + 0.5 }; if (this.far(s) < ENDS && land.canWalk(s.x, s.z)) { this.back.seen.add(tileOf(s)); this.back.open.push(s); } }
    }
    const { seen, open } = this.back;
    for (let n = 0; n < EACH; n++) {
      const at = open[this.back.next++];
      if (!at) { this.looksBack = false; this.back = null; return true; }
      // It is the same land as around the first step, or too much to look at.
      if (Math.max(Math.abs(at.x - this.first.x), Math.abs(at.z - this.first.z)) < 2 || seen.size > BACK) { this.looksBack = false; this.back = null; return false; }
      for (const [dx, dz] of BESIDE) {
        const s = { x: at.x + dx, z: at.z + dz }, key = tileOf(s);
        if (!seen.has(key) && this.groundOf(s.x, s.z) !== NONE && walks(land, s, at)) { seen.add(key); open.push(s); }
      }
    }
    return false;
  }
  private begin() { this.seen.clear(); this.open = [this.first]; this.looked = 0; }
  get found() { return this.over; }
  /** Whether it ends where it should. Once it is found and doesn't, there is no way there now, as when a door is shut. */
  get arrives() { const end = this.steps.at(-1); return end !== undefined && this.far(end) < ENDS; }
  private far(a: Spot) { return Math.hypot(a.x - this.to.x, a.z - this.to.z); }
  private groundOf(x: number, z: number): number {
    const { land, ground } = this, key = tileOf({ x, z });
    let is = ground.get(key);
    if (is === undefined) ground.set(key, is = land.isFree(x, z) ? (land.beyond(x, z) ? OTHER : PLAIN) : land.canWalk(x, z) ? WET : NONE);
    return is;
  }

  /** Whether it is in a camp that the way doesn't lead to. */
  private inCamp(x: number, z: number): boolean {
    const { camps, land } = this, key = tileOf({ x, z });
    let is = camps.get(key);
    if (is === undefined) camps.set(key, is = ![null, this.into].includes(campAt(land.map, x, z, CAMP_NEAR)));
    return is;
  }

  /** Searches on for about so many milliseconds. Call for each picture until it is found. */
  search(budget: number) { const until = performance.now() + budget; do this.some(); while (!this.over && performance.now() < until); }
  private some() {
    if (this.rest) { this.goOn(this.rest); return; }
    if (this.looksBack && !this.ends && !this.joins.size && this.looked > LOOKS_BACK && this.shutOff()) { this.end(this.best); return; }
    const { land, seen } = this;
    for (let n = 0; n < EACH; n++) {
      const at = this.pop();
      if (at && at.cost > (seen.get(tileOf(at)) ?? Infinity) + 1e-6) continue; // reached for less since
      if (at && at.left < this.least && (!this.ends || this.ends(at))) { this.best = at; this.least = at.left; }
      if (this.least < CLOSE) { this.end(this.best); return; }
      // Where nobody can get there, it ends as near as one can.
      if (!at || at.cost > this.furthest || ++this.looked > this.most) { if (this.join) this.end(this.join.step, this.join.to); else this.end(this.best); return; }
      const join = this.joins.get(tileOf(at));
      if (join && walks(land, at, join.way.steps[join.at]!)) {
        if (!this.join) this.furthest = at.cost * FURTHER.times + FURTHER.tiles;
        if (!this.join || at.cost + join.left < this.join.all) this.join = { step: at, to: join, all: at.cost + join.left };
      }
      const tx = Math.floor(at.x), tz = Math.floor(at.z), here = this.groundOf(tx + 0.5, tz + 0.5);
      let round: ReturnType<Land['roundAround']> | undefined;
      for (const [dx, dz] of BESIDE) {
        const x = tx + dx + 0.5, z = tz + dz + 0.5, key = tileOf({ x, z }), known = seen.get(key) ?? Infinity, long = dx && dz ? Math.SQRT2 : 1;
        // What costs the least comes first: most tiles beside this one were reached before, for less than even a path would take.
        if (known <= at.cost + long + 1e-6) continue;
        const there = this.groundOf(x, z);
        if (there === NONE) continue;
        const cost = at.cost + long * (there === WET ? WADE : isPath(tileAt(land.map, tx + dx, tz + dz) ?? '') ? 1 : GRASS) * (this.inCamp(x, z) ? CAMP : 1);
        if (known <= cost + 1e-6) continue;
        // Between two plain tiles only what stands there can be in the way. That is most of them, and quick to tell.
        const plain = here === PLAIN && there === PLAIN && (!dx || !dz || (tileAt(land.map, tx + dx, tz) !== 'water' && tileAt(land.map, tx, tz + dz) !== 'water')) && !land.steep((at.x + x) / 2, (at.z + z) / 2);
        if (plain && round === undefined) round = land.roundAround(tx, tz);
        if (!(plain && round ? passes(round, at, { x, z }) : walks(land, at, { x, z }))) continue;
        seen.set(key, cost);
        this.push({ x, z, from: at, cost, left: this.far({ x, z }) });
      }
    }
  }
  private end(step: Step, on?: { way: Way; at: number }) {
    const found: Spot[] = [], known: Spot[] = [];
    for (let at: Step | null = step; at; at = at.from) found.push({ x: at.x, z: at.z });
    for (let from = on; from; from = from.way.on) known.push(...from.way.steps.slice(from.at));
    const last = known.reduce((best, s, i) => (this.far(s) < this.far(known[best]!) ? i : best), 0);
    this.rest = { found: found.reverse(), i: 0, line: [found[0]!], on: known.slice(0, last + 1), j: 0, around: null };
    this.open = []; this.back = null; this.seen.clear(); this.ground.clear(); this.camps.clear();
  }
  /** The rest is done a little at a time too: straightening what was found, and looking whether the known way can still be walked. */
  private goOn(rest: NonNullable<Route['rest']>) {
    const { land } = this, { found, line, on } = rest;
    if (rest.i < found.length - 1) { rest.i = this.straighten(found, rest.i, line); return; }
    if (rest.around) {
      rest.around.some();
      if (!rest.around.over) return;
      // Nobody gets past what stands there, so it searches the whole land after all.
      if (!rest.around.arrives) { this.rest = this.join = null; this.joins.clear(); this.furthest = Infinity; this.begin(); return; }
      line.push(...rest.around.steps.slice(1)); rest.around = null;
    }
    for (let n = 0; n < EACH && rest.j < on.length; n++) {
      const next = on[rest.j]!, last = line.at(-1)!;
      if (land.canWalk(next.x, next.z) && walks(land, last, next)) { line.push(next); rest.j++; continue; }
      let past = rest.j + 1;
      while (past < on.length - 1 && !land.isFree(on[past]!.x, on[past]!.z)) past++;
      rest.j = past + 1;
      if (on[past]) { rest.around = new Route(land, last, on[past]!, [], AROUND); return; }
    }
    if (rest.j >= on.length) { this.steps = line; this.over = true; this.rest = null; this.joins.clear(); }
  }

  /** Adds the next straight piece to the line, and says where it ends: the search goes from tile to tile, in only eight directions, which looks like zigzagging. It stays within `STRAY` of the way that was found, so it still goes along the paths. */
  private straighten(found: readonly Spot[], i: number, line: Spot[]): number {
    const a = found[i]!;
    let to = i + 1;
    for (let j = i + 2; j < found.length && j <= i + LONG && isNear(found, i, j) && walks(this.land, a, found[j]!); j++) to = j;
    line.push(...between(a, found[to]!));
    return to;
  }

  /** With a known way, it looks all around for the nearest step of that, whichever way the place itself lies. */
  private readonly worth = (s: Step) => s.cost + (this.joins.size ? 0 : s.left);
  private push(step: Step) {
    const { open, worth } = this;
    let i = open.push(step) - 1;
    while (i > 0) { const up = (i - 1) >> 1; if (worth(open[up]!) <= worth(step)) break; open[i] = open[up]!; i = up; }
    open[i] = step;
  }
  private pop(): Step | undefined {
    const { open, worth } = this, first = open[0], last = open.pop();
    if (!first || !last || !open.length) return first;
    let i = 0;
    for (;;) {
      let down = 2 * i + 1;
      if (down >= open.length) break;
      if (down + 1 < open.length && worth(open[down + 1]!) < worth(open[down]!)) down++;
      if (worth(open[down]!) >= worth(last)) break;
      open[i] = open[down]!; i = down;
    }
    open[i] = last;
    return first;
  }
}
