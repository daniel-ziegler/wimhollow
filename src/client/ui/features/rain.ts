// The page for trying a rainy day (SHOW=rain): it begins on a dry day, the rain comes a moment later, and buttons go to the next rainy or dry day, or to the next morning, when a rain chain waters its plot. The weather itself is in rules/rain.ts and view/features/rain.ts.
import { RAIN_CHAIN } from '../../../rules/crops';
import { dayOf } from '../../../rules/daytime';
import { nextDay } from '../../../rules/rain';
import { jumpTo, moment } from '../../view/sky';
import { TRY } from '../../address';
import { side, type StartScreen } from './screen';
import './rain.css';

/** Times of day to go to, in milliseconds since dawn: the middle of the day, and dusk. The first rain comes this long after you arrive. */
const NOON = 6 * 60_000, MORNING = RAIN_CHAIN.at - 4000, EVENING = 10.8 * 60_000, FIRST = 6000;
const DAYS = [
  { name: 'Rainy day', rainy: true, at: NOON }, { name: 'Rainy evening', rainy: true, at: EVENING }, { name: 'Dry day', rainy: false, at: NOON }, { name: 'Next morning', rainy: false, at: MORNING },
] as const;

export const rain: StartScreen = app => {
  if (!TRY.includes('show=rain')) return {};
  const box = document.createElement('div'); box.className = 'rain-try';
  const go = (which: (typeof DAYS)[number]) => {
    const to = nextDay(moment(), which.rainy, which.at);
    jumpTo(to);
    app.ask('rain', { dry: !which.rainy, today: dayOf(to) });
    for (const [i, b] of buttons.entries()) b.setAttribute('aria-pressed', String(DAYS[i] === which));
  };
  let first: ReturnType<typeof setTimeout> | undefined;
  const buttons = DAYS.map(which => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = which.name;
    b.addEventListener('click', () => { clearTimeout(first); go(which); b.blur(); });
    return b;
  });
  box.append(...buttons); side().append(box);
  let begun = false;
  return { welcome() { if (begun) return; begun = true; go(DAYS[2]); first = setTimeout(() => go(DAYS[0]), FIRST); } };
};
