// The Boulder Brook since `wide-4`: a river that winds much more, and where people get across it. Old stone bridges, rows of stepping stones and shallow water take turns.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { WADE } from './config';
import type { Deck } from './decks';
import { noise } from './forest';
import type { Solid, WorldMap } from './map';
import { along } from './trail';

type Point = readonly [x: number, z: number];
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
const BENDS: readonly Point[] = [
  [292, 382], [280, 388], [268, 384], [256, 392], [258, 406], [270, 414], [272, 428], [258, 436], [242, 434], [230, 444], [236, 458], [248, 466], [244, 480], [228, 482], [218, 494], [226, 507], [242, 508], [256, 508], [262, 520],
  [258, 534], [250, 546], [258, 558], [273, 560], [281, 570], [272, 579], [268, 586], [276.4, 594.3], [285, 602], [286, 614], [274, 622], [266, 634], [274, 646], [290, 648], [300, 660], [294, 674], [280, 678], [270, 690], [278, 704], [288, 716], [280, 730], [276, 742],
];
/** What the river keeps to: the broken bridge, and where the path wades through it. */
const KEPT: readonly Point[] = [[276.4, 594.3], [260, 520]];
/** A river: its middle from its beginning to its end, how far the water has come at each of those points, and how far to each side its water may reach. */
export interface River { readonly course: readonly Point[]; readonly run: readonly number[]; readonly aside: number; /** Its water comes in from the sea, where its course begins. */ readonly comes?: true;
  /** Where a canoe can go, on a river that has that: from how far down people get in, the last stretch, where it leaves the middle and slides onto the sand, and where they step out. */
  readonly ride?: { readonly from: number; readonly leaves: number; readonly landing: readonly Point[]; readonly out: Point } }
const smoothed = (line: readonly Point[], times: number) => { for (let k = 0; k < times; k++) line = line.map(([x, z], i): Point => { const a = line[i - 1], b = line[i + 1]; return a && b ? [x / 2 + (a[0] + b[0]) / 4, z / 2 + (a[1] + b[1]) / 4] : [x, z]; }); return line; };
const runOf = (line: readonly Point[]) => line.reduce<number[]>((all, [x, z], i) => { const before = line[i - 1]; all.push(before ? all[i - 1]! + length(x - before[0], z - before[1]) : 0); return all; }, []);
const WOUND: readonly Point[] = along(BENDS, 9).map(([x, z]) => {
  const free = Math.min(1, ...KEPT.map(([a, b]) => Math.max(0, length(x - a, z - b) - 4) / 8));
  return [x + (noise(x / 7.5, z / 7.5, 751) - 0.5) * 8 * free, z + (noise(x / 7.5, z / 7.5, 752) - 0.5) * 8 * free];
});
/** The middle of the river from its beginning to its end, about every tile and a half. Smaller bends lie on the larger ones.
 * Every point goes halfway to the middle of the two beside it, a few times, so that no bend is a corner. */
export const COURSE: readonly Point[] = smoothed(WOUND, 3);
/** How far the water has come at each of those points, in tiles. */
export const RUN: readonly number[] = runOf(COURSE);
export const SOUTHWARD: River = { course: COURSE, run: RUN, aside: 3.9 };

/** The river since `wide-8`, which runs the other way: from a spring behind the broken bridge up through the same bends, and then west into the sea beside the beach there. It is wider and its bends are rounder, so that a canoe gets through. */
const WEST_BENDS: readonly Point[] = [
  [285, 614], [284, 604], [276.4, 594.3], [268, 585], [271, 575], [279, 567], [272, 558], [258, 556], [251, 546], [257, 533], [261, 520], [254, 509], [240, 508], [227, 506], [220, 495], [229, 484], [243, 480], [247, 467], [237, 457], [232, 445], [242, 436], [257, 435], [269, 427], [268, 414], [257, 404], [250, 393],
  [240, 382], [226, 382], [214, 376], [206, 364], [200, 350], [189, 338], [174, 334], [160, 336], [148, 328], [142, 314], [143, 298], [134, 284], [119, 277], [103, 275], [90, 266], [82, 252], [76, 238], [64, 230], [52, 222], [44, 212], [32, 210], [20, 206], [10, 200], [-2, 197], [-16, 196],
];
const WEST_LINE = smoothed(along(WEST_BENDS, 9), 5);
export const WESTWARD: River = { course: WEST_LINE, run: runOf(WEST_LINE), aside: 4.5, ride: { from: 358, leaves: 25, landing: [[21.5, 205.6], [18.2, 204.4], [15.6, 205.2], [14.2, 207.2], [13.6, 209.4]], out: [15.3, 210.2] } };
/** Spots along its new half that belong to the Boulder Brook, so that the area goes with the river to the sea. */
export const WEST_BANKS: readonly (readonly [x: number, z: number, radius: number])[] = WEST_BENDS.slice(26, -3).flatMap(([x, z], i, all): [number, number, number][] => { const next = all[i + 1]; return next ? [[x, z, 15], [(x + next[0]) / 2, (z + next[1]) / 2, 15]] : [[x, z, 13]]; });

