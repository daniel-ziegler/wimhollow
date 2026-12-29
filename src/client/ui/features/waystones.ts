// A click on a waystone on the map: you dissolve into blue light, the screen goes light for a moment, and you come together again beside the stone. The rules are in rules/features/waystones.ts, and view/features/waystones.ts draws the light.
import { DISSOLVES, RETURNS, type WaystoneNews } from '../../../rules/features/waystones';
import { fightOf } from '../../fight';
import { hearWaystones, TRAVEL, travelsIn } from '../../waystones';
import type { StartScreen } from './screen';
import './waystones.css';

/** How long the screen takes to close before you go, how long the land there gets to be drawn, and when it opens in any case, in milliseconds. */
const SHUTS_MS = 260, DRAWS_MS = 250, OPENS_MS = 2500;

export const waystones: StartScreen = app => {
  const { game } = app, blink = document.createElement('div'), travels = travelsIn(game);
  let gone = 0, shuts = 0;
  blink.id = 'waystone-blink'; blink.hidden = true;
  document.getElementById('hud')!.prepend(blink);
  const opens = () => { clearTimeout(gone); clearTimeout(shuts); gone = 0; blink.classList.remove('shuts'); };
  const shut = () => { blink.hidden = false; void blink.offsetWidth; blink.classList.add('shuts'); };
  blink.addEventListener('transitionend', () => { if (!gone) blink.hidden = true; });
  TRAVEL.to = id => { if (!gone && !fightOf(game).isDown && !travels.has(game.you)) app.ask('waystones', { go: id }); };
  return {
    welcome() { opens(); travels.clear(); },
    news(news) {
      const heard = news as WaystoneNews, now = performance.now();
      if ('lit' in heard) { hearWaystones(game, heard); return; }
      if (!('who' in heard)) return;
      const you = heard.who === game.you, arrives = heard.now === 'arrives';
      // Whoever arrives waits until the screen is open again.
      travels.set(heard.who, { arrives, at: now + (arrives && you ? DRAWS_MS : 0) });
      if (!you) return;
      if (arrives) setTimeout(opens, DRAWS_MS); else { shuts = window.setTimeout(shut, DISSOLVES - SHUTS_MS); gone = window.setTimeout(opens, OPENS_MS); }
    },
    still() { const way = travels.get(game.you); return !!way && performance.now() - way.at < (way.arrives ? RETURNS * 0.7 : OPENS_MS); },
  };
};
