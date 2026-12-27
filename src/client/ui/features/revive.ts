// When your last heart is gone: it grows dark, you lie beside the waterfall, and Wim brings you back and says something. Until you stand, nothing you press does anything.
import { REVIVE } from '../../../rules/features/revive';
import { fightOf } from '../../fight';
import { darkness, isReviving, revivedFor } from '../../revive';
import { WIM_AT } from '../../view/features/revive';
import { overWim } from './wim-bubble';
import { wimText } from '../../wim-lines';
import type { StartScreen } from './screen';
import './revive.css';

/** How much of the land shows around you, in tiles, and how soon the view is there, in milliseconds. */
const VIEW = { wide: 4.8, deep: 9, pace: 420 } as const;

export const revive: StartScreen = app => {
  const { game } = app, fight = fightOf(game), hud = document.getElementById('hud')!, dark = document.createElement('div'), bubble = document.createElement('div');
  dark.id = 'reviving'; dark.hidden = true;
  bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status'); bubble.innerHTML = '<p></p>';
  hud.prepend(dark); hud.append(bubble);
  const still = () => fight.isDown || isReviving(fight, game.you, performance.now());
  let looks: { x: number; z: number } | null = null, talks = false;
  return {
    welcome() { if (looks) app.look(null); looks = null; },
    frame() {
      const now = performance.now(), { you, me } = game, s = revivedFor(fight, you, now), { black, around } = darkness(fight, you, now);
      document.body.classList.toggle('reviving', still());
      dark.hidden = black + around < 0.002;
      if (!dark.hidden) { dark.style.setProperty('--black', black.toFixed(3)); dark.style.setProperty('--around', around.toFixed(3)); }
      // Close to you while you lie there. As soon as you walk, or Wim is done talking, the view goes back out.
      const near = !fight.isDown && me !== undefined && s < REVIVE.back && !(s > REVIVE.land && me.walking);
      const { x, z } = game.position;
      if (!near) { if (looks) app.look(null); looks = null; }
      // Where you wake up may arrive a moment after that you do.
      else if (!looks || Math.hypot(x - looks.x, z - looks.z) > 0.1) { looks = { x, z }; app.look({ x, z, ...VIEW }); }
      const at = s > REVIVE.says && s < REVIVE.back ? WIM_AT.get(you) : undefined;
      if (at) { if (!talks) { bubble.firstElementChild!.textContent = wimText('revive'); bubble.animate([{ opacity: 0 }, { opacity: 1 }], 350); } overWim(app, bubble, { x: at.x, y: at.y + 1.25, z: at.z }); } else if (talks) app.pin(bubble, null);
      talks = at !== undefined;
    },
    still, press: still, second: still, key: still,
  };
};