/** Which of the painted bridges it is. The first two are low. A canoe fits under the four high ones, which lie an eighth of a turn apart. */
export type Bridge = 0 | 1 | 2 | 3 | 4 | 5;
/** How they are turned on the screen: from left to right, and up to the right. The high ones: from left to right, up to the right, straight up, and up to the left. */
const TURNS = [[0.7431, 0.6691], [0.0528, 0.9986], [0.7432, 0.6691], [0.0528, 0.9986], [-0.669, 0.7433], [-0.9986, 0.0526]] as const;
const HIGH_LONG = 6.6, HIGH_HUMP = 2.3;
const HALF_LONG = 4.4, HALF_WIDE = 1.05, HUMP = 1.12;
export const bridgeAt = (x: number, z: number, turn: Bridge): Deck => ({ x, z, cos: TURNS[turn][0], sin: TURNS[turn][1], long: turn > 1 ? HIGH_LONG : HALF_LONG, wide: HALF_WIDE, high: turn > 1 ? HIGH_HUMP : HUMP });
export const STONE = { wide: 0.68, high: 0.18, apart: 1.08 } as const;
const SIDE = { off: 1.14, apart: 0.4, radius: 0.24 } as const;
/** What stops people along the sides of a bridge, at size 1 and as area-solids.json has it. */
export const sidesOf = (turn: Bridge): (readonly [x: number, z: number, r: number])[] => {
  const [cos, sin] = TURNS[turn], all: [number, number, number][] = [], ends = turn > 1 ? 15 : 9;
  for (let i = -ends; i <= ends; i++) for (const side of [-SIDE.off, SIDE.off]) all.push([i * SIDE.apart * cos + side * sin, -i * SIDE.apart * sin + side * cos, SIDE.radius]);
  return all;
};
/** How much of each end of a bridge is a ramp without sides, where people step on from anywhere: as much as is painted without stones along it, and low enough to step up to. */
const RAMP = 1.6;
/** One side of a bridge: a straight line through this spot, from `from` to `to` along it. Between two stones of a small ruin it is as thick as each of them at its ends: `radius` at 0, and `grows` with every tile. */
export interface Rail { readonly x: number; readonly z: number; readonly cos: number; readonly sin: number; readonly from: number; readonly to: number; readonly radius?: number; readonly grows?: number }
/** What stops people on a map, where each circle along a bridge knows the side that it is a part of, so that `Land` can take that for a smooth wall. The dents between the circles held whoever walked along them at a slant.
 * The map has circles along the ramps too, and saved worlds stand on it, so those are left out here. */
