// How far the group is on the first trail, for whoever needs to know. What each step asks for and opens is in guide.ts.
import type { Adventure } from '../adventure';
import type { RecipeId } from '../items';
import { GARDENS } from './puzzle-board';
import { LESSON } from './puzzle-places';

/** In this order. Saved by name, so never rename one. */
export const GUIDE_STEPS = ['lantern', 'puzzle', 'bench', 'seed', 'tuft', 'sword', 'done'] as const;
/**
 * The longer trail of worlds with `intro`: about 15 minutes, up to the Seamantis and the first patch. It goes along one line and never doubles back:
 * wake Wim (the puzzle beside the start, then the ruin), make a camp in the glade and learn everything peaceful there, then get ready and fight, on along the stone path.
 */
export const INTRO_STEPS = ['puzzle', 'lantern', 'bench', 'axe', 'wood', 'planter', 'seed', 'garden1', 'wand', 'chest', 'pick', 'rock', 'garden2', 'sword', 'imps', 'boots', 'mantis', 'sew', 'done'] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number] | (typeof INTRO_STEPS)[number];
/** The steps of this world, in their order. */
export const stepsOf = (intro: boolean): readonly GuideStep[] => (intro ? INTRO_STEPS : GUIDE_STEPS);
/** On the longer trail, what the group learns as a step begins. The puzzles on it teach the rest, see INTRO_TEACHES in rules/teaches.ts. */
export const LEARNS: { readonly [S in GuideStep]?: readonly RecipeId[] } = { axe: ['axe_stone'], planter: ['planter'], chest: ['storage_chest'], pick: ['pick_stone'], boots: ['leather_boots'], done: ['pail', 'garden_plot'] };
export const GUIDE_NOTE = 'guide:step';
/** What the group is learning now. null on land without a first trail. */
export function guideStep(adventure: Adventure): GuideStep | null {
  if (!adventure.gear || !adventure.land.map.places) return null;
  const saved = adventure.recall(GUIDE_NOTE);
  // Cutting a way out through the roses used to come last.
  if (saved === 'briar') return 'done';
  const steps = stepsOf(adventure.intro);
  return steps.find(s => s === saved) ?? steps[0]!;
}
/** Whether the first trail still holds people in. */
export const isGuided = (adventure: Adventure) => { const step = guideStep(adventure); return step !== null && step !== 'done'; };
/** Whether the longer trail is still going on, which keeps for later what would only distract from it. */
export const isIntro = (adventure: Adventure) => adventure.intro && isGuided(adventure);
/** Whether the group is at this step or past it. */
export const hasReached = (adventure: Adventure, step: GuideStep) => { const steps = stepsOf(adventure.intro), now = guideStep(adventure); return now !== null && steps.indexOf(now) >= steps.indexOf(step); };
/** Whether the one fence puzzle of the first trail is solved. Also in a world where people had solved one of the next three, which were part of the trail once, or where something stands in its place. */
export function isLessonDone(adventure: Adventure): boolean {
  const gardens = adventure.thingsOf('garden');
  return !gardens.some(t => t.state.board === LESSON) || gardens.some(t => t.state.solved === true && (t.state.board === LESSON || GARDENS.some(g => g.id === t.state.board)));
}
