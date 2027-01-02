// The Spirit Mount follows a path by itself: whoever rides along one and just holds the same way is taken around its curves, over its bridges and up its steps.
// It only chooses where the mount heads. Anything new from the rider, such as another key, counts at once, and what it can't cross stops it as always (ride.ts).
import { climbPath } from '../../rules/climb-paths';
import type { Land } from '../../rules/land';
import type { WorldMap } from '../../rules/map';
import { passable } from '../../rules/steed';
import { steering } from './steering';

const { PI, abs, atan2, cos, hypot, min, sin } = Math;
const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
type Far = (x: number, z: number) => number;

const drawn = new WeakMap<WorldMap, Far>();
/** The drawing says where its paths are, because they bend onto the bridges there and one appears later (view/forest/). */
export const pathsAre = (map: WorldMap, far: Far) => { drawn.set(map, far); };
/** Tiles to the middle of the nearest path of any kind. */
export function pathsOf(map: WorldMap): Far {
  const ground = drawn.get(map) ?? map.wild?.path ?? (() => 99);
  if (map.mountain !== 'climb') return ground;
  return (x, z) => min(ground(x, z), climbPath(x, z));
}

/** In tiles, radians and seconds. */
const FOLLOW = {
  /** It is on a path this close to its middle, and sees one go on where the middle is this close. */ on: 1.7, middle: 0.6,
  /** Around something on it, it goes this far to the side. */ beside: 1.4,
  /** Riding along a path, and not across it, is this close to its direction. Right after the rider has steered away it is stricter, so that the same path doesn't catch them again. */ along: 0.7, strict: 0.35, wary: 0.7,
  /** How far it looks for the next bit, in how long steps, and how far the path may turn in each. */ looks: 1.2, step: 0.6, turns: 1.25,
  /** How far ahead it heads, more at a run, so that it doesn't weave. */ ahead: 1.3, more: 0.16,
  /** Steps and the like interrupt a path by up to this much, straight ahead. */ gap: 11,
  /** Where a path ends, it goes the way that is held, if that is no more of a turn than this. */ bends: 1,
  /** It looks for the path at most this far to the side of where it faces, and lets it turn it by `whirl` within `curl` tiles, and by `round` within the last 24. Else it would run a circle where paths cross or go around something. */ aside: 0.8, whirl: 2.2, curl: 6, round: 4,
  /** Trodden ground this far around is a clearing. A path leads in and out of it, but not around in it. */ open: 1.9, /** How far to the sides it looks for the way out. */ out: 0.6,
  /** It leaves a path where it has got no further for this long. */ stuck: 0.5,
  /** A finger or the mouse steers anew when it has moved this far, in pixels. */ moved: 44,
} as const;
/** So many directions to each side. */
const TURNS = 7;
interface At { readonly x: number; readonly z: number }

/** In a clearing, or at its edge: trodden ground on most sides, where a fork has it on a few. */
const open = (far: Far, { x, z }: At) => { let many = 0; for (let i = 0; i < 12; i++) if (far(x + sin(i * PI / 6) * FOLLOW.open, z + cos(i * PI / 6) * FOLLOW.open) < 0.7) many++; return many >= 8; };
/** Where the path leads from here for whoever goes that way: the point so far along it, and how it runs there. held: at a fork with two equal ways, the one nearer to this. */
function trace(land: Land, far: Far, from: At, way: number, held: number, reach: number): (At & { way: number }) | null {
  let { x, z } = from;
  for (let gone = 0; gone < reach; gone += FOLLOW.step) {
    let least = 99, next = way, on = way;
    // Past whatever stands on it, such as a stone that is too large to leap over.
    for (const free of [false, true]) {
      const led = next; if (free) on = led; least = 99;
      for (let n = -TURNS; n <= TURNS; n++) {
        const turn = n / TURNS * FOLLOW.turns, a = way + turn, px = x + sin(a) * FOLLOW.looks, pz = z + cos(a) * FOLLOW.looks, off = Math.max(0, far(px, pz)); if (off > (free ? FOLLOW.beside : FOLLOW.middle) || (free && !passable(land, px, pz))) continue;
        /* Close beside it, and not down another path. */ if (free && abs(wrap(a - led)) > 1) continue;
        const score = free ? 0.3 * off + abs(wrap(a - led)) : off + 0.3 * abs(turn) + 0.015 * abs(wrap(a - held)); if (score < least) { least = score; next = a; }
      }
      if (least === 99 || passable(land, x + sin(next) * FOLLOW.looks, z + cos(next) * FOLLOW.looks)) break;
    }
    if (least === 99) return gone ? { x, z, way } : null;
    // As it steps aside, it still means the same path.
    way = on === way ? next : on; x += sin(next) * FOLLOW.step; z += cos(next) * FOLLOW.step;
  }
  return { x, z, way };
}
/** Where the path goes on after an interruption or out of a clearing, ahead and at most so far to the sides. */
function beyond(land: Land, far: Far, from: At, way: number, wide: number): At | null {
  for (let d = 1.5; d <= FOLLOW.gap; d += 0.5) for (let turn = 0; turn <= wide; turn += 0.1) for (const a of turn ? [way + turn, way - turn] : [way]) {
    const spot = { x: from.x + sin(a) * d, z: from.z + cos(a) * d }; if (far(spot.x, spot.z) > 0.5 || open(far, spot)) continue;
    const on = trace(land, far, spot, a, a, 2.4); if (on && hypot(on.x - spot.x, on.z - spot.z) > 1.7 && abs(wrap(on.way - a)) < 1 && !open(far, on)) return spot;
  }
  return null;
}

