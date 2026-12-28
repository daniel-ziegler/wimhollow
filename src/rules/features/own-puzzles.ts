// On the longer first trail everyone solves the fence puzzles by themselves, up to the Seamantis. Here is how each person's own fences are kept and shown.
// The things in the world hold the group's fences, for whoever is past her. The own ones are notes, and a browser gets them in place of the group's (`seen` in feature.ts).
import type { Adventure } from '../adventure';
import type { Thing, ThingState } from '../things';
import type { Player } from '../world';
import { isOnOwn } from './guide-steps';
import { solvedBefore } from './levels';

const noteOf = (key: string, board: unknown) => `puzzle:own:${String(board)}:${key}`;
/** The last of the first three gardens ends at a chest. */
const CHEST_BOARD = 'glen';

/** How a garden is for this person: `fence`, `solved` and `clues`. */
export function gardenFor(adventure: Adventure, player: Player, garden: Thing): ThingState {
  if (!isOnOwn(adventure, player)) return garden.state;
  return { ...garden.state, fence: '', solved: false, clues: 0, ...(adventure.recall(noteOf(adventure.key(player), garden.state.board)) as ThingState | undefined) };
}
/** Changes it for this person, or for the group once they are part of it. */
export function changeGarden(adventure: Adventure, player: Player, garden: Thing, state: ThingState) {
  if (!isOnOwn(adventure, player)) { adventure.change(garden, state); return; }
  const { fence, solved, clues } = { ...gardenFor(adventure, player, garden), ...state };
  adventure.remember(noteOf(adventure.key(player), garden.state.board), { fence: fence!, solved: solved!, clues: clues! });
  adventure.show(player, garden);
}
export const hasSolved = (adventure: Adventure, player: Player, board: string) => adventure.thingsOf('garden').some(t => t.state.board === board && gardenFor(adventure, player, t).solved === true);
/** Whose fences someone draws at: '' for the group's. */
export const whose = (adventure: Adventure, player: Player) => (isOnOwn(adventure, player) ? adventure.key(player) : '');
/** Those who see the same fences as this person. */
export const sharing = (adventure: Adventure, player: Player) => (isOnOwn(adventure, player) ? [player] : [...adventure.players.values()].filter(p => !isOnOwn(adventure, p)));
export const chestFor = (adventure: Adventure, player: Player, chest: Thing): ThingState => {
  if (chest.state.recipe !== 'builders_wand' || !isOnOwn(adventure, player)) return chest.state;
  const open = hasSolved(adventure, player, CHEST_BOARD);
  return { ...chest.state, open, lock: open ? '' : 'garden' };
};
/** Someone who played before everyone had their own fences goes on with what the group had. */
export function takeAlong(adventure: Adventure, key: string) {
  for (const { state: { board, fence, solved, clues } } of adventure.thingsOf('garden')) if (solved || clues) adventure.remember(noteOf(key, board), { fence: fence!, solved: solved!, clues: clues! });
}
/** What someone solved by themselves is solved for the group too. Call it while they are still by themselves. Returns the boards that weren't. */
export function bringIn(adventure: Adventure, player: Player): string[] {
  const more: string[] = [];
  for (const garden of adventure.thingsOf('garden')) {
    const { fence, solved } = gardenFor(adventure, player, garden);
    if (!solved || garden.state.solved) continue;
    solvedBefore(adventure, garden);
    adventure.change(garden, { fence: fence!, solved: true });
    more.push(String(garden.state.board));
    if (garden.state.board === CHEST_BOARD) for (const chest of adventure.thingsOf('chest')) if (chest.state.recipe === 'builders_wand' && !chest.state.open) adventure.change(chest, { open: true, lock: '' });
  }
  return more;
}
