// Keeps you standing for a moment after the mist has led you back.
import { mistOf } from '../../mist';
import type { StartScreen } from './screen';

export const mist: StartScreen = app => {
  const mine = mistOf(app.game);
  return {
    welcome() { mine.clear(); },
    news(news) { if ((news as { back?: unknown }).back === true) mine.back(performance.now()); },
    still: () => mine.still(performance.now()),
  };
};
