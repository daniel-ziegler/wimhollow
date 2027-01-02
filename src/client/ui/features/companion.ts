// What Wim says, in a bubble over it: by itself when you come close (client/companion.ts), and when you talk to it with a click or tap on it, or with E while nothing else is there to use.
import { itemInfo, listItems } from '../../../rules/items';
import type { NewAnimal, WimSays } from '../../../rules/features/wim';
import { nearEnough } from '../../../rules/features/puzzle-board';
import { USE_REACH } from '../../../rules/config';
import { cropOf, isRipe } from '../../../rules/crops';
import { FENCINGS } from '../../fencing';
import { choppingOf } from '../../chopping/chopping';
import { companionOf } from '../../companion';
import { waitsToRemember } from '../../memory';
import { mistOf } from '../../mist';
import { keepClear } from '../../keep-clear';
import { readyVoice, speak, type Call } from '../../wim-voice';
import { fightOf } from '../../fight';
import { CALLING } from '../../view/features/companion';
import { SKY } from '../../view/sky';
import { inCave } from '../../old-puzzles';
import { showing } from '../showing';
import { isVictory } from '../victory';
import { hands } from '../../hands';
import type { App, StartScreen } from './screen';
import { fillBubble, overWim } from './wim-bubble';

/** In tiles: how close it has to be to talk to, which is also where it waits beside a puzzle, how near to it a click has to be, and how close an angry enemy is when a click fights. */
const REACH = 10, NEARER = 4, ON_IT = 0.75, ANGRY = 5;
/** A finger on it from further off than this walks there while it leads, in tiles. */
const BESIDE = 2;
/** The tip of the bubble over it. */
const OVER = 0.5;
/** It says that E talks to it once you stood still for this long, in milliseconds. E does so while you walk too, where it does nothing else (`spare`). */
const STILL = 500;
/** A thing that E could use is always closer than this. Also after food in hand (BEHIND in food.ts): it is always beside you, so E would never eat otherwise. */
const LAST = 6;
/** After a rare tree got away, in milliseconds: when it is out of sight, and when it is too late to say something about it. */
const LOST = { gone: 1900, late: 15_000 } as const;
/** From this much rain on your screen it counts as raining, from 0 to 1. */
const RAINS = 0.3;
/** Down the screen, along the ground, and how much of a tile up is seen as one. */
const DOWN = { x: 0.6691, z: 0.7431 }, UP = 0.8391;

/** Something covers the screen that has to be read first. */
export const isCovered = () => showing.waits || isHiding();
/** Something big lies over the world, the loading screen too: on a slow start Wim spoke of the first puzzle behind it, and nobody saw its first words. A small card at the side doesn't. */
export const isHiding = () => document.querySelector('#loading:not(.gone)') !== null || document.body.classList.contains('reading') || ['unlocked', 'gift'].some(id => { const e = document.getElementById(id); return e && !e.hidden; }) || document.getElementById('waking') !== null || isVictory();

