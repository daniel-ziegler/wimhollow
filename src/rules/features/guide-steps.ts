// How far the group is on the first trail, for whoever needs to know. What each step asks for and opens is in guide.ts.
// On the longer trail everyone goes by themselves, because Becca wants each person to learn all of it: `ownStep` is how far someone is, and the group is as far as whoever is furthest.
import type { Adventure } from '../adventure';
import type { RecipeId } from '../items';
import { FIRST_ARMS } from '../teaches';
import type { Player } from '../world';
import { did, hasMade } from './did';
import { GARDENS } from './puzzle-board';
import { LESSON } from './puzzle-places';

/** In this order. Saved by name, so never rename one. */
export const GUIDE_STEPS = ['puzzle', 'bench', 'seed', 'tuft', 'sword', 'done'] as const;
/**
 * The longer trail of worlds with `intro`: about 15 minutes, up to the Seamantis and the first patch. It goes along one path (rules/intro-land.ts) and never doubles back:
 * solve the easy puzzle, make a camp beside the ruin with the first tools, then up through the forest to two more puzzles, and on to the first fights.
 * A puzzle or a place teaches something, people make and use it, and only then comes the next puzzle. Tobias asked for that.
 */
export const INTRO_STEPS = ['puzzle', 'bench', 'axe', 'wood', 'pick', 'rock', 'garden2', 'planter', 'seed', 'garden3', 'sword', 'imps', 'boots', 'mantis', 'sew', 'done'] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number] | (typeof INTRO_STEPS)[number];
/** The steps of this world, in their order. */
export const stepsOf = (intro: boolean): readonly GuideStep[] => (intro ? INTRO_STEPS : GUIDE_STEPS);
/** On the longer trail, what the group learns as a step begins. Its puzzles have taught some of it by then, see INTRO_TEACHES in rules/teaches.ts, but whoever does things in another order gets it here at the latest. */
export const LEARNS: { readonly [S in GuideStep]?: readonly RecipeId[] } = { axe: ['axe_stone'], pick: ['pick_stone'], planter: ['planter'], sword: FIRST_ARMS, boots: ['leather_boots'], done: ['ladybird', 'cloth_heart', 'builders_wand'] };
/** Steps that are gone, and where people in a world saved at one go on. Reading the ruin's tablet is up to everyone, and building comes after the Seamantis (`homeStep` in first-room.ts), because a start with both had too much in it. */
const GONE: { readonly [saved: string]: (typeof INTRO_STEPS)[number] } = { tablet: 'pick', wand: 'garden3', build: 'garden3', chest: 'garden3' };
export const GUIDE_NOTE = 'guide:step';
/** What the group is learning now, on the longer trail whoever is furthest. null on land without a first trail. */
export function guideStep(adventure: Adventure): GuideStep | null {
  if (!adventure.gear || !adventure.land.map.places) return null;
  return readStep(adventure, adventure.recall(GUIDE_NOTE));
}
function readStep(adventure: Adventure, saved: unknown): GuideStep {
  // Cutting a way out through the roses used to come last.
  if (saved === 'briar') return 'done';
  // Wim used to sit in a lantern, which people lit before the workbench here. Elsewhere that came first of all.
  if (saved === 'lantern' && adventure.intro) return 'bench';
  if (adventure.intro && typeof saved === 'string' && Object.hasOwn(GONE, saved)) return GONE[saved]!;
  const steps = stepsOf(adventure.intro);
  return steps.find(s => s === saved) ?? steps[0]!;
}
/** How far one person is, saved by their key. Never rename it. */
export const ownStepNote = (key: string) => `guide:step:${key}`;
/** What this person is learning now. On the shorter trail that is the same for everyone. */
export const ownStep = (adventure: Adventure, player: Player): GuideStep | null => stepOfKey(adventure, adventure.key(player));
function stepOfKey(adventure: Adventure, key: string): GuideStep | null {
  const group = guideStep(adventure);
  return group === null || !adventure.intro ? group : readStep(adventure, adventure.recall(ownStepNote(key)));
}
export const hasOwnReached = (adventure: Adventure, player: Player, step: GuideStep) => { const steps = stepsOf(adventure.intro), now = ownStep(adventure, player); return now !== null && steps.indexOf(now) >= steps.indexOf(step); };
/** Whether someone still goes along the longer trail by themselves, up to the Seamantis. Until she is beaten, their recipes and fence puzzles are their own, and nothing that others solve or learn reaches them. */
export const isOnOwn = (adventure: Adventure, player: Player) => isKeyOnOwn(adventure, adventure.key(player));
/** The same for someone who may not be here now. */
export function isKeyOnOwn(adventure: Adventure, key: string): boolean {
  if (!adventure.intro) return false;
  const now = stepOfKey(adventure, key);
  return now !== null && INTRO_STEPS.indexOf(now as (typeof INTRO_STEPS)[number]) < INTRO_STEPS.indexOf('sew');
}

