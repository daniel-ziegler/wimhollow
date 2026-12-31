// The Professions page of the bag (menus-on.ts): all of them in a list at the left, the levels of one with what people pick there, and everything it brings home. The lists are in rules/professions.ts, so a new profession is here by itself.
import { CROP_IDS, CROPS, WILD_CROPS } from '../../rules/crops';
import { DISH_IDS } from '../../rules/dishes';
import { RARE_LYING } from '../../rules/features/gathering';
import { FINDS as ROCK_FINDS, isOre, ORES } from '../../rules/mining';
import { findOf, WOOD_IDS, WOODS } from '../../rules/chopping';
import { ITEMS, listItems, RECIPES, recipesOf, type ItemId, type Items, type RecipeId } from '../../rules/items';
import { bigsOf, bringsAt, CRAFT_IDS, CRAFTS, freeOf, FROM, isBigJump, isFreeAt, KNACKS, knacksAt, levelAt, pickedAt, picksOf, rankOf, smallsText, SWAP, topOf, type Big, type Craft, type KnackId } from '../../rules/professions';
import { learned, picked, waiting } from '../skills';
import { knowsDish } from './cooking-page';
import { picture } from './pictures';
import { rareMark } from './rare-look';
import { kindHtml } from './tip';
import './professions-page.css';

const PICTURE: Readonly<Record<Craft, ItemId>> = { cooking: 'star_stew', farming: 'pail', gathering: 'dewberry' };
/** What teaches, and what does it best. */
const TEACHES: Readonly<Record<Craft, readonly string[]>> = {
  cooking: ['Every dish you cook gives you points.', 'A dish you never cooked before gives the most.'],
  farming: ['Every plant you harvest at home gives you points, and slower ones give more. Gem plants don’t.', 'You get extra points for the first of each kind.'],
  gathering: ['Every tree, rock, wild plant and hiding place gives you points, and rarer ones give more.', 'You get extra points for good blows, and for the first of each kind.'],
};
interface Source { name: string; always: readonly ItemId[]; rare: readonly ItemId[]; from: string; /** What its card says of where it comes from, where it isn't cut or broken. */ says?: (item: ItemId) => string }
const big = (text: string) => { const plain = text.replace(/^the /, ''); return plain[0]!.toUpperCase() + plain.slice(1); };
const only = (all: readonly ItemId[], not: readonly ItemId[] = []) => [...new Set(all)].filter(item => !not.includes(item));
/** Where the things of a profession come from, the plainest first. */
function sourcesOf(craft: Craft): Source[] {
  const trees = (): Source[] => WOOD_IDS.map(wood => { const always = listItems(WOODS[wood].gives).map(([item]) => item); return { name: big(WOODS[wood].many), from: WOODS[wood].many, always, rare: only((['uncommon', 'rare', 'superb', 'epic'] as const).flatMap(rarity => [findOf(wood, rarity, 1), findOf(wood, rarity, 0)]), always) }; }), rocks = (): Source[] => Object.keys(ORES).filter(isOre).map(ore => { const always = listItems(ORES[ore].gives).map(([item]) => item), name = `${ORES[ore].name}s`; return { name, from: name.toLowerCase(), always, rare: only(Object.values(ROCK_FINDS[ore]), always) }; });
  if (craft === 'farming') return [{ name: 'Crops', from: '', always: CROP_IDS.map(id => CROPS[id].fruit), rare: [], says: item => `Grows from ${ITEMS[CROPS[CROP_IDS.find(id => CROPS[id].fruit === item)!].seed].name} in a planter.` }];
  if (craft === 'gathering') return [
    { name: 'Wild plants', from: '', always: only(Object.values(WILD_CROPS).map(id => CROPS[id].fruit)), rare: [], says: () => 'Grows wild. Once you are close, it shows on your map.' },
    { name: 'Rare things', from: '', always: [...RARE_LYING], rare: [], says: () => 'Lies around in the wild. Once you are close, it shows on your map.' },
    ...trees(), ...rocks(),
  ];
  return [];
}
/** The one that opens by itself: where something waits to be picked, or else the first. */
export const firstCraft = (): Craft => CRAFT_IDS.find(craft => waiting(craft).length) ?? CRAFT_IDS[0]!;

