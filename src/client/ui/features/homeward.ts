// The small button beside the bar for whoever has the Homeward Button. A click or H takes them home after a few seconds of standing still, and once more stops it. Whoever has no home yet chooses it on the map first, with the card that this puts on it. The rules are in rules/features/homeward.ts.
import { isFor, KEY } from '../../keys';
import { HOMEWARD, MOVES, type HomewardNews, type Stopped, type Unfit } from '../../../rules/features/homeward';
import { itemInfo, listItems } from '../../../rules/items';
import { HOME, type Why } from '../../home';
import { goesSoon, onceThere, veil } from '../../bound';
import { revivedOn } from '../../../rules/waterfall';
import { fightOf } from '../../fight';
import { hands } from '../../hands';
import { moments } from '../moments';
import { picture } from '../pictures';
import { WHOLE } from '../../played';
import { hasSpirit, SPIRIT_NAME } from '../../../rules/stump-spirit';
import type { StartScreen } from './screen';
import './homeward.css';

const WHY: Readonly<Record<Stopped, string>> = { fight: 'You can’t go home in the middle of a fight.', walk: 'Stand still to go home.', ride: 'You can’t go home from a canoe.', end: '' };
/** Why your home can't be where you tapped. */
const UNFIT: Readonly<Record<Unfit, string>> = { unseen: 'You haven’t been there yet.', solid: 'There is no room to stand there.', closed: 'The way there isn’t open yet.', boss: 'That is too close to something big.', enemies: 'Enemies live there.', puzzle: 'There is a puzzle there.' };
/** How long before you go the screen turns white, when its light covers everything, how long it stays so at least once you are there, how long it waits for the land there to be drawn, and after how long it opens in any case. In milliseconds. */
const SHUTS_MS = 650, COVERS_MS = 600, STAYS_MS = 200, WAITS_MS = 3000, OPENS_MS = 4500;

