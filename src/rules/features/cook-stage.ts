// How far people are with the cook in the Mushroom Hollow, for everything that waits for it: recipes, goals, plants and pages. The quest itself is in cook.ts.
import type { Adventure } from '../adventure';
import { hasCook } from '../cook';
import type { Player } from '../world';

/** met: they have heard its riddle. done: they have solved it and have the book. Saved, so never rename them. */
export type CookStage = 'met' | 'done';
const noteOf = (adventure: Adventure, player: Player) => `cook:${adventure.key(player)}`, ANY = 'cook:any';
export function cookStage(adventure: Adventure, player: Player): CookStage | null { const at = adventure.recall(noteOf(adventure, player)); return at === 'met' || at === 'done' ? at : null; }
export function setCookStage(adventure: Adventure, player: Player, stage: CookStage) {
  adventure.remember(noteOf(adventure, player), stage);
  if (stage === 'done') adventure.remember(ANY, true);
}
/** Whether cooking and farming have begun for them. Always where there is no cook. */
export const knowsCooking = (adventure: Adventure, player: Player) => !hasCook(adventure.land.map) || cookStage(adventure, player) === 'done';
/** The same, and tells them why nothing happens when it hasn't: a friend's station doesn't teach anyone to cook, because everyone does the quest themselves, as Becca asked. */
export function mayCook(adventure: Adventure, player: Player): boolean {
  if (knowsCooking(adventure, player)) return true;
  adventure.say(player, 'You can’t cook yet. Somebody in the Mushroom Hollow can teach you.');
  return false;
}
/** Whether it has for anybody, for what everyone shares: the plants that grow wild, and pages of recipes. */
export const anyoneCooks = (adventure: Adventure) => !hasCook(adventure.land.map) || adventure.recall(ANY) === true;
/** A world from before there was a cook: whether people had begun to cook there. */
export function lookBack(adventure: Adventure, cooked: boolean) { if (adventure.recall(ANY) === undefined) adventure.remember(ANY, cooked); }
