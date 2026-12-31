// Round signs below your health for whoever has a knack that needs them: how long your streak is, whether your Safety net is ready, and when the next Shockwave comes.
import { KNACK, type Flow, type KnackId } from '../../../rules/professions';
import type { ItemId } from '../../../rules/items';
import { flow, hasKnack } from '../../skills';
import { picture } from '../pictures';
import { MORE_TIPS } from '../tip';
import './going.css';

interface Going { name: string; item: ItemId; text: string; of: KnackId; most: number }
const GOING: { readonly [K in keyof Flow]: Going } = {
  chain: { name: 'Hot streak', item: 'golden_leaf', text: 'Every other blow costs half of it. The next has to come within two minutes', of: 'hot_streak', most: KNACK.chain.most },
  net: { name: 'Safety net', item: 'pick_amber', text: `Ready after ${KNACK.net} perfect blows. Then your next good one counts as perfect too`, of: 'safety_net', most: KNACK.net },
  beat: { name: 'Shockwave', item: 'pick_silver', text: `Comes with every ${KNACK.wave.every}th perfect blow in a row`, of: 'shockwave', most: KNACK.wave.every },
};
export function goingSigns() {
  const signs = document.createElement('div'), all = new Map<keyof Flow, HTMLElement>();
  signs.id = 'going'; signs.hidden = true; signs.setAttribute('role', 'list'); signs.setAttribute('aria-label', 'What you are in the middle of');
  for (const key of Object.keys(GOING) as (keyof Flow)[]) {
    const { name, item, text, most } = GOING[key], el = document.createElement('span');
    MORE_TIPS.set(`going-${key}`, () => `<div class="tip-text"><h2>${name}: ${flow()[key]} of ${most}</h2><p>${text}.</p></div>`);
    el.dataset.tip = `going-${key}`; el.tabIndex = 0; el.setAttribute('role', 'listitem'); el.hidden = true;
    el.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="full" cx="24" cy="24" r="21" pathLength="100"/></svg>${picture(item, false, true)}<b></b>`;
    all.set(key, el); signs.append(el);
  }
  return {
    draw() {
      if (!signs.isConnected) { const fed = document.getElementById('fed'); if (fed) fed.after(signs); else document.getElementById('tracks')?.prepend(signs); }
      for (const [key, el] of all) {
        const { of, most, name } = GOING[key], many = flow()[key], says = String(many), count = el.querySelector('b')!, full = many >= most;
        el.hidden = !many || !hasKnack(of);
        el.style.setProperty('--full', (100 * Math.min(1, many / most)).toFixed(0)); el.setAttribute('aria-label', `${name}: ${says} of ${most}`);
        if (full && !el.classList.contains('whole') && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], 320);
        el.classList.toggle('whole', full);
        if (count.textContent !== says) { if (count.textContent && !matchMedia('(prefers-reduced-motion: reduce)').matches) count.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], 260); count.textContent = says; }
      }
      signs.hidden = [...all.values()].every(el => el.hidden);
    },
  };
}
