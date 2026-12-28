// A way to somewhere far off, along the paths where there are any. It is searched a little in each picture, so that no picture waits for it.
import type { Land } from '../rules/land';
import { tileAt } from '../rules/map';
import { straight } from '../rules/features/way';

interface Spot { x: number; z: number }
interface Step extends Spot { from: Step | null; cost: number; left: number }
/** How many tiles it looks at before it asks how late it is, and at most in all, how much longer a way through the grass counts, and how close to the place it ends, in tiles. */
const EACH = 60, MOST = 24_000, GRASS = 1.4, CLOSE = 1.6;
/** How many tiles a straight piece of the way is long at most, and how far it may be from the way that was found, in tiles. */
const LONG = 14, STRAY = 1.5;
const BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

const paths = new Map<string, boolean>();
function isPath(tile: string): boolean { let is = paths.get(tile); if (is === undefined) paths.set(tile, is = /path|bridge/.test(tile)); return is; }

/** Whether all steps between two of them lie close to the straight line from one to the other. */
function isNear(steps: readonly Spot[], from: number, to: number): boolean {
  const a = steps[from]!, b = steps[to]!, x = b.x - a.x, z = b.z - a.z, long = Math.hypot(x, z) || 1;
  return steps.slice(from + 1, to).every(s => Math.abs((s.x - a.x) * z - (s.z - a.z) * x) / long <= STRAY);
}

export class Route {
  /** About one step for each tile. Empty until it is found. */
  steps: readonly Spot[] = [];
  private open: Step[] = [];
  private readonly seen = new Map<number, number>();
  private best: Step; private looked = 0; private over = false;

  constructor(private readonly land: Land, from: Spot, readonly to: Spot) {
    // You wake up on a rock, where nothing else would be free to stand.
    const { x, z } = land.isFree(from.x, from.z) ? from : land.nearestFree(from.x, from.z), first: Step = { x, z, from: null, cost: 0, left: this.far({ x, z }) };
    this.best = first; this.open.push(first);
  }
  get found() { return this.over; }
  private far(a: Spot) { return Math.hypot(a.x - this.to.x, a.z - this.to.z); }

  /** Searches on for about so many milliseconds. Call for each picture until it is found. */
  search(budget: number) { const until = performance.now() + budget; do this.some(); while (!this.over && performance.now() < until); }
  private some() {
    const { land, open, seen } = this;
    for (let n = 0; n < EACH && !this.over; n++) {
      const at = this.pop();
      if (at && at.left < this.best.left) this.best = at;
      // Where nobody can get there, it ends as near as one can.
      if (!at || this.best.left < CLOSE || ++this.looked > MOST) { this.finish(); return; }
      for (const [dx, dz] of BESIDE) {
        const x = Math.floor(at.x) + dx + 0.5, z = Math.floor(at.z) + dz + 0.5, key = Math.floor(x) * 4096 + Math.floor(z), known = seen.get(key) ?? Infinity, long = dx && dz ? Math.SQRT2 : 1;
        // What costs the least comes first: most tiles beside this one were reached before, for less than even a path would take.
        if (known <= at.cost + long + 1e-6) continue;
        const cost = at.cost + long * (isPath(tileAt(land.map, Math.floor(x), Math.floor(z)) ?? '') ? 1 : GRASS);
        if (known <= cost + 1e-6) continue;
        if (known === Infinity && !land.isFree(x, z)) { seen.set(key, -1); continue; } // nobody stands there, so it is never asked again
        if (!straight(land, at, { x, z })) continue;
        seen.set(key, cost);
        this.push({ x, z, from: at, cost, left: this.far({ x, z }) });
      }
      open.length || this.finish();
    }
  }
  private finish() {
    const steps: Spot[] = [];
    for (let at: Step | null = this.best; at; at = at.from) steps.unshift({ x: at.x, z: at.z });
    this.steps = this.straighten(steps); this.over = true; this.open = []; this.seen.clear();
  }

  /** The same way with longer straight pieces: the search goes from tile to tile, in only eight directions, which looks like zigzagging. It stays within `STRAY` of the way that was found, so it still goes along the paths. */
  private straighten(found: readonly Spot[]): Spot[] {
    const steps: Spot[] = found.slice(0, 1);
    for (let i = 0; i < found.length - 1;) {
      const a = found[i]!;
      let to = i + 1;
      for (let j = i + 2; j < found.length && j <= i + LONG && isNear(found, i, j) && straight(this.land, a, found[j]!); j++) to = j;
      const b = found[to]!, parts = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z)));
      for (let n = 1; n <= parts; n++) steps.push({ x: a.x + (b.x - a.x) * n / parts, z: a.z + (b.z - a.z) * n / parts });
      i = to;
    }
    return steps;
  }

  private readonly worth = (s: Step) => s.cost + s.left;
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
