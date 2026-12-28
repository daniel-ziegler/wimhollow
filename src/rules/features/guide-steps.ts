// How far the group is on the first trail, for whoever needs to know. What each step asks for and opens is in guide.ts.
import type { Adventure } from '../adventure';
import type { RecipeId } from '../items';
import { GARDENS } from './puzzle-board';
import { LESSON } from './puzzle-places';

/** In this order. Saved by name, so never rename one. */
export const GUIDE_STEPS = ['puzzle', 'bench', 'seed', 'tuft', 'sword', 'done'] as const;
/**
 * The longer trail of worlds with `intro`: about 15 minutes, up to the Seamantis and the first patch. It goes along one path (rules/intro-land.ts) and never doubles back:
 * solve the easy puzzle, make a camp beside the ruin with the first tools, then up through the forest to two more puzzles, and on to the first fights.
 * A puzzle or a place teaches something, people make and use it, and only then comes the next puzzle. Tobias asked for that.
 */
export const INTRO_STEPS = ['puzzle', 'bench', 'axe', 'wood', 'tablet', 'pick', 'rock', 'garden2', 'planter', 'seed', 'wand', 'build', 'chest', 'garden3', 'sword', 'imps', 'boots', 'mantis', 'sew', 'done'] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number] | (typeof INTRO_STEPS)[number];
/** The steps of this world, in their order. */
export const stepsOf = (intro: boolean): readonly GuideStep[] => (intro ? INTRO_STEPS : GUIDE_STEPS);
/** On the longer trail, what the group learns as a step begins. Its puzzles have taught some of it by then, see INTRO_TEACHES in rules/teaches.ts, but whoever does things in another order gets it here at the latest. */
export const LEARNS: { readonly [S in GuideStep]?: readonly RecipeId[] } = { axe: ['axe_stone'], pick: ['pick_stone'], planter: ['planter'], wand: ['builders_wand'], chest: ['storage_chest'], sword: ['thorn_sword'], boots: ['leather_boots'], mantis: ['yellow_pendant'], done: ['pail', 'garden_plot', 'woodpecker', 'firecracker'] };
export const GUIDE_NOTE = 'guide:step';
/** What the group is learning now. null on land without a first trail. */
export function guideStep(adventure: Adventure): GuideStep | null {
  if (!adventure.gear || !adventure.land.map.places) return null;
  const saved = adventure.recall(GUIDE_NOTE);
  // Cutting a way out through the roses used to come last.
  if (saved === 'briar') return 'done';
  // Wim used to sit in a lantern, which people lit before the workbench here. Elsewhere that came first of all.
  if (saved === 'lantern' && adventure.intro) return 'bench';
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