/** Tufts for the boots, which the first imps drop. */
export const TUFTS = 2;
/** Whether someone on the longer trail still has to beat imps for their boots. The first imps come back for as long as anyone does (dens.ts), so that nobody can use them up for a friend. */
export const needsImps = (adventure: Adventure, player: Player) => { return isOnOwn(adventure, player) && hasOwnReached(adventure, player, 'imps') && !hasMade(adventure, player, 'leather_boots') && ((adventure.bag(player).thistle_tuft ?? 0) < TUFTS || (ownStep(adventure, player) === 'imps' && !did(adventure, player, 'fought'))); };

/** Whether a friend's tufts are enough and all that is left is to beat an imp themselves. */
export const hasOnlyTufts = (adventure: Adventure, player: Player) => ownStep(adventure, player) === 'imps' && (adventure.bag(player).thistle_tuft ?? 0) >= TUFTS && !did(adventure, player, 'fought');

/** Within so many tiles of the Seamantis people count as there. */
const TOGETHER = 14;
/** Whom someone who is ready for the Seamantis waits for. behind: others aren't as far yet. apart: all are, and not all are with her. `ready` of `all` are. who: the one who is furthest behind, and what they have to do next. */
export interface Waits { why: 'behind' | 'apart'; ready: number; all: number; who?: { name: string; step: GuideStep } }
/** null: nobody. Only people who are here now count, so nobody who left can hold up the others, and neither do those who have beaten her. */
export function waitsFor(adventure: Adventure, player: Player): Waits | null {
  const home = adventure.land.map.mantis;
  if (!home || !isOnOwn(adventure, player) || !hasOwnReached(adventure, player, 'mantis')) return null;
  const all = [...adventure.players.values()].filter(p => isOnOwn(adventure, p)), ready = all.filter(p => hasOwnReached(adventure, p, 'mantis')), here = ready.filter(p => Math.hypot(p.x - home.x, p.z - home.z) < TOGETHER);
  if (ready.length < all.length) {
    const steps = stepsOf(adventure.intro), at = (p: Player) => steps.indexOf(ownStep(adventure, p)!), last = all.reduce((a, b) => (at(b) < at(a) ? b : a));
    return { why: 'behind', ready: ready.length, all: all.length, who: { name: last.name, step: steps[at(last)]! } };
  }
  return here.length < all.length && all.length > 1 ? { why: 'apart', ready: here.length, all: all.length } : null;
}

/** Whether the first trail still holds people in. */
export const isGuided = (adventure: Adventure) => { const step = guideStep(adventure); return step !== null && step !== 'done'; };
/** Whether the longer trail is still going on, which keeps for later what would only distract from it. */
export const isIntro = (adventure: Adventure) => adventure.intro && isGuided(adventure);
/** Whether the group is at this step or past it. */
export const hasReached = (adventure: Adventure, step: GuideStep) => { const steps = stepsOf(adventure.intro), now = guideStep(adventure); return now !== null && steps.indexOf(now) >= steps.indexOf(step); };
/** Whether the Seamantis was ever beaten here. The trail alone doesn't tell: a world from the shorter one counts as past it, though nobody may have met her. The note is the one of `backAt` in bosses/boss.ts, which stays, as 0, once she is back. */
export const wasMantisBeaten = (adventure: Adventure) => adventure.recall('seamantis:back') !== undefined;
/** Whether the one fence puzzle of the first trail is solved. Also in a world where people had solved one of the next three, which were part of the trail once, or where something stands in its place. */
export function isLessonDone(adventure: Adventure): boolean {
  const gardens = adventure.thingsOf('garden');
  return !gardens.some(t => t.state.board === LESSON) || gardens.some(t => t.state.solved === true && (t.state.board === LESSON || GARDENS.some(g => g.id === t.state.board)));
}
