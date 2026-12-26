// WORLD=gear SHOW=board npm run try: begins at the patchwork board, with one of nearly everything that can be on it: patches that work, among them the ones in the shape of an L and a T, and a free pocket.
import type { Adventure } from '../adventure';
import { cellsOf, coveredBy, keyOf, PATCH, pieceOf, type Board, type Placed } from '../patchwork';
import type { Player } from '../world';
import { lay, liftPockets } from './patchwork';

export function tryBoard(adventure: Adventure, player: Player) {
  const pieces: Placed[] = [
    { item: 'thorn_sword', x: 1, y: 1, turn: 1 }, { item: 'fire_pendant', x: 4, y: 1, turn: 2 }, { item: 'acorn_shield', x: 6, y: 3, turn: 1 }, { item: 'leather_boots', x: 2, y: 4, turn: 1 },
    { item: 'twin_cherry', x: 1, y: 2, turn: 3 }, { item: 'quick_feather', x: 3, y: 2, turn: 3 }, { item: 'forked_twig', x: 3, y: 4, turn: 0 }, { item: 'balm_leaf', x: 4, y: 6, turn: 3 },
    { item: 'cloth_heart', x: 0, y: 3, turn: 0 },
  ];
  const patch = { x: 3, y: 4, turn: 0 }, under = coveredBy(PATCH, patch).map(c => keyOf(...c));
  const board: Board = { patch, pieces, spaces: [...pieces.filter(p => !pieceOf(p.item)!.free).flatMap(cellsOf).filter(c => !under.includes(keyOf(...c))), [6, 5]] };
  const have = Object.fromEntries(board.pieces.map(p => [p.item, 1]));
  adventure.give(player, { ...have, needle: 1, bramble_thorn: 1, ladybird: 1, bloom_staff: 1, harvest_sickle: 1, glow_lantern: 1, life_pendant: 1, puffcap: 1, grumpy_stone: 1, magpie_nest: 1, queen_bee: 1, shy_snail: 1, acorn_rattle: 1, bluebell: 1, firefly: 1, raindrop: 1, root_knot: 1, twine: 1, buckle: 1, quilted_heart: 1, gem_heart: 1 });
  liftPockets(adventure, player, PATCH.length + board.spaces.length);
  lay(adventure, player, board);
  adventure.news('bag', { opens: 'board' }, player);
}
