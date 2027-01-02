// The basic patches (`PICKS` in rules/patch-ways.ts): everyone picks the one they want next, and each new level and each solved puzzle brings it, ready to sew on, with its recipe for more.
// What was earned before anyone picked waits, and then picking is enough. So nothing is left to chance, nothing is lost, and everyone in a group goes at their own pace.
import type { Adventure, Note } from '../adventure';
import { isRecipeId, type ItemId } from '../items';
import { isPatch } from '../patchwork';
import { PATCH_WAYS, PICKED, pickOf, WAYS } from '../patch-ways';
import type { Player } from '../world';
import type { Feature } from './feature';
import { willChoose } from './first-role';
import { isOnOwn } from './guide-steps';
import { levelOf } from './levels';

/** To one person. pick: what they work toward. earned: so many that they can still pick and have at once. took: what came like this. waits: how they want to fight comes first (first-role.ts), and then the first pick. */
export interface PicksNews { pick: ItemId | null; earned: number; took: ItemId[]; waits?: boolean }
interface Mine extends PicksNews { /** The highest level that has brought one. */ level: number }
/** Saved by each person's key. Never rename it. */
const note = (key: string) => `patch-picks:${key}`;
const LOOKS = 500;
/** So many to pick at once with the needle. */
const FIRST = 1;
const looked = new WeakMap<Adventure, number>(), told = new WeakMap<Player, string>();
const isMine = (value: unknown): value is Mine => !!value && typeof value === 'object' && !Array.isArray(value);
/** Null before they have their needle. */
function mineOf(adventure: Adventure, player: Player): Mine | null {
  const saved: unknown = adventure.recall(note(adventure.key(player)));
  if (isMine(saved)) return { pick: saved.pick ?? null, earned: Number(saved.earned) || 0, took: Array.isArray(saved.took) ? saved.took : [], level: Number(saved.level) || 1 };
  if (!adventure.bag(player).needle || isOnOwn(adventure, player)) return null;
  // In a world that is already under way, their levels have brought some patches by chance. Whatever those didn't, they can pick now.
  const level = levelOf(adventure, player), mine: Mine = { pick: null, earned: 0, took: [], level };
  // And one more as a start, so that there is a choice right after the first trail, and soon a patch more than there are pockets.
  mine.earned = Math.min(PICKED.length, FIRST + Math.max(0, level - 1 - PICKED.filter(p => hasIt(adventure, player, mine, p.patch)).length));
  keep(adventure, player, mine);
  return mine;
}
const keep = (adventure: Adventure, player: Player, mine: Mine) => adventure.remember(note(adventure.key(player)), { ...mine } as unknown as Note);
const hasIt = (adventure: Adventure, player: Player, mine: PicksNews, patch: ItemId) => mine.took.includes(patch) || !!adventure.bag(player)[patch] || (isRecipeId(patch) && adventure.hasLearned(player, patch));
/** What they have picked comes as soon as they have earned one. Returns whether it did. */
function bring(adventure: Adventure, player: Player, mine: Mine): boolean {
  const { pick } = mine;
  if (!pick || mine.earned < 1) return false;
  const isNew = !hasIt(adventure, player, mine, pick);
  mine.pick = null;
  // A friend gave them one or taught them it meanwhile, so they can pick another.
  if (isNew) { mine.earned--; mine.took.push(pick); }
  keep(adventure, player, mine);
  if (!isNew) return false;
  adventure.give(player, { [pick]: 1 }); adventure.news('bag', { got: pick }, player);
  if (isRecipeId(pick)) adventure.learnFor(player, pick);
  return true;
}
/** Call this when someone solved a puzzle that is their own. Returns whether a patch came right away. One that waits until they pick is nothing that they see in the cave, so it doesn't count. */
export function earned(adventure: Adventure, player: Player): boolean {
  const mine = mineOf(adventure, player);
  if (!mine || PICKED.filter(p => !hasIt(adventure, player, mine, p.patch)).length <= mine.earned) return false;
  mine.earned++; keep(adventure, player, mine);
  const came = bring(adventure, player, mine);
  tell(adventure, player);
  return came;
}
/** Whether `bringFor` would bring someone this basic patch now. */
export function canBring(adventure: Adventure, player: Player, patch: ItemId): boolean {
  const mine = WAYS.has(adventure) ? mineOf(adventure, player) : null, wants = pickOf(patch);
  return !!mine && !!wants && levelOf(adventure, player) >= wants.from && !hasIt(adventure, player, mine, patch);
}
/** Brings someone a patch along with something else that they chose. It takes the place of one that they have earned, if there is one. */
export function bringFor(adventure: Adventure, player: Player, patch: ItemId) {
  const mine = canBring(adventure, player, patch) ? mineOf(adventure, player) : null;
  if (!mine) return;
  const { pick } = mine;
  mine.pick = patch; mine.earned = Math.max(1, mine.earned); bring(adventure, player, mine);
  // What they were working toward stays.
  if (pick && pick !== patch) { mine.pick = pick; keep(adventure, player, mine); }
  tell(adventure, player);
}
function tell(adventure: Adventure, player: Player) {
  const mine = mineOf(adventure, player);
  if (!mine) return;
  const { pick, earned, took } = mine, news: PicksNews = { pick, earned, took, ...(willChoose(adventure, player) && { waits: true }) }, all = JSON.stringify(news);
  if (told.get(player) === all) return;
  told.set(player, all); adventure.news('patchPicks', news as unknown as Note, player);
}

export const patchPicks: Feature = {
  gear: true,
  // The patches that the spirit teaches need the land that she lives on.
  open(adventure) { if (PATCH_WAYS.on && adventure.land.map.market === 'large') WAYS.add(adventure); },
  joined(_, player) { told.delete(player); },
  step(adventure) {
    if (!WAYS.has(adventure) || adventure.now - (looked.get(adventure) ?? 0) < LOOKS) return;
    looked.set(adventure, adventure.now);
    for (const player of adventure.players.values()) {
      const mine = mineOf(adventure, player), level = levelOf(adventure, player);
      if (!mine) continue;
      if (level > mine.level) { mine.earned += level - mine.level; mine.level = level; keep(adventure, player, mine); bring(adventure, player, mine); }
      tell(adventure, player);
    }
  },
  /** { pick }: the patch that they want next. */
  ask(adventure, player, { pick }) {
    const mine = WAYS.has(adventure) && !willChoose(adventure, player) ? mineOf(adventure, player) : null, wants = pickOf(pick);
    if (!mine || !wants || !isPatch(wants.patch) || levelOf(adventure, player) < wants.from || hasIt(adventure, player, mine, wants.patch)) return;
    mine.pick = wants.patch; keep(adventure, player, mine); bring(adventure, player, mine); tell(adventure, player);
  },
};
