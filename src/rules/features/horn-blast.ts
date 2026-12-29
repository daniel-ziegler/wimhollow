// The way an Oompaw's blast takes: straight out of its horn, and off the first wall once, or twice with the new version. The server hits people along it and the
// browser shows it on the ground while the Oompaw breathes in, both with this.
import { CRAGS } from './crag-stones';
import type { Land } from '../land';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const BLAST = {
  /** So fast that nobody outruns it: people get out of its way while the Oompaw breathes in. */
  speed: 34,
  /** How far it goes, and how far on from a wall. */
  reach: 10.5, after: 6.5,
  /** How far to each side the middle of whoever is hit can be, and how much of that the ground shows. */
  hits: 0.72, wide: 0.55,
  damage: 90, bounced: 40, push: 2.2,
} as const;
/** How thin the blast is for walls, how it feels which way one faces, and how far it wants to get from there. */
const THIN = 0.12, STEP = 0.08, FEELS = 0.7, FREE = 2.5, SIDES = 32, TAU = Math.PI * 2;

export interface Spot { x: number; z: number }
/** Something round that it comes off: a stone, or a Grumpeak that is out of the ground, which is wider. */
export interface Mirror extends Spot { readonly radius?: number }
const wide = (o: Mirror) => (o.radius ?? CRAGS.stone.radius) + THIN;
/** Where it begins, each place where it turns, and where it ends. */
export type Way = readonly Spot[];