export const wim: StartScreen = (app: App) => {
  const { game } = app, mine = companionOf(game), trees = choppingOf(game), fight = fightOf(game), bubble = document.createElement('div');
  /** Whether it has said that you can go on without it, as the rules keep it. null: they haven't said. */
  let parted: boolean | null = null;
  /** The same for your first rain. */
  let rained: boolean | null = null;
  /** The same for the first rare tree that got away from you. */
  let sighed: boolean | null = null;
  /** The animals of the puzzles that it has pointed out, as the rules keep them. */
  let animals: NewAnimal[] | null = null;
  /** One that is new to you, in the fence puzzle that you are at. */
  const newAnimal = (): NewAnimal | undefined => {
    const { x, z } = game.position, board = document.body.classList.contains('at-garden') ? FENCINGS.find(f => f.open && !f.solved && Math.hypot(x - f.garden.x, z - f.garden.z) < nearEnough(f.garden, true))?.garden.board : undefined;
    return ([['new.mole', board?.tunnel], ['new.hogs', board?.hogs]] as const).find(([id, is]) => is && !animals?.includes(id))?.[0];
  };
  let heard: Call | null = null, shown: string | null = null, had = '', asked = false, again = false, still = 0, was = { x: 0, z: 0 };
  bubble.id = 'companion-says'; bubble.className = 'wim-says'; bubble.hidden = true;
  bubble.setAttribute('role', 'status');
  bubble.addEventListener('click', () => mine.skip());
  document.getElementById('hud')!.append(bubble);
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  const having = () => JSON.stringify([game.bag, [...game.recipes]]);
  /** The name of what its answer says how to make, and how many of that you had then. Once there is one more, the answer has done its work: people chopped with their new axe while it still counted what one takes. */
  let making: { name: string; had: number } | null = null;
  const countOf = (name: string) => listItems(game.bag).reduce((sum, [item, count]) => sum + (itemInfo(item).name === name ? count : 0), 0);
  const ask = () => { again = asked && mine.isAnswer; had = having(); asked = true; app.ask('wim', { talk: true }); };
  const talk = () => {
    if (mine.isNew) return;
    mine.hello();
    if (mine.words) { mine.skip(); return; }
    asked = again = false;
    if (!mine.answers()) ask();
  };
  const click = (x: number, z: number) => {
    const { drift } = mine, at = { x: mine.at.x + drift.x, y: mine.at.y, z: mine.at.z + drift.z }, up = at.y / UP;
    if (!mine.here || mine.telling || mine.keepsQuiet || isBusy() || away() > reach()) return false;
    if (![0, up].some(high => Math.hypot(x - at.x + DOWN.x * high, z - at.z + DOWN.z * high) < ON_IT)) return false;
    // It leads you to people and waits beside them, so a tap on one of them means that one.
    const on = app.tapped;
    if (on?.side === 'folk' && on.key !== 'folk wim') return false;
    talk();
    return true;
  };
  /** For its memory of the market people have to walk up to it. */
  const reach = () => (waitsToRemember(game) ? NEARER : REACH);
  const isHidden = () => document.body.classList.contains('at-cairns') || isHiding(), isQuiet = () => isHidden() || (showing.waits && !mine.isWarning);
  const away = () => Math.hypot(mine.at.x - game.position.x, mine.at.z - game.position.z);
  /** Beside something that still grows, E is for the plant. While that needs nothing, E does nothing: people who wanted to water it got Wim talking instead. A click on Wim still works. An empty planter counts from a little farther away, because whoever stood just out of its reach with seeds got Wim too. */
  const atPlant = () => { const { x, z } = game.position; for (const t of game.land.ofKind('planter')) if (!isRipe(t) && Math.hypot(t.x - x, t.z - z) < USE_REACH + (cropOf(t) ? 0 : 1)) return true; return false; };
  /** Whether it says that E talks to it. Where it leads you it speaks by itself, so there E only makes it say its short thing again. */
  const canTalk = () => mine.here && !mine.telling && !mine.keepsQuiet && !mine.leading && still > STILL && !isBusy() && !atPlant() && !isQuiet() && away() < reach();
  return {
    welcome() { mine.forget(); },
    /** What you just did may have been what it told you. */
    changed() {
      if (!mine.isAnswer || !asked || having() === had) return;
      if (making && countOf(making.name) > making.had) { asked = false; making = null; mine.hush(); } else ask();
    },
    news(news) { const told = news as WimSays | { parted: boolean; animals: NewAnimal[]; warned: string[]; rained: boolean; tree: boolean; north: boolean }; if ('parted' in told) { parted = told.parted; rained = told.rained; sighed = told.tree; mistOf(game).north = told.north; animals = told.animals; mine.warned = new Set(told.warned); } else if (asked) { const name = told.lines?.find(([id]) => id.startsWith('make.'))?.[1]?.thing; making = typeof name === 'string' ? { name, had: countOf(name) } : null; mine.hears(told, again); } },
    key(code) { if (!mine.words || code !== 'Escape') return false; mine.hush(); return true; },
    frame(now, elapsedMs) {
      const { x, z } = game.position;
      still = Math.hypot(x - was.x, z - was.z) > 0.01 ? 0 : still + elapsedMs; was = { x, z };
      const quiet = isQuiet();
      mine.frame(now, elapsedMs, CALLING.at !== null || document.body.classList.contains('picking') || document.querySelector('#waking:not(.called)') !== null, quiet);
      if (mine.here || document.getElementById('waking')) void readyVoice();
      if (mine.call && mine.call !== heard) speak(heard = mine.call);
      // An answer from before doesn't come along.
      if (mine.isAnswer && mine.keepsQuiet) mine.hush();
      // While it tells you something by itself, or you are where it keeps quiet, all of this waits.
      const waits = quiet || mine.telling || mine.keepsQuiet;
      if (parted === false && mine.parts(elapsedMs, waits)) { parted = true; app.ask('wim', { parted: true }); }
      const found = animals && !waits ? newAnimal() : undefined;
      if (found && mine.points(found)) { animals = [...animals!, found]; app.ask('wim', { animal: found }); }
      if (rained === false && mine.hums(elapsedMs, SKY.uRain.value > RAINS && !inCave(app.game), waits)) { rained = true; app.ask('wim', { rained: true }); }
      // Once it is out of sight, and not long after, or it would come out of nowhere.
      const since = trees.lostFor;
      if (since !== null && (sighed || since > LOST.late)) trees.forgets(); else if (since !== null && since > LOST.gone && sighed === false && mine.sighs(waits)) { trees.forgets(); sighed = true; app.ask('wim', { tree: true }); }
      if (mistOf(game).north === false && mine.pointsNorth(elapsedMs, waits)) { mistOf(game).north = true; app.ask('wim', { north: true }); }
      const warns = mine.warns(now, quiet || mine.telling, isHidden() || mine.telling);
      if (warns) app.ask('wim', { warned: warns });
      const words = isQuiet() || !mine.here || document.querySelector('#going-home:not([hidden])') ? null : mine.line, key = words ? JSON.stringify(words) : null;
      if (key !== shown) { shown = key; if (words) fillBubble(bubble, words); else app.pin(bubble, null); }
      bubble.classList.toggle('fades', mine.fades);
      // While something is being placed, a click through the bubble places it there.
      bubble.style.pointerEvents = app.aimed && !hands.touch ? 'none' : '';
      if (words) overWim(app, bubble, { x: mine.at.x + mine.drift.x, y: mine.at.y + OVER, z: mine.at.z + mine.drift.z }, keepClear(game));
    },
    offer: () => (canTalk() ? { word: 'Talk', name: 'Wim', far: LAST, through: true, at: { x: mine.at.x, y: mine.at.y + OVER, z: mine.at.z }, use: talk, ...(mine.words && { sign: bubble }) } : null),
    // Once it is only company, it takes more than a stray E to make it talk.
    spare() { if (mine.here && !mine.telling && !mine.keepsQuiet && !mine.free && !isBusy() && !atPlant() && !isQuiet() && away() < reach()) talk(); },
    press: click,
    // Whoever follows it taps right where it flies ahead, and wants to go there.
    tap: (x, z) => !(mine.leading && away() > BESIDE) && click(x, z),
  };
};
