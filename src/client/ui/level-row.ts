// Your levels in one row at the top of the bag, so that nobody has to search for them. A press on a profession opens its knacks (features/knacks.ts), and its sign glows while one waits to be picked.
import { CRAFT_IDS, CRAFTS, FROM, levelAt, titleOf, type Craft } from '../../rules/professions';
import type { Game } from '../game';
import { hands } from '../hands';
import { standingOf } from '../levels';
import { learned as known, waiting } from '../skills';
import { levelTable, nextLine, pickedLines } from './level-lines';
import { MORE_TIPS } from './tip';

const bar = (part: number) => `<i aria-hidden="true"><u style="width:${Math.round(Math.min(1, part) * 100)}%"></u></i>`;
export function levelRow(game: Game, /** The professions have a page of their own (menus-on.ts). */ onlyYours = false): string {
  const { level, have, needs, ready, top } = standingOf(game);
  const sign = (id: string, n: number, words: string, part: number, more = '', picks = false) => `<button type="button" class="skill${picks ? ' picks' : ''}" data-at="${id}" data-tip="${id}" ${more} aria-label="${words}: level ${n}${picks ? ', pick a knack' : ''}"><b>${n}</b><span>${words}</span>${bar(part)}</button>`;
  const craft = (id: Craft) => { const at = levelAt(id, known[id]), begins = FROM[id][at - 1]!, then = FROM[id][at]; return sign(`${id}-level`, at, CRAFTS[id].name, then ? (known[id] - begins) / (then - begins) : 1, `data-craft="${id}"`, waiting(id).length > 0); };
  return `<div class="your-levels" role="group" aria-label="Your levels">${sign('level', level, 'Level', top || ready ? 1 : have / needs)}${game.gear && !onlyYours ? CRAFT_IDS.map(craft).join('') : ''}</div>`;
}

const HOW: Readonly<Record<Craft, string>> = { gathering: 'Trees, rocks, wild plants and hiding places teach you, and the first of each kind the most', farming: 'Every plant you harvest at home teaches you, and the first of each kind the most. Gem plants teach only a little', cooking: 'Every dish teaches you, and a new one the most' };
for (const craft of CRAFT_IDS) MORE_TIPS.set(`${craft}-level`, () => {
  const level = levelAt(craft, known[craft]), line = (text: string) => `<p class="fx"><i class="dot"></i><span>${text}</span></p>`;
  return `<div class="tip-text"><h2>${titleOf(craft, level)}</h2><p class="kind"><span>${CRAFTS[craft].name} level ${level}</span></p>${waiting(craft).length ? line(`${hands.touch ? 'Tap' : 'Click'} to pick a knack`) : ''}${pickedLines(craft)}<h3 class="part">${nextLine(craft)}</h3>${levelTable(craft)}${FROM[craft][level] ? line(HOW[craft]) : ''}</div>`;
});
