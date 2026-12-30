// Whether a boss is after you: the same red glow and symbol as at the health bars of other enemies (view/features/aggro-marks.ts), at its health at the top of the screen.
import './aggro-boss.css';
import { BOSS_IDS } from '../../../rules/features/grudges';
import { aggroLook, aggroOf } from '../../aggro';
import { AGGRO_SIGNS, SIGN_INK, type AggroSign } from '../../aggro-signs';
import { fightOf } from '../../fight';
import type { App } from './screen';

const drawn = (sign: AggroSign) => {
  const { lines, wide, color } = AGGRO_SIGNS[sign], stroke = (c: string, w: number) => `<g stroke="${c}" stroke-width="${w}">${lines.map(d => `<path d="${d}"/>`).join('')}</g>`;
  return `<svg viewBox="-3 -3 38 38" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${stroke(SIGN_INK.color, wide + SIGN_INK.wide)}${stroke(color, wide)}</svg>`;
};

export function bossAggro(app: App) {
  const sign = document.createElement('span'), fight = fightOf(app.game), watch = aggroOf(app.game);
  sign.className = 'aggro-sign'; sign.setAttribute('role', 'img'); sign.setAttribute('aria-label', 'It is after you');
  let was = '', at: HTMLElement | null = null;
  /** Call it for each picture. */
  return () => {
    const { boss } = fight, seen = boss ? watch.seen.get(BOSS_IDS[boss.name]) : undefined, { way } = aggroLook, text = seen ? `${boss!.name} ${seen.state} ${seen.turns} ${way}` : '';
    if (text === was) return;
    was = text; at?.classList.remove('after-you', 'may-change', 'turns'); sign.remove(); at = null;
    if (!boss || !seen) return;
    at = document.getElementById(boss.name === 'wartlock' ? 'toad-bar' : 'boss-bar');
    at?.classList.add('after-you'); at?.classList.toggle('may-change', seen.state !== 'mine'); at?.classList.toggle('turns', seen.turns);
    if (seen.state !== 'gaining' && way !== 'glow') { sign.innerHTML = drawn(way); at?.append(sign); }
  };
}
