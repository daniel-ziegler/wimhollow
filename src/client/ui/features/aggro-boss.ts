// Whether a boss is after you, about to leave you or about to turn to you: an eye beside its health at the top of the screen, as beside the health bars of other enemies (view/features/aggro-marks.ts).
import './aggro-boss.css';
import { BOSS_IDS } from '../../../rules/features/grudges';
import { aggroLook, aggroOf, type Seen } from '../../aggro';
import { fightOf } from '../../fight';
import type { App } from './screen';

const INK = '#1d1830', SAYS = { mine: 'It is after you', losing: 'You are about to lose it', gaining: 'It is about to turn to you' } as const;
/** In a field of 60 by 28. The eye opens as it comes to you and closes as it leaves you. */
function eye({ state, close }: Seen): string {
  const open = state === 'mine' ? 1 : state === 'gaining' ? 0.35 + close * 0.65 : 1 - close * 0.65, high = 19 * open, arrow = state === 'gaining' ? 'M55 6V22L41 14Z' : state === 'losing' ? 'M42 6V22L56 14Z' : '';
  return `<svg viewBox="0 0 60 28" stroke="${INK}" stroke-width="5" stroke-linejoin="round" paint-order="stroke" aria-hidden="true"><path d="M3 14Q19 ${14 - high} 35 14Q19 ${14 + high} 3 14Z" fill="currentColor"/><circle cx="19" cy="14" r="${(3 + 2.5 * open).toFixed(1)}" fill="${INK}" stroke="none"/>${arrow && `<path class="arrow" d="${arrow}" fill="currentColor"/>`}</svg>`;
}

export function bossEye(app: App) {
  const sign = document.createElement('span'), fight = fightOf(app.game), watch = aggroOf(app.game);
  sign.className = 'aggro-eye'; sign.setAttribute('role', 'img');
  let drawn = '';
  /** Call it for each picture. */
  return () => {
    const { boss } = fight, seen = boss && aggroLook.way !== 'before' ? watch.seen.get(BOSS_IDS[boss.name]) : undefined, text = seen ? `${seen.state} ${seen.close} ${seen.turns} ${seen.acts}` : '';
    if (text === drawn) return;
    drawn = text;
    if (!boss || !seen) { sign.remove(); return; }
    sign.innerHTML = eye(seen); sign.setAttribute('aria-label', SAYS[seen.state]);
    sign.classList.toggle('acts', seen.acts); sign.classList.toggle('turns', seen.turns); sign.dataset.state = seen.state;
    const bar = document.getElementById(boss.name === 'wartlock' ? 'toad-bar' : 'boss-bar');
    if (bar && sign.parentElement !== bar) bar.append(sign);
  };
}
