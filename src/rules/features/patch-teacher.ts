// Patches with one clear way each (rules/patch-ways.ts), on trial where `WAYS` is on: levels bring the basic ones, and the spirit in the Glowing Deeps teaches the others, one kind at a time. What the first puzzles bring is in teaching.ts.
// A lesson is a practice that runs in the person's own browser on a patchwork of its own, so their real one is never touched, and nothing is lost if they leave or an enemy comes. Only its end reaches the rules. The next lesson waits until they have won a fight with the kind before it.
// She is the Mender (mender.ts), who knows by herself whom she has met. On test pages without her the thing `patch_board` stands in for her.
import type { Adventure, Note } from '../adventure';
import type { ItemId, Items, RecipeId } from '../items';
import { isRecipeId, RECIPES } from '../items';
import { far } from '../numbers';
import { CHAIN_GIFT, isLesson, LESSONS, LEVEL_GIFTS, LEVEL_PATCHES, TAUGHT, taughtTo, teacherOf, WAYS, type Lesson } from '../patch-ways';
import { teachesTrick } from '../patch-tricks';
import { elementOf, needsPendant } from '../patchwork';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isOnOwn } from './guide-steps';
import type { ImpKind } from './kinds';
import { hasMet as hasMetMender } from './mender';
import { levelOf, madeFirst } from './levels';
import { hadPendant } from './patch-steps';
import { boardOf } from './patchwork';

/** To one person: whether they have talked to her, how many kinds she has taught them, and whether they have won a fight with the last of them. */
export interface TeacherNews { met: boolean; kinds: number; used: boolean }

/** From how far away she sews, in tiles, with some room for a message that comes late. */
const NEAR = 6;
const LOOKS = 1000;
/** Saved by each person's key. Never rename it. */
const metNote = (key: string) => `patch-teacher:${key}`;
const STRANGER: TeacherNews = { met: false, kinds: 0, used: false };
export function standsWith(adventure: Adventure, player: Player): TeacherNews {
  const saved = adventure.recall(metNote(adventure.key(player)));
  const news = saved && typeof saved === 'object' && !Array.isArray(saved) ? { ...STRANGER, ...(saved as Partial<TeacherNews>) } : STRANGER;
  return news.met || !hasMetMender(adventure, player) ? news : { ...news, met: true };
}
export const hasMet = (adventure: Adventure, player: Player) => standsWith(adventure, player).met;
/** What she can teach them next, or null while they haven't used the last one or know everything. */
export const nextLesson = ({ met, kinds, used }: TeacherNews): Lesson | null => (met && (!kinds || used) ? LESSONS[kinds] ?? null : null);
const told = new WeakMap<Player, string>(), looked = new WeakMap<Adventure, number>();
function tell(adventure: Adventure, player: Player) {
  const news = standsWith(adventure, player), all = JSON.stringify(news);
  if (told.get(player) === all) return;
  told.set(player, all); adventure.news('patchTeacher', { ...news }, player);
}
function keep(adventure: Adventure, player: Player, change: Partial<TeacherNews>) { adventure.remember(metNote(adventure.key(player)), { ...standsWith(adventure, player), ...change } as unknown as Note); tell(adventure, player); }
const besideHer = (adventure: Adventure, player: Player) => [...adventure.thingsOf('patch_board'), ...adventure.thingsOf('mender')].some(at => far(at, player) <= NEAR);
/** What she has for them that they don't know yet. */
const leftWith = (adventure: Adventure, player: Player) => taughtTo(standsWith(adventure, player).kinds).filter(id => !adventure.hasLearned(player, id));

/** Call this for each enemy that someone helped to beat: the first strong one of its kind teaches the trick that she named. Returns the patch, or null. */
export function trickFrom(adventure: Adventure, player: Player, kind: ImpKind, rank: number): ItemId | null {
  const patch = teachesTrick(kind, rank);
  return patch && leftWith(adventure, player).some(id => id === patch) && adventure.learnFor(player, patch as RecipeId) ? patch : null;
}
/** Call this too: a win with the kind that she taught last on the patchwork opens the next one. */
export function wonWith(adventure: Adventure, player: Player) {
  const { kinds, used } = standsWith(adventure, player), last = LESSONS[kinds - 1];
  if (last && !used && kinds < LESSONS.length && boardOf(adventure, player).pieces.some(p => TAUGHT[last].some(id => id === p.item))) keep(adventure, player, { used: true });
}
/** The strong patch of the element that they have most of on their patchwork. */
function strongFor(adventure: Adventure, player: Player): ItemId {
  const many = (strong: ItemId) => boardOf(adventure, player).pieces.filter(p => elementOf(p.item) === elementOf(strong)).length;
  return [...TAUGHT.strong].sort((a, b) => many(b) - many(a))[0]!;
}
function learnt(adventure: Adventure, player: Player, lesson: Lesson) {
  if (nextLesson(standsWith(adventure, player)) !== lesson) return;
  const gift: Items = lesson === 'chain' ? CHAIN_GIFT : lesson === 'strong' ? { [strongFor(adventure, player)]: 1 } : {};
  keep(adventure, player, { kinds: LESSONS.indexOf(lesson) + 1, used: false });
  adventure.give(player, gift);
  for (const id of Object.keys(gift) as ItemId[]) if (isRecipeId(id)) adventure.learnFor(player, id);
}
function sew(adventure: Adventure, player: Player, patch: RecipeId) {
  if (!leftWith(adventure, player).some(id => id === patch) || teacherOf(RECIPES[patch].makes) || !adventure.take(player, RECIPES[patch].needs)) return;
  adventure.give(player, { [RECIPES[patch].makes]: 1 });
  adventure.learnFor(player, patch); madeFirst(adventure, player, patch);
}

export const patchTeacher: Feature = {
  gear: true,
  joined(adventure, player) { told.delete(player); if (WAYS.has(adventure)) tell(adventure, player); },
  step(adventure) {
    if (!WAYS.has(adventure) || adventure.now - (looked.get(adventure) ?? 0) < LOOKS) return;
    looked.set(adventure, adventure.now);
    for (const player of adventure.players.values()) {
      tell(adventure, player);
      if (!adventure.bag(player).needle || isOnOwn(adventure, player)) continue;
      const level = levelOf(adventure, player), flows = hadPendant(adventure, player);
      for (const [at, patches] of Object.entries(LEVEL_PATCHES)) if (level >= Number(at)) for (const patch of patches) if ((flows || !needsPendant(patch)) && !adventure.hasLearned(player, patch)) adventure.learnFor(player, patch);
      const note = `patch-gifts:${adventure.key(player)}`, had = Number(adventure.recall(note)) || 0;
      for (const [at, item] of Object.entries(LEVEL_GIFTS)) if (level >= Number(at) && had < Number(at)) { adventure.remember(note, Number(at)); adventure.give(player, { [item]: 1 }); }
    }
  },
  /** { talk: true } is the first talk with her, { learnt }: a kind whose practice they have finished or skipped, { sew }: a patch. */
  ask(adventure, player, { talk, learnt: lesson, sew: wants }) {
    if (!WAYS.has(adventure) || isDown(adventure, player) || !besideHer(adventure, player)) return;
    if (talk === true && !hasMet(adventure, player)) keep(adventure, player, { met: true });
    if (isLesson(lesson)) learnt(adventure, player, lesson);
    if (typeof wants === 'string' && isRecipeId(wants)) sew(adventure, player, wants);
  },
};