/** `stones` are the Moletain's that are up, and whichever of them is out of the ground. further: how far it goes, next to the usual. bounces: how often it comes off something. longer: how much further it goes in all for each time it does (0.2: by a fifth), and never less far on from a wall than `after`. */
export function blastWay(land: Land, stones: readonly Mirror[], from: Spot, dir: number, further = 1, bounces = 1, longer = 0): Way {
  const reach = BLAST.reach * further;
  const stoneAt = (x: number, z: number) => stones.find(s => Math.hypot(s.x - x, s.z - z) < wide(s)), shut = (x: number, z: number) => stoneAt(x, z) !== undefined || land.stopsShot(x, z, THIN);
  /** How far it gets from a place before something is in its way. */
  const run = (at: Spot, dx: number, dz: number, most: number) => { let d = 0; while (d < most && !shut(at.x + dx * (d + STEP), at.z + dz * (d + STEP))) d += STEP;
    // Exactly to the edge, because a round stone sends it far off for a small difference, and a second one even more.
    if (d < most) for (let half = STEP / 2; half > 0.0001; half /= 2) if (!shut(at.x + dx * (d + half), at.z + dz * (d + half))) d += half;
    return Math.min(d, most); };
  let dx = Math.sin(dir), dz = Math.cos(dir), far = run(from, dx, dz, reach), most = reach, gone = far;
  const way: Spot[] = [{ ...from }, { x: from.x + dx * far, z: from.z + dz * far }];
  for (let left = bounces; left > 0 && far < most; left--) {
    const wall = way.at(-1)!, after = onFrom(gone, bounces - left + 1, further, longer);
    // Which way the wall faces: away from the stone or built wall, or else from everything around here that is shut.
    const next = { x: wall.x + dx * STEP, z: wall.z + dz * STEP }, round = stoneAt(next.x, next.z), stone = round ?? land.wallAt(next.x, next.z, THIN);
    let nx = 0, nz = 0;
    if (stone) { nx = wall.x - stone.x; nz = wall.z - stone.z; } else for (let i = 0; i < SIDES; i++) { const a = i / SIDES * TAU; if (shut(wall.x + Math.sin(a) * FEELS, wall.z + Math.cos(a) * FEELS)) { nx -= Math.sin(a); nz -= Math.cos(a); } }
    const long = Math.hypot(nx, nz), into = long > 1e-6 ? (dx * nx + dz * nz) / long : 0;
    // In a corner it goes back the way it came.
    let on = { dx: -dx, dz: -dz, far: 0 };
    if (into < -0.05) {
      nx /= long; nz /= long;
      // Cliffs are jagged. Where the next bump would stop it at once, it leaves more steeply. Off a stone it may go right on to the next one.
      for (const steeper of [0, 0.35, 0.8, 1.6]) {
        const x = dx - (2 * into - steeper) * nx, z = dz - (2 * into - steeper) * nz, l = Math.hypot(x, z), free = run(wall, x / l, z / l, after);
        if (free > on.far) on = { dx: x / l, dz: z / l, far: free };
        if (free >= FREE || (round && left > 1 && free > 0.3)) break;
      }
    }
    if (!on.far) on.far = run(wall, on.dx, on.dz, after);
    // Too short to be seen, so it ends here.
    if (on.far < 0.3 && way.length > 2) break;
    ({ dx, dz, far } = on); most = after; gone += far;
    way.push({ x: wall.x + dx * far, z: wall.z + dz * far });
  }
  return way;
}
/** How far it can go on from the wall that it comes off as its `nth`, after it went `gone` in all. */
const onFrom = (gone: number, nth: number, further: number, longer: number) => Math.max(BLAST.after * further, longer ? BLAST.reach * further * (1 + longer * nth) - gone : 0);
/** What a shot off something round has to be like: how far it goes before and after, how far off the straight way it comes from, in radians, and how near it has to pass. */
const TRICK = { before: 1.9, after: 0.5, turn: 0.5, near: 0.4 };
/** Where something has to touch the edge of `mirror` to get from one place to another: both ways lean equally far from straight out there. Null when it can't. */
function touch(mirror: Mirror, from: Spot, on: Spot): Spot | null {
  const r = wide(mirror), to = (p: Spot) => Math.atan2(p.x - mirror.x, p.z - mirror.z), a = to(from), apart = turned(to(on) - a);
  let lo = 0, hi = 1;
  const at = (q: number) => { const n = a + apart * q; return { n, x: mirror.x + Math.sin(n) * r, z: mirror.z + Math.cos(n) * r }; }, leans = (p: ReturnType<typeof at>, s: Spot) => Math.abs(turned(Math.atan2(s.x - p.x, s.z - p.z) - p.n));
  for (let i = 0; i < 18; i++) { const q = (lo + hi) / 2, p = at(q); if (leans(p, from) < leans(p, on)) lo = q; else hi = q; }
  const p = at((lo + hi) / 2);
  return leans(p, from) > 1.45 ? null : p;
}
/** A shot off one or two mirrors: how to face, where it goes, and how far the last of them is from whoever it is for. */
export interface Shot { readonly dir: number; readonly way: Way; readonly last: number }
/** How whoever stands at `from` has to face so that the blast comes off all of `chain`, one after the other, and then hits `who` from another side. Null when it doesn't work. */
export function offMirrors(land: Land, mirrors: readonly Mirror[], chain: readonly Mirror[], from: Spot, long: number, who: Spot, further = 1, bounces = 1, longer = 0): Shot | null {
  const [one, two] = chain, gap = one ? Math.hypot(one.x - from.x, one.z - from.z) - wide(one) : 0;
  if (!one || gap < TRICK.before || gap > BLAST.reach * further + long) return null;
  if (two) {
    // Roughly, because it leaves from the edges of both. The way itself says it exactly below.
    const between = Math.hypot(two.x - one.x, two.z - one.z);
    if (between > onFrom(gap, 1, further, longer) + 2 || Math.hypot(who.x - two.x, who.z - two.z) > onFrom(gap + between - 2, 2, further, longer) + 2) return null;
  }
  let p = touch(one, from, two ?? who), q: Spot | null = null;
  // With two of them, each place depends on the other. A few rounds are enough.
  if (two) for (let i = 0; i < 6 && p; i++) { q = touch(two, p, who); if (!q) return null; p = touch(one, from, q); }
  if (!p) return null;
  // Most of them have another stone in the way, which is quick to see.
  const line = q ? [from, p, q, who] : [from, p, who];
  if (line.some((b, i) => i > 0 && mirrors.some(m => besideLine(m, line[i - 1]!, b) < wide(m) - 0.02))) return null;
  const dir = Math.atan2(p.x - from.x, p.z - from.z), way = blastWay(land, mirrors, { x: from.x + Math.sin(dir) * long, z: from.z + Math.cos(dir) * long }, dir, further, bounces, longer), n = chain.length, edge = way[n], end = way[n + 1], horn = way[0]!;
  if (!edge || !end || Math.hypot(way[1]!.x - p.x, way[1]!.z - p.z) > 0.2 || (q && Math.hypot(edge.x - q.x, edge.z - q.z) > 0.25)) return null;
  if (besideLine(who, edge, end) > TRICK.near || Math.hypot(who.x - edge.x, who.z - edge.z) < TRICK.after) return null;
  for (let i = 0; i < n; i++) if (besideLine(who, way[i]!, way[i + 1]!) < BLAST.hits * 1.2) return null;
  // Not one that comes back into its own horn.
  for (let i = 1; i + 1 < way.length; i++) if (besideLine(horn, way[i]!, way[i + 1]!) < 0.8) return null;
  const turn = Math.abs(turned(Math.atan2(end.x - edge.x, end.z - edge.z) - Math.atan2(who.x - from.x, who.z - from.z)));
  return turn < TRICK.turn ? null : { dir, way, last: Math.hypot(who.x - edge.x, who.z - edge.z) };
}
const turned = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const longOf = (way: Way) => way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i]!.x, p.z - way[i]!.z), 0);
/** How far a place is from the line between two others. */
export function besideLine(at: Spot, a: Spot, b: Spot) {
  const x = b.x - a.x, z = b.z - a.z, long = x * x + z * z, t = long ? Math.max(0, Math.min(1, ((at.x - a.x) * x + (at.z - a.z) * z) / long)) : 0;
  return Math.hypot(at.x - a.x - x * t, at.z - a.z - z * t);
}
