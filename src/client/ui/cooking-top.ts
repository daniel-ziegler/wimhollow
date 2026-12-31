// The Cooking page on trial with gear-top.ts: the same tabs, search and card as Items and Recipes. The page before is cookingPage in cooking-page.ts.
import { allPlants, DISH_IDS, isDishId, type DishId } from '../../rules/dishes';
import { holds, ITEMS, listItems, type Items } from '../../rules/items';
import { HOME_IDS, HOMES } from '../../rules/planters';
import { asksInShort, wantedDish } from './asks';
import { buffSign } from './buff-signs';
import { BOOK, cookSign, EFFECTS, effectOf, dishDetails, howToCook, isSurprise, knowsDish, mainOf, mixOf } from './cooking-page';
import { changeButton } from './gear-top';
import { lackingPicture } from './lacking';
import { picture } from './pictures';
import { searchField } from './recipe-needs';

/** The tabs: what someone can cook right now, then one kind of effect each. */
const TABS = [{ id: 'ready', name: 'What you can cook now' }, ...EFFECTS.map(([name, ids]) => ({ id: name, name, ids })), { id: 'surprise', name: 'With a surprise' }] as const;
export const canCook = (id: DishId, bag: Readonly<Items>) => knowsDish(id) && holds(bag, mixOf(id));

function fits(id: DishId, tab: string, bag: Readonly<Items>): boolean {
  if (tab === 'ready') return canCook(id, bag);
  if (tab === 'surprise') return isSurprise(id);
  const ids = EFFECTS.find(([name]) => name === tab)?.[1] ?? [];
  return mainOf(id).some(one => { const effect = effectOf(one); return effect !== null && ids.includes(effect); });
}
/** By name, by plant, or by where its plants grow. What is in a dish that nobody knows stays a riddle, so those are found only by region, as before. */
function matches(id: DishId, text: string): boolean {
  const has = (name: string) => name.toLowerCase().includes(text);
  if (HOME_IDS.some(home => has(HOMES[home].name) && mainOf(id).some(one => HOMES[home].loves.some(crop => crop === one)))) return true;
  return knowsDish(id) && (has(ITEMS[id].name) || allPlants(id).some(one => has(ITEMS[one].name)));
}

/** What the card tells about while nothing is chosen: the dish last pointed at, what Ondalo asks for, a dish that can be cooked now, or how it all works. */
export function cookingCard(bag: Readonly<Items>, about: DishId | 'how' | null, deed: string, cross: string, tick: string): string {
  if (about === 'how') return `<article class="makes"><button type="button" class="back" data-at="back" data-back aria-label="Back to all dishes">${cross}</button><h3>How to grow and cook</h3><div class="tells">${howToCook()}</div></article>`;
  if (about) return dishDetails(about, bag, cross, tick, deed);
  const asks = asksInShort(bag), first = DISH_IDS.find(id => canCook(id, bag)) ?? DISH_IDS.find(knowsDish);
  return asks || cookingCard(bag, first ?? 'how', deed, cross, tick);
}

/** The ways to sort without the tabs at the left (menus-on.ts). */
const DISH_SORTS = ['known', 'ready', 'effect'] as const;
export type DishSort = (typeof DISH_SORTS)[number];
export const isDishSort = (way: string): way is DishSort => (DISH_SORTS as readonly string[]).includes(way);

