// The cook in the Mushroom Hollow: a click or tap on it, or E next to it. It says its riddle, and people pick three things out of its larder for the pot. The rules are in rules/features/cook.ts.
import type { CookNews } from '../../../rules/features/cook';
import { LARDER, type FromLarder } from '../../../rules/cook';
import { itemInfo } from '../../../rules/items';
import { companionOf } from '../../companion';
import { cookIn, cookStageOf, hearCook, smellsSoup, tastes } from '../../cook';
import { fightOf } from '../../fight';
import { hasWonHere } from '../../goals';
import { COOK } from '../../view/mushroom-cook';
import { wimText } from '../../wim-lines';
import { moments } from '../moments';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import { overWim } from './wim-bubble';
import './wim.css';
import './cook.css';

const HELLO = ['Ooh, a nose! And someone behind it.', 'My soup isn’t done. It still wants three things.'];
const RIDDLE = 'Two that glow, though nobody lit them.<br>One like a bell, but it never rings.';
/** What it says to a mix that isn't it, one after the other. From the second on it helps a little. */
const WRONG = ['Hmm. No. That tastes of wet socks.', 'Closer to soup than to socks. Look around you: what lights up the Hollow at night?', 'Two of the same, and one that is round and orange.'];
const THANKS = ['Mmm! There it is. You listen well.', 'Take my little fire, and my book. I know it all by heart.'], AGAIN = ['Stir, stir. Are you cooking yet?', 'Never trust a cook without a spot on the apron.', 'Glowcaps. It is nearly always glowcaps.'];
/** In tiles: how close you can talk to it, how far you can go until it stops, and from where Wim sees the pot. */
const REACH = 3.4, LEAVES = 5.5, SEES = 9;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
const readFor = (line: string) => 1500 + line.length * 40;
/** How long its hat stays up before it speaks, and when after that its gift is told, in milliseconds. */
const TASTES_MS = 1500, GIFT_MS = 2600;
/** Something this much higher looks like one tile farther up the ground. Down the screen, along the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };
const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';

export const cook: StartScreen = app => {
  const { game } = app, fight = fightOf(game), wim = companionOf(game), hud = document.getElementById('hud')!, bubble = document.createElement('div'), panel = document.createElement('section');
  /** What it still has to say, and since when it says the first of that. */
  let lines: string[] = [], since = 0, open = false, mix: FromLarder[] = [], wrongs = 0, sent = false, says = '', chats = 0, gift = Infinity, seen = false;
  bubble.id = 'cook-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  panel.id = 'riddle'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'The cook’s riddle');
  hud.append(bubble, panel);

  const away = () => { const at = cookIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  function say(all: readonly string[], after = 0) { lines = [...all]; since = performance.now() + after; bubble.innerHTML = `<h3>Mushroom cook</h3><p>${lines[0]}</p>`; }
  function goOn() {
    lines.shift();
    if (lines.length) say(lines); else { app.pin(bubble, null); if (cookStageOf(game) === 'met') show(); }
  }
  function close() { open = false; panel.hidden = true; lines = []; mix = []; sent = false; app.pin(bubble, null); }
  function show() { open = true; mix = []; sent = false; says = ''; panel.hidden = false; draw(); }
  function talk() {
    if (open) { close(); return; }
    if (lines.length) { if (performance.now() > since) goOn(); return; }
    const stage = cookStageOf(game);
    if (stage === 'met') show(); else if (stage === 'done') say([AGAIN[chats++ % AGAIN.length]!]); else { app.ask('cook', { hear: true }); say(HELLO); }
  }
  function draw() {
    if (!open) return;
    panel.innerHTML = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><h2>What goes in the pot?</h2><p class="words">${RIDDLE}</p>
      <div class="pot">${[0, 1, 2].map(i => { const item = mix[i]; return item ? `<button type="button" data-out="${i}" aria-label="Take out the ${itemInfo(item).name}">${picture(item, false, true)}</button>` : '<i></i>'; }).join('')}</div>
      <p class="says" role="status">${says}</p>
      <div class="larder">${LARDER.map(item => `<button type="button" data-in="${item}" ${mix.length === 3 ? 'disabled' : ''}>${picture(item, false, true)}<span>${itemInfo(item).name}</span></button>`).join('')}</div>
      <button type="button" class="stir" ${mix.length < 3 || sent ? 'disabled' : ''}>Put them in the pot</button>`;
  }
  panel.addEventListener('click', e => {
    const on = e.target as Element, into = on.closest<HTMLElement>('[data-in]')?.dataset.in, out = on.closest<HTMLElement>('[data-out]')?.dataset.out, item = LARDER.find(id => id === into);
    if (on.closest('.shut')) close();
    else if (item && mix.length < 3 && !sent) { mix.push(item); says = ''; draw(); }
    else if (out && !sent) { mix.splice(Number(out), 1); draw(); }
    else if (on.closest('.stir') && mix.length === 3 && !sent) { sent = true; app.ask('cook', { mix }); draw(); }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  bubble.addEventListener('click', talk);

  /** A click on it or its pot, or on the ground right under it. */
  const click = (x: number, z: number) => {
    const at = cookIn(game);
    if (!at || away() > REACH || isBusy()) return false;
    if (![0, 0.6, 1.2, 1.8].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < COOK.wide)) return false;
    talk();
    return true;
  };
  return {
    welcome() { close(); hearCook(game, null); gift = Infinity; seen = false; wrongs = 0; },
    news(news) {
      const now = news as CookNews;
      if ('wrong' in now) { tastes(game, false); says = WRONG[Math.min(wrongs++, WRONG.length - 1)]!; mix = []; sent = false; draw(); return; }
      hearCook(game, now.stage);
      if (!now.now || now.stage !== 'done') return;
      close(); tastes(game, true); say(THANKS, TASTES_MS); gift = performance.now() + TASTES_MS + GIFT_MS;
    },
    key(code) { if (!open || code !== 'Escape') return false; close(); return true; },
    frame(now) {
      const at = cookIn(game);
      if (now > gift) { gift = Infinity; moments.tell({ title: 'A gift from the cook', rows: [{ picture: picture('recipe_book'), name: itemInfo('recipe_book').name, text: 'It is in your bag, under Cooking' }, { picture: picture('cooking_fire'), name: itemInfo('cooking_fire').name, text: 'Place it on the ground' }] }); }
      if (!at) return;
      if (!seen && away() < SEES && smellsSoup(game, hasWonHere(game)) && wim.here && !wim.words) { seen = true; wim.remarks({ text: wimText('soup.near'), needs: [] }); }
      if (!open && !lines.length) return;
      if (away() > LEAVES || fight.isDown) { close(); return; }
      if (!lines.length || now < since) return;
      if (now - since > readFor(lines[0]!)) goOn();
      if (lines.length) overWim(app, bubble, { x: at.x, y: COOK.tall + 0.4, z: at.z });
    },
    offer() {
      const at = cookIn(game), far = away();
      if (!at || far > REACH || isBusy()) return null;
      return { word: open ? 'Close' : 'Talk', name: 'Mushroom cook', far, at: { x: at.x, y: COOK.tall + 0.4, z: at.z }, use: talk, ...(lines.length || open ? { sign: open ? panel : bubble } : {}) };
    },
    press: click,
    tap: click,
  };
};
