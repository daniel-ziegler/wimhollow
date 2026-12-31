// Aiming at where somebody will be, for enemies whose attack takes a moment to land.
import { STEP_MS } from '../../config';
import type { Player } from '../../world';
import type { Imp } from '../imps';

/** How much of each new step counts, because their steps arrive in bunches: for which way they go right now, and for which way they have gone for about the last second.
 * It leads somebody only as far as the two agree. So whoever goes back and forth isn't led to where they never go. */
const NOW = 0.35, LATELY = 0.07;
/** More than any dash, in tiles per second, is somebody who was moved. */
const MOVED = 14;

/** Remembers how fast someone goes around it and away from it. Call it once in each step. */
export function follow({ memory, x, z }: Imp, who: Player | null) {
  if (!who) { memory.saw = -1; return; }
  const dx = who.x - x, dz = who.z - z, gap = Math.hypot(dx, dz) || 1, fresh = memory.saw !== who.id;
  const vx = fresh ? 0 : (who.x - memory.sawX!) / STEP_MS * 1000, vz = fresh ? 0 : (who.z - memory.sawZ!) / STEP_MS * 1000, moved = Math.hypot(vx, vz) > MOVED, side = (vx * dz - vz * dx) / gap, out = (vx * dx + vz * dz) / gap;
  if (fresh) memory.around = memory.away = memory.aroundNow = memory.awayNow = 0;
  if (!moved) {
    memory.around! += (side - memory.around!) * LATELY; memory.aroundNow! += (side - memory.aroundNow!) * NOW;
    memory.away! += (out - memory.away!) * LATELY; memory.awayNow! += (out - memory.awayNow!) * NOW;
  }
  memory.saw = who.id; memory.sawX = who.x; memory.sawZ = who.z;
}
/** The smaller of the two, or nothing if they go different ways. */
const agreed = (a = 0, b = 0) => (a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a), Math.abs(b)));
/** Where they will be after `ms`, seen from it: which way, and how far. Between going straight on and going on around it, because nobody can tell which it will be. */
export function soonAt({ memory, x, z }: Imp, who: Player, ms: number): { dir: number; far: number } {
  const dx = who.x - x, dz = who.z - z, gap = Math.max(0.5, Math.hypot(dx, dz)), side = agreed(memory.around, memory.aroundNow) * ms / 1000, out = Math.max(0.3, gap + agreed(memory.away, memory.awayNow) * ms / 1000);
  const straight = Math.atan2(side, out), round = side / gap;
  return { dir: Math.atan2(dx, dz) + Math.max(-2, Math.min(2, (straight + round) / 2)), far: (Math.hypot(side, out) + out) / 2 };
}
/** The same if they go straight on as they do right now, for something that is there at once. */
export function headsTo({ memory, x, z }: Imp, who: Player, ms: number): { dir: number; far: number } {
  const dx = who.x - x, dz = who.z - z, side = (memory.aroundNow ?? 0) * ms / 1000, out = Math.max(0.3, Math.hypot(dx, dz) + (memory.awayNow ?? 0) * ms / 1000);
  return { dir: Math.atan2(dx, dz) + Math.atan2(side, out), far: Math.hypot(side, out) };
}
