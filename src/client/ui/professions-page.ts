// The Professions page of the bag (menus-on.ts): all of them in a list at the left, the levels of one with what people pick there, and everything it brings home. The lists are in rules/professions.ts, so a new profession is here by itself. Home building is the last one and works differently, see home-building.ts.
import { DISH_IDS, type DishId } from '../../rules/dishes';
import { ITEMS, type ItemId, type Items } from '../../rules/items';
import type { Land } from '../../rules/land';
import { bigsOf, CRAFT_IDS, CRAFTS, freeOf, FROM, isFreeAt, KNACK_IDS, KNACKS, knacksAt, levelAt, newAt, pickAt, pickedAt, picksOf, rankOf, steadyOf, SWAP, topOf, type Big, type Craft, type KnackId } from '../../rules/professions';
import { learned, picked, waiting } from '../skills';
import { firstGoal, isOpen, shownTrades, showsParts, trades, type Part, type Trade } from '../trades';
import { knowsDish } from './cooking-page';
import { countOf, gatherables } from './gatherables';
import { BUILDING, buildingButton, buildingPage } from './home-building';
import { levelTable, pickText } from './level-lines';
import { levelBar, levelDots, levelSteps, type Step } from './level-path';
import { picture } from './pictures';
import { rareMark } from './rare-look';
import { MORE_TIPS } from './tip';
import './professions-page.css';

const PICTURE: Readonly<Record<Craft, ItemId>> = { cooking: 'star_stew', farming: 'pail', gathering: 'dewberry' };
/** What fills the bar. Nothing more, Tobias found a list of it far too much. */
const GAIN: Readonly<Record<Craft, string>> = { cooking: 'Gain XP by cooking, most of all new dishes', farming: 'Gain XP by harvesting at home', gathering: 'Gain XP by gathering, chopping and mining' };
const big = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const bar = (craft: Craft) => { const n = levelAt(craft, learned[craft]), from = FROM[craft][n - 1]!, next = FROM[craft][n]; return `<i class="so-far" aria-hidden="true"><u style="width:${next ? Math.round((learned[craft] - from) / (next - from) * 100) : 100}%"></u></i>`; };
const list = (on: Trade, bag: Readonly<Items>) => `<nav class="crafts" aria-label="Professions">${shownTrades(bag).map(craft => {
  if (craft === BUILDING) return buildingButton(on === BUILDING);
  const level = levelAt(craft, learned[craft]), waits = waiting(craft).length > 0;
  return `<button type="button" data-at="craft-${craft}" data-profession="${craft}" aria-pressed="${craft === on}" aria-label="${CRAFTS[craft].name}, level ${level}${waits ? ', a pick waits' : trades.fresh.has(craft) ? ', new' : ''}">${picture(PICTURE[craft])}<span><u>${CRAFTS[craft].name}</u><small>${rankOf(craft, level)}</small>${bar(craft)}</span><strong>${level}</strong>${waits || trades.fresh.has(craft) ? '<em aria-hidden="true">!</em>' : ''}</button>`;
}).join('')}</nav>`;

function picks(craft: Craft, at: Big, bag: Readonly<Items>): string {
  const level = levelAt(craft, learned[craft]), open = level >= at, free = isFreeAt(craft, at), mine = free ? freeOf(craft, picked) : pickedAt(craft, at, picked), waits = open && !mine, pays = (bag.glow_gem ?? 0) >= SWAP.glow_gem;
  const one = (id: KnackId) => {
    const on = open && id === mine, swap = open && mine !== undefined && !on, { name, item } = KNACKS[id];
    return `<button type="button" class="pick ${on ? 'on' : ''}" data-at="knack-${id}${free ? '-free' : ''}" data-knack="${id}" ${free ? 'data-free' : ''} aria-pressed="${on}" ${!open || on || (swap && !pays) ? 'disabled' : ''}>${picture(item, false, true)}<span><b>${name}</b><small>${pickText(id)}</small></span>${on ? '<em>Yours</em>' : swap ? `<em>Swap for ${SWAP.glow_gem} ${ITEMS.glow_gem.name}</em>` : waits ? '<em>Pick this</em>' : ''}</button>`;
  };
  // At the last level people pick any one more, out of what is left at the levels where they have one.
  const left = bigsOf(craft).filter(b => b < at).flatMap(b => { const own = pickedAt(craft, b, picked); return own ? knacksAt(craft, b).filter(id => id !== own) : []; });
  const inside = !free ? knacksAt(craft, at).map(one).join('<i>or</i>') : !open ? '' : left.map(one).join('<i>or</i>');
  return `<section class="picks ${waits ? 'waits' : open ? 'got' : 'later'}"><h3>Level ${at}${free ? ': pick any one more that you haven’t taken yet' : waits ? ': pick one' : ''}</h3>${inside ? `<div class="${inside.split('<i>or</i>').length > 2 ? 'many' : ''}">${inside}</div>` : ''}</section>`;
}

