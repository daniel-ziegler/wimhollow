// Pulling a plant out of the ground: one press begins it, and a ring over the plant fills until it is out. Nobody has to hold the key, and holding it does the same. Any new step, dash or blow lets go.
// While the key or the button stays down, the next plant in reach follows by itself.
import type { PullNews } from '../../../rules/features/pulling';
import { USE_REACH } from '../../../rules/config';
import { PULL } from '../../../rules/pulling';
import { useWord } from '../../../rules/things';
import type { Move } from '../../../rules/land';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import { pullsOf, RISES_MS } from '../../pulls';
import { heightAt } from '../../view/mountain/ground';
import { useOf } from '../use';
import type { StartScreen } from './screen';
import './pulling.css';

/** How long the ring stays full until the server says that it is out, in milliseconds. */
const WAITS = 1500;
/** Whoever still holds the direction they came from goes on pulling, up to this much of a turn: the cosine of 60 degrees. */
const SAME = 0.5;

export const pulling: StartScreen = app => {
  const { game } = app, pulls = pullsOf(game), fight = fightOf(game), ring = document.createElement('div');
  ring.id = 'pulling'; ring.hidden = true; ring.setAttribute('role', 'progressbar'); ring.setAttribute('aria-label', 'Pulling it out');
  ring.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><circle class="done" cx="24" cy="24" r="20" pathLength="100"/></svg>';
  document.getElementById('hud')!.append(ring);
  /** Which way you walked as you began. undefined until the first step after that is asked for, and null once you stood still. */
  let held: Move | null | undefined;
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
  return {
    welcome() { pulls.welcome(); },
    news(news) { pulls.hear(news as PullNews); },
    uses(thing) {
      if (!pulls.takes(thing)) { stop(); return true; }
      if (pulls.mine?.thing === thing.id || fight.isDown) return false;
      pulls.letGo(game.you); pulls.begin(game.you, thing.id); held = undefined; last = null;
      return true;
    },
    // So that E does nothing else meanwhile.
    offer() {
      const { mine } = pulls, thing = mine && game.land.things.get(mine.thing);
      return thing ? { ...useOf(thing), far: 0, at: { x: thing.x, y: 0, z: thing.z }, thing: thing.id, sign: ring, use() {} } : null;
    },
    steer(move) {
      walks = move !== null;
      if (!pulls.mine) return move;
      if (held === undefined) held = move;
      if (!move) { held = null; return null; }
      if (held && move.dx * held.dx + move.dz * held.dz > SAME * Math.hypot(move.dx, move.dz) * Math.hypot(held.dx, held.dz)) return null;
      stop();
      return move;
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
          ring.style.setProperty('--done', (100 * done).toFixed(1)); ring.setAttribute('aria-valuenow', `${Math.round(done * 100)}`);
          ring.hidden = false; app.pin(ring, { x: thing.x, y: heightAt(thing.x, thing.z) + 1.35, z: thing.z });
          return;
        }
      }
      if (!ring.hidden) app.pin(ring, null);
      next(now);
    },
  };
};
