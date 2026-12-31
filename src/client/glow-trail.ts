// The glow cap hunt (rules/features/glow-trail.ts) as this browser knows it, and the goal that says what to do.
import { TRAIL, type TrailNews } from '../rules/features/glow-trail';
import type { Game } from './game';
import type { Goal } from './goals';

/** heard: when that news came, by the browser's clock. picked: the last hunt ended with its glow caps. */
export const trailNow: { light: TrailNews['light']; heard: number; picked: boolean } = { light: null, heard: 0, picked: false };
/** Where the light is right now: it sets off and stops softly. */
export function trailAt(now: number): { x: number; z: number } | null {
  const { light, heard } = trailNow;
  if (!light) return null;
  const t = light.ms ? Math.min(1, (now - heard) / light.ms) : 1, k = t * t * (3 - 2 * t), [x, z] = light.from;
  return { x: x + (light.x - x) * k, z: z + (light.z - z) * k };
}
const caps = (count: number) => (count === 1 ? 'the glow cap' : `the ${count} glow caps`);
export function trailGoal(game: Game): Goal[] {
  const { light } = trailNow;
  if (!light || Math.hypot(light.x - game.position.x, light.z - game.position.z) > TRAIL.lost) return [];
  const here = TRAIL.rings[light.size - 1] ?? 1, next = TRAIL.rings[light.size];
  const text = light.is === 'guarded' ? 'Beat the guards of the glow caps' : light.is === 'ring' ? `Pick ${caps(here)}${next ? `, or follow the floating one to ${next}` : ''}` : 'Follow the floating glow cap';
  return [{ text, done: false, id: 'glow-trail', quest: true, chosen: true, reached: () => trailNow.picked, places: () => [{ x: light.x, z: light.z, wide: 1.6, deep: 1.2, tall: 1.6, count: 8 }] }];
}
