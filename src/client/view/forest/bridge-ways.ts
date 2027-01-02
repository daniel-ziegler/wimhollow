// Where a dirt path meets a bridge. The bridges stand across the water in one of a few painted directions, and the paths under them don't, so most paths would reach the bank beside their bridge.
// So close to each end of a bridge the path is drawn anew: from where it comes in, in a bend, onto the middle of the bridge. This is only for drawing. The land itself stays as it is, because saved worlds stand on it.
import { finished } from '../ahead';
import { isOnBridge } from '../../../rules/brook';
import { CHUNK, noise, type Wild } from '../../../rules/forest';
import type { Scenery } from '../../../rules/map';

type Point = readonly [x: number, z: number];
interface Way { readonly x: number; readonly z: number; readonly reach: number; readonly lines: readonly (readonly Point[])[] }
/** How far from the end of a bridge a path may pass and still be meant for it, and how much further out the bend begins. */
const MEANT = 6.5, BEND = 3.5;
const BOWS = [0, 1, -1, 2, -2, 3, -3, 4, -4];
const CELL = 16, PIECES = 14, AROUND = 96;
/** How far under the bridge the path goes on, so that nothing green is left before its first stone. */
const UNDER = 0.7;
/** How much further each side of it is worn at the bridge, so that it is as wide as the bridge there. */
const WIDER = 0.7;
const toLine = (line: readonly Point[], x: number, z: number) => {
  let near = 99;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1]!, [bx, bz] = line[i]!, dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    near = Math.min(near, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return near;
};

/** The bends at both ends of every bridge that a dirt path leads to. */
export const bridgeWays = (wild: Wild): Way[] => finished(waysSlowly(wild));
/** What was found at each end of each bridge, in the order of the bridges, and where the land's paths have changed since. Ends that aren't near a change stay as they were. */
export interface Known { readonly ends: readonly (Way | null)[]; readonly near: (x: number, z: number) => boolean }
/** How near to the end of a bridge a new path has to come to change anything there: nothing below looks further than its bend and 2 tiles, or minds a path that is 10 tiles from there. */
export const MINDS = MEANT + BEND + 2 + 10;
/** The same in small parts, one for each end of a bridge. ends: gets what is found at each of them. */
export function* waysSlowly(wild: Wild, had?: Known, ends: (Way | null)[] = []): Generator<void, Way[]> {
  const dirt = wild.earthen ?? wild.path, ways: Way[] = [], dry = (x: number, z: number) => wild.shore(x, z) > 0.2 && (wild.coast?.land(x, z) ?? 9) > 0.2;
  for (const deck of wild.decks ?? []) for (const side of [-1, 1]) {
    if (!deck.long) continue;
    const ox = deck.cos * side, oz = -deck.sin * side, x = deck.x + ox * deck.long, z = deck.z + oz * deck.long, end = ends.push(null) - 1;
    if (had && !had.near(x, z)) { const same = had.ends[end] ?? null; ends[end] = same; if (same) ways.push(same); continue; }
    yield;
    /** On this bank, and not on the far one. */
    const here = (a: number, b: number) => (a - deck.x) * ox + (b - deck.z) * oz > 1.5 && dry(a, b);
    let off = 99;
    for (let b = -MEANT; b <= MEANT; b += 0.5) for (let a = -MEANT; a <= MEANT; a += 0.5) { const far = Math.hypot(a, b); if (far < off && here(x + a, z + b) && dirt(x + a, z + b) < 0.35) off = far; }
    if (off > MEANT) continue;
    const reach = off + BEND, on = (k: number): Point => { const angle = k / AROUND * Math.PI * 2; return [x + Math.cos(angle) * reach, z + Math.sin(angle) * reach]; };
    const stood: Scenery[] = [];
    for (let cz = Math.floor((z - reach) / CHUNK); cz <= (z + reach) / CHUNK; cz++) for (let cx = Math.floor((x - reach) / CHUNK); cx <= (x + reach) / CHUNK; cx++) stood.push(...wild.scenery(cx, cz).filter(s => s.radius > 0));
    const lines: Point[][] = [], ahead: boolean[] = [], value = (k: number) => { const [a, b] = on(k); return here(a, b) ? dirt(a, b) : 99; };
    for (let k = 0; k < AROUND; k++) {
      const far = value(k);
      if (far > 0.7 || far > value(k - 1) || far >= value(k + 1)) continue;
      // Which way the path goes on from there: of all ways out, the one along which it stays nearest.
      const [px, pz] = on(k), out = k / AROUND * Math.PI * 2;
      let least = 99, way = out;
      for (let turn = -1.2; turn <= 1.2; turn += 0.1) { const far = dirt(px + Math.cos(out + turn) * 2, pz + Math.sin(out + turn) * 2) + Math.abs(turn) * 0.05; if (far < least) { least = far; way = out + turn; } }
      const long = reach * 1.1, ax = x - ox * UNDER, az = z - oz * UNDER;
      /** The bend, drawn out to one side where something stands in its way. */
      const bent = (bow: number) => Array.from({ length: PIECES + 1 }, (_, i): Point => {
        const t = i / PIECES, u = 1 - t, a = u * u * (1 + 2 * t), b = t * t * (3 - 2 * t), c = u * u * t * long, d = -t * t * u * long, e = 16 * t * t * u * u * bow;
        return [a * ax + b * px + c * ox + d * Math.cos(way) + e * oz, a * az + b * pz + c * oz + d * Math.sin(way) - e * ox];
      });
      const free = (line: readonly Point[]) => stood.every(s => toLine(line, s.x, s.z) > s.radius + 0.9);
      lines.push(bent(BOWS.find(bow => free(bent(bow))) ?? 0));
      // A stretch that comes along the water from behind the bridge's end isn't needed where another leads away from the bank.
      ahead.push((px - x) * ox + (pz - z) * oz > 0);
    }
    if (ahead.includes(true)) for (let i = lines.length - 1; i >= 0; i--) if (!ahead[i]) lines.splice(i, 1);
    if (lines.length) ways.push(ends[end] = { x, z, reach, lines });
  }
  return ways;
}

