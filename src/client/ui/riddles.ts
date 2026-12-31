// The page of the old spirit's shop with what it knows: where to find things, as riddles about the areas that you have been to. ui/features/weapon-maps.ts has the window around it.
import { holds, itemInfo } from '../../rules/items';
import { knowledgeOf, placesOf, RIDDLE_IDS, RIDDLE_PRICE, type RiddleId } from '../../rules/riddles';
import type { Game } from '../game';
import { riddlesOf } from '../riddles';
import { picture } from './pictures';

const HOW = { mine: 'To mine', pick: 'To pick' } as const;
/** How many of its areas they have been to. */
const seenOf = (game: Game, id: RiddleId) => { const { been } = riddlesOf(game); return placesOf(id).filter(place => been.includes(place)).length; };
export const isRiddleOwn = (game: Game, id: RiddleId) => riddlesOf(game).own.includes(id);
export const firstRiddle = (game: Game): RiddleId => RIDDLE_IDS.find(id => seenOf(game, id) > 0) ?? RIDDLE_IDS[0]!;

export function riddlePocket(game: Game, id: RiddleId, on: boolean, tick: string): string {
  const own = isRiddleOwn(game, id), seen = seenOf(game, id);
  return `<button type="button" class="${own ? 'own' : 'sold'}" data-riddle="${id}" aria-pressed="${on}"><i class="art">${picture(id, false, true)}${own ? `<b>${tick}</b>` : ''}</i><span><small>${HOW[knowledgeOf(id).how]}</small><strong>${itemInfo(id).name}</strong>${own ? '<em>He told you</em>' : seen ? '' : '<em class="none-yet">Not where you have been</em>'}</span></button>`;
}
/** back: the button to the list. rows: the lines of a price. */
export function riddleDetails(game: Game, id: RiddleId, back: string, rows: string): string {
  const { been } = riddlesOf(game), { riddles, also, how } = knowledgeOf(id), own = isRiddleOwn(game, id), places = placesOf(id), known = places.filter(place => been.includes(place)), far = places.length - known.length;
  const lines = [
    ...known.map(place => (own ? `<li><q>${riddles[place]}</q></li>` : '<li class="kept"><b>…</b><span>He knows something about a region you have been to.</span></li>')),
    ...Array.from({ length: far }, () => '<li class="far"><b>? ? ?</b><span>You haven’t been to this region yet.</span></li>'),
  ].join('');
  const foot = own ? `<p>${far ? 'He tells you the rest once you have been there. You don’t pay again.' : 'That is all he knows about it.'}</p>`
    : `<h4>What he wants for it</h4><ul>${rows}</ul>${known.length ? '' : '<p class="danger">You haven’t been anywhere that has it, so he won’t tell you yet.</p>'}<button type="button" class="buy" data-ask="${id}" ${known.length && holds(game.bag, RIDDLE_PRICE) ? '' : 'disabled'}>Ask where it is</button>`;
  return `${back}<div class="tells"><header>${picture(id, false, true)}<div><h3>${itemInfo(id).name}</h3><p>${HOW[how]}</p></div></header><ul class="riddles">${lines}</ul>${own && also ? `<p class="also">${also}</p>` : ''}</div><div class="foot">${foot}</div>`;
}
