// On the longer first trail everyone solves the fence puzzles by themselves, up to the Seamantis. Here is how each person's own fences are kept and shown.
// The things in the world hold the group's fences, for whoever is past her. The own ones are notes, and a browser gets them in place of the group's (`seen` in feature.ts).
import type { Adventure } from '../adventure';
import { CAVE, isGiven, risesOn } from '../cave';
import type { Thing, ThingState } from '../things';
import type { Player } from '../world';
import { isOnOwn } from './guide-steps';
import { solvedBefore } from './levels';

const noteOf = (key: string, board: unknown) => `puzzle:own:${String(board)}:${key}`;
/** The last of the first three gardens ends at a chest. */
const CHEST_BOARD = 'glen';

const ASLEEP = { up: false, gone: false, cave: CAVE.none as number, by: 0 }, OPENED = { up: false, gone: true, cave: CAVE.given as number, by: 0 };
/** How a garden is for this person: `fence`, `solved` and `clues`, and where puzzles come out of the ground also how far it has come. */
export function gardenFor(adventure: Adventure, player: Player, garden: Thing): ThingState {
  if (!isOnOwn(adventure, player)) return garden.state;
  const own = adventure.recall(noteOf(adventure.key(player), garden.state.board)) as ThingState | undefined;
  // Whoever solved one before it opened a cave has what it gave. For them the cave stands there open.
  return { ...garden.state, fence: '', solved: false, clues: 0, ...(risesOn(adventure.land.map) && (own?.solved && own.cave === undefined ? OPENED : ASLEEP)), ...own };
}
/** Changes it for this person, or for the group once they are part of it. */
export function changeGarden(adventure: Adventure, player: Player, garden: Thing, state: ThingState) {
  if (!isOnOwn(adventure, player)) { adventure.change(garden, state); return; }
  const { fence, solved, clues, up, gone, cave, by } = { ...gardenFor(adventure, player, garden), ...state };
  adventure.remember(noteOf(adventure.key(player), garden.state.board), { fence: fence!, solved: solved!, clues: clues!, ...(risesOn(adventure.land.map) && { up: up!, gone: gone!, cave: cave!, by: by! }) });
  adventure.show(player, garden);
}
export const hasSolved = (adventure: Adventure, player: Player, board: string) => adventure.thingsOf('garden').some(t => t.state.board === board && gardenFor(adventure, player, t).solved === true);
/** Whether they have what this garden gives. Where it opens a cave, that is once they have opened what stands inside. */
export const hasOpened = (adventure: Adventure, player: Player, board: string) => adventure.thingsOf('garden').some(t => { const state = t.state.board === board && gardenFor(adventure, player, t); return state && state.solved === true && (!risesOn(adventure.land.map) || isGiven(state)); });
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
/** What someone solved by themselves is solved for the group too. Call it while they are still by themselves. Returns the boards whose gift the group doesn't have yet. */
export function bringIn(adventure: Adventure, player: Player): string[] {
  const more: string[] = [];
  for (const garden of adventure.thingsOf('garden')) {
    const own = gardenFor(adventure, player, garden), { fence, solved } = own, rises = risesOn(adventure.land.map), given = !rises || isGiven(own);
    if (!solved || (garden.state.solved && (!rises || !given || isGiven(garden.state)))) continue;
    solvedBefore(adventure, garden);
    // The group goes on where they were: the cave still has to come up, or stands there open already.
    adventure.change(garden, { fence: fence!, solved: true, ...(rises && (given ? { gone: true, up: false, cave: own.cave! } : { up: true })) });
    if (!given) continue;
    more.push(String(garden.state.board));
    if (garden.state.board === CHEST_BOARD) for (const chest of adventure.thingsOf('chest')) if (chest.state.recipe === 'builders_wand' && !chest.state.open) adventure.change(chest, { open: true, lock: '' });
  }
  return more;
}
