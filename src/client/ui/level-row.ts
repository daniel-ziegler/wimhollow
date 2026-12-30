// Your levels in one row at the top of the bag, so that nobody has to search for them. The cooking one leads to the Cooking page once you have the recipe book.
import { cookLevel, COOKS, TEACHES } from '../../rules/cooks';
import type { Game } from '../game';
import { standingOf } from '../levels';
import { cookbook } from './cooking-page';
import { MORE_TIPS } from './tip';

const bar = (part: number) => `<i aria-hidden="true"><u style="width:${Math.round(Math.min(1, part) * 100)}%"></u></i>`;
export function levelRow(game: Game, /** The professions have a page of their own (menus-on.ts). */ onlyYours = false): string {
  const { level, have, needs, ready, top } = standingOf(game);
  const sign = (id: string, n: number, words: string, part: number, more = '', picks = false) => `<button type="button" class="skill ${picks ? 'picks' : ''}" data-at="${id}" data-tip="${id}" ${more} aria-label="${words}: level ${n}${picks ? ', pick a knack' : ''}"><b>${n}</b><span>${words}</span>${bar(part)}</button>`;
  const craft = (id: Craft) => { const n = levelAt(learned[id]), from = FROM[n - 1]!, next = FROM[n]; return sign(`${id}-level`, n, CRAFTS[id].name, next ? (learned[id] - from) / (next - from) : 1, `data-craft="${id}"`, waiting(id).length > 0); };
  return `<div class="your-levels" role="group" aria-label="Your levels">${sign('level', level, 'Level', top || ready ? 1 : have / needs)}${onlyYours ? '' : CRAFT_IDS.map(craft).join('')}</div>`;
}

MORE_TIPS.set('cook-level', () => {
  const { learned } = cookbook, level = cookLevel(learned), { name } = COOKS[level - 1]!, next = COOKS[level], more = (n: number) => Math.round(COOKS[n - 1]!.boost * 100);
  const lines = [level > 1 ? `${more(level)} more in 100 of your dishes come out boosted` : '', next ? `${next.name} is next, with ${more(level + 1)} more in 100` : '', next ? `A new dish teaches ${TEACHES.first}, one you made before ${TEACHES.again}` : ''].filter(Boolean);
  return `<div class="tip-text"><h2>${name}</h2><p class="kind"><span>Cooking level ${level}${next ? ` · ${learned} of ${next.from}` : ' · The highest'}</span></p>${lines.map(line => `<p class="fx">${line}</p>`).join('')}</div>`;
});
