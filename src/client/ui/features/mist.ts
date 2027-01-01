// While you sleep outside the mist, nothing you press does anything. Then you wake up and wonder.
import type { MistNews } from '../../../rules/features/mist';
import { LIGHT_AT } from '../../market-place';
import { companionOf } from '../../companion';
import { hasMender } from '../../../rules/mender';
import { mistOf } from '../../mist';
import { wimText } from '../../wim-lines';
import { moments } from '../moments';
import type { StartScreen } from './screen';

/** The light, as the card shows it: a warm spark with a soft glow. It is no item, so nobody can lose it. */
const PICTURE = `<img src="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g"><stop offset=".3" stop-color="#ffc85a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb03a" stop-opacity="0"/></radialGradient></defs><circle cx="32" cy="34" r="29" fill="url(#g)"/><path d="M33 12c3 9 14 13 14 25a15 15 0 0 1-30 0c0-7 4-9 6-14 3 2 4 4 4 6 4-4 6-10 6-17Z" fill="#ffb544" stroke="#c4702c" stroke-width="2" stroke-linejoin="round"/><path d="M32 27c2 5 7 7 7 13a7 7 0 0 1-14 0c0-5 5-7 7-13Z" fill="#fff3c4"/></svg>')}" alt="" draggable="false">`;

/** From how far away you can take the light in the temple, in tiles, and how long Wim then waits with what it says, in milliseconds. */
const REACH = 2.6, AFTER = 1700;

export const mist: StartScreen = app => {
  const mine = mistOf(app.game), wim = companionOf(app.game), still = () => mine.still(performance.now());
  let slept = false, saysAt: number | null = null;
  return {
    welcome() { mine.clear(); slept = false; saysAt = null; },
    news(news) {
      const said = news as MistNews;
      if ('asleep' in said) mine.fell(said.asleep, performance.now());
      else if ('light' in said) { mine.light = new Set(said.light); mine.told = true; mine.clearedAt = said.cleared ? -Infinity : null; }
      else if ('clears' in said) mine.clears(said.clears, performance.now());
      else if (app.game.land.map.market) { moments.tell({ title: hasMender(app.game.land.map) ? 'You got a light!' : 'You found a light!', rows: [{ picture: PICTURE, name: hasMender(app.game.land.map) ? 'A ball of glowing yarn' : 'A light from the old temple' }] }); saysAt = performance.now() + AFTER; }
      else moments.tell({ title: 'You got a light!', rows: [{ picture: PICTURE, name: 'The Wartlock’s light', text: 'Carry it into the mist before the mountain to clear the way' }], after: 'A path to the mountain has appeared by the waterfall.' });
    },
    frame() { const now = still(); if (slept && !now) app.say('What happened in there?'); slept = now;
      if (saysAt !== null && performance.now() >= saysAt && wim.here) { saysAt = null; wim.remarks({ text: wimText('light.found'), needs: [] }); } },
    offer() {
      if (!mine.waits || hasMender(app.game.land.map)) return null;
      const { x, z } = LIGHT_AT, far = Math.hypot(x - app.game.position.x, z - app.game.position.z);
      return far > REACH ? null : { word: 'Take', name: 'Light', far: Math.max(0, far - 1), at: { x, y: 2.1, z }, use: () => app.ask('mist', { take: true }) };
    },
    still, press: still, key: still,
  };
};
