// Chopping, at the board of a cooking station: three star berries become a salad, without a fire. How the chopping goes is up to whoever holds the knife, in the browser: view/slicing/table.ts.
// The berries leave the bag when a round begins and come back if it is left before the end. Chopped on the beat, a better version is likelier.
import type { Adventure } from '../adventure';
import { chestsBy, takeWith } from './storage';
import type { DishId } from '../dishes';
import type { ItemId, Items } from '../items';
import { can, stepOf } from '../station';
import { farFrom, type Thing } from '../things';
import type { Player } from '../world';
import { isDown } from './combat';
import { knowsCooking } from './cook-stage';
import { isFood } from '../food';
import { isDoubled, luckOf, madeDish, seasonBy } from './cooking';
import { keepsGhost } from './ghost-cook';
import { season } from './seasoned';
import type { Feature } from './feature';

export type SlicingNews =
  | { open: number }
  /** To whoever chops: the berries are out of the bag and on the board. */
  | { begin: number }
  | { done: { table: number; item: ItemId; dish: DishId; first: boolean; xp: number } };

/** Whether something has a board to chop on. */
export const hasBoard = (thing: Thing | undefined): thing is Thing => thing?.kind === 'cooking_fire' && can(stepOf(thing), 'board');
/** From this far away someone at the fire can go over to the board. */
export const TABLE_REACH = 6;
/** What one round takes. */
export const NEEDS = { starberry: 3 } as const satisfies Items;
/** Nobody chops faster than this, in milliseconds. */
const LEAST = 400;
const boardOf = (adventure: Adventure, player: Player) => `slicing:board:${adventure.key(player)}`;
/** Who chops where, in each world. That there are berries on a board is saved. */
const rounds = new WeakMap<Adventure, Map<Player, { table: number; since: number }>>();
const roundsIn = (adventure: Adventure) => { let all = rounds.get(adventure); if (!all) rounds.set(adventure, all = new Map()); return all; };
const near = ({ land }: Adventure, table: Thing, player: Player) => farFrom(table, player) <= TABLE_REACH && land.reaches(player, table);

function begin(adventure: Adventure, player: Player, table: Thing) {
  if (roundsIn(adventure).has(player) || isDown(adventure, player) || !near(adventure, table, player) || !takeWith(adventure, player, NEEDS, chestsBy(adventure.land, table))) return;
  adventure.remember(boardOf(adventure, player), true);
  roundsIn(adventure).set(player, { table: table.id, since: adventure.now });
  adventure.news('slicing', { begin: table.id } satisfies SlicingNews, player);
}
function giveBack(adventure: Adventure, player: Player) {
  roundsIn(adventure).delete(player);
  if (adventure.recall(boardOf(adventure, player)) !== true) return;
  adventure.remember(boardOf(adventure, player), null);
  adventure.give(player, NEEDS);
}

export const slicing: Feature = {
  gear: true,
  joined: giveBack,
  left: giveBack,
  /** { open } goes to the board. { begin } puts three berries on its board. { done } says that they are chopped, and whether it went well. { stop } takes them back. */
  ask(adventure, player, { open, begin: id, done, stop }) {
    if (!knowsCooking(adventure, player)) return;
    const at = (what: unknown) => { const thing = typeof what === 'number' ? adventure.things.get(what) : undefined; return hasBoard(thing) ? thing : undefined; };
    const over = at(open), table = at(id), round = roundsIn(adventure).get(player);
    if (over && near(adventure, over, player)) adventure.news('slicing', { open: over.id } satisfies SlicingNews, player);
    else if (table) begin(adventure, player, table);
    else if (stop === true) giveBack(adventure, player);
    else if ((done === 'fine' || done === 'plain') && round && adventure.now - round.since >= LEAST) {
      const board = at(round.table), item = board ? luckOf(adventure, player, board, 'star_salad', { well: done === 'fine' }) : 'star_salad';
      roundsIn(adventure).delete(player);
      adventure.remember(boardOf(adventure, player), null);
      const many = isDoubled(adventure, player) ? 2 : 1, on = isFood(item) ? seasonBy(adventure, player, item) : undefined;
      adventure.give(player, { [item]: many });
      if (on && isFood(item)) season(adventure, player, item, Array.from({ length: many }, () => on));
      if (board) keepsGhost(adventure, player, board, { dish: 'star_salad', mix: ['starberry', 'starberry', 'starberry'], spices: [], salt: 0 });
      adventure.news('slicing', { done: { table: round.table, item, dish: 'star_salad', ...madeDish(adventure, player, 'star_salad') } } satisfies SlicingNews, player);
    }
  },
};
