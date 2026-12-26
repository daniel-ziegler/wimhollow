// How far the group is on the first trail, for whoever needs to know. What each step asks for and opens is in guide.ts.
import type { Adventure } from '../adventure';
import { GARDENS } from './puzzle-board';

/** In this order. Saved by name, so never rename one. */
export const GUIDE_STEPS = ['lantern', 'puzzle', 'bench', 'seed', 'tuft', 'sword', 'done'] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];
export const GUIDE_NOTE = 'guide:step';
/** What the group is learning now. null on land without a first trail. */
export function guideStep(adventure: Adventure): GuideStep | null {
  if (!adventure.gear || !adventure.land.map.places) return null;
  const saved = adventure.recall(GUIDE_NOTE);
  // Cutting a way out through the roses used to come last.
  if (saved === 'briar') return 'done';
  return GUIDE_STEPS.find(s => s === saved) ?? GUIDE_STEPS[0];
}
/** Whether the first trail still holds people in. */
export const isGuided = (adventure: Adventure) => { const step = guideStep(adventure); return step !== null && step !== 'done'; };
/** How many of the first three fence puzzles are solved. */
export const solvedOf = (adventure: Adventure) => adventure.thingsOf('garden').filter(t => t.state.solved === true && GARDENS.some(g => g.id === t.state.board)).length;
