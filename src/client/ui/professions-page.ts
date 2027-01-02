// The Professions page of the bag (menus-on.ts): all of them in a list at the left, the levels of one with what people pick there, and everything it brings home. The lists are in rules/professions.ts, so a new profession is here by itself. Home building is the last one and works differently, see home-building.ts.
import { CROP_IDS, CROPS, WILD_CROPS } from '../../rules/crops';
import { DISH_IDS } from '../../rules/dishes';
import { RARE_LYING } from '../../rules/features/gathering';
import { FINDS as ROCK_FINDS, isOre, ORES } from '../../rules/mining';
import { findOf, WOOD_IDS, WOODS } from '../../rules/chopping';
import { ITEMS, listItems, RECIPES, recipesOf, type ItemId, type Items, type RecipeId } from '../../rules/items';
import { bigsOf, CRAFT_IDS, CRAFTS, freeOf, FROM, gainedAt, isFreeAt, KNACK_IDS, KNACKS, knacksAt, levelAt, newAt, pickAt, pickedAt, picksOf, rankOf, steadyOf, SWAP, topOf, type Big, type Craft, type Gained, type KnackId } from '../../rules/professions';
import { learned, picked, waiting } from '../skills';
import { firstGoal, isOpen, shownTrades, showsParts, trades, type Part, type Trade } from '../trades';
import { knowsDish } from './cooking-page';
import { effectLines } from './effect';
import { BUILDING, buildingButton, buildingPage } from './home-building';
import { itemEffects } from './item-effects';
import { levelTable, pickText } from './level-lines';
import { levelBar, levelDots, levelSteps, type Step } from './level-path';
import { picture } from './pictures';
import { rareMark } from './rare-look';
import { kindHtml, MORE_TIPS } from './tip';
import { withWords } from './words';
import './professions-page.css';

const PICTURE: Readonly<Record<Craft, ItemId>> = { cooking: 'star_stew', farming: 'pail', gathering: 'dewberry' };
/** What fills the bar. Nothing more, Tobias found a list of it far too much. */
const GAIN: Readonly<Record<Craft, string>> = { cooking: 'Gain XP by cooking, most of all new dishes', farming: 'Gain XP by harvesting at home', gathering: 'Gain XP by gathering, chopping and mining' };
interface Source { name: string; always: readonly ItemId[]; rare: readonly ItemId[] }
const big = (text: string) => { const plain = text.replace(/^the /, ''); return plain[0]!.toUpperCase() + plain.slice(1); };
const only = (all: readonly ItemId[], not: readonly ItemId[] = []) => [...new Set(all)].filter(item => !not.includes(item));
/** Where the things of a profession come from, the plainest first. */
function sourcesOf(craft: Craft): Source[] {
  const trees = (): Source[] => WOOD_IDS.map(wood => { const always = listItems(WOODS[wood].gives).map(([item]) => item); return { name: big(WOODS[wood].many), always, rare: only((['uncommon', 'rare', 'superb', 'epic'] as const).flatMap(rarity => [findOf(wood, rarity, 1), findOf(wood, rarity, 0)]), always) }; }), rocks = (): Source[] => Object.keys(ORES).filter(isOre).map(ore => { const always = listItems(ORES[ore].gives).map(([item]) => item), name = `${ORES[ore].name}s`; return { name, always, rare: only(Object.values(ROCK_FINDS[ore]), always) }; });
  if (craft === 'farming') return [{ name: 'Crops', always: CROP_IDS.map(id => CROPS[id].fruit), rare: [] }];
  if (craft === 'gathering') return [
    { name: 'Wild plants', always: only(Object.values(WILD_CROPS).map(id => CROPS[id].fruit)), rare: [] },
    { name: 'Rare things', always: [...RARE_LYING], rare: [] },
    ...trees(), ...rocks(),
  ];
  return [];
}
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