export const homeward: StartScreen = app => {
  const { game } = app, fight = fightOf(game), hud = document.getElementById('hud')!, button = document.createElement('button'), bar = document.createElement('div'), blink = document.createElement('div');
  /** Since when you are on your way, and since when the screen is closed. */
  let since: number | null = null, shut: number | null = null, fighting = false, waits = () => {};
  button.id = 'homeward'; button.type = 'button'; button.hidden = true; button.setAttribute('aria-label', 'Go home');
  button.innerHTML = `${picture('homeward_button', false, true)}<kbd>${KEY.home}</kbd>`;
  bar.id = 'going-home'; bar.hidden = true; bar.setAttribute('role', 'status'); bar.innerHTML = '<span>Going home</span><i></i>';
  blink.id = 'blink'; blink.hidden = true;
  hud.prepend(blink); hud.append(button, bar);

  const card = document.createElement('div');
  card.className = 'home-card'; card.setAttribute('role', 'status');
  /** What the card on the map says, and what it asks. no: why the last place that you tapped isn't good. */
  function say(no?: Unfit) {
    const { picking } = HOME, press = hands.touch ? 'Tap' : 'Click';
    if (!picking) return;
    const { why, at } = picking, price = why === 'moves' ? `<span class="price">${listItems(MOVES).map(([item, many]) => `<i title="${itemInfo(item).name}">${picture(item, false, true)}${many}</i>`).join('')}</span>` : '';
    card.innerHTML = at ? `<div><h3>Make this your home?</h3><p>${why === 'moves' ? `${hasSpirit(game.land.map) ? SPIRIT_NAME : 'Ondalo'} wants this for it:` : 'You choose once. Moving it later costs something.'}</p></div>${price}<button type="button" data-yes>Yes</button>`
      : `<div><h3>Choose your home</h3><p class="${no ? 'no' : ''}">${no ? `${UNFIT[no]} Try another place.` : `${press} where the Homeward Button should take you.`}</p></div>${why === 'button' ? '<button type="button" data-falls>Not now, go to the waterfall</button>' : ''}`;
  }
  HOME.begin = (why: Why) => { HOME.picking = { why, at: null }; document.body.classList.add('picking-home'); say(); HOME.map(true); document.getElementById('map')?.append(card); };
  HOME.tries = at => { app.ask('homeward', { tries: { x: at.x, z: at.z }, all: WHOLE }); };
  HOME.over = () => { if (!HOME.picking) return; const { why } = HOME.picking; HOME.picking = null; document.body.classList.remove('picking-home'); card.remove(); if (HOME.isNew || (why !== 'moves' && HOME.at)) moments.got('homeward_button', hands.touch ? 'Tap it to go home' : 'Press H to go home'); HOME.isNew = false; for (const end of HOME.ended) end(); };
  HOME.shines = () => { button.classList.remove('landed'); void button.offsetWidth; button.classList.add('landed'); };
  button.addEventListener('animationend', e => { if (e.target === button) button.classList.remove('landed'); });
  card.addEventListener('click', e => {
    e.stopPropagation();
    const on = e.target as Element, { picking } = HOME;
    if (on.closest('[data-yes]') && picking?.at) app.ask('homeward', { home: { x: picking.at.x, z: picking.at.z }, moves: picking.why === 'moves', all: WHOLE });
    if (on.closest('[data-falls]')) { HOME.map(false); app.ask('homeward', { go: true }); }
    (document.activeElement as HTMLElement | null)?.blur();
  });

  const has = () => !!game.bag.homeward_button;
  function press() { if (since === null && !HOME.at && !HOME.picking && !fighting && !fight.isDown) { HOME.begin('button'); return; } app.ask('homeward', { go: since === null }); }
  function begin() { HOME.going = true; since = performance.now(); bar.hidden = false; goesSoon(game, HOME.at ?? revivedOn(game.land.map), HOMEWARD.goes); }
  function end() { HOME.going = false; since = null; bar.hidden = true; app.pin(bar, null); button.style.removeProperty('--gone'); button.classList.remove('goes'); }
  function opens() { waits(); veil(game, false); shut = null; blink.classList.remove('is-light'); }
  // A tap goes home, so for fingers no tooltip covers the way.
  function show() { button.hidden = !has(); if (hands.touch) delete button.dataset.tip; else button.dataset.tip = 'homeward_button'; button.classList.toggle('rests', fighting || fight.isDown); }
  button.addEventListener('click', () => { press(); button.blur(); });
  blink.addEventListener('transitionend', () => { if (shut === null) blink.hidden = true; });

  return {
    welcome() { end(); opens(); if (HOME.picking) HOME.map(false); show(); },
    changed: show,
    news(news) {
      const { who, goes, stopped, home, fight: now, place, new: chosen, tried } = news as HomewardNews;
      if (place !== undefined) { HOME.at = place; for (const hear of HOME.heard) hear(); }
      if (chosen && HOME.picking) { const { why } = HOME.picking; HOME.map(false); app.say(why === 'moves' ? 'Your home has moved.' : 'This is your home now.'); if (why === 'moves') HOME.shines(); }
      if (tried && HOME.picking) { HOME.picking.at = typeof tried === 'string' ? null : tried; say(typeof tried === 'string' ? tried : undefined); }
      if (place !== undefined && now === undefined || tried) return;
      if (who !== undefined && who !== game.you) return;
      if (now !== undefined) fighting = now;
      if (goes) begin();
      if (stopped) { goesSoon(game, null); end(); opens(); if (WHY[stopped] && !fight.isDown) app.say(WHY[stopped]); }
      // You are home. The light stays until the land there is drawn.
      if (home) { end(); const came = performance.now(); waits(); waits = onceThere(game, WAITS_MS, () => setTimeout(opens, came + STAYS_MS - performance.now())); }
      show();
    },
    key(code) { if (!isFor(code, 'home') || !has()) return false; press(); return true; },
    frame(now) {
      button.classList.toggle('rests', fighting || fight.isDown);
      if (shut !== null && now - shut > OPENS_MS) opens(); else if (shut !== null && now - shut > COVERS_MS) veil(game, true);
      if (since === null) return;
      const gone = Math.min(1, (now - since) / HOMEWARD.goes);
      button.classList.add('goes');
      for (const one of [button, bar]) one.style.setProperty('--gone', gone.toFixed(3));
      app.pin(bar, { x: game.drawnAt.x, y: 0, z: game.drawnAt.z });
      if (shut === null && now - since > HOMEWARD.goes - SHUTS_MS) { shut = now; blink.hidden = false; void blink.offsetWidth; blink.classList.add('is-light'); }
    },
  };
};
