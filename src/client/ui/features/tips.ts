// A short tip at the top for a moment, about something that you have never done. The rules say which and when (rules/features/tips.ts), and the words are in rules/tips.ts.
// It waits for a calm moment: no fight, no window or card, and Wim isn't talking. If something like that comes while it shows, it goes and comes back later.
import { isTipId, tipText, type TipId } from '../../../rules/tips';
import { query } from '../../address';
import { hands } from '../../hands';
import { moments } from '../moments';
import { isCovered } from './companion';
import type { StartScreen } from './screen';
import './tips.css';

/** In milliseconds: how long it has to be calm first, how long a tip stays, and more for each letter, and how long it takes to go. */
const CALM = 1500, STAYS = 3500, READS = 45, GOES = 350;
/** Whatever else people look at or read. */
const OTHERS = '#companion-says:not([hidden]), .victory, :is(#bag, #bench, #wares, #weapon-maps, #riddle, #cook-says, #cook, #house, #knacks, #mount-name, #menu, #map.big, #toad-bar, #boss-bar, #waves, #notice, #tray):not([hidden]), #ate.on';

export const tips: StartScreen = app => {
  const { game } = app, element = document.createElement('p');
  let tip: TipId | null = null, calmSince: number | null = null, since: number | null = null, until = 0, gone = 0, asked = false;
  element.id = 'tip-line'; element.hidden = true; element.setAttribute('role', 'status');
  document.getElementById('hud')!.append(element);
  const isCalm = (now: number) => !app.still && !moments.inFight(game, now) && moments.empty && !isCovered() && !document.body.classList.contains('at-cairns') && document.querySelector(OTHERS) === null;

  return {
    welcome() { tip = since = calmSince = null; element.hidden = true; asked = false; },
    news(news) { const { tip: next } = news as { tip: unknown }; tip = isTipId(next) ? next : null; },
    frame(now) {
      // For trying: ?tips in the address shows all of them, one after the other.
      if (!asked) { asked = true; if (query.has('tips')) app.ask('tips', { all: true }); }
      if (since === null && !tip) { if (!element.hidden && now >= gone) element.hidden = true; calmSince = null; return; }
      const calm = isCalm(now);
      if (since !== null) {
        // Whoever has seen most of it doesn't need it again.
        const read = now - since >= (until - since) / 2;
        if (now < until && calm) return;
        since = null; calmSince = null; gone = now + GOES; element.classList.add('going');
        if (read && tip) { app.ask('tips', { read: tip }); tip = null; }
        return;
      }
      if (!element.hidden && now >= gone) element.hidden = true;
      if (!calm) { calmSince = null; return; }
      calmSince ??= now;
      if (now - calmSince < CALM || !tip || !element.hidden) return;
      const words = tipText(tip, hands.touch), title = document.createElement('b');
      title.textContent = 'Tip:';
      element.replaceChildren(title, ` ${words}`); element.classList.remove('going'); element.hidden = false;
      // On a phone it goes below the goals, however long they are.
      const goals = document.getElementById('tracks')?.getBoundingClientRect().bottom ?? 0;
      element.style.setProperty('--below', `${Math.round(Math.min(Math.max(goals, 0) + 8, innerHeight / 2))}px`);
      // The card of what the mouse points at goes below it.
      document.getElementById('hud')!.style.setProperty('--tip-ends', `${element.offsetTop + element.offsetHeight + 8}px`);
      since = now; until = now + STAYS + words.length * READS;
    },
  };
};
