// Your face at the top right, with your XP as a ring around it and your level below. Your health and energy come out from behind it (hearts.ts, spirit.ts). Its look is in combat.css.
import type { Game } from '../../game';
import { standingOf } from '../../levels';
import { studio, type Clothes } from '../../view/studio';
import { isReady } from '../../view/wear';
import { sizeOf } from '../size';

/** How the picture of you is taken: how many tiles it shows, how high its middle is, how far you turn, and how much it looks down. */
const SHOT = { tall: 0.9, middle: 1.02, turn: -0.6, down: 0.3 } as const;
/** Call before anybody is in the world. */
export const warmFace = () => studio().warm(SHOT);
const ROUND = 2 * Math.PI * 43;

/** Call the function that comes back for each picture. withXp: whether there is any XP to show yet. */
export function yourFace(game: Game): (withXp: boolean) => void {
  const you = document.createElement('div');
  you.className = 'you'; you.setAttribute('role', 'img');
  you.innerHTML = `<canvas></canvas><svg viewBox="0 0 100 100" aria-hidden="true"><circle r="43" cx="50" cy="50" fill="none" stroke="#1d1830" stroke-width="13"/><circle r="43" cx="50" cy="50" fill="none" stroke="#4a4370" stroke-width="8"/><circle class="got" r="43" cx="50" cy="50" fill="none" stroke-width="8" stroke-dasharray="0 999" transform="rotate(-90 50 50)"/></svg><b></b>`;
  const canvas = you.querySelector('canvas')!, ring = you.querySelector<SVGElement>('.got')!, number = you.lastElementChild!;
  const size = sizeOf(canvas);
  let drawn = '', told = '';
  return withXp => {
    if (!you.parentElement) { const hearts = document.getElementById('hearts'); if (!hearts) return; hearts.append(you); }
    if (!game.me) return;
    const { level, have, needs, ready, top } = standingOf(game), part = top || ready ? 1 : Math.min(1, have / needs), says = withXp ? `${level} ${have} ${ready} ${top}` : '-';
    if (says !== told) {
      told = says;
      you.classList.toggle('no-xp', !withXp); you.classList.toggle('full', withXp && ready > 0);
      if (withXp) you.dataset.tip = 'level'; else delete you.dataset.tip;
      ring.setAttribute('stroke-dasharray', `${withXp ? (part * ROUND).toFixed(1) : 0} 999`); number.textContent = String(level);
      you.setAttribute('aria-label', !withXp ? 'You' : top ? `Level ${level}, the highest` : `Level ${level}, ${have} of ${needs} XP`);
    }
    const { look, outfit } = game.me, wears = (game.me.wears ?? null) as Clothes, w = size.wide, key = `${look} ${JSON.stringify(outfit)} ${wears} ${w} ${devicePixelRatio}`;
    // Only when you look different, because drawing it takes a moment. An outfit is worked out bit by bit first.
    if (key !== drawn && w && (!wears || isReady(wears))) { drawn = key; studio().portrait({ look, outfit }, wears, canvas, SHOT); }
  };
}
