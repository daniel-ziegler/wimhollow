// The four silks in the open bag, with two arrows between each and the next: four of one make the next, and one gives four back. The rules are in rules/features/silk.ts.
import { isFiner, plainerOf, SILKS, silkSteps, worthOf, type Finer } from '../../rules/features/silk';
import { ITEMS, type Items } from '../../rules/items';
import { picture } from './pictures';
import './silk-row.css';

/** What was turned last, so that what came of it shows. */
export interface Turned { finer: Finer; up: boolean }
const arrow = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const UP = arrow('M3 12h17M13 5l7 7-7 7'), DOWN = arrow('M21 12H4M11 5l-7 7 7 7');

/** Nothing for whoever has no silk. all: each arrow turns as much as there is, not only one step. */
export function silkRow(bag: Readonly<Items>, all: boolean, turned: Turned | null): string {
  if (!SILKS.some(id => bag[id])) return '';
  const last = turned && (turned.up ? turned.finer : plainerOf(turned.finer));
  const turn = (finer: Finer, up: boolean) => {
    const worth = worthOf(finer), plainer = plainerOf(finer), n = silkSteps(bag, finer, up), some = all ? Math.max(1, n) : 1;
    const from = up ? `${some * worth} ${ITEMS[plainer].name}` : `${some} ${ITEMS[finer].name}`, to = up ? `${some} ${ITEMS[finer].name}` : `${some * worth} ${ITEMS[plainer].name}`;
    // The plainer one always stands at the left, so both read the same way round. How many it is in all stands only in its name, because a phone has no room for more.
    return `<button type="button" data-at="silk-${finer}-${up ? 'up' : 'down'}" data-finer="${finer}" data-way="${up ? 'up' : 'down'}" aria-label="Turn ${from} into ${to}" title="${from} into ${to}" ${n ? '' : 'disabled'}>${worth}${up ? UP : DOWN}1</button>`;
  };
  return `<div class="silks"><h3>Turn silk<span class="sorts" role="group" aria-label="How much at once">${([['one', 'One'], ['all', 'All']] as const).map(([id, name]) => `<button type="button" data-at="silks-${id}" data-silks="${id}" aria-pressed="${all === (id === 'all')}">${name}</button>`).join('')}</span></h3>
    <div class="row">${SILKS.map(id => `${isFiner(id) ? `<span class="turns">${turn(id, true)}${turn(id, false)}</span>` : ''}<span class="silk ${bag[id] ? '' : 'none-left'} ${last === id ? 'came' : ''}" data-at="silk-${id}" data-tip="${id}">${picture(id)}<b>${bag[id] ?? 0}</b></span>`).join('')}</div></div>`;
}
