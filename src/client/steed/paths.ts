// The Spirit Mount follows a path by itself: whoever rides along one and just holds the same way is taken around its curves, over its bridges and up its steps.
// It only chooses where the mount heads. Anything new from the rider, such as another key, counts at once, and what it can't cross stops it as always (ride.ts).
import { CatmullRomCurve3, Vector3 } from 'three';
import { CLIMB_AREAS, type ClimbId } from '../../rules/climb';
import type { Land } from '../../rules/land';
import type { WorldMap } from '../../rules/map';
import { fromMountain } from '../../rules/mountain';
import { passable } from '../../rules/steed';
import { steering } from './steering';

const { PI, abs, atan2, cos, floor, hypot, min, sin } = Math;
const wrap = (a: number) => a - 2 * PI * Math.round(a / (2 * PI));
type Far = (x: number, z: number) => number;

/** Where the painted paths of the larger mountain run, in the tiles of each area: `ways` and `joins` of its concept/biome-climb-….js. */
const CLIMB_WAYS: { readonly [id in ClimbId]: readonly (readonly (readonly [u: number, v: number])[])[] } = {
  foot: [[[0, 40], [1, 28], [-8, 16], [-30, 6], [-50, 4], [-64.3, 5], [-64.3, 1]], [[-8, 16], [14, 13], [40, 17], [68, 19]], [[3, 14], [8, 4], [8, -3]], [[8, -10], [20, -16], [38, -18]]],
  bridges: [[[-40, 28], [-28, 27], [-21, 24]], [[-8, 8], [-2, 5], [10, 4]], [[25, 6.5], [33, 8], [42, 8]], [[42, 8], [45, 7.3], [48, 6.5], [53, 6.3]]],
  springs: [[[-70, 13], [-56, 14], [-40, 16], [-26, 26], [6, 30], [22, 22], [16, -2], [-4, -16], [-13.5, -30], [-13.5, -38]], [[16, -2], [22, -4], [22, -8]], [[22, -16], [34, -22]], [[-79, 14.8], [-76, 14.1], [-73, 13.3], [-69, 13.1], [-65, 13.4]]],
  larch: [[[53.5, 38], [52, 28], [40, 20], [22, 13], [8, 2], [6, -14], [0, -30], [-12.5, -42]], [[8, 2], [-8, 8], [-26, 8], [-34, 6], [-34, 2]], [[-34, -6], [-38, -13], [-50, -16]]],
  firs: [[[7.8, 44], [6, 34], [18, 24], [40, 26], [62, 24], [87.8, 22], [87.8, 17]], [[18, 24], [30, 6], [44, -14], [53.8, -30], [53.8, -38]], [[6, 34], [-8, 18], [-24, 8], [-24, 3]], [[-24, -5], [-34, -14], [-50, -18]]],
  lake: [[[-55.8, 8], [-50, 4], [-42, 10], [-34, 18], [-22, 25], [0, 29], [22, 28], [40, 22]]],
  peaks: [[[-42.4, 38], [-41, 28], [-34, 18], [-34, 10]], [[-41, 28], [-20, 25], [4, 27], [16, 27]], [[-34, 2], [-26, -2], [-14, 2], [-8, -4]], [[-8, -12], [2, -16], [14, -13], [18, -14]], [[18, -21.5], [22, -25]]],
  crystal: [[[-4.1, 46], [-6, 32], [-2, 18], [8, 4], [14, -8]], [[-6, 32], [-28, 20], [-46, 14], [-52, 5]], [[-2, 18], [22, 16], [46, 14], [62, 6]]],
};
/** Tiles to the middle of the nearest of those, or 99 a few tiles from any. */
let climbing: Far | null = null;
function climbWays(): Far {
  const CELL = 8, NEAR = 3, cells = new Map<number, (readonly [ax: number, az: number, dx: number, dz: number])[]>(), key = (i: number, j: number) => (i + 500) * 4096 + j + 500;
  for (const [id, ways] of Object.entries(CLIMB_WAYS) as [ClimbId, (typeof CLIMB_WAYS)[ClimbId]][]) for (const way of ways) {
    const curve = new CatmullRomCurve3(way.map(([u, v]) => { const { x, z } = fromMountain(CLIMB_AREAS[id].u + u, CLIMB_AREAS[id].v + v); return new Vector3(x, 0, z); })), line = curve.getSpacedPoints(Math.ceil(curve.getLength() / 2));
    line.slice(1).forEach((b, n) => {
      const a = line[n]!, piece = [a.x, a.z, b.x - a.x, b.z - a.z] as const;
      for (let i = floor((min(a.x, b.x) - NEAR) / CELL); i <= (Math.max(a.x, b.x) + NEAR) / CELL; i++) for (let j = floor((min(a.z, b.z) - NEAR) / CELL); j <= (Math.max(a.z, b.z) + NEAR) / CELL; j++) { const k = key(i, j), all = cells.get(k); if (all) all.push(piece); else cells.set(k, [piece]); }
    });
  }
  return (x, z) => { let far = 99; for (const [ax, az, dx, dz] of cells.get(key(floor(x / CELL), floor(z / CELL))) ?? []) { const t = min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); far = min(far, hypot(ax + dx * t - x, az + dz * t - z)); } return far; };
}
const drawn = new WeakMap<WorldMap, Far>();
/** The drawing says where its paths are, because they bend onto the bridges there and one appears later (view/forest/). */
export const pathsAre = (map: WorldMap, far: Far) => { drawn.set(map, far); };
/** Tiles to the middle of the nearest path of any kind. */
export function pathsOf(map: WorldMap): Far {
  const ground = drawn.get(map) ?? map.wild?.path ?? (() => 99);
  if (map.mountain !== 'climb') return ground;
  const up = climbing ??= climbWays(); return (x, z) => min(ground(x, z), up(x, z));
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
