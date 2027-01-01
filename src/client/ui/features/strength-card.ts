// The first thing beside the board: how strong you are. While a patch is moved it says what that gains or loses.
import type { Board } from '../../../rules/patchwork';
import { strengthFrom, type Strength } from '../strength';
import './strength-card.css';

const NAMES = { damage: ['Damage', 'a second', 'What your main hand does to one enemy, if you keep hitting it.'], takes: ['Toughness', '', 'How much damage you can take before you fall.'], heals: ['Healing', 'a second', 'How much health your hits give back.'] } as const;
const shown = (n: number) => (n < 100 ? String(Math.round(n * 10) / 10) : String(Math.round(n)));
/** was: the board as it is, while something is moved. */
export function strengthCard(was: Board | null, now: Board): string {
  const before = was && strengthFrom(was), after = strengthFrom(now);
  const one = (key: keyof Strength) => {
    const [name, per, about] = NAMES[key], value = shown(after[key]), had = before ? shown(before[key]) : value;
    if (value === '0' && had === '0') return '';
    const by = before && had !== value ? after[key] - before[key] : 0, part = before?.[key] ? Math.round(by / before[key] * 100) : 0;
    return `<div class="${by > 0 ? 'up' : by < 0 ? 'down' : ''}" title="${about}"><span>${name}</span><b>${value}</b><small>${by ? `${by > 0 ? '+' : '−'}${part ? `${Math.abs(part)}%` : shown(Math.abs(by))}` : per}</small></div>`;
  };
  return `<div class="strength">${(['damage', 'takes', 'heals'] as const).map(one).join('')}</div>`;
}
