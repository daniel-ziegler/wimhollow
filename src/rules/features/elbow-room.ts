// Enemies keep some room between each other (`&apart=0` for none): in a clump nobody sees which one is about to attack, or who stands in it.
// Up close their bodies push each other apart at once, as ever (`giveWay` in imps.ts). Around that comes a softer rim, which only moves them slowly. So whatever drags them together still does, and then they drift apart again.
import type { ImpState } from './imps';
import type { ImpKind } from './kinds';

/** much: 1 is the game, 0 none. wide: how much further apart they want to be than their bodies need, as a part of that. speed: how fast they drift apart at most, in tiles a second. free: this much of the rim is given to them, so that nobody trembles at its edge. */
export const ELBOW = { much: 1, wide: 0.75, speed: 2.2, free: 0.12 };
/** So near two bodies have to be before `drift` moves either. */
export const roomFor = (bodies: number) => bodies * (1 + ELBOW.wide * ELBOW.much);
export const setElbow = (much: number) => { ELBOW.much = Math.max(0, much); };

/** In these it stands where people have seen that it will strike, or is thrown, or can do nothing, so it isn't moved. It still moves others. */
const STANDS: ReadonlySet<ImpState> = new Set(['wind', 'hurt', 'stunned', 'dead', 'crouch', 'swell']);

interface Body { x: number; z: number; id: number; state: ImpState }
/** How far one drifts in this step because of the others. at: whom it is after. It never drifts away from them, only to the side, so the ones behind go around and aren't kept out. Large ones hardly make room for small ones. */
export function drift(imp: Body, radius: number, others: Iterable<Body>, radiusOf: (other: Body) => number, at: { x: number; z: number } | null, seconds: number): { x: number; z: number } | null {
  if (!ELBOW.much || STANDS.has(imp.state)) return null;
  let x = 0, z = 0;
  for (const other of others) {
    if (other === imp || other.state === 'dead') continue;
    const r = radiusOf(other), bodies = radius + r, rim = bodies * ELBOW.wide * ELBOW.much, dx = imp.x - other.x, dz = imp.z - other.z, gap = Math.hypot(dx, dz);
    if (gap >= bodies + rim * (1 - ELBOW.free)) continue;
    const much = Math.min(1, (bodies + rim * (1 - ELBOW.free) - gap) / rim) * 2 * r * r / (r * r + radius * radius);
    // Two in the very same place go apart by their numbers.
    const [ex, ez] = gap > 1e-3 ? [dx / gap, dz / gap] : [Math.sin(imp.id * 2.4), Math.cos(imp.id * 2.4)];
    x += ex * much; z += ez * much;
  }
  if (at) {
    const dx = at.x - imp.x, dz = at.z - imp.z, far = Math.hypot(dx, dz);
    if (far > 1e-3) {
      const ux = dx / far, uz = dz / far, back = x * ux + z * uz;
      // Straight behind another there is no side to go to, so it takes its own.
      if (back < 0) { x -= ux * back; z -= uz * back; if (Math.hypot(x, z) < -0.3 * back) { const side = (imp.id % 2 ? 0.6 : -0.6) * back; x += uz * side; z -= ux * side; } }
    }
  }
  const all = Math.hypot(x, z); if (all < 1e-3) return null;
  const step = Math.min(1, all) * ELBOW.speed * seconds / all;
  return { x: x * step, z: z * step };
}

/** Whoever rushes, leaps or snaps at somebody may end inside them, and was then drawn through them for as long as it rested. So it steps clear of people right after, by this much more than where the two bodies touch, as a part of its `radius`.
 * Only then: when people walk up to one, it stays where it is. */
const CLEAR: Partial<Record<ImpKind, number>> = { prismhorn: 1.05, barkguard: 0.95, fleecer: 1.1, thistlurk: 1.1, huffball: 0.8, imp: 0.55, cub: 0.6, whirl: 0.5 };
/** The states in which it goes at somebody, and how fast it steps clear after that, in tiles per second. wind: it still does so this long after it drew back again, in milliseconds. waits: it keeps clear for at least so long after it stopped. */
const GOES: ReadonlySet<ImpState> = new Set(['pounce', 'slash', 'spring', 'snap']);
export const STEPS_CLEAR = { on: true, speed: 4.5, wind: 200, waits: 700 };
interface Goer extends Body { kind: ImpKind; since: number; memory: Record<string, number> }
/** Call it in every step: whoever goes at somebody has to step clear of them afterwards. */
export function goesAt(imp: Goer) { if (GOES.has(imp.state) && CLEAR[imp.kind]) imp.memory.clears = 1; }
/** How much room it makes for people beyond their two bodies right now. */
export const clearance = (imp: Goer, radius: number, now: number): number =>
  (STEPS_CLEAR.on && imp.memory.clears && !GOES.has(imp.state) && !(STANDS.has(imp.state) && now - imp.since > STEPS_CLEAR.wind) ? (CLEAR[imp.kind] ?? 0) * radius : 0);
