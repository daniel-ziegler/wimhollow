// Talking to Wim: a click or tap on it, or E next to it. What it says is in a bubble over it until you walk away or press again.
// The rules decide what that is, see rules/features/wim.ts.
import { wimIn, type WimSays } from '../../../rules/features/wim';
import { itemInfo } from '../../../rules/items';
import { fightOf } from '../../fight';
import { WIM } from '../../view/features/wim';
import { FENCINGS } from '../../fencing';
import { isOut, OUT_AFTER, sinceLesson, sinceLit } from '../../wim';
import { picture } from '../pictures';
import type { App, StartScreen } from './screen';
import './wim.css';

/** In tiles: how close you can talk to it, and how far you can go until the bubble closes. */
const REACH = 2.6, LEAVES = 4.5;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
/** A click this near to it means it, seen from its middle. */
const ON_IT = 0.7;
/** How high the tip of the bubble and of the button is. */
const OVER = WIM.high + 1.4;
/** Room between the bubble and the edge of the screen, in points. */
const EDGE = 10;
/** Something this much higher looks like one tile farther up the ground. */
const UP = 0.8391;
/** Once Wim is out, the view shows the roses that clear away in front of the first puzzle, from when to when, in milliseconds after the lantern was lit. Only for whoever is this close. */
const SHOWS = { from: OUT_AFTER - 700, to: OUT_AFTER + 3200, near: 40 } as const;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };

/** Puts what Wim says over it. On a small screen it moves in from the edges, and its tip stays over Wim. */
export function overWim(app: App, bubble: HTMLElement, over: { x: number; y: number; z: number }) {
  const { x, y } = app.onScreen(over), half = bubble.offsetWidth / 2;
  app.pin(bubble, over);
  const aside = Math.max(0, EDGE + half - x) - Math.max(0, x + half + EDGE - innerWidth);
  bubble.style.marginTop = `${Math.max(0, EDGE + bubble.offsetHeight - y).toFixed(1)}px`;
  bubble.style.marginLeft = `${aside.toFixed(1)}px`; bubble.style.setProperty('--tip', `${(-aside).toFixed(1)}px`);
}

export const wim: StartScreen = app => {
  const { game } = app, fight = fightOf(game), bubble = document.createElement('div');
  /** Whether you want to hear from it, whether its answer is here, and what you had when you last asked. */
  let showing = false;
  let greeted = false;
  let asked = false, open = false, had = '';
  bubble.id = 'wim-says'; bubble.className = 'wim-says'; bubble.hidden = true;
  bubble.setAttribute('role', 'status');
  bubble.addEventListener('click', close);
  document.getElementById('hud')!.append(bubble);

  /** Only once it is all the way out of its lantern. */
  const spot = () => (isOut(game) ? wimIn(game.land.things.values()) : null);
  const away = () => { const at = spot(); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  function close() { asked = open = false; app.pin(bubble, null); }
  const having = () => JSON.stringify([game.bag, [...game.recipes]]);
  const ask = () => { asked = true; had = having(); app.ask('wim', { talk: true }); };
  const talk = () => { if (open) close(); else ask(); };
  /** A click on it, or on the ground right under it. */
  const click = (x: number, z: number) => {
    const at = spot();
    if (!at || away() > REACH || isBusy()) return false;
    const up = (WIM.high + 0.35) / UP;
    if (![0, up].some(high => Math.hypot(x - at.x + DOWN.x * high, z - at.z + DOWN.z * high) < ON_IT)) return false;
    talk();
    return true;
  };

  return {
    welcome() { close(); greeted = false; },
    // What you just did may have been what it told you.
    changed() { if (open && having() !== had) ask(); },
    news(news) {
      if (!asked) return;
      const { text, needs } = news as WimSays;
      bubble.innerHTML = '<p></p>';
      bubble.firstElementChild!.textContent = text;
      if (needs.length) {
        const list = document.createElement('ul');
        list.innerHTML = needs.map(({ item, have, of, how }) => `<li>${picture(item)}<span><b>${itemInfo(item).name} <i>${have}/${of}</i></b>${how}</span></li>`).join('');
        bubble.append(list);
      }
      open = true;
    },
    key(code) { if (!open || code !== 'Escape') return false; close(); return true; },
    frame() {
      const lit = sinceLesson(game), garden = lit > SHOWS.from && lit < SHOWS.to && game.land.map.places ? FENCINGS.find(f => f.garden.lesson)?.garden : undefined;
      const shows = garden !== undefined && !fight.isDown && Math.hypot(garden.x - game.position.x, garden.z - game.position.z) < SHOWS.near;
      if (shows !== showing) { showing = shows; app.look(shows ? { x: garden.x, z: garden.z, wide: 9, deep: 9, pace: 420, opens: true } : null); }
      // On the longer first trail it speaks first, once, to whoever let it out.
      if (game.intro && !greeted && isOut(game)) { greeted = true; if (sinceLit(game) < Infinity && away() < LEAVES && !isBusy()) ask(); }
      if (!open) return;
      const at = spot();
      if (!at || away() > LEAVES || fight.isDown) { close(); return; }
      overWim(app, bubble, { x: at.x, y: OVER, z: at.z });
    },
    offer() {
      const at = spot(), far = away();
      return at && far < REACH && !isBusy() ? { word: 'Talk', name: 'Wim', far, at: { x: at.x, y: OVER, z: at.z }, use: talk, ...(open && { sign: bubble }) } : null;
    },
    press: click,
    tap: click,
  };
};