const bar = (craft: Craft) => { const n = levelAt(craft, learned[craft]), from = FROM[craft][n - 1]!, next = FROM[craft][n]; return `<i class="so-far" aria-hidden="true"><u style="width:${next ? Math.round((learned[craft] - from) / (next - from) * 100) : 100}%"></u></i>`; };
const list = (on: Craft) => `<nav class="crafts" aria-label="Professions">${CRAFT_IDS.map(craft => {
  const level = levelAt(craft, learned[craft]), waits = waiting(craft).length > 0;
  return `<button type="button" data-at="craft-${craft}" data-profession="${craft}" aria-pressed="${craft === on}" aria-label="${CRAFTS[craft].name}, level ${level}${waits ? ', a pick waits' : ''}">${picture(PICTURE[craft])}<span><u>${CRAFTS[craft].name}</u><small>${rankOf(craft, level)}</small>${bar(craft)}</span><strong>${level}</strong>${waits ? '<em aria-hidden="true">!</em>' : ''}</button>`;
}).join('')}</nav>`;

function track(craft: Craft): string {
  const level = levelAt(craft, learned[craft]), next = FROM[craft][level], part = next ? (learned[craft] - FROM[craft][level - 1]!) / (next - FROM[craft][level - 1]!) : 0;
  return `<ol class="track" style="--done:${Math.min(1, (level - 1 + part) / (topOf(craft) - 1))}" aria-label="Level ${level} of ${topOf(craft)}">${FROM[craft].map((_, i) => { const at = i + 1, large = at === 1 || isBigJump(at); return `<li class="${isBigJump(at) ? 'big' : ''} ${at <= level ? 'got' : ''} ${at === level ? 'now' : ''}"><b>${at}</b>${large ? `<small>${rankOf(craft, at)}</small>` : ''}</li>`; }).join('')}</ol>`;
}

function picks(craft: Craft, at: Big, bag: Readonly<Items>): string {
  const level = levelAt(craft, learned[craft]), open = level >= at, free = isFreeAt(craft, at), mine = free ? freeOf(craft, picked) : pickedAt(craft, at, picked), waits = open && !mine, pays = (bag.glow_gem ?? 0) >= SWAP.glow_gem;
  const one = (id: KnackId) => {
    const on = open && id === mine, swap = open && mine !== undefined && !on, { name, text, item } = KNACKS[id];
    return `<button type="button" class="pick ${on ? 'on' : ''}" data-at="knack-${id}${free ? '-free' : ''}" data-knack="${id}" ${free ? 'data-free' : ''} aria-pressed="${on}" ${!open || on || (swap && !pays) ? 'disabled' : ''}>${picture(item, false, true)}<span><b>${name}</b><small>${text}</small></span>${on ? '<em>Yours</em>' : swap ? `<em>Swap for ${SWAP.glow_gem} ${ITEMS.glow_gem.name}</em>` : waits ? '<em>Pick this</em>' : ''}</button>`;
  };
  // At the last level people pick any one more, out of what is left at the levels where they have one.
  const left = bigsOf(craft).filter(b => b < at).flatMap(b => { const own = pickedAt(craft, b, picked); return own ? knacksAt(craft, b).filter(id => id !== own) : []; });
  const inside = !free ? knacksAt(craft, at).map(one).join('<i>or</i>') : !open ? '' : left.map(one).join('<i>or</i>');
  return `<section class="picks ${waits ? 'waits' : open ? 'got' : 'later'}"><h3>Level ${at}${free ? ': pick any one more that you haven’t taken yet' : waits ? ': pick one' : ''}</h3>${inside ? `<div>${inside}</div>` : ''}</section>`;
}

const pocket = (item: ItemId, bag: Readonly<Items>, chosen: ItemId | null, data: 'find' | 'todish') => { const n = bag[item] ?? 0; return `<button type="button" class="pocket ${chosen === item ? 'picked' : ''}" data-at="find-${item}" data-${data}="${item}"${rareMark(item)} aria-pressed="${chosen === item}">${picture(item)}${n ? `<b class="count">${n}</b>` : ''}<span>${ITEMS[item].name}</span></button>`; };

