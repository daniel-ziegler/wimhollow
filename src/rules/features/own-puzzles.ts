// Where puzzles lie in the ground (`isEachOwn` in rules/cave.ts), everyone solves all of them by themselves, fence gardens and stacked stones, and gets what each gives. Becca wants everybody to earn their own rewards.
// Elsewhere that is so only for the fence puzzles of the longer first trail, up to the Seamantis. Here is how each person's own puzzles are kept and shown.
// The things in the world hold the group's fences, for whoever is past her, and in a world from before they were everyone's own what the group had solved by then (`shareOut`). The own ones are notes, and a browser gets them in place of the group's (`seen` in feature.ts).
import type { Adventure } from '../adventure';
import { CAVE, isEachOwn, isGiven, risesOn } from '../cave';
import type { Thing, ThingState } from '../things';
import type { Player } from '../world';
import { isKeyOnOwn, isOnOwn } from './guide-steps';
import { solvedBefore } from './levels';

const noteOf = (key: string, board: unknown) => `puzzle:own:${String(board)}:${key}`;
/** The last of the first three gardens ends at a chest. */
const CHEST_BOARD = 'glen';

const ASLEEP = { up: false, gone: false, cave: CAVE.none as number, by: 0 }, OPENED = { up: false, gone: true, cave: CAVE.left as number, by: 0 };
/** Whether this person has the puzzles for themselves now. */
const isAlone = (adventure: Adventure, player: Player) => isEachOwn(adventure) || isOnOwn(adventure, player);
/** How a garden is for this person: `fence`, `solved` and `clues`, and where puzzles come out of the ground also how far it has come. */
export function gardenFor(adventure: Adventure, player: Player, garden: Thing): ThingState {
  if (!isAlone(adventure, player)) return garden.state;
  const own = adventure.recall(noteOf(adventure.key(player), garden.state.board)) as ThingState | undefined;
  // Whoever solved one before it opened a cave has what it gave. For them the cave has been there and gone.
  return { ...garden.state, fence: '', solved: false, clues: 0, ...(risesOn(adventure.land.map) && (own?.solved && own.cave === undefined ? OPENED : ASLEEP)), ...own };
}
/** Changes it for this person, or for the group once they are part of it. */
export function changeGarden(adventure: Adventure, player: Player, garden: Thing, state: ThingState) {
  if (!isAlone(adventure, player)) { adventure.change(garden, state); return; }
  const { fence, solved, clues, up, gone, cave, by } = { ...gardenFor(adventure, player, garden), ...state };
  adventure.remember(noteOf(adventure.key(player), garden.state.board), { fence: fence!, solved: solved!, clues: clues!, ...(risesOn(adventure.land.map) && { up: up!, gone: gone!, cave: cave!, by: by! }) });
  adventure.show(player, garden);
}
const NO_STONES = { step: 0, moves: '', solved: false, hint: '', ...ASLEEP };
/** The same for stacked stones. Those of another board than now start over, unless they were solved. */
export function stonesFor(adventure: Adventure, player: Player, piles: Thing): ThingState {
  if (!isEachOwn(adventure)) return piles.state;
  const own = adventure.recall(noteOf(adventure.key(player), piles.state.place)) as ThingState | undefined;
  return { ...piles.state, ...NO_STONES, ...((own?.solved || own?.deal === piles.state.deal) && own), deal: piles.state.deal! };
}
export function changeStones(adventure: Adventure, player: Player, piles: Thing, state: ThingState) {
  if (!isEachOwn(adventure)) { adventure.change(piles, state); return; }
  const { step, moves, solved, hint, up, gone, cave, by, deal } = { ...stonesFor(adventure, player, piles), ...state };
  adventure.remember(noteOf(adventure.key(player), piles.state.place), { step: step!, moves: moves!, solved: solved!, hint: hint!, up: up!, gone: gone!, cave: cave!, by: by!, deal: deal! });
  adventure.show(player, piles);
}
/** Either kind. */
export const puzzleFor = (adventure: Adventure, player: Player, thing: Thing) => (thing.kind === 'garden' ? gardenFor : stonesFor)(adventure, player, thing);
export const changePuzzle = (adventure: Adventure, player: Player, thing: Thing, state: ThingState) => (thing.kind === 'garden' ? changeGarden : changeStones)(adventure, player, thing, state);
/** Starts puzzles of this kind over for everyone who has their own, also those who aren't here. */
export function forgetOwn(adventure: Adventure, kind: 'garden' | 'cairns') {
  for (const thing of adventure.thingsOf(kind)) {
    for (const key of new Set([...adventure.known, ...[...adventure.players.values()].map(p => adventure.key(p))])) { const note = noteOf(key, thing.state.board ?? thing.state.place); if (adventure.recall(note)) adventure.remember(note, {}); }
    for (const player of adventure.players.values()) adventure.show(player, thing);
  }
}
const SHARED_OUT = 'puzzle:each';
/** A world from before every puzzle was everyone's own: whoever shared what the group had solved by then goes on from there. Whoever was still on the first trail had their own gardens already. Returns the keys of those who shared, once. */
export function shareOut(adventure: Adventure): string[] {
  if (!isEachOwn(adventure) || adventure.recall(SHARED_OUT)) return [];
  adventure.remember(SHARED_OUT, true);
  const keys = [...adventure.known].filter(key => !isKeyOnOwn(adventure, key));
  for (const kind of ['garden', 'cairns'] as const) for (const { state } of adventure.thingsOf(kind)) {
    const { fence, solved, clues, step, moves, hint, deal, up, gone, cave, by } = state;
    if (kind === 'garden' ? !solved && !clues && !String(fence).includes(' ') : !solved && !step && !moves) continue;
    // An opened cave has nothing left to give.
    const at = { up: solved ? up! : false, gone: gone!, cave: isGiven(state) ? CAVE.left : cave!, by: by! };
    for (const key of keys) adventure.remember(noteOf(key, state.board ?? state.place), kind === 'garden' ? { fence: fence!, solved: solved!, clues: clues!, ...at } : { step: step!, moves: moves!, solved: solved!, hint: hint!, deal: deal!, ...at });
  }
  return keys;
}
export const hasSolved = (adventure: Adventure, player: Player, board: string) => adventure.thingsOf('garden').some(t => t.state.board === board && gardenFor(adventure, player, t).solved === true);
/** Whether they have what this garden gives. Where it opens a cave, that is once they have opened what stands inside. */
export const hasOpened = (adventure: Adventure, player: Player, board: string) => adventure.thingsOf('garden').some(t => { const state = t.state.board === board && gardenFor(adventure, player, t); return state && state.solved === true && (!risesOn(adventure.land.map) || isGiven(state)); });
/** Whether everyone in this world is through with a puzzle and its cave has gone, so that people can build there. Whoever has solved none so far and isn't here doesn't count, or one visitor would keep the ground closed for good. */
export function allDone(adventure: Adventure, thing: Thing): boolean {
  const puzzles = [...adventure.thingsOf('garden'), ...adventure.thingsOf('cairns')], ownOf = (key: string, { state }: Thing) => adventure.recall(noteOf(key, state.board ?? state.place)) as ThingState | undefined;
  const here = [...adventure.players.values()].map(p => adventure.key(p)), keys = new Set([...here, ...adventure.known.filter(key => puzzles.some(t => ownOf(key, t)?.solved === true))]);
  return keys.size > 0 && [...keys].every(key => { const own = ownOf(key, thing); return own?.solved === true && (own.cave === undefined || own.cave === CAVE.left); });
}
/** Whose fences someone draws at: '' for the group's. */
export const whose = (adventure: Adventure, player: Player) => (isAlone(adventure, player) ? adventure.key(player) : '');
/** Those who see the same fences as this person, and the same stones where those are everyone's own. */
export const sharing = (adventure: Adventure, player: Player) => (isAlone(adventure, player) ? [player] : [...adventure.players.values()].filter(p => !isOnOwn(adventure, p)));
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
