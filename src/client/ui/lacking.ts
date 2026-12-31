// How a recipe looks that you have learned but lack something for, between full color on a raised tile, which is what you can craft now, and the gray shapes of what isn't learned yet (unlearned.ts).
// Three ways to choose from, with ?lacks= in the address: wash (the line drawing over a light wash of its colors, which is what shows without it), pale (its own colors, but paler), and sign (full color, with what is missing in the corner).
import type { ItemId } from '../../rules/items';
import { OURS } from '../address';
import { picture } from './pictures';
import './lacking.css';

const LOOKS = ['pale', 'wash', 'sign'] as const;
const asked = OURS ? new URLSearchParams(location.search).get('lacks') : null;
document.documentElement.dataset.lacks = LOOKS.find(look => look === asked) ?? 'wash';
const { lacks } = document.documentElement.dataset;

/** missing: what there isn't enough of, the scarcest to see first. */
export function lackingPicture(makes: ItemId, missing: readonly ItemId[]): string {
  if (lacks === 'wash') return picture(makes) + picture(makes, true, true);
  if (lacks === 'sign') return `${picture(makes)}${missing.length ? `<em class="missing" aria-hidden="true">${missing.slice(0, 2).map(item => picture(item, false, true)).join('')}${missing.length > 2 ? `<b>+${missing.length - 2}</b>` : ''}</em>` : ''}`;
  return picture(makes);
}
