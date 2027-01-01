// The list of the teacher of patches, in the window of Burlwick's shop (features/weapon-maps.ts), because it works the same way: what you can have on the left, one of it with all that it does on the right.
import { plainOf } from '../../rules/features/kinds';
import { holds, itemInfo, RECIPES, type Items, type RecipeId } from '../../rules/items';
import { TAUGHT, teacherOf } from '../../rules/patch-ways';
import { BIOMES } from '../../rules/weapon-maps';
import type { Game } from '../game';
import { laterParts, taughtNow } from '../patch-teacher';
import { picture } from './pictures';
import { kindLine, tipBody } from './tip';
import { withWords } from './words';

export const TEACHER = { title: 'Patches', sub: 'Bring what a patch is made of. Once it’s sewn, you can craft more of it yourself.' } as const;
const canSew = (game: Game, id: RecipeId) => !teacherOf(id) && holds(game.bag, RECIPES[id].needs);
/** What you can have sewn now comes first, then the rest in its order, and the tricks of enemies last. */
export function patchesInOrder(game: Game): RecipeId[] { const rank = (id: RecipeId) => (teacherOf(id) ? 2 : canSew(game, id) ? 0 : 1); return taughtNow(game).sort((a, b) => rank(a) - rank(b)); }
const veteran = (id: RecipeId) => { const kind = teacherOf(id); return kind ? `Veteran ${plainOf(kind).one}` : ''; };
function pocket(game: Game, id: RecipeId, on: boolean): string {
  const foe = veteran(id), ready = canSew(game, id);
  return `<button type="button" class="${foe ? 'own' : 'sold'}" data-map="" data-patch="${id}" aria-pressed="${on}"><i class="art">${picture(id, false, true)}</i><span><strong>${itemInfo(id).name}</strong><em class="${foe || ready ? '' : 'short'}">${foe ? `Beat a ${foe}` : ready ? 'Ready to sew' : 'Materials missing'}</em></span></button>`;
}
export const patchList = (game: Game, now: RecipeId | null): string[] => [...patchesInOrder(game).map(id => pocket(game, id, id === now)), ...laterParts(game).map(o => `<button type="button" class="far" disabled><span><strong>${TAUGHT[o].length} more</strong><em>Visit ${BIOMES[o].replace(/^The /, 'the ').replace(/^Foot /, 'the Foot ')} first</em></span></button>`)];
export function patchDetails(game: Game, id: RecipeId | null, back: string, rows: (needs: Items) => string): string {
  if (!id) return '<p class="none">You know every patch that there is to learn here for now.</p>';
  const foe = veteran(id), { needs } = RECIPES[id];
  const foot = foe ? `<p>Only an enemy can teach you this. Beat a ${foe} or a stronger one, and you know the recipe.</p>` : `<button type="button" class="buy" data-sew="${id}" ${canSew(game, id) ? '' : 'disabled'}>Have it sewn</button>`;
  return `${back}<div class="tells"><header>${picture(id, false, true)}<div><h3>${itemInfo(id).name}</h3><p>${kindLine(id)}</p></div></header><div class="tip-text">${withWords(tipBody(id, false))}</div><h4>${foe ? 'What the recipe needs' : 'What it’s made of'}</h4><ul>${rows(needs)}</ul></div><div class="foot">${foot}</div>`;
}
