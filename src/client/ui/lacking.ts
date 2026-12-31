// How a recipe looks that you have learned but lack something for, between full color on a raised tile, which is what you can craft now, and the gray shapes of what isn't learned yet (unlearned.ts).
// Three ways to choose from, with ?lacks= in the address: wash (the line drawing over a light wash of its colors, which is what shows without it), pale (its own colors, but paler), and sign (full color, with what is missing in the corner).
import type { ItemId } from '../../rules/items';
import { OURS, query } from '../address';
import { picture } from './pictures';
import './lacking.css';

const LOOKS = ['pale', 'wash', 'sign'] as const;
const asked = OURS ? new URLSearchParams(location.search).get('lacks') ?? query.get('lacks') : null;
/** ?compare: a small box switches between the three while the window is open. */
const COMPARES = OURS && query.has('compare');
document.documentElement.dataset.lacks = LOOKS.find(look => look === asked) ?? 'wash';
const { lacks } = document.documentElement.dataset;

const signOf = (missing: readonly ItemId[]) => missing.length ? `<em class="missing" aria-hidden="true">${missing.slice(0, 2).map(item => picture(item, false, true)).join('')}${missing.length > 2 ? `<b>+${missing.length - 2}</b>` : ''}</em>` : '';

/** missing: what there isn't enough of, the scarcest to see first. */
export function lackingPicture(makes: ItemId, missing: readonly ItemId[]): string {
  // All of it at once, and lacking.css shows what belongs to the look that is picked.
  if (COMPARES) return `${picture(makes) + picture(makes, true, true)}${signOf(missing)}`;
  if (lacks === 'wash') return picture(makes) + picture(makes, true, true);
  if (lacks === 'sign') return picture(makes) + signOf(missing);
  return picture(makes);
}

if (COMPARES) {
  const NAMES: Record<(typeof LOOKS)[number], string> = { wash: 'Pale wash', pale: 'Paler colors', sign: 'What’s missing' }, box = document.createElement('div');
  box.id = 'compare-looks';
  const show = (look: string | undefined) => { for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.look === look)); };
  for (const look of ['wash', 'pale', 'sign'] as const) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.look = look; b.textContent = NAMES[look];
    // The address goes along with every comment, so it says which one was showing.
    b.addEventListener('click', () => { document.documentElement.dataset.lacks = look; const here = new URL(location.href); here.searchParams.set('lacks', look); history.replaceState(null, '', here); show(look); b.blur(); });
    box.append(b);
  }
  show(lacks); document.body.append(box);
}
