// Enemies keep some room between each other, on trial in the combat lab (/?test=busy-fight) and off in the game: in a clump nobody sees which one is about to attack, or who stands in it.
// Up close their bodies push each other apart at once, as ever (`giveWay` in imps.ts). Around that comes a softer rim, which only moves them slowly. So whatever drags them together still does, and then they drift apart again.
import type { ImpState } from './imps';

/** much: 0 is the game as it is, 1 what is proposed. wide: how much further apart they want to be than their bodies need, as a part of that. speed: how fast they drift apart at most, in tiles a second. free: this much of the rim is given to them, so that nobody trembles at its edge. */
export const ELBOW = { much: 0, wide: 0.75, speed: 2.2, free: 0.12 };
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
