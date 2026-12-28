// While you sleep outside the mist, nothing you press does anything. Then you wake up and wonder.
import type { MistNews } from '../../../rules/features/mist';
import { mistOf } from '../../mist';
import { moments } from '../moments';
import type { StartScreen } from './screen';

/** The light, as the card shows it: a warm spark with a soft glow. It is no item, so nobody can lose it. */
const PICTURE = `<img src="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g"><stop offset=".3" stop-color="#ffc85a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb03a" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="34" r="29" fill="url(#g)"/><path d="M33 12c3 9 14 13 14 25a15 15 0 0 1-30 0c0-7 4-9 6-14 3 2 4 4 4 6 4-4 6-10 6-17Z" fill="#ffb544" stroke="#c4702c" stroke-width="2" stroke-linejoin="round"/><path d="M32 27c2 5 7 7 7 13a7 7 0 0 1-14 0c0-5 5-7 7-13Z" fill="#fff3c4"/></svg>')}" alt="" draggable="false">`;

export const mist: StartScreen = app => {
  const mine = mistOf(app.game), still = () => mine.still(performance.now());
  let slept = false;
  return {
    welcome() { mine.clear(); slept = false; },
    news(news) {
      const said = news as MistNews;
      if ('asleep' in said) mine.fell(said.asleep, performance.now());
      else if ('light' in said) { mine.light = new Set(said.light); mine.clearedAt = said.cleared ? -Infinity : null; }
      else if ('clears' in said) mine.clears(said.clears, performance.now());
      else moments.tell({ title: 'You got a light!', rows: [{ picture: PICTURE, name: 'The Wartlock’s light', text: 'Carry it into the mist before the mountain to clear the way' }], after: 'A path to the mountain has appeared by the waterfall.' });
    },
    frame() { const now = still(); if (slept && !now) app.say('What happened in there?'); slept = now; },
    still, press: still, key: still,
  };
};
