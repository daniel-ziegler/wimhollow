// Patches with one clear way each (rules/patch-ways.ts), on trial where `WAYS` is on: levels bring the basic ones, and the teacher in the Glowing Deeps the others. What the first puzzles bring is in teaching.ts.
// Whoever brings her what a patch is made of gets it sewn and knows it from then on. Each person has talked to her or not. What she has for them follows from the areas they have been to (`beenTo`), as with the weapon maps.
// Until she is there, the thing `patch_board` stands in for her, on test pages only.
import type { Adventure } from '../adventure';
import type { ItemId, RecipeId } from '../items';
import { isRecipeId, RECIPES } from '../items';
import { far } from '../numbers';
import { LEVEL_PATCHES, OPENS, taughtTo, teacherOf, WAYS, type Opens } from '../patch-ways';
import { teachesTrick } from '../patch-tricks';
import { needsPendant } from '../patchwork';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isOnOwn } from './guide-steps';
import type { ImpKind } from './kinds';
import { levelOf, madeFirst } from './levels';
import { hadPendant } from './patch-steps';
import { beenTo } from './weapon-maps';

/** To one person: whether they have talked to her, and which parts of her list are open. */
export interface TeacherNews { met: boolean; open: Opens[] }

/** From how far away she sews, in tiles, with some room for a message that comes late. */
const NEAR = 6;
const LOOKS = 1000;
/** Saved by each person's key. Never rename it. */
const metNote = (key: string) => `patch-teacher:${key}`;
export const hasMet = (adventure: Adventure, player: Player) => adventure.recall(metNote(adventure.key(player))) === true;
const openTo = (adventure: Adventure, player: Player): Opens[] => { const been = beenTo(adventure, player); return OPENS.filter(o => o === 'first' || been.has(o)); };
const told = new WeakMap<Player, string>(), looked = new WeakMap<Adventure, number>();
function tell(adventure: Adventure, player: Player) {
  const news: TeacherNews = { met: hasMet(adventure, player), open: openTo(adventure, player) }, all = JSON.stringify(news);
  if (told.get(player) === all) return;
  told.set(player, all); adventure.news('patchTeacher', { ...news }, player);
}
const besideHer = (adventure: Adventure, player: Player) => adventure.thingsOf('patch_board').some(at => far(at, player) <= NEAR);
/** What she has for them that they don't know yet. */
const leftWith = (adventure: Adventure, player: Player) => taughtTo(beenTo(adventure, player)).filter(id => !adventure.hasLearned(player, id));

/** Call this for each enemy that someone helped to beat: the first strong one of its kind teaches the trick that she named. Returns the patch, or null. */
export function trickFrom(adventure: Adventure, player: Player, kind: ImpKind, rank: number): ItemId | null {
  const patch = teachesTrick(kind, rank);
  return patch && hasMet(adventure, player) && leftWith(adventure, player).some(id => id === patch) && adventure.learnFor(player, patch as RecipeId) ? patch : null;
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
    }
  },
  /** { talk: true } is the first talk with her, { sew }: a patch. */
  ask(adventure, player, { talk, sew: wants }) {
    if (!WAYS.has(adventure) || isDown(adventure, player) || !besideHer(adventure, player)) return;
    if (talk === true && !hasMet(adventure, player)) { adventure.remember(metNote(adventure.key(player)), true); tell(adventure, player); }
    if (typeof wants === 'string' && isRecipeId(wants) && hasMet(adventure, player)) sew(adventure, player, wants);
  },
};
