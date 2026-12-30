// The buttons of the page for trying how a chest opens (/?test=chest-open): what is in it, day or night, and filling it at once. The chests are in rules/features/chest-try.ts.
import { middleOf } from '../../../rules/daytime';
import { HAULS, type HaulId } from '../../../rules/features/chest-try';
import { query, TRY } from '../../address';
import { keepTime } from '../../view/sky';
import { side, type App, type Screen } from './screen';
import './look-try.css';
import './chest-try.css';

export const CHESTS = TRY.includes('show=chests');

export function chestTry(app: App): Screen {
  const panel = document.createElement('details'), title = document.createElement('summary');
  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { b.blur(); act(); }); return b; };
  const row = (all: HTMLElement[]) => { const line = document.createElement('div'); line.style.flexWrap = 'wrap'; line.append(...all); return line; };
  let haul: HaulId = 'camp', night = query.get('time') === 'night';
  const show = () => { for (const [id, b] of hauls) b.setAttribute('aria-pressed', String(id === haul)); day.setAttribute('aria-pressed', String(!night)); dark.setAttribute('aria-pressed', String(night)); };
  const hauls = (Object.keys(HAULS) as HaulId[]).map(id => [id, button(HAULS[id].name, () => { haul = id; app.ask('testing', { chests: id }); show(); })] as const);
  const light = (late: boolean) => { night = late; keepTime(middleOf(late ? 'night' : 'day')); show(); };
  const day = button('Day', () => light(false)), dark = button('Night', () => light(true));
  show();
  panel.className = 'look-try chest-try'; title.textContent = 'Chest';
  // On a phone it would cover what there is to see.
  panel.open = !matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  panel.append(title, row(hauls.map(([, b]) => b)), row([day, dark]), row([button('Fill the nearest chest', () => app.ask('testing', { chests: 'fill' }))]));
  side().append(panel);
  return {};
}
