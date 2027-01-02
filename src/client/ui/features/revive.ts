// When your last heart is gone: it grows dark, you lie beside the waterfall, and Wim brings you back and says something. Until you stand, nothing you press does anything.
import { REVIVE } from '../../../rules/features/revive';
import { fightOf } from '../../fight';
import { inFight } from '../../others';
import { darkness, isReviving, revivedFor, wordsFor } from '../../revive';
import { WIM_AT } from '../../view/features/revive';
import { overWim } from './wim-bubble';
import type { StartScreen } from './screen';
import './revive.css';

/** How much of the land shows around you, in tiles, and how soon the view is there, in milliseconds. */
const VIEW = { wide: 4.8, deep: 9, pace: 420 } as const;

export const revive: StartScreen = app => {
  const { game } = app, fight = fightOf(game), hud = document.getElementById('hud')!, dark = document.createElement('div'), bubble = document.createElement('div');
  dark.id = 'reviving'; dark.hidden = true;
  bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status'); bubble.innerHTML = '<p></p>';
  hud.prepend(dark); hud.append(bubble);
  /** So close, in tiles, is a fight that Wim's words would lie over. */
  const CLOSE = 9;
  const fights = () => inFight() || [...fight.imps.values()].some(i => i.hp > 0 && Math.hypot(i.x - game.position.x, i.z - game.position.z) < CLOSE);
  const still = () => fight.isDown || isReviving(fight, game.you, performance.now());
  let looks: { x: number; z: number } | null = null, talks = false, leaves = false;
  return {
    welcome() { if (looks) app.look(null); looks = null; },
    frame() {
      const now = performance.now(), { you, me } = game, s = revivedFor(fight, you, now), { black, around } = darkness(fight, you, now);
      document.body.classList.toggle('reviving', still());
      dark.hidden = black + around < 0.002;
      if (!dark.hidden) { hud.style.setProperty('--black', black.toFixed(3)); hud.style.setProperty('--around', around.toFixed(3)); }
      // Close to you while you lie there. As soon as you walk, or Wim is done talking, the view goes back out.
      const near = !fight.isDown && me !== undefined && s < REVIVE.back && !(s > REVIVE.land && me.walking);
      const { x, z } = game.position;
      if (!near) { if (looks) app.look(null); looks = null; }
      // Where you wake up may arrive a moment after that you do.
      else if (!looks || Math.hypot(x - looks.x, z - looks.z) > 0.1) { looks = { x, z }; app.look({ x, z, ...VIEW }); }
      // Whoever walks back into a fight has to see it.
      if (s < REVIVE.says) leaves = false; else if (talks && me?.walking && fights()) leaves = true;
      const at = s > REVIVE.says && s < REVIVE.back && !leaves ? WIM_AT.get(you) : undefined;
      if (at) { if (!talks) { bubble.firstElementChild!.textContent = wordsFor(fight); bubble.animate([{ opacity: 0 }, { opacity: 1 }], 350); } overWim(app, bubble, { x: at.x, y: at.y + 0.5, z: at.z }); } else if (talks) app.pin(bubble, null);
      talks = at !== undefined;
      // Where you stand up, something to take often lies close, and its sign would cover Wim. It comes back once you walk or Wim is done.
      document.body.classList.toggle('revived', talks && !me?.walking);
    },
    still, press: still, second: still, key: still,
  };
};
