// Pulling a plant out of the ground: one press begins it, and a ring over the plant fills until it is out. Nobody has to hold the key, and holding it does the same. Any new step, dash or blow lets go.
import type { PullNews } from '../../../rules/features/pulling';
import { PULL } from '../../../rules/pulling';
import type { Move } from '../../../rules/land';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import { pullsOf } from '../../pulls';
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
  const stop = () => { if (!pulls.mine) return; pulls.letGo(game.you); pulls.asked++; app.ask('pulling', { stop: true }); };
  return {
    welcome() { pulls.welcome(); },
    news(news) { pulls.hear(news as PullNews); },
    uses(thing) {
      if (!pulls.takes(thing)) { stop(); return true; }
      if (pulls.mine?.thing === thing.id || fight.isDown) return false;
      pulls.letGo(game.you); pulls.begin(game.you, thing.id); held = undefined;
      return true;
    },
    // So that E does nothing else meanwhile.
    offer() {
      const { mine } = pulls, thing = mine && game.land.things.get(mine.thing);
      return thing ? { ...useOf(thing), far: 0, at: { x: thing.x, y: 0, z: thing.z }, thing: thing.id, sign: ring, use() {} } : null;
    },
    steer(move) {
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
    },
  };
};