export function bridgeSides({ wild }: WorldMap, solids: readonly Solid[]): (Solid & { rail?: Rail })[] {
  const added: (Solid & { rail: Rail })[] = [], deep = (x: number, z: number) => wild !== undefined && (-wild.shore(x, z) >= WADE || (wild.coast?.wading(x, z) ?? 0) >= 1);
  const rails = (wild?.decks ?? []).filter(d => d.long > 0).flatMap(({ x, z, cos, sin, long }) => [-SIDE.off, SIDE.off].map((side): { rail: Rail; made: number } => {
    const half = long - RAMP, made = (long > HALF_LONG ? 15 : 9) * SIDE.apart, ax = x + side * sin, az = z + side * cos, ends = [half, half];
    // The water's real edge, because its tiles reach further in. Beside deep water the side goes on to where the land begins, or people would fall off the ramp, or get caught in the corner behind it.
    [-1, 1].forEach((way, i) => {
      const wet = (t: number) => [1.2, 1.4, 1.8].some(off => { const out = Math.sign(side) * off; return deep(x + way * t * cos + out * sin, z - way * t * sin + out * cos); });
      for (let t = half; t < long + 1; t += SIDE.apart / 2) if (wet(t)) ends[i] = t;
    });
    const rail = { x: ax, z: az, cos, sin, from: -ends[0]!, to: ends[1]! };
    // The map's own circles end at `made`.
    [-1, 1].forEach((way, i) => { for (let t = made + SIDE.apart / 2; t < ends[i]! + 0.01; t += SIDE.apart / 2) added.push({ x: ax + way * t * cos, z: az - way * t * sin, radius: SIDE.radius, rail }); });
    return { rail, made };
  }));
  return [...solids.flatMap((s): (Solid & { rail?: Rail })[] => {
    const of = s.radius === SIDE.radius ? rails.find(({ rail: r, made }) => Math.abs(s.x - r.x) < 7 && Math.abs(s.z - r.z) < 7 && farFrom({ ...r, from: -made, to: made }, s.x, s.z) < 0.01) : undefined;
    return !of ? [s] : farFrom(of.rail, s.x, s.z) < 0.01 ? [{ ...s, rail: of.rail }] : [];
  }), ...added];
}
/** The spot on a side of a bridge that is nearest to a place, and how thick it is there. */
export function nearestOnRail({ x, z, cos, sin, from, to, radius = SIDE.radius, grows = 0 }: Rail, px: number, pz: number) {
  // Where it gets thicker, its edge is nearest a little further that way.
  const leans = grows ? Math.abs((px - x) * sin + (pz - z) * cos) * grows / Math.sqrt(1 - grows * grows) : 0;
  const t = Math.max(from, Math.min(to, (px - x) * cos - (pz - z) * sin + leans));
  return { x: x + t * cos, z: z - t * sin, radius: radius + grows * t };
}
const farFrom = (rail: Rail, x: number, z: number) => { const at = nearestOnRail(rail, x, z); return length(at.x - x, at.z - z); };
/** Whether something this wide stands on the floor of a bridge, or in the way right at its end. */
export const isOnBridge = (decks: readonly Deck[] | undefined, x: number, z: number, radius: number) => decks !== undefined && decks.some(d => {
  const dx = x - d.x, dz = z - d.z;
  return d.long > 0 && Math.abs(dx * d.cos - dz * d.sin) < d.long + 1 + radius && Math.abs(dx * d.sin + dz * d.cos) < d.wide + radius;
});
/** Spots along the middle of a bridge. */
export const floorOf = (turn: Bridge): (readonly [x: number, z: number])[] => { const half = turn > 1 ? 6 : 4; return Array.from({ length: half * 2 + 1 }, (_, i) => [(i - half) * 0.95 * TURNS[turn][0], (half - i) * 0.95 * TURNS[turn][1]]); };

/**
 * Where to go first on the way to a spot, for whoever would walk into the side of a bridge: past the end of it that leads there. null: straight on.
 * Without it, someone after a person on a bridge stood against its side, in the water.
 */
export function overBridge(decks: readonly Deck[] | undefined, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } | null {
  for (const d of decks ?? []) {
    if (d.long === 0 || Math.abs(from.x - d.x) > 16 || Math.abs(from.z - d.z) > 16) continue;
    const end = d.long + 0.6, of = (p: { x: number; z: number }) => { const dx = p.x - d.x, dz = p.z - d.z; return { on: dx * d.cos - dz * d.sin, off: dx * d.sin + dz * d.cos }; };
    const a = of(from), b = of(to), isOn = (p: typeof a) => Math.abs(p.off) < d.wide && Math.abs(p.on) < end;
    if (isOn(a) === isOn(b)) continue;
    const [inside, outside] = isOn(a) ? [a, b] : [b, a], side = Math.abs(outside.on) > 1 ? Math.sign(outside.on) : Math.sign(inside.on) || 1;
    // Where the straight way passes the end of the bridge.
    if (Math.abs(outside.on) > end) { const t = (side * end - inside.on) / (outside.on - inside.on); if (Math.abs(inside.off + (outside.off - inside.off) * t) < d.wide - 0.45) continue; }
    const on = side * (end + 0.3);
    return { x: d.x + on * d.cos, z: d.z - on * d.sin };
  }
  return null;
}

