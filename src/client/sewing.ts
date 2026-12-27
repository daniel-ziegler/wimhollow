// Whether you have sewn a patch onto your board yet, as the rules last told this browser. The board itself is in ui/features/patchwork.ts.
import type { Game } from './game';

const sewn = new WeakSet<Game>();
export const hearSewn = (game: Game, any: boolean) => { if (any) sewn.add(game); else sewn.delete(game); };
export const hasSewn = (game: Game) => sewn.has(game);
/** Whether you have a board at all. It begins with the Needle. */
export const canSew = (game: Game) => (game.bag.needle ?? 0) > 0;
