// WORLD=gear SHOW=board npm run try: begins at the patchwork board, with one of nearly everything that can be on it: patches that work, among them an area, and a free pocket.
import type { Adventure } from '../adventure';
import { isOnTrial, type ItemId } from '../items';
import { isPatch, PIECES, type Board } from '../patchwork';
import type { Player } from '../world';
import { boardWith, type Row } from './build';
import { lay, liftPockets } from './patchwork';

const LAID: readonly Row[] = [['thorn_sword', 3, 1, 3], ['fire_pendant', 0, 3, 2], ['acorn_shield', 0, 0, 3], ['leather_boots', 4, 3, 2], ['twin_cherry', 1, 1, 0], ['quick_feather', 5, 2, 3], ['beehive', 2, 2, 1], ['firefly', 4, 2, 3], ['queen_bee', 0, 2, 1], ['cloth_heart', 6, 2, 1]];
/** A free pocket. */
const FREE = [5, 5] as const;

export function tryBoard(adventure: Adventure, player: Player) {
  const laid = boardWith(LAID), board: Board = { ...laid, spaces: [...laid.spaces, FREE] };
  adventure.give(player, { ...Object.fromEntries((Object.keys(PIECES) as ItemId[]).filter(item => !isOnTrial(item)).map(item => [item, isPatch(item) ? 3 : 1])), needle: 1 });
  liftPockets(adventure, player, board.spaces.length);
  lay(adventure, player, board);
  adventure.news('bag', { opens: 'board' }, player);
}
