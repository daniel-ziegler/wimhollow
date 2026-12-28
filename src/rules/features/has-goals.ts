// Whether someone has read the ruin's tablet, which gives them its goals (goals.ts). Here by itself, because the first trail asks too.
import type { Adventure } from '../adventure';
import type { Player } from '../world';

export const goalsNote = (adventure: Adventure, player: Player) => `goals:${adventure.key(player)}`;
export const hasGoals = (adventure: Adventure, player: Player) => adventure.recall(goalsNote(adventure, player)) === true;