/** The same land for drawing, with its dirt paths leading onto the bridges. */
export function ontoBridges(old: Wild, ways = bridgeWays(old)): Wild {
  const { decks } = old;
  // What stands on a bridge stops nobody (`Land`), so it isn't there.
  const wild: Wild = decks ? { ...old, scenery: (cx, cz) => old.scenery(cx, cz).filter(s => !(s.radius > 0 && isOnBridge(decks, s.x, s.z, s.radius))) } : old;
  if (!ways.length) return wild;
  const near = new Map<number, Way[]>(), key = (x: number, z: number) => (Math.floor(z / CELL) + 50) * 1000 + Math.floor(x / CELL) + 50;
  for (const way of ways) for (let z = Math.floor((way.z - way.reach) / CELL); z <= (way.z + way.reach) / CELL; z++) for (let x = Math.floor((way.x - way.reach) / CELL); x <= (way.x + way.reach) / CELL; x++) {
    const k = key(x * CELL, z * CELL); near.set(k, [...near.get(k) ?? [], way]);
  }
  const { path, earthen = path } = wild;
  const led = (x: number, z: number, before: number) => {
    let far = before;
    for (const way of near.get(key(x, z)) ?? []) {
      const inside = way.reach - Math.hypot(x - way.x, z - way.z);
      if (inside <= 0) continue;
      far = Math.max(far, Math.min(9, far + inside * 1.6));
      for (const line of way.lines) far = Math.min(far, toLine(line, x, z) + (noise(x * 0.35, z * 0.35, 941) - 0.5) * 0.4 - WIDER * Math.max(0, 1 - Math.hypot(x - way.x, z - way.z) / 2.5));
    }
    return far;
  };
  return {
    ...wild, ...(wild.earthen && { earthen: (x, z) => led(x, z, earthen(x, z)) }),
    path: (x, z) => { const all = path(x, z), dirt = earthen(x, z), now = led(x, z, dirt); return all < dirt ? Math.min(all, now) : now; },
  };
}
