// The first thing beside the board: how strong you are. While a patch is moved it says what that gains or loses.
import { TOUCH } from '../../../rules/patch-touch';
import { work, type Board } from '../../../rules/patchwork';
import { strengthFrom, type Strength } from '../strength';
import './strength-card.css';

const NAMES = { damage: ['Damage', 'a second', 'What your main hand does to one enemy, if you keep hitting it.'], takes: ['You can take', 'damage', 'How much damage you can take before you fall: your health, and what you take less of.'], heals: ['Healing', 'a second', 'How much health your hits give back.'] } as const;
/** The damage leaves chains out, see strength.ts. So where one runs the card says so, or a good chain would look like a loss. */
const DEALS = new Set(['uses', 'bursts', 'echoes', 'casts']);
const hasChain = (board: Board) => !TOUCH.on && work(board).chains.some(l => l.does && DEALS.has(l.does));
const shown = (n: number) => (n < 100 ? String(Math.round(n * 10) / 10) : String(Math.round(n)));
/** What a move gains or loses, in one line: "Damage +12%". Empty where nothing changes, or where only a chain comes or goes, because the damage leaves those out. */
export function strengthSaid(was: Board, now: Board): string {
  const before = strengthFrom(was), after = strengthFrom(now), turns = hasChain(was) !== hasChain(now);
  return (['damage', 'takes', 'heals'] as const).flatMap(key => {
    const by = after[key] - before[key];
    if (shown(after[key]) === shown(before[key]) || (key === 'damage' && turns)) return [];
    const part = before[key] ? Math.round(Math.abs(by) / before[key] * 100) : 0;
    return [`<span class="${by > 0 ? 'up' : 'down'}">${NAMES[key][0]} ${by > 0 ? '+' : '−'}${part ? `${part}%` : shown(Math.abs(by))}</span>`];
  }).join(' ');
}
/** was: the board as it is, while something is moved. */
export function strengthCard(was: Board | null, now: Board): string {
  const before = was && strengthFrom(was), after = strengthFrom(now), chains = hasChain(now), had = !!was && hasChain(was);
  const one = (key: keyof Strength) => {
    const [name, per, about_] = NAMES[key], about = key === 'damage' && TOUCH.on ? 'What you do to one enemy if you keep hitting it, with dashes, Shift and all that they set off.' : about_, value = shown(after[key]), old = before ? shown(before[key]) : value;
    if (value === '0' && old === '0') return '';
    const by = before && old !== value ? after[key] - before[key] : 0, part = before?.[key] ? Math.round(by / before[key] * 100) : 0;
    // A chain that only comes or goes with this move: more or less damage without it says little, so it gets no color.
    const deals = key === 'damage', turns = deals && !!was && chains !== had, also = !deals ? '' : turns ? (chains ? ', plus the chain' : ', without the chain') : chains && !by ? ', plus chains' : '';
    return `<div class="${turns ? '' : by > 0 ? 'up' : by < 0 ? 'down' : ''}" title="${about}"><span>${name}</span><b>${value}</b><small>${by ? `${by > 0 ? '+' : '−'}${part ? `${Math.abs(part)}%` : shown(Math.abs(by))}` : per}${also}</small></div>`;
  };
  return `<div class="strength">${(['damage', 'takes', 'heals'] as const).map(one).join('')}</div>`;
}