/** chosen: what a click keeps on the card. tab: one of TABS, or null for all. icons: the pictures of the tabs that the bag has already. */
export function topCooking(bag: Readonly<Items>, chosen: DishId | 'how' | null, tab: string | null, text: string, icons: { all: string; tick: string }, card: string, halves = '', sorts: { by: DishSort; row: string } | null = null): string {
  const seek = text.trim().toLowerCase(), on = sorts ? undefined : TABS.find(t => t.id === tab), ready = DISH_IDS.filter(id => canCook(id, bag)).length;
  const button = (id: string, name: string, icon: string, count = 0) => `<button type="button" class="${id === 'ready' && !count ? 'nothing' : ''}" data-at="cook-${id}" data-cook="${id}" aria-label="${name}${id === 'ready' ? `: ${count}` : ''}" title="${name}" aria-pressed="${id === (on?.id ?? 'all')}">${icon}${count ? `<b>${count}</b>` : ''}</button>`;
  const nav = `<nav aria-label="Show some of the dishes">${button('all', 'All dishes', icons.all)}${TABS.map(t => button(t.id, t.name, t.id === 'ready' ? icons.tick : t.id === 'surprise' ? SURPRISE : buffSign(SIGN_OF[t.id] ?? 'heals'), t.id === 'ready' ? ready : 0)).join('')}</nav>`;
  const pocket = (id: DishId, gray = false) => {
    const knows = knowsDish(id), can = canCook(id, bag), wanted = wantedDish(id);
    return `<button type="button" class="pocket ${gray ? 'other' : ''} ${knows ? can ? 'ready' : 'lacks' : 'unknown'} ${chosen === id ? 'picked' : ''}" data-at="dish-${id}" data-dish="${id}" aria-pressed="${chosen === id}">${knows && !can ? lackingPicture(id, listItems(mixOf(id)).filter(([item, n]) => (bag[item] ?? 0) < n).map(([item]) => item)) : picture(id)}<span>${knows || wanted ? ITEMS[id].name : '?'}</span>${wanted ? '<em>Wanted</em>' : ''}</button>`;
  };
  // What you know comes first. Neither part changes its order while you gather, so every dish stays where it is.
  const put = (ids: readonly DishId[], gray = false) => [...ids.filter(knowsDish), ...ids.filter(id => !knowsDish(id))].map(id => pocket(id, gray)).join('');
  const picks = seek ? (id: DishId) => matches(id, seek) : on ? (id: DishId) => fits(id, on.id, bag) : null, known = DISH_IDS.filter(knowsDish);
  const found = picks ? DISH_IDS.filter(picks) : [], none = seek ? 'No dish, plant or region like that in your book.' : on?.id === 'ready' ? 'You don’t have everything for a dish yet.' : 'Nothing like that yet.';
  const list = picks ? `${found.length ? put(found) : `<p class="nothing">${none}</p>`}<h3>Everything else</h3>${put(DISH_IDS.filter(id => !picks(id)), true)}`
    : sorts?.by === 'ready' ? `<h3>You can cook <b>${ready}</b></h3>${put(DISH_IDS.filter(id => canCook(id, bag))) || '<p class="nothing">You don’t have everything for a dish yet.</p>'}<h3>Something is missing</h3>${put(DISH_IDS.filter(id => !canCook(id, bag)))}`
    : sorts?.by === 'effect' ? TABS.filter(t => t.id !== 'ready').map(t => `<h3>${t.name}</h3>${put(DISH_IDS.filter(id => fits(id, t.id, bag)))}`).join('')
    : `${known.length ? `<h3>Dishes you know <b>${known.length}/${DISH_IDS.length}</b></h3>${put(known)}` : ''}<h3>Still to find</h3>${put(DISH_IDS.filter(id => !knowsDish(id)))}`;
  return `${sorts ? '' : nav}<section class="recipes dishes whole-names gear-top ${chosen ? 'opened' : ''}"><header>${on && !seek ? `<h2 class="showing">${on.id === 'ready' ? 'You can cook' : on.name} <button type="button" data-cook="all">Show all</button></h2>` : ''}${halves}${searchField('dish-filter', text, 'Search dishes, plants or regions')}${sorts?.row ?? ''}${halves ? '' : cookSign()}<button type="button" class="how-button" data-at="dish-how" data-dish="how" aria-pressed="${chosen === 'how'}">${BOOK}How to cook</button>${changeButton()}</header><div class="pockets">${list}</div>${card}</section>`;
}
const SIGN_OF: Readonly<Record<string, Parameters<typeof buffSign>[0]>> = { Fighting: 'crits', 'Staying alive': 'heals', 'Dash and energy': 'dash', 'Finding and exploring': 'shows' };
const SURPRISE = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22h32v20H8ZM5 13h38v9H5ZM24 13v29"/><path d="M24 13c-9 0-12-3-10-7s8-1 10 7c2-8 8-11 10-7s-1 7-10 7Z"/></svg>';
export const isAboutDish = (id: unknown): id is DishId | 'how' => id === 'how' || isDishId(id);
