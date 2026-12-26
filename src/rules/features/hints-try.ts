// Only for a page made with "SHOW=hints npm run try": the last fence garden and the last stones are ready, and you have plenty to feed the crow.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { cairns, cairnsIn } from './cairns';
import { CAIRN_STEP, FOOD } from './crow';
import { GARDENS, reachOf } from './puzzle-board';
import { puzzle } from './puzzle';

/** Which places the buttons lead to. */
export const HINT_PLACES = { pen: 'Small garden', grove: 'Last garden', cairns: 'Cairns' } as const;
export type HintPlace = keyof typeof HINT_PLACES;
export const isHintPlace = (value: unknown): value is HintPlace => typeof value === 'string' && Object.hasOwn(HINT_PLACES, value);

export function tryHints(adventure: Adventure, player: Player, place: HintPlace) {
  const bag = adventure.bag(player);
  adventure.give(player, { [FOOD.garden]: Math.max(0, 40 - (bag.golden_acorn ?? 0)), [FOOD.cairns]: Math.max(0, 40 - (bag.rose_truffle ?? 0)) });
  if (place === 'cairns') {
    const thing = cairnsIn(adventure.thingsOf('cairns'));
    if (!thing) return;
    if (thing.state.step !== CAIRN_STEP) adventure.change(thing, { step: CAIRN_STEP, moves: '', solved: false });
    cairns.open!(adventure);
    const { x, z } = adventure.land.nearestFree(thing.x + 2, thing.z + 2.2);
    adventure.moveTo(player, x, z);
    return;
  }
  const at = GARDENS.findIndex(g => g.id === place), garden = GARDENS[at]!;
  for (const thing of adventure.thingsOf('garden')) {
    const i = GARDENS.findIndex(g => g.id === thing.state.board), solved = i < at;
    if (thing.state.solved !== solved) adventure.change(thing, { solved, ...(solved ? {} : { fence: String(GARDENS[i]!.board.start), clues: 0 }) });
  }
  puzzle.open!(adventure);
  const { x, z } = adventure.land.nearestFree(garden.x + (reachOf(garden) + 0.45) * 0.6691, garden.z + (reachOf(garden) + 0.45) * 0.7431);
  adventure.moveTo(player, x, z);
}
