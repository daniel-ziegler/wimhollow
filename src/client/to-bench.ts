// The way to the nearest workbench, for the button on a recipe's card (ui/features/bag.ts). Errand walks it.
import { USE_REACH } from '../rules/config';
import type { Land } from '../rules/land';
import { farToUse, type Thing } from '../rules/things';
import { Route } from './route';

interface Spot { readonly x: number; readonly z: number }
/** In tiles: how far away a workbench may be, about two screens, how long the way there may be, and how many tiles one search looks at. */
const NEAR = 50, LONGEST = 90, MOST = 10_000;
/** How long an answer holds while things change, and how long one picture searches, in milliseconds. */
const HOLDS_MS = 1000, BUDGET_MS = 2;

export interface WayToBench { readonly thing: Thing; readonly steps: readonly Spot[] }
/** Whether someone who stands there reaches the workbench, with a little to spare and no wall in between. */
export const atBench = (land: Land, bench: Thing, at: Spot) => farToUse(bench, at) < USE_REACH - 0.2 && land.reaches(at, bench);
const long = (steps: readonly Spot[]) => steps.reduce((sum, s, i) => (i ? sum + Math.hypot(s.x - steps[i - 1]!.x, s.z - steps[i - 1]!.z) : 0), 0);

/** Looks for the workbench with the shortest way, a little in each picture, and only while someone asks. */
export class ToBench {
  /** The best way, null when there is none, or undefined until it is known. An older answer stays until there is a new one. */
  way: WayToBench | null | undefined = undefined;
  private search: { from: Spot; left: Thing[]; best: WayToBench | null; on: { thing: Thing; route: Route } | null } | null = null;
  /** kind: what it looks for, also a place to cook. */
  constructor(private readonly kind: 'workbench' | 'cooking_fire' = 'workbench') {}
  private from: Spot | null = null; private since = -Infinity; private stale = true;

  /** Things changed: a workbench came or went, or a door closed. */
  changed() { this.stale = true; }
  /** Nobody asks any more. The next question begins anew. */
  forget() { this.way = undefined; this.search = null; this.from = null; this.stale = true; this.since = -Infinity; }

  /** Goes on looking. Returns true when the answer changed. */
  frame(land: Land, me: Spot, now: number, budget = BUDGET_MS): boolean {
    const was = this.way, moved = !this.from || Math.hypot(me.x - this.from.x, me.z - this.from.z) > 1;
    if (!this.search && (moved || this.stale) && now - this.since > HOLDS_MS) this.begin(land, me, now);
    if (this.search) this.go(land, this.search, budget);
    return this.way !== was && !(this.way && was && this.way.thing.id === was.thing.id && (this.way.steps.length === 0) === (was.steps.length === 0));
  }
  /** The way from right here, for a press on the button. */
  now(land: Land, me: Spot): WayToBench | null {
    const { from } = this, known = this.way !== undefined && !this.search && !this.stale && from && Math.hypot(me.x - from.x, me.z - from.z) < 0.1;
    if (!known) this.begin(land, me, performance.now());
    while (this.search) this.go(land, this.search, 50);
    return this.way ?? null;
  }

  private begin(land: Land, me: Spot, now: number) {
    const from = { x: me.x, z: me.z }, far = (t: Thing) => Math.hypot(t.x - from.x, t.z - from.z);
    this.from = from; this.since = now; this.stale = false;
    this.search = { from, left: [...land.ofKind(this.kind)].filter(t => far(t) <= NEAR).sort((a, b) => far(a) - far(b)), best: null, on: null };
  }
  private go(land: Land, search: NonNullable<ToBench['search']>, budget: number) {
    const until = performance.now() + budget;
    do {
      if (!search.on) {
        const thing = search.left.shift();
        // The rest are sorted by how far away they are, so none of them can have a shorter way.
        if (!thing || (search.best && Math.hypot(thing.x - search.from.x, thing.z - search.from.z) - USE_REACH >= long(search.best.steps))) { this.way = search.best; this.search = null; return; }
        if (atBench(land, thing, search.from)) { this.way = { thing, steps: [] }; this.search = null; return; }
        search.on = { thing, route: new Route(land, search.from, thing, [], MOST, at => atBench(land, thing, at)) };
      }
      const { thing, route } = search.on;
      route.search(Math.max(0, until - performance.now()));
      if (!route.found) return;
      const end = route.steps.at(-1), length = long(route.steps);
      if (end && atBench(land, thing, end) && length <= LONGEST && (!search.best || length < long(search.best.steps))) search.best = { thing, steps: route.steps };
      search.on = null;
    } while (performance.now() < until);
  }
}
