// How far the ghost at a cooking station is with its next dish. The rules put that into the state of the station (rules/features/ghost-cook.ts).
import { isDishId, type DishId } from '../rules/dishes';
import type { Thing } from '../rules/things';

export interface GhostTime { dish: DishId; /** Until it's done, in milliseconds. */ left: number; /** From 0 to 1. */ part: number }
/** Null while no ghost is at work there. */
export function ghostTime(fire: Thing | undefined): GhostTime | null {
  const { ghost, ghostWaits, ghostNext, ghostTakes } = fire?.state ?? {}, takes = Number(ghostTakes);
  if (!isDishId(ghost) || ghostWaits || !(takes > 0)) return null;
  const left = Math.min(takes, Math.max(0, Number(ghostNext) - Date.now()));
  return { dish: ghost, left, part: 1 - left / takes };
}
/** Such as 4:05. */
export const clockOf = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
