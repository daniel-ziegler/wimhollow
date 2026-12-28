// Petting a thistlehog: a click or tap on one, or E next to it. An enemy that is close comes first.
import { USE_REACH } from '../../../rules/config';
import { wrap } from '../../../rules/features/imps';
import { farFrom } from '../../../rules/things';
import { fightOf } from '../../fight';
import { pettingIn, type SeenHog } from '../../petting';
import type { StartScreen } from './screen';

/** With an angry enemy this close, a click fights. A peaceful one counts only when you could hit it from here. */
const ANGRY = 5, IN_REACH = 1.8;
/** A click this near to a hog means it, and so does one on its side of you, up to this angle. */
const ON_IT = 0.9, ASIDE = 0.8;
/** A tap on a hog further away walks there first. That is given up after PATIENCE, and SETTLE is how long you stand still once you are there, both in milliseconds. */
const PATIENCE = 6000, SETTLE = 700;
/** How high over the ground the button floats, in tiles: over one that stands up to say hello. */
const OVER = 0.95;

export const hogs: StartScreen = app => {
  const petting = pettingIn(app.game), fight = fightOf(app.game);
  /** The one you are walking to. */
  let going: { hog: number; until: number } | null = null;
  /** Stay put until then, so that the walk there is over. */
  let stay = 0;
  const danger = () => { const { x, z } = app.game.position; return fight.isDown || fight.nearest(x, z, ANGRY, true) !== null || fight.nearest(x, z, IN_REACH) !== null; };
  /** Beside a cooking station E cooks, however close a hog comes to look. A click on the hog still pets it. */
  const cooks = () => { for (const thing of app.game.land.things.values()) if (thing.kind === 'cooking_fire' && farFrom(thing, app.game.position) <= USE_REACH) return true; return false; };
  const pet = (hog: SeenHog) => { going = null; petting.begin(hog, performance.now()); app.ask('hogs', { pet: hog.id }); };
  /** The hog that a click here would pet. */
  const meant = (x: number, z: number): SeenHog | null => {
    const hog = petting.inReach, me = app.game.position;
    if (!hog || danger()) return null;
    const aside = Math.abs(wrap(Math.atan2(x - me.x, z - me.z) - Math.atan2(hog.x - me.x, hog.z - me.z)));
    return Math.hypot(x - hog.x, z - hog.z) < ON_IT || aside < ASIDE ? hog : null;
  };
  const click = (x: number, z: number) => { going = null; const hog = meant(x, z); if (hog) pet(hog); return hog !== null; };
  return {
    welcome() { going = null; },
    offer() {
      const hog = petting.inReach;
      return hog && !danger() && !cooks() ? { word: 'Pet', name: 'Thistlehog', optional: true, far: petting.far(hog), at: { x: hog.x, y: OVER, z: hog.z }, figure: hog.figure, use: () => pet(hog) } : null;
    },
    press: click,
    tap(x, z) {
      if (click(x, z)) return true;
      const hog = petting.nearest(x, z, ON_IT);
      if (hog && !danger()) going = { hog: hog.id, until: performance.now() + PATIENCE };
      return false;
    },
    steer(move) {
      const now = performance.now(), hog = going && petting.hogs.get(going.hog);
      if (now < stay) return null;
      if (!hog || now > going!.until) { going = null; return move; }
      // Stops short of it, so that nobody walks into the one they want to pet.
      if (petting.far(hog) > 1.1) return move;
      if (danger()) going = null; else { pet(hog); stay = now + SETTLE; }
      return null;
    },
  };
};
