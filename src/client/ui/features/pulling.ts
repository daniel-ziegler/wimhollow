// Pulling a plant out of the ground: one press begins it, and a ring over the plant fills until it is out. Nobody has to hold the key, and holding it does the same.
// Moving doesn't let go: E pressed once more does, or a tap on the ring, and a dash, a blow or a hit.
// While the key or the button stays down, the next plant in reach follows by itself.
import type { PullNews } from '../../../rules/features/pulling';
import { USE_REACH } from '../../../rules/config';
import { PULL } from '../../../rules/pulling';
import { useWord } from '../../../rules/things';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import { pullsOf, RISES_MS } from '../../pulls';
import { heightAt } from '../../view/mountain/ground';
import { useOf } from '../use';
import type { StartScreen } from './screen';
import './pulling.css';

/** How long the ring stays full until the server says that it is out, in milliseconds. */
const WAITS = 1500;
/** E stops it only this long after it began, so that a double press doesn't. */
const SURE = 300;
/** When the word that it is out comes this late, people can walk anyway. */
const LATE = 250;

export const pulling: StartScreen = app => {
  const { game } = app, pulls = pullsOf(game), fight = fightOf(game), ring = document.createElement('div');
  ring.id = 'pulling'; ring.hidden = true;
  ring.innerHTML = '<svg viewBox="0 0 48 48" role="progressbar" aria-label="Pulling it out"><circle cx="24" cy="24" r="20"/><circle class="done" cx="24" cy="24" r="20" pathLength="100"/><path d="m18 18 12 12m0-12L18 30"/></svg><button type="button" aria-label="Stop pulling" aria-keyshortcuts="E"><kbd aria-hidden="true">E</kbd>Stop</button>';
  const bar = ring.querySelector('svg')!;
  document.getElementById('hud')!.append(ring);
  /** Whether E or the button over a plant is down, and whether you are walking. */
  let down = false, walks = false;
  window.addEventListener('keydown', e => { if (e.code === 'KeyE' && !(e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable]'))) down = true; });
  window.addEventListener('keyup', e => { if (e.code === 'KeyE') down = false; });
  window.addEventListener('pointerdown', e => { if (e.button === 0 && e.target instanceof Element && e.target.closest('button.over')) down = true; });
  for (const type of ['pointerup', 'pointercancel', 'blur'] as const) window.addEventListener(type, () => { down = false; });
  /** The plant that came out last, once the next one was looked for. */
  let last: number | null = null;
  const next = (now: number) => {
    const { out, thing } = pulls.by.get(game.you) ?? {};
    if (!out || thing === undefined || thing === last || now - out < RISES_MS) return;
    last = thing;
    if (!down || walks || app.still || fight.isDown || dashOf(game).active) return;
    const { position, land } = game, plant = land.nearestThing(position, USE_REACH, t => t.id !== thing && pulls.takes(t) && useWord(t) !== null && !pulls.stateOf(t.id) && land.reaches(position, t));
    if (plant) app.useThing(plant);
  };
  const stop = () => { if (!pulls.mine) return; pulls.letGo(game.you); pulls.asked++; app.ask('pulling', { stop: true }); };
  /** You let go on purpose. Once it is as good as out, that comes too late. */
  const quit = () => { const { mine } = pulls, ms = mine ? performance.now() - mine.since : 0; if (ms > SURE && ms < PULL.takes) stop(); };
  ring.addEventListener('click', () => { ring.querySelector('button')!.blur(); quit(); });
  return {
    welcome() { pulls.welcome(); },
    news(news) { pulls.hear(news as PullNews); },
    uses(thing) {
      if (!pulls.takes(thing)) { stop(); return true; }
      if (pulls.mine?.thing === thing.id || fight.isDown) return false;
      pulls.letGo(game.you); pulls.begin(game.you, thing.id); last = null;
      return true;
    },
    // So that E does nothing else meanwhile, and stops it.
    offer() {
      const { mine } = pulls, thing = mine && game.land.things.get(mine.thing);
      return thing ? { ...useOf(thing), far: 0, at: { x: thing.x, y: 0, z: thing.z }, thing: thing.id, sign: ring, use: quit } : null;
    },
    // People stay where they are until it is out, and a direction they hold by then counts at once. Only a dash still gets them away, the way they want to go.
    steer(move) {
      const now = performance.now();
      walks = move !== null;
      if (!pulls.mine) return move;
      if (dashOf(game).wanted(now)) { stop(); return move; }
      return now - pulls.mine.since > PULL.takes + LATE ? move : null;
    },
    frame(now) {
      pulls.frame(now);
      const { mine } = pulls, thing = mine && game.land.things.get(mine.thing);
      if (mine) {
        const swing = fight.swings.get(game.you), ms = now - mine.since;
        if (!thing || fight.isDown || dashOf(game).active || swing && swing.at > mine.since || fight.charging.has(game.you) || game.land.nets.has(game.position)) stop();
        else if (ms > PULL.takes + WAITS) stop();
        else {
          const done = Math.min(1, ms / PULL.takes);
          ring.style.setProperty('--done', (100 * done).toFixed(1)); bar.setAttribute('aria-valuenow', `${Math.round(done * 100)}`);
          ring.hidden = false; app.pin(ring, { x: thing.x, y: heightAt(thing.x, thing.z) + 1.35, z: thing.z });
          return;
        }
      }
      if (!ring.hidden) app.pin(ring, null);
      next(now);
    },
  };
};