export class Follows {
  /** What the rider held as it began, and which way that was, for as long as it follows. */
  private held: { by: NonNullable<typeof steering.by>; way: number } | null = null;
  /** What they ask for right now, on a path or not. */ private asked: typeof this.held = null; /** Whether a path has led it since. */ private led = false;
  /** Which way it goes along the path. */ private way = 0;
  private over = false; private ended = false; private wary = -1e9; private slow = 0;
  /** Where it has been, about a tile apart, and which way it went there, so that it never goes back the way it came. */ private been: (At & { way: number; turned: number })[] = []; /** How far it has turned since it began, all together. */ private turned = 0; private faced = 0;
  get on() { return this.held !== null; }
  stop() { this.held = null; }

  /** Where to head, for someone who wants to go this way: along the path, or just there. */
  go(land: Land, at: At & { facing: number; speed: number }, want: At): At {
    const now = performance.now(), by = now - steering.at < 250 ? steering.by : null, wants = atan2(want.x, want.z), far = pathsOf(land.map);
    if (this.held && !(by && this.same(this.held, by, wants))) { this.held = null; this.wary = now + FOLLOW.wary * 1000; }
    if (!by) { this.asked = null; return want; }
    // How far it turned counts for as long as the rider asks for the same, also where it left a path in between.
    if (!this.asked || !this.same(this.asked, by, wants)) { this.asked = { by: 'keys' in by ? by : { ...by }, way: wants }; this.been = []; this.turned = 0; this.faced = at.facing; this.led = false; }
    this.turned += wrap(at.facing - this.faced); this.faced = at.facing;
    const last = this.been.at(-1); if (!last || hypot(last.x - at.x, last.z - at.z) > 1) { this.been.push({ x: at.x, z: at.z, way: at.facing, turned: this.turned }); if (this.been.length > 24) this.been.shift(); }
    if (!this.held) {
      const most = now < this.wary ? FOLLOW.strict : FOLLOW.along;
      if (at.speed < 1 || abs(wrap(at.facing - wants)) > most || far(at.x, at.z) > FOLLOW.on || open(far, at)) return want;
      const to = trace(land, far, at, wants, wants, 2.4);
      if (!to || hypot(to.x - at.x, to.z - at.z) < 1.5 || abs(wrap(to.way - wants)) > most || abs(wrap(atan2(to.x - at.x, to.z - at.z) - wants)) > most || (this.led && this.whirls(at, to))) return want;
      // A turn that the rider made before doesn't count.
      if (!this.led) { this.led = true; this.been = []; this.turned = 0; }
      this.held = { by: 'keys' in by ? by : { ...by }, way: wants }; this.way = wants; this.over = this.ended = false; this.slow = now;
    }
    // Something stands on the path, and it can't get around that.
    if (at.speed > 1.5) this.slow = now; else if (now - this.slow > FOLLOW.stuck * 1000) { this.held = null; this.wary = now + FOLLOW.wary * 1000; return want; }
    const held = this.held.way, straight = { x: sin(this.way), z: cos(this.way) };
    // On a bridge it goes straight along (`across` in ride.ts).
    if (this.over) return straight;
    const way = at.facing + min(FOLLOW.aside, Math.max(-FOLLOW.aside, wrap(this.way - at.facing)));
    const clear = open(far, at), to = clear ? null : trace(land, far, at, way, held, FOLLOW.ahead + at.speed * FOLLOW.more);
    const whirls = to !== null && this.whirls(at, to);
    if (to && !whirls && !this.back(to) && hypot(to.x - at.x, to.z - at.z) > 0.5 && (!this.ended || abs(wrap(to.way - this.way)) < 0.55)) { this.ended = false; return { x: to.x - at.x, z: to.z - at.z }; }
    if (this.ended) return straight;
    const on = whirls ? null : beyond(land, far, at, this.way, clear ? FOLLOW.out : 0.2); if (on && !this.whirls(at, on)) return { x: on.x - at.x, z: on.z - at.z };
    // The path ends here. It never turns around by itself.
    if (abs(wrap(held - this.way)) < FOLLOW.bends) { this.held = null; return want; }
    this.ended = true; return whirls ? { x: sin(at.facing), z: cos(at.facing) } : straight;
  }
  /** Where it really heads now. over: because of a bridge. */
  went(to: At, over: boolean) { this.way = atan2(to.x, to.z); this.over = over; }

  private back(to: At & { way: number }) { return this.been.slice(0, -1).some(b => hypot(b.x - to.x, b.z - to.z) < 1.3 && abs(wrap(b.way - to.way)) > 2); }
  private whirls(at: At & { facing: number }, to: At) { const turn = this.turned + wrap(atan2(to.x - at.x, to.z - at.z) - at.facing); return this.been.some((b, i) => abs(turn - b.turned) > (i < this.been.length - FOLLOW.curl ? FOLLOW.round : FOLLOW.whirl)); }
  private same(held: NonNullable<Follows['held']>, by: NonNullable<typeof steering.by>, wants: number) {
    if ('keys' in by) return 'keys' in held.by && held.by.keys === by.keys && abs(wrap(held.way - wants)) < 0.4;
    return !('keys' in held.by) && hypot(held.by.x - by.x, held.by.y - by.y) < FOLLOW.moved;
  }
}
