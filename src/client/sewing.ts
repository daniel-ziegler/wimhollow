// What you have sewn onto your board, for whatever else asks about it. The board itself is in ui/features/patchwork.ts.
import type { ItemId } from '../rules/items';
import { fits, isPatch, type Board } from '../rules/patchwork';
import type { Game } from './game';

const boards = new WeakMap<Game, Board>();
export const hearBoard = (game: Game, board: Board) => { boards.set(game, board); };
/** Whether any patch is sewn on, or one of these. */
export const hasSewn = (game: Game, ...items: readonly ItemId[]) => boards.get(game)?.pieces.some(p => (items.length ? items.includes(p.item) : isPatch(p.item))) ?? false;
/** Whether a free pocket has room for this small patch, without moving anything. */
export const hasPocketFor = (game: Game, item: ItemId) => { const board = boards.get(game); return board?.spaces.some(([x, y]) => fits(board, { item, x, y, turn: 0 })) ?? false; };
/** Whether you have a board at all. It begins with the Needle. */
export const canSew = (game: Game) => (game.bag.needle ?? 0) > 0;
