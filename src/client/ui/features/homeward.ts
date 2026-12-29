// The small button beside the bar for whoever has the Homeward Button. A click or H takes them home after a few seconds of standing still, and once more stops it. The rules are in rules/features/homeward.ts.
import { HOMEWARD, type HomewardNews, type Stopped } from '../../../rules/features/homeward';
import { fightOf } from '../../fight';
import { hands } from '../../hands';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import './homeward.css';

const WHY: Readonly<Record<Stopped, string>> = { fight: 'You can’t go home in the middle of a fight.', walk: 'Stand still to go home.', ride: 'You can’t go home from a canoe.', end: '' };
/** How long before you go the screen turns white, how long it stays so once you are there, so that the land is drawn, and after how long it opens in any case. In milliseconds. */
const SHUTS_MS = 650, STAYS_MS = 200, OPENS_MS = 1900;

export const homeward: StartScreen = app => {
  const { game } = app, fight = fightOf(game), hud = document.getElementById('hud')!, button = document.createElement('button'), bar = document.createElement('div'), blink = document.createElement('div');
  /** Since when you are on your way, and since when the screen is closed. */
  let since: number | null = null, shut: number | null = null, fighting = false;
  button.id = 'homeward'; button.type = 'button'; button.hidden = true; button.setAttribute('aria-label', 'Go home');
  button.innerHTML = `${picture('homeward_button', false, true)}<kbd>H</kbd>`;
  bar.id = 'going-home'; bar.hidden = true; bar.setAttribute('role', 'status'); bar.innerHTML = '<span>Going home</span><i></i>';
  blink.id = 'blink'; blink.hidden = true;
  hud.prepend(blink); hud.append(button, bar);

  const has = () => !!game.bag.homeward_button;
  function press() { app.ask('homeward', { go: since === null }); }
  function begin() { since = performance.now(); bar.hidden = false; }
  function end() { since = null; bar.hidden = true; app.pin(bar, null); button.style.removeProperty('--gone'); button.classList.remove('goes'); }
  function opens() { shut = null; blink.classList.remove('shuts'); }
  // A tap goes home, so for fingers no tooltip covers the way.
  function show() { button.hidden = !has(); if (hands.touch) delete button.dataset.tip; else button.dataset.tip = 'homeward_button'; button.classList.toggle('rests', fighting || fight.isDown); }
  button.addEventListener('click', () => { press(); button.blur(); });
  blink.addEventListener('transitionend', () => { if (shut === null) blink.hidden = true; });

  return {
    welcome() { end(); opens(); show(); },
    changed: show,
    news(news) {
      const { who, goes, stopped, home, fight: now } = news as HomewardNews;
      if (who !== undefined && who !== game.you) return;
      if (now !== undefined) fighting = now;
      if (goes) begin();
      if (stopped) { end(); opens(); if (WHY[stopped] && !fight.isDown) app.say(WHY[stopped]); }
      // You are home. A moment more, so that the land there is drawn.
      if (home) { end(); setTimeout(opens, STAYS_MS); }
      show();
    },
    key(code) { if (code !== 'KeyH' || !has()) return false; press(); return true; },
    frame(now) {
      button.classList.toggle('rests', fighting || fight.isDown);
      if (shut !== null && now - shut > OPENS_MS) opens();
      if (since === null) return;
      const gone = Math.min(1, (now - since) / HOMEWARD.goes);
      button.classList.add('goes');
      for (const one of [button, bar]) one.style.setProperty('--gone', gone.toFixed(3));
      app.pin(bar, { x: game.position.x, y: 0, z: game.position.z });
      if (shut === null && now - since > HOMEWARD.goes - SHUTS_MS) { shut = now; blink.hidden = false; void blink.offsetWidth; blink.classList.add('shuts'); }
    },
  };
};
