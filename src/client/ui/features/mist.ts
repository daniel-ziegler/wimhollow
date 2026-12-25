// While you sleep outside the mist, nothing you press does anything. Then you wake up and wonder.
import { mistOf } from '../../mist';
import type { StartScreen } from './screen';

export const mist: StartScreen = app => {
  const mine = mistOf(app.game), still = () => mine.still(performance.now());
  let slept = false;
  return {
    welcome() { mine.clear(); slept = false; },
    news(news) { const { asleep } = news as { asleep?: unknown }; if (typeof asleep === 'number') mine.fell(asleep, performance.now()); },
    frame() { const now = still(); if (slept && !now) app.say('What happened in there?'); slept = now; },
    still, press: still, key: still,
  };
};
