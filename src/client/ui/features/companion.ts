// Talking to Wim: a click or tap on it, or E while nothing else is there to use. It is quiet until then, and shows a sign over it while it has something new. What it says is in a bubble over it.
import type { WimSays } from '../../../rules/features/wim';
import { companionOf } from '../../companion';
import { inNewWords } from '../../wim-lines';
import { fightOf } from '../../fight';
import { CALLING } from '../../view/features/companion';
import { showing } from '../showing';
import { isVictory } from '../victory';
import type { App, StartScreen } from './screen';
import { fillBubble, overWim } from './wim-bubble';

/** In tiles: how close it has to be to talk to, which is also where it waits beside a puzzle, how near to it a click has to be, and how close an angry enemy is when a click fights. */
const REACH = 10, ON_IT = 0.75, ANGRY = 5;
/** The tip of the bubble over it. */
const OVER = 0.5;
/** How far over it the sign is that it wants to chat. While the button that says Talk is there, the sign moves above it. */
const SIGN = 0.5;
/** It says that E talks to it once you stood still for this long, in milliseconds. E does so while you walk too, where it does nothing else (`spare`). */
const STILL = 500;
/** A thing that E could use is always closer than this. */
const LAST = 2.5;
/** Down the screen, along the ground, and how much of a tile up is seen as one. */
const DOWN = { x: 0.6691, z: 0.7431 }, UP = 0.8391;

export const wim: StartScreen = (app: App) => {
  const { game } = app, mine = companionOf(game), fight = fightOf(game), bubble = document.createElement('div');
  let shown: string | null = null, had = '', asked = false, still = 0, was = { x: 0, z: 0 };
  bubble.id = 'companion-says'; bubble.className = 'wim-says'; bubble.hidden = true;
  bubble.setAttribute('role', 'status');
  bubble.addEventListener('click', () => mine.skip());
  // The sign that it wants to chat. Swap it for another one here and in wim.css.
  const sign = document.createElement('div');
  sign.className = 'wim-wants'; sign.hidden = true; sign.setAttribute('role', 'img'); sign.setAttribute('aria-label', 'Wim has something to say'); sign.innerHTML = '<i></i><i></i><i></i>';
  sign.addEventListener('click', () => talk());
  document.getElementById('hud')!.append(bubble, sign);
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  const having = () => JSON.stringify([game.bag, [...game.recipes]]);
  const ask = () => { had = having(); asked = true; app.ask('wim', { talk: true }); };
  const talk = () => {
    if (mine.isNew) return;
    if (mine.words) { mine.skip(); return; }
    asked = false;
    if (!mine.answers()) ask();
  };
  const click = (x: number, z: number) => {
    const { at } = mine, up = at.y / UP;
    if (!mine.here || isBusy() || away() > REACH) return false;
    if (![0, up].some(high => Math.hypot(x - at.x + DOWN.x * high, z - at.z + DOWN.z * high) < ON_IT)) return false;
    talk();
    return true;
  };
  /** Something covers the screen that has to be read or solved first. */
  const isQuiet = () => { const { classList } = document.body, card = document.getElementById('unlocked'); return classList.contains('at-cairns') || classList.contains('reading') || showing.waits || [card, document.getElementById('gift')].some(e => e && !e.hidden) || document.getElementById('waking') !== null || isVictory(); };
  const away = () => Math.hypot(mine.at.x - game.position.x, mine.at.z - game.position.z);
  /** Whether E talks to it. It says so at once while it has something new. */
  const canTalk = () => mine.here && (still > STILL || mine.isAsking) && !isBusy() && !isQuiet() && away() < REACH;
  return {
    welcome() { mine.forget(); },
    /** What you just did may have been what it told you. */
    changed() { if (mine.words && asked && having() !== had) ask(); },
    news(news) { if (asked) mine.say(inNewWords(news as WimSays)); },
    key(code) { if (!mine.words || code !== 'Escape') return false; mine.hush(); return true; },
    frame(now, elapsedMs) {
      const { x, z } = game.position;
      still = Math.hypot(x - was.x, z - was.z) > 0.01 ? 0 : still + elapsedMs; was = { x, z };
      const quiet = isQuiet();
      mine.frame(now, elapsedMs, CALLING.at !== null || document.body.classList.contains('picking') || document.querySelector('#waking:not(.called)') !== null, quiet);
      const words = quiet || !mine.here ? null : mine.line, key = words ? JSON.stringify(words) : null;
      if (key !== shown) { shown = key; if (words) fillBubble(bubble, words); else app.pin(bubble, null); }
      if (words) overWim(app, bubble, { x: mine.at.x, y: mine.at.y + OVER, z: mine.at.z });
      // The sign is a button too. Beside a puzzle, where the view is close and has no others, it always shows.
      const asks = mine.here && !quiet && !isBusy() && (mine.isAsking || (document.body.classList.contains('at-garden') && !mine.words));
      app.pin(sign, asks ? { x: mine.at.x, y: mine.at.y + SIGN, z: mine.at.z } : null);
      const { using } = app;
      sign.classList.toggle('above', using !== null && 'name' in using && using.name === 'Wim');
    },
    offer: () => (canTalk() ? { word: 'Talk', name: 'Wim', far: LAST, at: { x: mine.at.x, y: mine.at.y + OVER, z: mine.at.z }, use: talk, ...(mine.words && { sign: bubble }) } : null),
    spare() { if (mine.here && !isBusy() && !isQuiet() && away() < REACH) talk(); },
    press: click,
    tap: click,
  };
};
