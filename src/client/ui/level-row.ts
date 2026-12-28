// Your levels in one row at the top of the bag, so that nobody has to search for them. The cooking one leads to the Cooking page once you have the recipe book.
import { cookLevel, COOKS, TEACHES } from '../../rules/cooks';
import type { Game } from '../game';
import { standingOf } from '../levels';
import { cookbook } from './cooking-page';
import { MORE_TIPS } from './tip';

const bar = (part: number) => `<i aria-hidden="true"><u style="width:${Math.round(Math.min(1, part) * 100)}%"></u></i>`;
export function levelRow(game: Game): string {
  const { level, have, needs, ready, top } = standingOf(game), { learned } = cookbook, cook = cookLevel(learned), { from } = COOKS[cook - 1]!, next = COOKS[cook];
  const sign = (id: string, n: number, words: string, part: number, more = '') => `<button type="button" class="skill" data-at="${id}" data-tip="${id}" ${more} aria-label="${words}: level ${n}"><b>${n}</b><span>${words}</span>${bar(part)}</button>`;
  return `<div class="your-levels" role="group" aria-label="Your levels">${sign('level', level, 'Level', top || ready ? 1 : have / needs)}${sign('cook-level', cook, 'Cooking', next ? (learned - from) / (next.from - from) : 1, cookbook.has ? 'data-page="cooking"' : '')}</div>`;
}

MORE_TIPS.set('cook-level', () => {
  const { learned } = cookbook, level = cookLevel(learned), { name } = COOKS[level - 1]!, next = COOKS[level], more = (n: number) => Math.round(COOKS[n - 1]!.boost * 100);
  const lines = [level > 1 ? `${more(level)} more in 100 of your dishes come out boosted` : '', next ? `${next.name} is next, with ${more(level + 1)} more in 100` : '', next ? `A new dish teaches ${TEACHES.first}, one you made before ${TEACHES.again}` : ''].filter(Boolean);
  return `<div class="tip-text"><h2>${name}</h2><p class="kind"><span>Cooking level ${level}${next ? ` · ${learned} of ${next.from}` : ' · The highest'}</span></p>${lines.map(line => `<p class="fx">${line}</p>`).join('')}</div>`;
});