/** One level on the path: what gets better there, first what only some levels raise, and what there is to pick. */
function step(craft: Craft, at: number): Step {
  const steady = steadyOf(craft), all = newAt(craft, at), pick = pickAt(craft, at), choices = pick && !isFreeAt(craft, at) ? knacksAt(craft, at as Big) : [], own = all.filter(({ name }) => !steady.includes(name));
  return { at, brings: [...own, ...all.filter(one => !own.includes(one))].map(({ line }) => line).filter(Boolean), ...(pick && { pick: true, picks: big(pick) }), choices: choices.map(id => ({ picture: picture(KNACKS[id].item, false, true), name: KNACKS[id].name, tip: `knack-${id}` })) };
}
for (const id of KNACK_IDS) MORE_TIPS.set(`knack-${id}`, () => `<div class="tip-text"><h2>${KNACKS[id].name}</h2><p class="fx"><i class="dot"></i><span>${pickText(id)}</span></p></div>`);
for (const craft of CRAFT_IDS) MORE_TIPS.set(`levels-${craft}`, () => { const level = levelAt(craft, learned[craft]), have = level > 1 ? levelTable(craft, 'now') : ''; return `<div class="tip-text"><h2>Level ${level} of ${topOf(craft)}</h2>${levelDots(level, topOf(craft), at => pickAt(craft, at) !== '')}${have ? `<h3 class="part">What you have so far</h3>${have}` : ''}</div>`; });
/** What matters now: the bar to the next level, a pick that waits, and the path ahead. Until the first pick that is every level up to it, and later the next three, of which one always has a pick. */
function soon(craft: Craft, bag: Readonly<Items>): string {
  const level = levelAt(craft, learned[craft]), from = FROM[craft][level - 1]!, next = FROM[craft][level], open = waiting(craft), mine = [...picked].filter(id => KNACKS[id].craft === craft);
  const ahead = !showsParts(craft) ? upTo(2, firstGoal(craft)) : upTo(level + 1, Math.min(level + 3, topOf(craft)));
  return `${levelBar({ level, ...(next && { next: level + 1 }), part: next ? (learned[craft] - from) / (next - from) : 1, have: next ? `${Math.floor(learned[craft] - from)} / ${next - from} XP` : 'Highest level', gain: GAIN[craft], tip: `levels-${craft}` })}
    ${open.length ? picks(craft, open[0]!, bag) : ''}${ahead.length ? levelSteps(level, ahead.map(at => step(craft, at)), showsParts(craft) ? '' : LATER(craft)) : ''}${mine.length ? `<h3 class="part-of">What you picked</h3><div class="mine">${mine.map(id => `<div class="pick on">${picture(KNACKS[id].item, false, true)}<span><b>${KNACKS[id].name}</b><small>${pickText(id)}</small></span></div>`).join('')}</div>` : ''}`;
}
/** What opens with the first pick, so that nobody wonders whether this is all. */
const LATER = (craft: Craft) => `From level ${firstGoal(craft)} on you see all ${topOf(craft)} levels here${COLLECTS[craft] ? `, and ${COLLECTS[craft].toLowerCase()}` : ''}`;
const COLLECTS: Readonly<Record<Craft, string>> = { gathering: 'Everything you can gather', farming: 'Everything you can grow', cooking: '' };
const upTo = (first: number, last: number) => Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
/** A part with a heading that opens and folds it. says: what it holds, in a few words. */
const fold = (part: Part, name: string, says: string, inside: () => string) => `<section class="fold"><button type="button" data-at="part-${part}" data-part="${part}" aria-expanded="${isOpen(part)}"><b>${name}</b><small>${says}</small><i aria-hidden="true"></i></button>${isOpen(part) ? `<div>${inside()}</div>` : ''}</section>`;
const dish = (id: DishId, bag: Readonly<Items>) => { const n = bag[id] ?? 0; return `<button type="button" class="pocket" data-at="find-${id}" data-todish="${id}"${rareMark(id)}>${picture(id)}${n ? `<b class="count">${n}</b>` : ''}<span>${ITEMS[id].name}</span></button>`; };

/** had: everything that you ever had. */
export function professionsPage(craft: Trade, bag: Readonly<Items>, had: ReadonlySet<ItemId>, land: Land): string {
  if (craft === BUILDING) return `<section class="professions gear-top">${list(craft, bag)}${buildingPage(bag)}</section>`;
  const level = levelAt(craft, learned[craft]), all = picksOf(craft), chose = [...picked].filter(id => KNACKS[id].craft === craft).length;
  const finds = () => {
    if (craft === 'cooking') { const known = DISH_IDS.filter(knowsDish); return fold('finds', 'Dishes you know', `${known.length} of ${DISH_IDS.length}`, () => `<h3 class="part-of"><button type="button" data-at="to-dishes" data-page="cooking">All dishes</button></h3><div class="tiles">${known.map(id => dish(id, bag)).join('')}</div>`); }
    const { found, of } = countOf(craft, bag, had); return fold('finds', COLLECTS[craft], `${found} of ${of}`, () => gatherables(craft, bag, had, land));
  };
  const parts = showsParts(craft) ? `${fold('levels', `All ${topOf(craft)} levels`, `You are at ${level}`, () => levelSteps(level, upTo(2, topOf(craft)).map(at => step(craft, at))))}${fold('picks', 'All picks', `${chose} of ${all.length} picked`, () => all.map(at => picks(craft, at, bag)).join(''))}${finds()}` : '';
  return `<section class="professions gear-top">${list(craft, bag)}
    <div class="craft"><header>${picture(PICTURE[craft])}<h2>${CRAFTS[craft].name}</h2></header>${soon(craft, bag)}${parts}</div></section>`;
}
