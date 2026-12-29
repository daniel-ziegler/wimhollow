// The way an Oompaw's blast takes: straight out of its horn, and off the first wall once. The server hits people along it and the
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
/** Where it begins, where it turns if it does, and where it ends. */
export type Way = readonly Spot[];

/** `stones` are the Moletain's that are up, and whichever of them is out of the ground. further: how far it goes, next to the usual. */
export function blastWay(land: Land, stones: readonly Mirror[], from: Spot, dir: number, further = 1): Way {
  const reach = BLAST.reach * further, after = BLAST.after * further;
  const stoneAt = (x: number, z: number) => stones.find(s => Math.hypot(s.x - x, s.z - z) < wide(s)), shut = (x: number, z: number) => stoneAt(x, z) !== undefined || land.stopsShot(x, z, THIN);
  /** How far it gets from a place before something is in its way. */
  const run = (at: Spot, dx: number, dz: number, most: number) => { let d = 0; while (d < most && !shut(at.x + dx * (d + STEP), at.z + dz * (d + STEP))) d += STEP;
    // Exactly to the edge, because a round stone sends it far off for a small difference.
    if (d < most) for (let half = STEP / 2; half > 0.002; half /= 2) if (!shut(at.x + dx * (d + half), at.z + dz * (d + half))) d += half;
    return Math.min(d, most); };
  const dx = Math.sin(dir), dz = Math.cos(dir), first = run(from, dx, dz, reach), wall = { x: from.x + dx * first, z: from.z + dz * first };
  if (first >= reach) return [{ ...from }, wall];
  // Which way the wall faces: away from the stone or built wall, or else from everything around here that is shut.
  const next = { x: wall.x + dx * STEP, z: wall.z + dz * STEP }, stone = stoneAt(next.x, next.z) ?? land.wallAt(next.x, next.z, THIN);
  let nx = 0, nz = 0;
  if (stone) { nx = wall.x - stone.x; nz = wall.z - stone.z; } else for (let i = 0; i < SIDES; i++) { const a = i / SIDES * TAU; if (shut(wall.x + Math.sin(a) * FEELS, wall.z + Math.cos(a) * FEELS)) { nx -= Math.sin(a); nz -= Math.cos(a); } }
  const long = Math.hypot(nx, nz), into = long > 1e-6 ? (dx * nx + dz * nz) / long : 0;
  // In a corner it goes back the way it came.
  let on = { dx: -dx, dz: -dz, far: 0 };
  if (into < -0.05) {
    nx /= long; nz /= long;
    // Cliffs are jagged. Where the next bump would stop it at once, it leaves more steeply.
    for (const steeper of [0, 0.35, 0.8, 1.6]) {
      const x = dx - (2 * into - steeper) * nx, z = dz - (2 * into - steeper) * nz, l = Math.hypot(x, z), far = run(wall, x / l, z / l, after);
      if (far > on.far) on = { dx: x / l, dz: z / l, far };
      if (far >= FREE) break;
    }
  }
  if (!on.far) on.far = run(wall, on.dx, on.dz, after);
  return [{ ...from }, wall, { x: wall.x + on.dx * on.far, z: wall.z + on.dz * on.far }];
}
/** What a shot off something round has to be like: how far it goes before and after, how far off the straight way it comes from, in radians, and how near it has to pass. */
const TRICK = { before: 1.9, after: 0.5, turn: 0.5, near: 0.4 };
/** How whoever stands at `from` has to face so that the blast comes off `mirror` and hits `who` from another side. Null when it doesn't work. */
export function offMirror(land: Land, mirrors: readonly Mirror[], mirror: Mirror, from: Spot, long: number, who: Spot, further = 1): { dir: number; way: Way; turn: number } | null {
  const r = wide(mirror), gap = Math.hypot(mirror.x - from.x, mirror.z - from.z);
  if (gap - r < TRICK.before || gap - r > BLAST.reach * further + long) return null;
  const to = (p: Spot) => Math.atan2(p.x - mirror.x, p.z - mirror.z), a = to(from), apart = turned(to(who) - a);
  // The place on its edge where both ways lean equally far from straight out.
  let lo = 0, hi = 1;
  const at = (q: number) => { const n = a + apart * q; return { n, x: mirror.x + Math.sin(n) * r, z: mirror.z + Math.cos(n) * r }; };
  for (let i = 0; i < 18; i++) { const q = (lo + hi) / 2, p = at(q), leans = (s: Spot) => Math.abs(turned(Math.atan2(s.x - p.x, s.z - p.z) - p.n)); if (leans(from) < leans(who)) lo = q; else hi = q; }
  const p = at((lo + hi) / 2), dir = Math.atan2(p.x - from.x, p.z - from.z), way = blastWay(land, mirrors, { x: from.x + Math.sin(dir) * long, z: from.z + Math.cos(dir) * long }, dir, further), [horn, edge, end] = way;
  if (!horn || !edge || !end || Math.hypot(edge.x - p.x, edge.z - p.z) > 0.25 || besideLine(who, edge, end) > TRICK.near || besideLine(who, horn, edge) < BLAST.hits || Math.hypot(who.x - edge.x, who.z - edge.z) < TRICK.after) return null;
  const turn = Math.abs(turned(Math.atan2(end.x - edge.x, end.z - edge.z) - Math.atan2(who.x - from.x, who.z - from.z)));
  // Not one that comes back into its own horn.
  return turn < TRICK.turn || besideLine(horn, edge, end) < 0.8 ? null : { dir, way, turn };
}
const turned = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const longOf = (way: Way) => way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - way[i]!.x, p.z - way[i]!.z), 0);
/** How far a place is from the line between two others. */
export function besideLine(at: Spot, a: Spot, b: Spot) {
  const x = b.x - a.x, z = b.z - a.z, long = x * x + z * z, t = long ? Math.max(0, Math.min(1, ((at.x - a.x) * x + (at.z - a.z) * z) / long)) : 0;
  return Math.hypot(at.x - a.x - x * t, at.z - a.z - z * t);
}
