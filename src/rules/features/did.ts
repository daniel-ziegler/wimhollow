// What each person has done with their own hands. On the longer first trail (guide.ts) only this counts, because Becca wants everyone to do every step before the Seamantis themselves: nobody gets past one with what a friend made, cut, beat or built.
import type { Adventure } from '../adventure';
import type { RecipeId } from '../items';
import type { Player } from '../world';

/** What someone made at least once. Also for the XP of the first of each (levels.ts). */
export const madeNote = (adventure: Adventure, player: Player) => `levels:made:${adventure.key(player)}`;
export const hasMade = (adventure: Adventure, player: Player, recipe: RecipeId): boolean => { const made = adventure.recall(madeNote(adventure, player)); return Array.isArray(made) && (made as unknown[]).includes(recipe); };

/** mined: helped to break a rock. felled: helped to cut down a tree. fought: beat an enemy that drops tufts. 'chest' was one more, for a storage chest in a room of their own. Saved by these names, so never rename one. */
export type Deed = 'mined' | 'felled' | 'fought';
const deedNote = (adventure: Adventure, player: Player, deed: Deed) => `guide:${deed}:${adventure.key(player)}`;
export const did = (adventure: Adventure, player: Player, deed: Deed): boolean => adventure.recall(deedNote(adventure, player, deed)) === true;
/** Whether someone got their Needle with their first weapon and hasn't beaten the Seamantis yet. She used to bring it, so whoever has one without this note has beaten her. Never rename it. */
const earlyNote = (adventure: Adventure, player: Player) => `guide:early-needle:${adventure.key(player)}`;
export const needleCameEarly = (adventure: Adventure, player: Player) => adventure.remember(earlyNote(adventure, player), true);
/** They have beaten her, or are past her in some other way. */
export function isPastMantis(adventure: Adventure, player: Player) { if (adventure.recall(earlyNote(adventure, player))) adventure.remember(earlyNote(adventure, player), false); }
/** Whether someone has beaten the Seamantis. */
export const hasBeatenMantis = (adventure: Adventure, player: Player): boolean => (adventure.bag(player).needle ?? 0) > 0 && adventure.recall(earlyNote(adventure, player)) !== true;
export function hasDone(adventure: Adventure, player: Player, deed: Deed) { if (adventure.intro && !did(adventure, player, deed)) adventure.remember(deedNote(adventure, player, deed), true); }
