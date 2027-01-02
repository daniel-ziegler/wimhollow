// The Professions page of the bag (menus-on.ts): all of them in a list at the left, the levels of one with what people pick there, and everything it brings home. The lists are in rules/professions.ts, so a new profession is here by itself. Home building is the last one and works differently, see home-building.ts.
import { CROP_IDS, CROPS, WILD_CROPS } from '../../rules/crops';
import { DISH_IDS } from '../../rules/dishes';
import { RARE_LYING } from '../../rules/features/gathering';
import { FINDS as ROCK_FINDS, isOre, ORES } from '../../rules/mining';
import { findOf, WOOD_IDS, WOODS } from '../../rules/chopping';
import { ITEMS, listItems, RECIPES, recipesOf, type ItemId, type Items, type RecipeId } from '../../rules/items';
import { bigsOf, CRAFTS, freeOf, FROM, isBigJump, isFreeAt, KNACKS, knacksAt, levelAt, newAt, pickAt, pickedAt, picksOf, rankOf, SWAP, topOf, type Big, type Craft, type KnackId } from '../../rules/professions';
import { learned, picked, waiting } from '../skills';
import { shownTrades, showsWhole, trades, type Trade } from '../trades';
import { knowsDish } from './cooking-page';
import { bullet, effectLines } from './effect';
import { BUILDING, buildingButton, buildingPage } from './home-building';
import { itemEffects } from './item-effects';
import { levelTable, nextLine, pickText } from './level-lines';
import { picture } from './pictures';
import { rareMark } from './rare-look';
import { kindHtml } from './tip';
import { withWords } from './words';
import './professions-page.css';

const PICTURE: Readonly<Record<Craft, ItemId>> = { cooking: 'star_stew', farming: 'pail', gathering: 'dewberry' };
/** What teaches, and what does it best. */
const TEACHES: Readonly<Record<Craft, readonly string[]>> = {
  cooking: ['Every dish you cook', 'The most for a dish you never cooked before'],
  farming: ['Every plant you harvest at home, more for slower ones and only a little for gem plants', 'Extra for the first of each kind'],
  gathering: ['Every tree, rock, wild plant and hiding place, more for rarer ones', 'Extra for good blows, and for the first of each kind'],
};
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

function track(craft: Craft): string {
  const level = levelAt(craft, learned[craft]), next = FROM[craft][level], part = next ? (learned[craft] - FROM[craft][level - 1]!) / (next - FROM[craft][level - 1]!) : 0;
  return `<ol class="track ${topOf(craft) >= 12 ? 'long' : ''}" style="--done:${Math.min(1, (level - 1 + part) / (topOf(craft) - 1))}" aria-label="Level ${level} of ${topOf(craft)}">${FROM[craft].map((_, i) => { const at = i + 1, large = at === 1 || isBigJump(at); return `<li class="${isBigJump(at) ? 'big' : ''} ${at <= level ? 'got' : ''} ${at === level ? 'now' : ''}"><b>${at}</b>${large ? `<small>${rankOf(craft, at)}</small>` : ''}</li>`; }).join('')}</ol>`;
}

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

/** What matters now: the first pick that waits, the next two levels, and what you picked so far. Swapping and everything further away is behind "Show all". */
function soon(craft: Craft, bag: Readonly<Items>): string {
  const level = levelAt(craft, learned[craft]), open = waiting(craft), next = [level + 1, level + 2].filter(at => at <= topOf(craft)), mine = [...picked].filter(id => KNACKS[id].craft === craft);
  const card = (at: number) => { const pick = pickAt(craft, at); return `<li><h3>Level ${at}${at === level + 1 ? `<small>in ${Math.ceil(FROM[craft][at - 1]! - learned[craft])} points</small>` : ''}</h3>${pick ? `<p class="to-pick">${big(pick)}${knacksAt(craft, at as Big).length ? `: ${knacksAt(craft, at as Big).map(id => KNACKS[id].name).join(', ')}` : ''}</p>` : ''}${newAt(craft, at).map(({ name, value }) => `<p><span>${name}</span><b>${value}</b></p>`).join('')}</li>`; };
  return `${open.length ? picks(craft, open[0]!, bag) : ''}${next.length ? `<ol class="soon">${next.map(card).join('')}</ol>` : ''}${mine.length ? `<h3 class="part-of">What you picked</h3><div class="mine">${mine.map(id => `<div class="pick on">${picture(KNACKS[id].item, false, true)}<span><b>${KNACKS[id].name}</b><small>${pickText(id)}</small></span></div>`).join('')}</div>` : ''}`;
}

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
  const level = levelAt(craft, learned[craft]), next = FROM[craft][level], sources = sourcesOf(craft), known = craft === 'cooking' ? DISH_IDS.filter(knowsDish) : [];
  const found = craft === 'cooking' ? `<h3 class="part-of">Dishes you know <b>${known.length}/${DISH_IDS.length}</b><button type="button" data-at="to-dishes" data-page="cooking">All dishes</button></h3><div class="tiles">${known.map(id => pocket(id, bag, chosen, 'todish')).join('')}</div>`
    : sources.map(({ name, always, rare }) => `<h3 class="part-of">${name}</h3><div class="tiles">${[...always, ...rare].map(item => pocket(item, bag, chosen, 'find')).join('')}</div>`).join('');
  const whole = showsWhole(), teaches = TEACHES[craft].map(bullet).join(''), now = levelTable(craft, 'now'), more = `<button type="button" class="levels-all" data-at="levels-all" data-levels aria-expanded="${whole}">${whole ? 'Show only what comes next' : `Show all ${topOf(craft)} levels and ${craft === 'cooking' ? 'dishes' : 'finds'}`}</button>`;
  const about = whole ? `<h2>${nextLine(craft)}</h2><div class="says tip-text">${levelTable(craft)}<h3>What gives you points</h3>${teaches}</div>` : `<h2>What gives you points</h2><div class="says tip-text">${teaches}${level > 1 && now ? `<h3>What you have so far</h3>${now}` : ''}</div>`;
  return `<section class="professions gear-top ${chosen ? 'opened' : ''}">${list(craft, bag)}
    <div class="craft"><header>${picture(PICTURE[craft])}<div><h2>${CRAFTS[craft].name}</h2><p>${rankOf(craft, level)}, level ${level}</p></div><span>${next ? `${Math.floor(learned[craft])} of ${next} points` : 'Highest level'}</span></header>${whole ? `${more}${track(craft)}${picksOf(craft).map(at => picks(craft, at, bag)).join('')}${found}` : `${bar(craft)}${soon(craft, bag)}<div class="how"><h3 class="part-of">What gives you points</h3>${TEACHES[craft].map(bullet).join('')}</div>${more}`}</div>
    <aside class="telling">${chosen ? `<button type="button" class="back" data-at="back" data-unfind aria-label="Back to the points">${back}</button>${findCard(chosen, bag, recipes, gear)}` : about}</aside></section>`;
}