export interface Crossing { readonly kind: 'bridge' | 'steps' | 'ford'; readonly x: number; readonly z: number; /** The way the water runs there. */ readonly dx: number; readonly dz: number; readonly turn: Bridge }
const EVERY = 21, ORDER = ['steps', 'bridge', 'ford', 'bridge', 'steps', 'bridge', 'ford'] as const;
/** Every way across. taken: how far something else is that a crossing would be in the way of. */
export function crossings(taken: (x: number, z: number) => number, size: number): Crossing[] {
  const found: Crossing[] = [];
  let next = 0;
  for (let from = 8; from < RUN.at(-1)!; from += EVERY) {
    const kind = ORDER[next % ORDER.length]!;
    let best: Crossing | null = null, least = 9;
    COURSE.forEach(([x, z], i) => {
      const before = COURSE[i - 2], after = COURSE[i + 2];
      if (RUN[i]! < from || RUN[i]! > from + EVERY - 7 || !before || !after || x < 12 || z < 12 || x > size - 12 || z > size - 12 || taken(x, z) < 9) return;
      const long = length(after[0] - before[0], after[1] - before[1]), dx = (after[0] - before[0]) / long, dz = (after[1] - before[1]) / long;
      const bent = (RUN[i + 2]! - RUN[i - 2]!) / long - 1;
      TURNS.slice(0, 2).forEach(([cos, sin], turn) => {
        // How much of the bridge would run along the water instead of across it.
        const off = bent * 3 + (kind === 'bridge' ? Math.abs(dx * cos - dz * sin) : turn);
        if (off < least) { least = off; best = { kind, x, z, dx, dz, turn: turn as 0 | 1 }; }
      });
    });
    if (!best) continue;
    found.push(kind === 'bridge' && least > 0.36 ? { ...(best as Crossing), kind: 'steps' } : best); next++;
  }
  return found;
}
/** The ways over the river that runs west: high bridges alone. There is one wherever a path meets the water, and one in every straight enough stretch between those. path: tiles to the nearest path. */
const BETWEEN = 38, APART = 24;
export function highBridges({ course, run }: River, path: (x: number, z: number) => number, taken: (x: number, z: number) => number): Crossing[] {
  const found: (Crossing & { at: number })[] = [], end = run.at(-1)! - 62;
  const at = (i: number): (Crossing & { at: number; off: number }) | null => {
    const [x, z] = course[i]!, before = course[i - 2], after = course[i + 2];
    if (!before || !after) return null;
    const long = length(after[0] - before[0], after[1] - before[1]), dx = (after[0] - before[0]) / long, dz = (after[1] - before[1]) / long, bent = (run[i + 2]! - run[i - 2]!) / long - 1;
    let turn: Bridge = 2, least = 9;
    for (const t of [2, 3, 4, 5] as const) { const off = Math.abs(dx * TURNS[t][0] - dz * TURNS[t][1]); if (off < least) { least = off; turn = t; } }
    return { kind: 'bridge', x, z, dx, dz, turn, at: run[i]!, off: bent * 12 + least };
  };
  // Where a path comes to the water, at the point of the river that is nearest to its middle.
  for (let i = 0; i < course.length; i++) {
    if (path(...course[i]!) > 1.2 || run[i]! > end) continue;
    let best = i;
    for (; i < course.length && path(...course[i]!) <= 1.2; i++) if (path(...course[i]!) < path(...course[best]!)) best = i;
    const bridge = at(best);
    if (bridge && taken(bridge.x, bridge.z) > 9) found.push(bridge);
  }
  for (let from = 34; from < end; from += BETWEEN) {
    let best: ReturnType<typeof at> = null;
    course.forEach(([x, z], i) => {
      if (run[i]! < from || run[i]! > from + BETWEEN - 9 || taken(x, z) < 12 || path(x, z) < 9 || found.some(f => Math.abs(f.at - run[i]!) < APART || length(f.x - x, f.z - z) < 13)) return;
      const here = at(i);
      if (here && here.off < (best?.off ?? 0.34)) best = here;
    });
    if (best) found.push(best);
  }
  return found.sort((a, b) => a.at - b.at);
}
