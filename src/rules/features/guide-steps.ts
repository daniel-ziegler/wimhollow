// How far the group is on the first trail, for whoever needs to know. What each step asks for and opens is in guide.ts.
import type { Adventure } from '../adventure';
import { GARDENS } from './puzzle-board';
import { LESSON } from './puzzle-places';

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
/** Whether the one fence puzzle of the first trail is solved. Also in a world where people had solved one of the next three, which were part of the trail once, or where something stands in its place. */
export function isLessonDone(adventure: Adventure): boolean {
  const gardens = adventure.thingsOf('garden');
  return !gardens.some(t => t.state.board === LESSON) || gardens.some(t => t.state.solved === true && (t.state.board === LESSON || GARDENS.some(g => g.id === t.state.board)));
}
