// WORLD=gear SHOW=board npm run try: begins at the patchwork board, with one of everything that can be on it: patches that work, one that does nothing, free pockets, and a pocket that has no place yet.
import type { Adventure } from '../adventure';
import { PATCH } from '../patchwork';
import type { Player } from '../world';
import { laidBoard } from './build';
import { lay, liftPockets } from './patchwork';

export function tryBoard(adventure: Adventure, player: Player) {
  const laid = laidBoard('healer'), board = { ...laid, spaces: [...laid.spaces, [1, 4], [2, 4], [2, 5]] as typeof laid.spaces, pieces: [...laid.pieces, { item: 'ladybird' as const, x: 1, y: 4, turn: 0 }, { item: 'cloth_heart' as const, x: 2, y: 4, turn: 0 }] };
  const have = Object.fromEntries(board.pieces.map(p => [p.item, 1]));
  adventure.give(player, { ...have, needle: 1, thorn_sword: 1, acorn_shield: 1, fire_pendant: 1, puffcap: 1, twin_cherry: 1, grumpy_stone: 1, magpie_nest: 1, twine: 1, forked_twig: 1, quilted_heart: 1 });
  liftPockets(adventure, player, PATCH.length + board.spaces.length + 1);
  lay(adventure, player, board);
  adventure.news('bag', { opens: 'board' }, player);
}