/** Which recipes someone knows that take this. */
const usedIn = (item: ItemId, recipes: ReadonlySet<RecipeId>, gear: boolean): RecipeId[] => recipesOf(gear).filter(id => recipes.has(id) && (RECIPES[id].needs as Items)[item]);

function findCard(craft: Craft, item: ItemId, bag: Readonly<Items>, recipes: ReadonlySet<RecipeId>, gear: boolean): string {
  const all = sourcesOf(craft), plain = all.filter(s => s.always.includes(item)).map(s => s.from), rare = all.filter(s => s.rare.includes(item)).map(s => s.from), says = all.find(s => s.always.includes(item))?.says, uses = usedIn(item, recipes, gear), n = bag[item] ?? 0;
  const rock = Object.values(ORES).some(ore => (ore.gives as Items)[item]) || Object.values(ROCK_FINDS).some(finds => (Object.values(finds) as ItemId[]).includes(item)), tool = rock ? 'pickaxe' : 'axe', verb = rock ? 'break' : 'cut';
  return `<header><i${rareMark(item)}>${picture(item)}</i><div><h2>${ITEMS[item].name}</h2><p>${kindHtml(item)}</p></div></header>
    <div class="says tip-text"><h3>Where to find it</h3><p>${says ? says(item) : plain.length ? `${big(plain.join(' and '))}. Every one you ${verb} gives some.` : `${big(rare.join(' and '))}, now and then. Perfect blows and a better ${tool} make it likelier.`}</p>${n ? `<p>You have ${n}.</p>` : ''}
      ${uses.length ? `<h3>What it’s for</h3><div class="uses">${uses.map(id => `<button type="button" data-at="use-${id}" data-torecipe="${id}">${picture(RECIPES[id].makes)}${ITEMS[RECIPES[id].makes].name}</button>`).join('')}</div>` : ''}</div>`;
}

export function professionsPage(craft: Craft, chosen: ItemId | null, bag: Readonly<Items>, recipes: ReadonlySet<RecipeId>, gear: boolean, back: string): string {
  const level = levelAt(craft, learned[craft]), next = FROM[craft][level], small = smallsText(craft, level), sources = sourcesOf(craft), known = craft === 'cooking' ? DISH_IDS.filter(knowsDish) : [];
  const found = craft === 'cooking' ? `<h3 class="part-of">Dishes you know <b>${known.length}/${DISH_IDS.length}</b><button type="button" data-at="to-dishes" data-page="cooking">All dishes</button></h3><div class="tiles">${known.map(id => pocket(id, bag, chosen, 'todish')).join('')}</div>`
    : sources.map(({ name, always, rare }) => `<h3 class="part-of">${name}</h3><div class="tiles">${[...always, ...rare].map(item => pocket(item, bag, chosen, 'find')).join('')}</div>`).join('');
  const about = `<h2>What gives you points</h2><div class="says">${TEACHES[craft].map(line => `<p>${line}</p>`).join('')}${small ? `<h3>Your levels so far</h3>${small.split(', ').map(line => `<p>${line.replace(/^./, first => first.toUpperCase())}.</p>`).join('')}` : ''}${next ? `<h3>Next level</h3><p>${next - learned[craft]} more points to level ${level + 1}. ${bringsAt(craft, level + 1)}.</p>` : '<p>You have reached the highest level.</p>'}</div>`;
  return `<section class="professions gear-top ${chosen ? 'opened' : ''}">${list(craft)}
    <div class="craft"><header>${picture(PICTURE[craft])}<div><h2>${CRAFTS[craft].name}</h2><p>${rankOf(craft, level)}, level ${level}</p></div><span>${next ? `${learned[craft]} of ${next} points` : 'Highest level'}</span></header>${track(craft)}${picksOf(craft).map(at => picks(craft, at, bag)).join('')}${found}</div>
    <aside class="telling">${chosen ? `<button type="button" class="back" data-at="back" data-unfind aria-label="Back to the points">${back}</button>${findCard(craft, chosen, bag, recipes, gear)}` : about}</aside></section>`;
}
