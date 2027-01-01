// The page for looking at a place with a new look (/?test=crystal-night, springs-meadow and brook-flowers): before or new, day or night, and other spots there. The looks themselves are in view/prettier.ts.
import { middleOf } from '../../../rules/daytime';
import { query, TEST, TRY } from '../../address';
import { PRETTIER, type Prettier } from '../../view/prettier';
import { keepTime } from '../../view/sky';
import { side, type App, type Screen } from './screen';
import './look-try.css';

type Spot = readonly [x: number, z: number];
const LOOKS: Record<Prettier, { readonly name: string; readonly spots: readonly Spot[] }> = {
  crystals: { name: 'Crystal Ravine', spots: [[14.6, -272.7], [34.1, -285.5], [-3.4, -264.3]] },
  springs: { name: 'Hot Springs', spots: [[117, -214.6], [123.7, -195.6], [130.1, -228.8]] },
  brook: { name: 'Boulder Brook', spots: [[281.5, 482.8], [258, 494], [300, 560]] },
};
const which = (Object.keys(LOOKS) as Prettier[]).find(id => TRY.includes(`show=look-${id}`));
export const LOOKING = TEST !== null && which !== undefined;
const BEFORE = LOOKING && query.has('before');
// Before anything is drawn, because the plants of a place are only made once.
if (which && BEFORE) PRETTIER[which] = false;

export function lookTry(app: App): Screen {
  const id = which!, { name, spots } = LOOKS[id], panel = document.createElement('details'), title = document.createElement('summary');
  let night = query.get('time') === 'night', before = BEFORE;
  /** Opens the page again as it is now, here or at another spot. */
  const open = ([x, z]: Spot) => {
    const all = new URLSearchParams(location.search);
    all.set('at', `${x.toFixed(1)},${z.toFixed(1)}`); all.set('time', night ? 'night' : 'day');
    if (before) all.set('before', ''); else all.delete('before');
    location.replace(`?${all}`);
  };
  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { b.blur(); act(); }); return b; };
  const row = (...all: HTMLElement[]) => { const line = document.createElement('div'); line.append(...all); return line; };
  const show = () => { was.setAttribute('aria-pressed', String(before)); now.setAttribute('aria-pressed', String(!before)); day.setAttribute('aria-pressed', String(!night)); dark.setAttribute('aria-pressed', String(night)); };
  const look = (old: boolean) => {
    if (old === before) return;
    before = old;
    // Light changes at once. Plants are made when a place loads.
    if (id === 'crystals') PRETTIER.crystals = !old; else open([app.game.position.x, app.game.position.z]);
    show();
  };
  const light = (late: boolean) => { night = late; keepTime(middleOf(late ? 'night' : 'day')); show(); };
  const was = button('Before', () => look(true)), now = button('New', () => look(false)), day = button('Day', () => light(false)), dark = button('Night', () => light(true));
  show();
  panel.className = 'look-try'; title.textContent = name;
  // On a phone it would cover what there is to see.
  panel.open = !matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  panel.append(title, row(was, now), row(day, dark), row(...spots.map((at, i) => button(`Spot ${i + 1}`, () => open(at)))));
  side().append(panel);
  return {};
}
