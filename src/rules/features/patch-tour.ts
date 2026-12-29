// Only for trying: playing an order of the patches (rules/patch-plan.ts) from any of its steps, at /?test=patches&step=4. The gear, the pockets and the patches that people have by then, and then the step opens.
// Nothing of this runs on a server, because only a page of its own is ever prepared.
import type { Adventure } from '../adventure';
import { isItemId, RECIPES, recipesOf, type ItemId, type RecipeId } from '../items';
import { cellsOf, FIELD, isPatch, pocketsIn, wornIn, type Board, type Cell } from '../patchwork';
import { PATCH_STEPS } from '../patch-order';
import { pocketsAt, readPlan, standAt, suggestion, type Plan } from '../patch-plan';
import type { Player } from '../world';
import { wearAll } from './gear';
import { lift } from './levels';
import { boardOf, lay } from './patchwork';

export interface Playing { plan: Plan; at: number }
/** The step that an address asks for, by its number or its name, in the order that it brings along or else in the suggested one. */
export function playingOf(asked: { get(key: string): string | null }): Playing | null {
  const text = asked.get('step');
  if (text === null) return null;
  const plan = readPlan(asked.get('plan')) ?? suggestion(), at = PATCH_STEPS.some(s => s.id === text) ? plan.steps.findIndex(s => s.id === text) : Number(text) - 1;
  return plan.steps[at] ? { plan, at } : null;
}
/** Pages that play an order. Only these hear what the bar asks for. */
const touring = new WeakSet<Adventure>();
/** Whom the bar has just called, for the page's Situation. An empty text sends them away. */
export const called = new WeakMap<Adventure, string>();

/** All pockets on the cloth, close together and beside the gear, and nothing on them yet. */
function withPockets(board: Board, pockets: number): Board {
  const spaces: Cell[] = [...board.spaces], taken = new Set(board.pieces.filter(p => wornIn(p.item)).flatMap(p => cellsOf(p).map(String)));
  const isFree = ([x, y]: Cell) => x >= 0 && y >= 0 && x < FIELD && y < FIELD && !taken.has(String([x, y]));
  while (spaces.length < pockets) {
    const now = [...pocketsIn({ ...board, spaces })], next = now.map(key => [key % FIELD, Math.floor(key / FIELD)] as const).flatMap(([x, y]): Cell[] => [[x, y + 1], [x + 1, y], [x - 1, y], [x, y - 1]]).find(c => isFree(c) && !now.includes(c[1] * FIELD + c[0]));
    if (!next) break;
    spaces.push(next);
  }
  return { ...board, spaces };
}
const recipeOf = (patch: ItemId) => recipesOf(true).find(id => RECIPES[id].makes === patch);
/** The recipes that people know when this step opens: all but the patches that come with it or later. */
export const knownAt = ({ plan, at }: Playing): RecipeId[] => { const { likely } = standAt(plan, at); return recipesOf(true).filter(id => !isPatch(RECIPES[id].makes) || likely.includes(RECIPES[id].makes)); };
/** Before anybody looks. */
export function prepareTour(adventure: Adventure, player: Player, { plan, at }: Playing) {
  const { wear, level, likely } = standAt(plan, at);
  touring.add(adventure);
  adventure.give(player, { needle: 1, ...Object.fromEntries([...wear, ...likely].map(item => [item, 1])) });
  lift(adventure, player, level);
  wearAll(adventure, player, Object.fromEntries(wear.map(item => [wornIn(item), item])));
  if (!at) return;
  const board = withPockets(boardOf(adventure, player), pocketsAt(level));
  // By now they have a Ladybird on.
  lay(adventure, player, { ...board, pieces: [...board.pieces, ...(likely.includes('ladybird') ? [{ item: 'ladybird' as const, x: board.spaces[0]![0], y: board.spaces[0]![1], turn: 0 }] : [])] });
}
/** They learn it as in the game, and get one right away, because nobody wants to gather for it here. */
function bring(adventure: Adventure, player: Player, patches: readonly ItemId[]) {
  for (const patch of patches) {
    const recipe = recipeOf(patch);
    if (recipe) adventure.learnFor(player, recipe);
    if (!adventure.bag(player)[patch]) adventure.give(player, { [patch]: 1 });
  }
}
/** The step opens, once they look. */
export const openTour = (adventure: Adventure, player: Player, { plan, at }: Playing) => { bring(adventure, player, standAt(plan, at).first); };
/** What the bar asks for. open: the next step, with what it brings in gear and pockets. teach: one more patch. all: every patch of the steps before. foes: whom to fight. */
export function hearTour(adventure: Adventure, player: Player, { open, plan, teach, all, foes }: Record<string, unknown>) {
  if (!touring.has(adventure)) return;
  if (typeof foes === 'string') called.set(adventure, foes);
  if (typeof teach === 'string' && isItemId(teach) && isPatch(teach)) bring(adventure, player, [teach]);
  const order = readPlan(plan);
  if (!order) return;
  if (typeof all === 'number' && order.steps[all]) for (const patch of standAt(order, all).before) if (!adventure.bag(player)[patch]) adventure.give(player, { [patch]: 1 });
  if (typeof open !== 'number' || !order.steps[open]) return;
  const { wear, level, first } = standAt(order, open), fresh = wear.filter(item => !adventure.bag(player)[item]);
  lift(adventure, player, level);
  for (const item of fresh) { adventure.give(player, { [item]: 1 }); adventure.news('bag', { got: item }, player); }
  if (fresh.length) wearAll(adventure, player, Object.fromEntries(wear.map(item => [wornIn(item), item])));
  bring(adventure, player, first);
}