/** One level on the path: what is new there, with what it was before where you have some of it already, and small what every level raises. */
function step(craft: Craft, at: number): Step {
  const steady = steadyOf(craft), before = gainedAt(craft, at - 1), all = newAt(craft, at), pick = pickAt(craft, at), choices = pick && !isFreeAt(craft, at) ? knacksAt(craft, at as Big) : [];
  const grows = ({ name, line }: Gained) => { const was = /[\d.]+/.exec(before.find(b => b.name === name)?.line ?? '')?.[0]; return was ? line.replace(/[\d.]+/, now => `<small>${was} →</small> ${now}`) : line; };
  return { at, brings: all.filter(({ name }) => !steady.includes(name)).map(grows), also: all.filter(({ name }) => steady.includes(name)).map(({ line }) => line), ...(pick && { pick: true, picks: big(pick) }), choices: choices.map(id => ({ picture: picture(KNACKS[id].item, false, true), name: KNACKS[id].name, tip: `knack-${id}` })) };
}
for (const id of KNACK_IDS) MORE_TIPS.set(`knack-${id}`, () => `<div class="tip-text"><h2>${KNACKS[id].name}</h2><p class="fx"><i class="dot"></i><span>${pickText(id)}</span></p></div>`);
for (const craft of CRAFT_IDS) MORE_TIPS.set(`levels-${craft}`, () => { const level = levelAt(craft, learned[craft]), have = level > 1 ? levelTable(craft, 'now') : ''; return `<div class="tip-text"><h2>Level ${level} of ${topOf(craft)}</h2>${levelDots(level, topOf(craft), at => pickAt(craft, at) !== '')}${have ? `<h3 class="part">What you have so far</h3>${have}` : ''}</div>`; });
/** What matters now: the bar to the next level, a pick that waits, and the path ahead. Until the first pick that is every level up to it, and later the next three, of which one always has a pick. */
function soon(craft: Craft, bag: Readonly<Items>): string {
  const level = levelAt(craft, learned[craft]), from = FROM[craft][level - 1]!, next = FROM[craft][level], open = waiting(craft), mine = [...picked].filter(id => KNACKS[id].craft === craft);
  const ahead = !showsParts(craft) ? upTo(2, firstGoal(craft)) : upTo(level + 1, Math.min(level + 3, topOf(craft)));
  return `${levelBar({ level, ...(next && { next: level + 1 }), part: next ? (learned[craft] - from) / (next - from) : 1, have: next ? `${Math.floor(learned[craft] - from)} / ${next - from} XP` : 'Highest level', gain: GAIN[craft], tip: `levels-${craft}` })}
    ${open.length ? picks(craft, open[0]!, bag) : ''}${ahead.length ? levelSteps(level, ahead.map(at => step(craft, at))) : ''}${mine.length ? `<h3 class="part-of">What you picked</h3><div class="mine">${mine.map(id => `<div class="pick on">${picture(KNACKS[id].item, false, true)}<span><b>${KNACKS[id].name}</b><small>${pickText(id)}</small></span></div>`).join('')}</div>` : ''}`;
}
const upTo = (first: number, last: number) => Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
/** A part with a heading that opens and folds it. says: what it holds, in a few words. */
const fold = (part: Part, name: string, says: string, inside: string) => `<section class="fold"><button type="button" data-at="part-${part}" data-part="${part}" aria-expanded="${isOpen(part)}"><b>${name}</b><small>${says}</small><i aria-hidden="true"></i></button>${isOpen(part) ? `<div>${inside}</div>` : ''}</section>`;
const pocket = (item: ItemId, bag: Readonly<Items>, chosen: ItemId | null, data: 'find' | 'todish') => { const n = bag[item] ?? 0; return `<button type="button" class="pocket ${chosen === item ? 'picked' : ''}" data-at="find-${item}" data-${data}="${item}"${rareMark(item)} aria-pressed="${chosen === item}">${picture(item)}${n ? `<b class="count">${n}</b>` : ''}<span>${ITEMS[item].name}</span></button>`; };

/** Which recipes someone knows that take this. */
const usedIn = (item: ItemId, recipes: ReadonlySet<RecipeId>, gear: boolean): RecipeId[] => recipesOf(gear).filter(id => recipes.has(id) && (RECIPES[id].needs as Items)[item]);

/** As in every tooltip: what it does, where to find it, and what it goes into, here as buttons. */
function findCard(item: ItemId, bag: Readonly<Items>, recipes: ReadonlySet<RecipeId>, gear: boolean): string {
  const uses = usedIn(item, recipes, gear), n = bag[item] ?? 0;
  return `<header><i${rareMark(item)}>${picture(item)}</i><div><h2>${ITEMS[item].name}</h2><p>${kindHtml(item)}${n ? `<br>You have ${n}` : ''}</p></div></header>
    <div class="says tip-text">${withWords(effectLines(itemEffects(item)))}
      ${uses.length ? `<h3>Makes</h3><div class="uses">${uses.map(id => `<button type="button" data-at="use-${id}" data-torecipe="${id}">${picture(RECIPES[id].makes)}${ITEMS[RECIPES[id].makes].name}</button>`).join('')}</div>` : ''}</div>`;
}

export function professionsPage(craft: Trade, chosen: ItemId | null, bag: Readonly<Items>, recipes: ReadonlySet<RecipeId>, gear: boolean, back: string): string {
  if (craft === BUILDING) return `<section class="professions gear-top">${list(craft, bag)}${buildingPage(bag)}</section>`;
  const level = levelAt(craft, learned[craft]), sources = sourcesOf(craft), known = craft === 'cooking' ? DISH_IDS.filter(knowsDish) : [];
  const found = craft === 'cooking' ? `<h3 class="part-of">Dishes you know <b>${known.length}/${DISH_IDS.length}</b><button type="button" data-at="to-dishes" data-page="cooking">All dishes</button></h3><div class="tiles">${known.map(id => pocket(id, bag, chosen, 'todish')).join('')}</div>`
    : sources.map(({ name, always, rare }) => `<h3 class="part-of">${name}</h3><div class="tiles">${[...always, ...rare].map(item => pocket(item, bag, chosen, 'find')).join('')}</div>`).join('');
  const all = picksOf(craft), chose = [...picked].filter(id => KNACKS[id].craft === craft).length, many = new Set(sources.flatMap(({ always, rare }) => [...always, ...rare])).size, shows = showsParts(craft);
  const parts = shows ? `${fold('levels', 'All levels', `${level} of ${topOf(craft)}`, levelSteps(level, upTo(2, topOf(craft)).map(at => step(craft, at))))}${fold('picks', 'All picks', `${chose} of ${all.length} picked`, all.map(at => picks(craft, at, bag)).join(''))}${fold('finds', craft === 'cooking' ? 'Dishes you know' : 'What you can find', craft === 'cooking' ? `${known.length} of ${DISH_IDS.length}` : `${many} things`, found)}` : '';
  // The card of a find has its place beside the list while that is open, so that nothing moves when someone chooses one.
  const beside = shows && isOpen('finds') && craft !== 'cooking';
  return `<section class="professions gear-top ${beside ? 'beside' : ''} ${beside && chosen ? 'opened' : ''}">${list(craft, bag)}
    <div class="craft"><header>${picture(PICTURE[craft])}<h2>${CRAFTS[craft].name}</h2></header>${soon(craft, bag)}${parts}</div>
    ${beside ? `<aside class="telling">${chosen ? `<button type="button" class="back" data-at="back" data-unfind aria-label="Close">${back}</button>${findCard(chosen, bag, recipes, gear)}` : '<p>Choose something to see what it’s for.</p>'}</aside>` : ''}</section>`;
}
