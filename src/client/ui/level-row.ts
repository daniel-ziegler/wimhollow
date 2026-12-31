// Your levels in one row at the top of the bag, so that nobody has to search for them. A press on a profession opens its knacks (features/knacks.ts), and its sign glows while one waits to be picked.
import { bigsOf, bringsAt, CRAFT_IDS, CRAFTS, FROM, KNACK_IDS, KNACKS, levelAt, smallsText, titleOf, type Craft } from '../../rules/professions';
import type { Game } from '../game';
import { standingOf } from '../levels';
import { hasKnack, learned as known, waiting } from '../skills';
import { MORE_TIPS } from './tip';

const bar = (part: number) => `<i aria-hidden="true"><u style="width:${Math.round(Math.min(1, part) * 100)}%"></u></i>`;
export function levelRow(game: Game, /** The professions have a page of their own (menus-on.ts). */ onlyYours = false): string {
  const { level, have, needs, ready, top } = standingOf(game);
  const sign = (id: string, n: number, words: string, part: number, more = '', picks = false) => `<button type="button" class="skill${picks ? ' picks' : ''}" data-at="${id}" data-tip="${id}" ${more} aria-label="${words}: level ${n}${picks ? ', pick a knack' : ''}"><b>${n}</b><span>${words}</span>${bar(part)}</button>`;
  const craft = (id: Craft) => { const at = levelAt(id, known[id]), begins = FROM[id][at - 1]!, then = FROM[id][at]; return sign(`${id}-level`, at, CRAFTS[id].name, then ? (known[id] - begins) / (then - begins) : 1, `data-craft="${id}"`, waiting(id).length > 0); };
  return `<div class="your-levels" role="group" aria-label="Your levels">${sign('level', level, 'Level', top || ready ? 1 : have / needs)}${game.gear && !onlyYours ? CRAFT_IDS.map(craft).join('') : ''}</div>`;
}

const HOW: Readonly<Record<Craft, string>> = { gathering: 'Trees, rocks, wild plants and hiding places teach you, and the first of each kind the most', farming: 'Every plant you harvest at home teaches you, and the first of each kind the most. Gem plants don’t', cooking: 'Every dish teaches you, and a new one the most' };
for (const craft of CRAFT_IDS) MORE_TIPS.set(`${craft}-level`, () => {
  const level = levelAt(craft, known[craft]), next = FROM[craft][level], big = bigsOf(craft).find(b => b > level + 1), small = smallsText(craft, level);
  const lines = [...(waiting(craft).length ? ['Click to pick a knack'] : []), ...(small ? [small] : []), ...KNACK_IDS.filter(id => KNACKS[id].craft === craft && hasKnack(id)).map(id => KNACKS[id].text), ...(next ? [`Level ${level + 1}: ${bringsAt(craft, level + 1)}`] : []), ...(big ? [`Level ${big}: ${bringsAt(craft, big)}`] : []), ...(next ? [HOW[craft]] : [])];
  return `<div class="tip-text"><h2>${titleOf(craft, level)}</h2><p class="kind"><span>${CRAFTS[craft].name} level ${level}${next ? ` · ${known[craft]} of ${next} points` : ' · The highest'}</span></p>${lines.map(line => `<p class="fx">${line}</p>`).join('')}</div>`;
});
