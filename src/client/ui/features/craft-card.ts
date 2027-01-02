// Beside the board: crafting patches right there, wherever someone is (sewnAnywhere in rules/features/crafting.ts). One button, which opens into the patches that this person knows, and under them what the chosen one takes. What was crafted is in hand at once.
import { enoughFor } from '../../../rules/features/crafting';
import { NOT_CRAFTING } from '../../../rules/features/in-combat';
import { ITEMS, listItems, RECIPES, type ItemId, type RecipeId } from '../../../rules/items';
import { RESTING } from '../../../rules/patch-ways';
import { PLACES } from '../../../rules/patch-places';
import { isPatch, mostOf, type Board } from '../../../rules/patchwork';
import { canSew } from '../../sewing';
import { drawnIn } from '../drawn';
import { placesOf } from '../item-effects';
import { gainOf } from '../pick-gain';
import { picture } from '../pictures';
import { inOrder } from '../recipe-order';
import type { App } from './screen';
import './pick-card.css';
import './craft-card.css';

/** So long to wait for the answer to a craft, in milliseconds. */
const ANSWER_MS = 4000;
let waiting = 0;
/** Takes a patch in hand as soon as the bag has it. The board sets it, because the workbench, the recipe book and the card beside the board all end there. */
export const held: { take(item: ItemId): void } = { take() {} };
/** Crafts a patch away from a workbench. */
export function craftPatch(app: App, id: RecipeId) {
  if (performance.now() < waiting) return;
  waiting = performance.now() + ANSWER_MS;
  app.ask('crafting', { make: id, count: 1 });
}
const answers = new Set<(made: boolean) => void>();
/** An answer to a craft came. Whether it was one of these. */
export function patchCrafted(made: RecipeId | null): boolean {
  if (performance.now() >= waiting) return false;
  waiting = 0;
  for (const answer of answers) answer(made !== null);
  return true;
}

const CHEVRON = '<svg class="turns" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

/** Puts the card above the list of pieces. now: the board, and whether a fight keeps it shut. */
export function craftCard(app: App, before: Element, now: () => { fights: boolean; board: Board }) {
  const { game } = app, card = document.createElement('div');
  card.className = 'picks crafts-patch'; card.hidden = true; card.setAttribute('role', 'group'); card.setAttribute('aria-label', 'Craft a patch');
  before.before(card);
  let open = false, chosen: RecipeId | null = null;
  /** Every patch that they know and have room for, in the order of the recipe book. */
  const all = (): RecipeId[] => inOrder(game.recipes).filter(id => { const { makes } = RECIPES[id]; return isPatch(makes) && (game.bag[makes] ?? 0) < mostOf(makes) && !(PLACES.on !== 'off' && RESTING.has(makes)); });
  const needs = (id: RecipeId, board: Board) => listItems(RECIPES[id].needs).map(([item, wanted]) => {
    const has = game.bag[item] ?? 0, on = isPatch(item) ? board.pieces.filter(p => p.item === item).length : 0, sewn = has >= wanted && has - on < wanted, says = has < wanted ? placesOf(item) : sewn ? 'Comes off your patchwork' : '';
    return `<li class="${has >= wanted ? 'enough' : ''}" data-tip="${item}">${picture(item)}<span>${ITEMS[item].name}${says ? `<small>${says}</small>` : ''}</span><b>${has}/${wanted}</b></li>`;
  }).join('');
  const drawn = drawnIn(card), parts = (): string[] => {
    const { fights, board } = now(), known = canSew(game) && game.gear ? all() : [];
    // The very first patch goes on the board before anything else comes up.
    if (!known.length || (!board.pieces.some(p => isPatch(p.item)) && listItems(game.bag).some(([item]) => isPatch(item)))) return [];
    const ready = known.filter(id => enoughFor(game.bag, id) > 0), weapon = game.worn.weapon;
    const head = `<button type="button" class="opens" data-sews="open" aria-expanded="${open}"><span>Craft a patch</span>${ready.length ? `<b aria-label="${ready.length} you can craft now">${ready.length}</b>` : ''}${CHEVRON}</button>`;
    if (!open) return [head];
    if (!chosen || !known.includes(chosen)) chosen = ready[0] ?? known[0]!;
    const { makes } = RECIPES[chosen], can = ready.includes(chosen), gain = weapon ? gainOf(weapon, makes) : '';
    return [head, `<div class="known">${[...ready, ...known.filter(id => !ready.includes(id))].map(id => `<button type="button" class="${ready.includes(id) ? '' : 'lacks'}" data-shows="${id}" data-tip="${RECIPES[id].makes}" aria-label="${ITEMS[RECIPES[id].makes].name}${ready.includes(id) ? '' : ', something is missing'}" aria-pressed="${id === chosen}">${picture(RECIPES[id].makes)}</button>`).join('')}</div>`,
      `<div class="next"><span class="of" tabindex="0" data-tip="${makes}">${picture(makes)}</span><div><b>${ITEMS[makes].name}</b>${gain ? `<span class="gain">${gain}</span>` : ''}</div></div>`, `<ul>${needs(chosen, board)}</ul>`,
      `<button type="button" class="take" data-sews="craft" ${can && !fights ? '' : 'disabled'}>${can || fights ? 'Craft' : 'Something is missing'}</button>${fights ? `<p class="how">${NOT_CRAFTING}</p>` : ''}`];
  };
  const draw = () => { if (!card.closest('#bag')?.checkVisibility()) return; const all = parts(); card.hidden = !all.length; drawn.draw(all); };
  card.addEventListener('click', event => {
    const at = (event.target as Element).closest<HTMLElement>('[data-shows], [data-sews]');
    if (!at) return;
    if (at.dataset.shows) chosen = at.dataset.shows as RecipeId;
    else if (at.dataset.sews === 'open') open = !open;
    else if (chosen) craftPatch(app, chosen);
    draw();
    // On a phone the button would be below the edge of the screen.
    if (open) card.querySelector('.take')?.scrollIntoView({ block: 'nearest' });
  });
  // It folds up again, so that the patch in hand and the board have the room.
  answers.add(made => { if (made) { open = false; chosen = null; } draw(); });
  return draw;
}
