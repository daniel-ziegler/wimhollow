// A click on a waystone on the map: the screen closes like an eye, and opens again where it stands. The rules are in rules/features/waystones.ts.
import type { WaystoneNews } from '../../../rules/features/waystones';
import type { WaystoneId } from '../../../rules/waystones';
import { fightOf } from '../../fight';
import { hearWaystones, TRAVEL } from '../../waystones';
import type { StartScreen } from './screen';
import './waystones.css';

/** How long the screen takes to close before you go, how long the land there gets to be drawn, and when it opens in any case, in milliseconds. */
const SHUTS_MS = 200, DRAWS_MS = 250, OPENS_MS = 1500;

export const waystones: StartScreen = app => {
  const { game } = app, blink = document.createElement('div');
  let gone = 0;
  blink.id = 'waystone-blink'; blink.hidden = true;
  document.getElementById('hud')!.prepend(blink);
  const opens = () => { clearTimeout(gone); gone = 0; blink.classList.remove('shuts'); };
  blink.addEventListener('transitionend', () => { if (!gone) blink.hidden = true; });
  TRAVEL.to = (id: WaystoneId) => {
    if (gone || fightOf(game).isDown) return;
    blink.hidden = false; void blink.offsetWidth; blink.classList.add('shuts');
    setTimeout(() => app.ask('waystones', { go: id }), SHUTS_MS);
    gone = window.setTimeout(opens, OPENS_MS);
  };
  return {
    welcome: opens,
    news(news) {
      const heard = news as WaystoneNews;
      if ('lit' in heard) hearWaystones(game, heard); else if ('went' in heard) setTimeout(opens, DRAWS_MS); else opens();
    },
  };
};
