// Only for a page made with "SHOW=gardens npm run try": puts any of the spare boards where the last garden lies.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { MORE_GARDENS } from './more-gardens';
import { fenceText, GARDENS, reachOf, toLand } from './puzzle-board';
import { puzzle } from './puzzle';

export const isMoreGarden = (value: unknown): value is string => MORE_GARDENS.some(g => g.id === value);

/** null: the first of them, for someone who just came. */
export function tryGarden(adventure: Adventure, player: Player, id: string | null) {
  const last = GARDENS.at(-1)!, { board } = MORE_GARDENS.find(g => g.id === id) ?? MORE_GARDENS[0]!;
  // This changes the list for the whole page, which is why no server may call it.
  last.board = board;
  for (const thing of adventure.thingsOf('garden')) {
    const here = thing.state.board === last.id;
    adventure.change(thing, here ? { fence: fenceText([board.start]), solved: false, clues: 0 } : { solved: true });
  }
  // It teaches nothing here, so that no recipe's card gets in the way of the next board.
  const chest = adventure.thingsOf('chest').find(c => c.state.recipe === 'builders_wand' || c.state.recipe === '');
  if (chest) {
    // Every board ends somewhere else on its edge, and the chest stands where the fence has to arrive, as `lay` in puzzle.ts puts it.
    const [endX, endY] = board.at[board.end]!, { x, z } = toLand(last, [endX + 62, endY]);
    adventure.remove(chest);
    adventure.add('chest', x, z, { open: false, lock: 'garden', recipe: '' });
  }
  if (id !== null) return;
  puzzle.open!(adventure);
  const { x, z } = adventure.land.nearestFree(last.x + (reachOf(last) + 0.45) * 0.6691, last.z + (reachOf(last) + 0.45) * 0.7431);
  adventure.moveTo(player, x, z);
}
