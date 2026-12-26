// What a solved puzzle brings in a world with gear: the recipes of its place for everyone, and an item that wakes a boss for each person.
// What that is stands in rules/teaches.ts.
import type { Adventure } from '../adventure';
import { TEACHES, type PuzzlePlace, type Teaches } from '../teaches';
import type { Player } from '../world';
import type { Feature } from './feature';
import { placeOfGarden, isCairnPlace } from './puzzle-places';

const PLACES = Object.keys(TEACHES) as PuzzlePlace[];
/** Stays, also when the puzzle is reset or gets another board. */
const note = (place: PuzzlePlace) => `teaches:${place}`;

/** Gives someone every boss item of the solved puzzles that they don't have. Nobody can lose one, so this happens once for each. */
function handOut(adventure: Adventure, player: Player) {
  for (const place of PLACES) {
    const { gives }: Teaches = TEACHES[place];
    if (!gives || adventure.recall(note(place)) !== true || adventure.bag(player)[gives]) continue;
    adventure.give(player, { [gives]: 1 });
    adventure.news('bag', { got: gives }, player);
  }
}
/** Call this when the puzzle at a place is solved, in a world with gear. */
export function teach(adventure: Adventure, place: PuzzlePlace) {
  // The recipes again too, because the list can have grown since.
  for (const recipe of TEACHES[place].recipes) adventure.learn(recipe);
  if (adventure.recall(note(place)) === true) return;
  adventure.remember(note(place), true);
  for (const player of adventure.players.values()) handOut(adventure, player);
}

export const teaching: Feature = {
  gear: true,
  open(adventure) {
    for (const { state } of adventure.thingsOf('garden')) { const place = placeOfGarden(String(state.board)); if (place && state.solved) teach(adventure, place); }
    for (const { state } of adventure.thingsOf('cairns')) if (state.solved && isCairnPlace(state.place)) teach(adventure, state.place);
    for (const place of PLACES) if (adventure.recall(note(place)) === true) teach(adventure, place);
  },
  joined: handOut,
};
