// Your levels in one row at the top of the bag, so that nobody has to search for them: your own, and one for each profession. A click on a profession opens its knacks (features/knacks.ts), and it glows while one waits to be picked.
import { CRAFT_IDS, CRAFTS, FROM, levelAt, titleOf, type Craft } from '../../rules/professions';
import type { Game } from '../game';
import { standingOf } from '../levels';
import { craftsHere, learned, waiting } from '../skills';
import { levelTable, nextLine, pickedLines } from './level-lines';
import { MORE_TIPS } from './tip';

const bar = (part: number) => `<i aria-hidden="true"><u style="width:${Math.round(Math.min(1, part) * 100)}%"></u></i>`;
export function levelRow(game: Game, /** The professions have a page of their own (menus-on.ts). */ onlyYours = false): string {
  const { level, have, needs, ready, top } = standingOf(game);
  const sign = (id: string, n: number, words: string, part: number, more = '', picks = false) => `<button type="button" class="skill ${picks ? 'picks' : ''}" data-at="${id}" data-tip="${id}" ${more} aria-label="${words}: level ${n}${picks ? ', pick a knack' : ''}"><b>${n}</b><span>${words}</span>${bar(part)}</button>`;
  const craft = (id: Craft) => { const n = levelAt(id, learned[id]), from = FROM[id][n - 1]!, next = FROM[id][n]; return sign(`${id}-level`, n, CRAFTS[id].name, next ? (learned[id] - from) / (next - from) : 1, `data-craft="${id}"`, waiting(id).length > 0); };
  return `<div class="your-levels" role="group" aria-label="Your levels">${sign('level', level, 'Level', top || ready ? 1 : have / needs)}${onlyYours ? '' : craftsHere().map(craft).join('')}</div>`;
}

const HOW: Readonly<Record<Craft, string>> = {
  cooking: 'A new dish teaches you the most',
  farming: 'Every crop teaches you, slow ones and those in wet soil the most',
  gathering: 'Trees, rocks, wild plants and hiding places teach you, and the first of each kind the most',
};
for (const craft of CRAFT_IDS) MORE_TIPS.set(`${craft}-level`, () => {
  const level = levelAt(craft, learned[craft]), line = (text: string) => `<p class="fx"><i class="dot"></i><span>${text}</span></p>`;
  return `<div class="tip-text"><h2>${titleOf(craft, level)}</h2><p class="kind"><span>${CRAFTS[craft].name} level ${level}</span></p>${waiting(craft).length ? line('Click to pick a knack') : ''}${pickedLines(craft)}<h3 class="part">${nextLine(craft)}</h3>${levelTable(craft)}${FROM[craft][level] ? line(HOW[craft]) : ''}</div>`;
});
