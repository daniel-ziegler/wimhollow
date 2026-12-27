// Talking to Wim: a click or tap on it, or E next to it. What it says is in a bubble over it until you walk away or press again.
// The rules decide what that is, see rules/features/wim.ts.
import { wimIn, type WimSays } from '../../../rules/features/wim';
import { fightOf } from '../../fight';
import { WIM } from '../../view/features/wim';
import { beatsOf, reading } from '../../beats';
import { FENCINGS } from '../../fencing';
import { isOut, OUT_AFTER, sinceLit } from '../../wim';
import { inNewWords } from '../../wim-lines';
import { companion } from './companion';
import type { App, Screen, StartScreen } from './screen';
import { fillBubble, overWim } from './wim-bubble';
import './wim.css';

/** In tiles: how close you can talk to it, and how far you can go until the bubble closes. */
const REACH = 2.6, LEAVES = 4.5;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
/** A click this near to it means it, seen from its middle. */
const ON_IT = 0.7;
/** How high the tip of the bubble and of the button is. */
const OVER = WIM.high + 1.4;
/** Something this much higher looks like one tile farther up the ground. */
const UP = 0.8391;
/** Once Wim is out, the view shows the roses that clear away in front of the first puzzle, from when to when, in milliseconds after the lantern was lit. Only for whoever is this close. */
const SHOWS = { from: OUT_AFTER - 700, to: OUT_AFTER + 3200, near: 40 } as const;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };

/** Wim beside its lantern, or on the longer first trail the one that goes along with you. */
export const wim: StartScreen = app => {
  const stays = beside(app), goes = companion(app), now = () => (app.game.intro ? goes : stays);
  return {
    welcome() { stays.welcome?.(); goes.welcome?.(); },
    changed() { now().changed?.(); },
    news(news) { now().news?.(news); },
    key: code => now().key?.(code) ?? false,
    frame(at, elapsedMs) { now().frame?.(at, elapsedMs); },
    offer: () => now().offer?.() ?? null,
    press: (x, z) => now().press?.(x, z) ?? false,
    tap: (x, z) => now().tap?.(x, z) ?? false,
  };
};

function beside(app: App): Screen {
  const { game } = app, fight = fightOf(game), bubble = document.createElement('div');
  /** Whether you want to hear from it, whether its answer is here, and what you had when you last asked. */
  let showing = false;
  let asked = false, open = false, had = '';
  /** What it says, one beat at a time, which of them shows, and for how long already. */
  let says: WimSays = { text: '', needs: [] }, beats: string[] = [], beat = 0, shown = 0;
  const isLast = () => beat >= beats.length - 1;
  const show = () => { shown = 0; fillBubble(bubble, { text: beats[beat] ?? '', needs: isLast() ? says.needs : [] }); };
  const skip = () => { if (isLast()) close(); else { beat++; show(); } };
  bubble.id = 'wim-says'; bubble.className = 'wim-says'; bubble.hidden = true;
  bubble.setAttribute('role', 'status');
  bubble.addEventListener('click', skip);
  document.getElementById('hud')!.append(bubble);

  /** Only once it is all the way out of its lantern. */
  const spot = () => (isOut(game) ? wimIn(game.land.things.values()) : null);
  const away = () => { const at = spot(); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  function close() { asked = open = false; app.pin(bubble, null); }
  const having = () => JSON.stringify([game.bag, [...game.recipes]]);
  const ask = () => { asked = true; had = having(); app.ask('wim', { talk: true }); };
  const talk = () => { if (open) skip(); else ask(); };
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
    welcome() { close(); },
    // What you just did may have been what it told you.
    changed() { if (open && having() !== had) ask(); },
    news(news) {
      if (!asked) return;
      const next = inNewWords(news as WimSays);
      // The same words again, with something more found, go on where they were.
      if (!open || next.text !== says.text) { beats = beatsOf(next.text); beat = 0; }
      says = next; open = true; show();
    },
    key(code) { if (!open || code !== 'Escape') return false; close(); return true; },
    frame(_now, elapsedMs) {
      const lit = sinceLit(game), garden = lit > SHOWS.from && lit < SHOWS.to && game.land.map.places ? FENCINGS.find(f => f.garden.lesson)?.garden : undefined;
      const shows = garden !== undefined && !fight.isDown && Math.hypot(garden.x - game.position.x, garden.z - game.position.z) < SHOWS.near;
      if (shows !== showing) { showing = shows; app.look(shows ? { x: garden.x, z: garden.z, wide: 9, deep: 9, pace: 420, opens: true } : null); }
      if (!open) return;
      const at = spot();
      if (!at || away() > LEAVES || fight.isDown) { close(); return; }
      if (!isLast() && (shown += Math.min(elapsedMs, 100)) > reading(beats[beat]!)) skip();
      overWim(app, bubble, { x: at.x, y: OVER, z: at.z });
    },
    offer() {
      const at = spot(), far = away();
      return at && far < REACH && !isBusy() ? { word: 'Talk', name: 'Wim', far, at: { x: at.x, y: OVER, z: at.z }, use: talk, ...(open && { sign: bubble }) } : null;
    },
    press: click,
    tap: click,
  };
}
