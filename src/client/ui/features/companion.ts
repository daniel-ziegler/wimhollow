// The Wim that goes along with you is quiet until you talk to it, and shows a sign over it while it has something new. What it says on the longer first trail, in a bubble over it, and talking to it: a click or tap on it, or E while you stand still.
import type { WimSays } from '../../../rules/features/wim';
import { companionOf } from '../../companion';
import { inNewWords } from '../../wim-lines';
import { fightOf } from '../../fight';
import { CALLING } from '../../view/features/wim';
import { showing } from '../showing';
import { isVictory } from '../victory';
import type { App, Screen } from './screen';
import { fillBubble, overWim } from './wim-bubble';

/** In tiles: how close it has to be for a click, how near to it a click has to be, and how close an angry enemy is when a click fights. */
const REACH = 6, ON_IT = 0.75, ANGRY = 5;
/** The tip of the bubble over the spark and over the large Wim. */
const OVER = { small: 0.5, big: 1.4 } as const;
/** How far over it the sign is that it wants to chat. While the button that says Talk is there, the sign moves above it. */
const SIGN = 0.5;
/** It says that E talks to it once you stood still for this long, in milliseconds. E does so while you walk too, where it does nothing else (`spare`). */
const STILL = 500;
/** A thing that E could use is always closer than this. */
const LAST = 2.5;
/** Down the screen, along the ground, and how much of a tile up is seen as one. */
const DOWN = { x: 0.6691, z: 0.7431 }, UP = 0.8391;

export function companion(app: App): Screen {
  const { game } = app, mine = companionOf(game), fight = fightOf(game), bubble = document.createElement('div');
  let shown: string | null = null, had = '', still = 0, was = { x: 0, z: 0 };
  bubble.id = 'companion-says'; bubble.className = 'wim-says'; bubble.hidden = true;
  bubble.setAttribute('role', 'status');
  bubble.addEventListener('click', () => mine.skip());
  // The sign that it wants to chat. Swap it for another one here and in wim.css.
  const sign = document.createElement('div');
  sign.className = 'wim-wants'; sign.hidden = true; sign.setAttribute('role', 'img'); sign.setAttribute('aria-label', 'Wim has something to say'); sign.innerHTML = '<i></i><i></i><i></i>';
  document.getElementById('hud')!.append(bubble, sign);
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  const having = () => JSON.stringify([game.bag, [...game.recipes]]);
  const ask = () => { had = having(); app.ask('wim', { talk: true }); };
  // On the trail it says its last words again, for the goal that counts now. After it the rules know what comes next.
  const onTrail = () => mine.leading;
  const talk = () => {
    if (mine.fresh) return;
    if (!onTrail() && !mine.isAsking) { if (mine.words) mine.skip(); else ask(); return; }
    if (mine.words) { mine.skip(); return; }
    mine.again(); point();
  };
  /** The goal at the top right lights up too. */
  const point = () => { const box = document.getElementById('goals'); if (!box) return; box.classList.remove('point'); void box.offsetWidth; box.classList.add('point'); };
  const click = (x: number, z: number) => {
    const { at } = mine, up = at.y / UP;
    if (!mine.here || isBusy() || Math.hypot(at.x - game.position.x, at.z - game.position.z) > REACH) return false;
    if (![0, up].some(high => Math.hypot(x - at.x + DOWN.x * high, z - at.z + DOWN.z * high) < ON_IT)) return false;
    talk();
    return true;
  };
  /** Something covers the screen that has to be read or solved first. */
  const isQuiet = () => { const { classList } = document.body, card = document.getElementById('unlocked'); return classList.contains('at-garden') || classList.contains('reading') || showing.waits || [card, document.getElementById('gift')].some(e => e && !e.hidden) || document.getElementById('waking') !== null || isVictory(); };
  const away = () => Math.hypot(mine.at.x - game.position.x, mine.at.z - game.position.z);
  /** Whether E talks to it. It says so at once while it has something new. */
  const canTalk = () => mine.here && (still > STILL || mine.isAsking) && !isBusy() && !isQuiet() && away() < REACH;
  return {
    welcome() { mine.forget(); },
    changed() { if (mine.words && !onTrail() && having() !== had) ask(); },
    news(news) { mine.say({ ...inNewWords(news as WimSays), big: true }); },
    key(code) { if (!mine.words || code !== 'Escape') return false; mine.hush(); return true; },
    frame(now, elapsedMs) {
      const { x, z } = game.position;
      still = Math.hypot(x - was.x, z - was.z) > 0.01 ? 0 : still + elapsedMs; was = { x, z };
      const quiet = isQuiet();
      mine.frame(now, elapsedMs, CALLING.at !== null || document.body.classList.contains('picking') || document.querySelector('#waking:not(.called)') !== null, quiet);
      const words = quiet || !mine.here ? null : mine.line, key = words ? JSON.stringify(words) : null;
      if (key !== shown) { shown = key; if (words) fillBubble(bubble, words); else app.pin(bubble, null); }
      if (words) overWim(app, bubble, { x: mine.at.x, y: mine.at.y + (mine.change > 0.7 ? OVER.big : OVER.small), z: mine.at.z });
      const asks = mine.here && mine.isAsking && !quiet && !isBusy();
      app.pin(sign, asks ? { x: mine.at.x, y: mine.at.y + SIGN, z: mine.at.z } : null);
      const { using } = app;
      sign.classList.toggle('above', using !== null && 'name' in using && using.name === 'Wim');
    },
    offer: () => (canTalk() ? { word: 'Talk', name: 'Wim', far: LAST, at: { x: mine.at.x, y: mine.at.y + OVER.small, z: mine.at.z }, use: talk, ...(mine.words && { sign: bubble }) } : null),
    spare() { if (!mine.here || isBusy() || isQuiet() || Math.hypot(mine.at.x - game.position.x, mine.at.z - game.position.z) > REACH) return; talk(); },
    press: click,
    tap: click,
  };
}
