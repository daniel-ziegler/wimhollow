// The Cooking page of the bag: every dish that you know, with what goes in and how much of it you have, and the shapes of those that you still have to find.
// It comes with the recipe book, see giveBook in rules/features/cooking.ts. ui/features/cooking.ts hears from the server, and ui/features/bag.ts shows the page.
import { LADLE, oddsOf, PER_SPICE, SALT } from '../../rules/cooks';
import { chance, CRAFTS, FROM, isBigJump, KNACK, levelAt, newAt, titleOf } from '../../rules/professions';
import { hasKnack, learned } from '../skills';
import { WATER } from '../../rules/crops';
import { allPlants, DISH_IDS, DISHES, EMPTY_BOOK, FILLINGS, INGREDIENTS, isFromEnemies, isIngredient, isPlatter, isRareDish, PLACES, plantsOf, type Book, type DishId, type Ingredient } from '../../rules/dishes';
import { BETTER, BUFF_OF, EATS, FOODS, MOST_FOODS, type BuffId } from '../../rules/food';
import { hands } from '../hands';
import { holds, ITEMS, listItems, RECIPES, type ItemId, type Items } from '../../rules/items';
import { HOME_IDS, HOMES } from '../../rules/planters';
import { OLD_CROPS } from '../../rules/crops';
import { FIXED, seasonOf, spiceLines, type SpiceId } from '../../rules/spices';
import { LASTS, MADE, spicesAt, STATION } from '../../rules/station';
import './dish-sorts.css';
import { foodLines, placesOf } from './item-effects';
import { asksInShort, clueRow, wantedDish } from './asks';
import { picture } from './pictures';

/** A drawing of the open recipe book. */
export const BOOK = '<svg viewBox="0 0 48 48" aria-hidden="true" stroke="#1d1830" stroke-width="3.5" stroke-linejoin="round"><path d="M24 12C18 7 10 7 4 9v29c6-2 14-2 20 3 6-5 14-5 20-3V9c-6-2-14-2-20 3Z" fill="#fbf3dc"/><path d="M24 12v29" fill="none"/><path d="M10 17c3-.6 6-.2 8 1M10 24c3-.6 6-.2 8 1M30 18c2-1.200 5-1.600 8-1M30 25c2-1.200 5-1.600 8-1" fill="none" stroke="#b98a58" stroke-width="3" stroke-linecap="round"/></svg>';
/** Where people pick a knack. */
export const PICK_IT = 'Pick what you want in the menu Professions.';
/** has: whether you have the book. ladle: whether the golden ladle hangs in every pot. rose: the level that you just reached, until a card said so. heard: called when any of this changes. */
export const cookbook = { book: EMPTY_BOOK as Book, has: false, ladle: false, rose: 0, heard: (): void => {}, /** Opens the bag at this page, at a dish or at how it all works. */ show: (_dish?: DishId): void => {} };
export const knowsDish = (id: DishId) => cookbook.book.made.includes(id) || cookbook.book.pages.includes(id);

export const mixOf = (id: DishId): Items => { const all: Items = {}; for (const one of DISHES[id].mix) all[one] = (all[one] ?? 0) + 1; return all; };
/** Where to find out about a dish that nobody knows yet. */
export function whereToFind(id: DishId): string {
  const { page } = DISHES[id], caught = allPlants(id).find(isFromEnemies);
  const beaten = page && page !== 'forest' && page !== 'hollow' && page !== 'mountain' ? ` Its page may turn up after you beat ${PLACES[page]}.` : '';
  if (caught) return `${ITEMS[caught].name} goes in, which an enemy drops, and ${DISHES[id].mix.includes('starlit_fruit') ? 'something rare' : 'two of the same plant'}.${beaten}`;
  return isPlatter(id) ? 'Three of the same thing.' : page ? `Its page may turn up ${page === 'forest' || page === 'hollow' || page === 'mountain' ? `while you explore ${PLACES[page]}` : `after you beat ${PLACES[page]}`}. Or guess the mix yourself.` : 'No page tells of this one. Try things out!';
}

/** What a dish does that nobody has made yet. Its surprise stays a secret until then. */
export const secretText = (id: DishId): string => { const { special = {} } = DISHES[id]; return `${foodLines(id, undefined, buff => Object.hasOwn(special, buff))}${Object.keys(special).length ? '<p><b>And a surprise!</b> Make it to find out.</p>' : ''}`; };
/** That there is a pie with this dish in it, which nobody has made yet, or nothing. */
export const pieHint = (id: DishId): string => { const pie = FILLINGS.get(id); return pie && !knowsDish(pie) ? 'This would also make a good filling for a pie.' : ''; };

// ---- finding a dish, in the book and in the bag ----
export const EFFECTS: readonly (readonly [string, readonly (BuffId | 'heals')[]])[] = [
  ['Fighting', ['strikes', 'crits', 'rages', 'quick']], ['Staying alive', ['hearts', 'armor', 'saves', 'steady', 'rests', 'mends', 'heals']], ['Dash and energy', ['dash', 'flow']], ['Finding and exploring', ['shows', 'leads', 'luck', 'glows', 'hides']],
];
const SORTS = { all: 'All', effect: 'Effect', region: 'Region', plant: 'Plant' } as const;
/** How the dishes are sorted now, everywhere, and for `plant` which one. */
const sorted: { by: keyof typeof SORTS; plant: Ingredient } = { by: 'effect', plant: 'dewberry' };
/** What a dish is mostly about: the plant that is in it twice or more, or all of them. */
export const mainOf = (id: DishId): readonly Ingredient[] => { const mix = plantsOf(id), twice = mix.filter((one, i) => mix.indexOf(one) !== i); return twice.length ? twice : mix; };
export const isSurprise = (id: DishId): boolean => Boolean(DISHES[id].special);
export const effectOf = (plant: Ingredient): BuffId | 'heals' | null => (plant === 'starberry' ? 'heals' : (BUFF_OF as { readonly [I in Ingredient]?: BuffId })[plant] ?? null);
/** The parts of the list, each with its dishes. A dish that is about several things is in each part that it fits. */
function parts(): readonly (readonly [title: string, dishes: readonly DishId[]])[] {
  const { by, plant } = sorted, about = (fits: (one: Ingredient) => boolean) => DISH_IDS.filter(id => mainOf(id).some(fits));
  if (by === 'effect') return [...EFFECTS.map(([title, ids]) => [title, about(one => { const effect = effectOf(one); return effect !== null && ids.includes(effect); })] as const), ['With a surprise', DISH_IDS.filter(id => DISHES[id].special)] as const];
  if (by === 'region') return HOME_IDS.map(home => [HOMES[home].name, about(one => HOMES[home].loves.some(crop => crop === one && !OLD_CROPS.includes(crop)))]);
  // What is in a dish that nobody knows yet stays a riddle.
  if (by === 'plant') return [['', DISH_IDS.filter(id => knowsDish(id) && allPlants(id).includes(plant))]];
  return [['', DISH_IDS]];
}
export function sortBar(): string {
  const { by, plant } = sorted;
  return `<div class="sort-by" role="group" aria-label="Sort dishes">${Object.entries(SORTS).map(([id, title]) => `<button type="button" data-sort="${id}" data-at="sort-${id}" aria-pressed="${id === by}">${title}</button>`).join('')}</div>${by === 'plant' ? `<div class="sort-plants" role="group" aria-label="Choose a plant">${INGREDIENTS.map(id => `<button type="button" data-plant="${id}" data-at="plant-${id}" aria-pressed="${id === plant}" aria-label="${ITEMS[id].name}">${picture(id, false, true)}</button>`).join('')}</div>` : ''}`;
}
/** ids: in which order. button: how one of them is drawn. */
export function sortedDishes(ids: readonly DishId[], button: (id: DishId) => string): string {
  const { by, plant } = sorted, more = DISH_IDS.filter(id => !knowsDish(id) && allPlants(id).includes(plant)).length;
  return parts().filter(([, of]) => of.length).map(([title, of]) => `${title ? `<h4 class="sort-title">${title}</h4>` : ''}${ids.filter(id => of.includes(id)).map(button).join('')}`).join('')
    + (by === 'plant' ? `<p class="sort-more">${more ? `${more} ${more === 1 ? 'dish' : 'dishes'} with ${ITEMS[plant].name} still to find.` : `You know every dish with ${ITEMS[plant].name}.`}</p>` : '');
}
/** Whether this click chose how to sort. Then whoever shows the dishes draws them again. */
export function sortClick(target: Element): boolean {
  const { sort, plant } = target.closest<HTMLElement>('[data-sort], [data-plant]')?.dataset ?? {};
  if (sort && Object.hasOwn(SORTS, sort)) { sorted.by = sort as keyof typeof SORTS; return true; }
  if (isIngredient(plant)) { sorted.plant = plant; return true; }
  return false;
}

/** The golden ladle that a full recipe book brings. */
export const LADLE_PICTURE = '<svg viewBox="0 0 48 48" aria-hidden="true" stroke="#1d1830" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M29 27 39 9c1.500-2.700.5-5-1.500-5.500S34 5 34 7" fill="none" stroke-width="8"/><path d="M29 27 39 9c1.500-2.700.5-5-1.500-5.500S34 5 34 7" fill="none" stroke="#f2b63c" stroke-width="3.500"/><path d="M6 27h28c0 10-6 17-14 17S6 37 6 27Z" fill="#f2b63c"/><path d="M11 32c1 4 4 7 8 8" fill="none" stroke="#fff3c4"/><ellipse cx="20" cy="27" rx="14" ry="4.500" fill="#c9862a"/></svg>';
/** Under the title of the book: how full it is, and what for. */
export const foundText = (): string => { const { book: { made }, ladle } = cookbook, all = DISH_IDS.length; return `${made.length} of ${all} dishes made<span class="ladle ${ladle ? 'won' : ''}">${LADLE_PICTURE}${ladle ? `Golden ladle: ${percent(LADLE)} more in 100 dishes come out tasty` : 'Make them all to win a golden ladle'}</span>`; };

const percent = (part: number) => Math.round(part * 100);
/** How often a dish of yours comes out better than plain at a station of this step. */
function oddsParts(step: number, spices: readonly SpiceId[], dish: DishId | null, salt: number): string[] {
  const { tasty, delicious } = oddsOf(step, learned.cooking, cookbook.ladle, { spices: spices.length, salt });
  const fine = hasKnack('exquisite') ? KNACK.cook.exquisite : 0;
  return [dish && isRareDish(dish) ? 'always tasty' : `${chance(tasty)} tasty`, `${chance(delicious * (1 - fine))} delicious`, ...(fine ? [`${chance(delicious * fine)} exquisite`] : [])];
}
export const oddsText = (step: number, spices: readonly SpiceId[] = [], dish: DishId | null = null, salt = 0): string => oddsParts(step, spices, dish, salt).join(', ');
/** What this dish could become, right under the button that makes it: your chances, and what each spice on it does. */
export function outcomeText(step: number, spices: readonly SpiceId[], dish: DishId | null, salt: number, strong: number, room: boolean): string {
  const season = spices.length ? seasonOf(spices, 0, strong) : undefined;
  return `<ul class="adds">${season ? spiceLines(season).map(({ id, name, does }) => `<li>${picture(id, false, true)}<span><b>${name}</b> ${does}</span></li>`).join('') : room ? '<li class="none">Spices are extra, not needed.</li>' : ''}</ul><p class="chances"><small>Your chance</small>${oddsParts(step, spices, dish, salt).map(part => { const [much, what] = part.split(' '); return `<span class="${what}"><b>${much}</b> ${what}</span>`; }).join('')}</p>`;
}
/** Your cooking level with a bar that fills up toward the next one. hints: with a word about how it goes on. */
export function cookSign(hints = true): string {
  const { cooking } = learned, level = levelAt('cooking', cooking), from = FROM.cooking[level - 1]!, next = FROM.cooking[level], full = next ? (cooking - from) / (next - from) : 1;
  const says = !hints ? '' : next ? 'Every new dish teaches you a lot' : 'The highest level';
  return `<div class="skill"><b aria-label="Cooking level ${level}">${level}</b><span>${titleOf('cooking', level)}</span><i role="img" aria-label="${next ? `${cooking} of ${next} points to the next level` : 'The highest level'}"><u style="width:${percent(full)}%"></u></i>${says && `<small>${says}</small>`}</div>`;
}
/** How long the card of a finished dish stays, in milliseconds, and longer when it tells something new. It has no buttons and lets every click through: the dish is in the bag already. */
export const CARD_MS = { plain: 1600, new: 2800 } as const;
/** The last click or key of the cooking itself often comes just as the card does, and must not close it unseen. */
const CARD_LEAST_MS = 350;
/** The next click or key closes the card of a finished dish, and still does what it was for. Call it before the window listens to keys itself. */
export function closeOnNext(card: HTMLElement) {
  let since = 0;
  new MutationObserver(() => { if (!card.hidden) since = performance.now(); }).observe(card, { attributeFilter: ['hidden'] });
  const close = (e: Event) => { if (!card.hidden && !(e as KeyboardEvent).repeat && performance.now() - since > CARD_LEAST_MS) card.hidden = true; };
  addEventListener('pointerdown', close, true); addEventListener('keydown', close, true);
}
/** Where the finished dish is. The server has put it there by the time this is asked, and lays it on the ground if the bag is full. */
export const whereDish = (bag: Readonly<Items>, item: ItemId) => `<p class="soft kept">${bag[item] ? `In your bag: ${bag[item]}` : 'Your bag is full, so it lies beside you.'}</p>`;
/** Says once that you reached a new level, or nothing. */
export function roseText(): string {
  const { rose } = cookbook;
  cookbook.rose = 0;
  return rose ? `${isBigJump(rose) ? `You’re ${/^[AE]/.test(titleOf('cooking', rose)) ? 'an' : 'a'} ${titleOf('cooking', rose)} now!` : `${CRAFTS.cooking.name} level ${rose}!`} ${newAt('cooking', rose).map(({ name, value }) => `${name}: ${value}`).join(', ')}.${isBigJump(rose) ? ` ${PICK_IT}` : ''}` : '';
}

/** For the first time that you make a dish yourself. */
export const xpText = (xp: number) => `<p class="xp">+${xp} XP for a new dish</p>`;

const minutes = (ms: number) => `${Math.round(ms / 30_000) / 2}`.replace('.5', '½');
/** How farming and cooking work, from the first berry to a better kitchen. It is the first page of the recipe book, here and at the station. The numbers come from the rules, so they stay true when those change. */
export function howToCook(): string {
  const fire = RECIPES.cooking_fire.needs, part = (item: ItemId, title: string, ...lines: string[]) => `<section>${picture(item, false, true)}<div><h4>${title}</h4>${lines.map(line => `<p>${line}</p>`).join('')}</div></section>`;
  const lasts = Object.values(LASTS), steps = STATION.map(({ name, brings, dishes }, i) => `<li><b>${name}</b>${i ? ` <small>after ${dishes} different dishes</small>` : ''}<br>${brings.join('. ')}.</li>`).join('');
  return `<div class="how-to">
    ${part('dewberry', '1. Pick', 'Berries, squash and mushrooms grow wild beside the paths. Each gives you a seed too, but a wild plant is gone once you pick it.')}
    ${part('planter', '2. Plant', 'Craft a planter at a workbench, put it down and plant the seed in it.', 'Mushrooms love the dark. They grow at night, or all day under a Shade Cover.')}
    ${part('cooking_fire', '3. Cook', `Craft a Cooking Fire (${listItems(fire).map(([item, n]) => `${n} ${item === 'branch' ? 'branches' : item === 'stone' ? 'stones' : ITEMS[item].name}`).join(' and ')}), put it down and open it. Put in three ingredients and press the button.`, 'Try three of the same plant first. In a mix, the plant that is in it twice has the stronger buff. If a mix doesn’t work, you get everything back.')}
    ${part('dewberry_compote', '4. Eat', 'Star berries heal you, and so do dishes with one in them. Every other plant has a buff of its own.', `Take food in hand and hold ${hands.touch ? '“Eat”' : 'E or the mouse'} for ${EATS.takes / 1000} seconds. You walk slowly meanwhile, and a swing or a dash ends it. A raw plant helps you for ${minutes(FOODS.dewberry.lasts)} minutes, a dish for ${minutes(Math.min(...lasts))} to ${minutes(Math.max(...lasts))}.`, `Up to ${MOST_FOODS} different foods work at once, and each recipe once. A better version takes the place of a weaker one.`)}
    ${part('pail', '5. Water', `Your first dish teaches you to craft a pail. Fill it at a pond and water your plants once a day. After ${WATER.most} days of water they grow ${WATER.quicker * WATER.most === 1 ? 'twice as fast' : `${Math.round(WATER.quicker * WATER.most * 100)}% faster`}.`, 'A dry plant never dies. It only takes longer.')}
    <section class="wide"><h4>Pot, pan, board or oven</h4><p>${hands.touch ? 'Tap' : 'Click'} one at your station to see what is made there. Your mix goes to the right place by itself, and the button says which: Cook, Fry, Chop or Bake.</p><p>In the pan, press it once when the ring closes. A good flip makes a tasty or delicious dish more likely, and a missed one costs nothing.</p><p>At first you only have the pot. Press Upgrade at your station to see what the next step needs:</p><ol>${steps}</ol></section>
    <section class="wide"><h4>If a mix doesn’t work</h4><p>Sometimes you hear that two of your ingredients go well together. Leave those two in and try another plant as the third.</p><p>Recipe pages turn up while you explore and after you beat a boss. You can make a dish before you find its page.</p></section>
    <section class="wide"><h4>Tasty and delicious</h4><p>Every dish that you make can come out better than plain. A <b>tasty</b> one lasts ${percent(BETTER.tasty.longer)}% longer and is ${percent(BETTER.tasty.stronger)}% stronger. A <b>delicious</b> one lasts twice as long and is ${percent(BETTER.delicious.stronger)}% stronger, but that is very rare. A very good cook can learn to make <b>exquisite</b> ones, which are better still.</p><p>It happens more often the better you cook and the further your station has grown. Every dish teaches you, and a new one teaches the most. Dishes with sausage or Starlit Fruit are always at least tasty.</p></section>
    <section class="wide"><h4>Spices</h4><p>From the ${STATION.find((_, i) => spicesAt(i + 1) > 0)!.name} on, you can add spices after your three ingredients. You never need one.</p><p><b>${ITEMS.grumble_honey.name}</b> makes a dish last ${percent(FIXED.longer)}% longer.<br><b>${ITEMS.edelweiss.name}</b> makes it ${percent(FIXED.stronger)}% stronger.<br><b>Any plant</b> that you cook with adds a small trick of its own.</p><p>Each spice makes a delicious dish less likely, by ${percent(1 - PER_SPICE)}% of the chance.</p></section>
    <section class="wide"><h4>${ITEMS.spirit_salt.name}</h4><p>Crafted from ${ITEMS.pale_silk.name.toLowerCase()} and a stone. Put up to ${SALT.most} on a dish, and it’s more likely to come out tasty or delicious. The first ones help the most, and a better cook gets more out of each.</p></section>
    <section class="wide"><h4>Special dishes</h4><p><b>Surprises:</b> some dishes also do something that no plant can. The book tells you once you have made one. Only one of those works at a time.</p><p><b>To share:</b> friends close by get some of what a Dewberry Bowl or a Picnic Skillet does when you eat it.</p><p><b>Pies:</b> some dishes are the filling of a pie. Put the whole dish in the oven with two more plants, and two pies come out.</p><p><b>From enemies:</b> Thistle Imps drop sausages, and Grumblehives drop honey.</p></section>
  </div>`;
}

/** deed: a button under it, only on the page of cooking-top.ts. There what goes in always shows, below what scrolls. */
export function dishDetails(id: DishId, bag: Readonly<Items>, cross: string, tick: string, deed: string | null = null): string {
  const knows = knowsDish(id), wanted = wantedDish(id), rows = listItems(mixOf(id)).map(([item, wanted]) => { const have = bag[item] ?? 0, enough = have >= wanted; return `<li class="${enough ? 'enough' : ''}" data-tip="${item}">${picture(item)}<span>${ITEMS[item].name}${deed === null ? '' : `<small>${placesOf(item)}</small>`}</span><b>${have}/${wanted}</b><i>${enough ? tick : ''}</i></li>`; }).join('');
  // Whether it is a filling too.
  const more = deed === null || !knows ? '' : [pieHint(id)].filter(Boolean).map(text => `<p class="soft">${text}</p>`).join('');
  return `<article class="makes ${knows ? '' : 'unknown'}" data-of="${id}"><button type="button" class="back" data-at="back" data-back aria-label="Back to all dishes">${cross}</button>
    <header>${picture(id)}<div><h3>${knows || wanted ? ITEMS[id].name : '? ? ?'}</h3><p>${knows ? `Made ${MADE[DISHES[id].how]}${bag[id] ? `<br>You have ${bag[id]}` : ''}` : 'Not in your book yet'}</p></div></header>
    ${knows ? `<div class="tells"><div class="tip-text">${cookbook.book.made.includes(id) ? foodLines(id) : secretText(id)}${more}</div>${deed === null ? `<ul>${rows}</ul></div>` : `</div><div class="takes"><h4>What goes in</h4><ul>${rows}</ul></div>`}` : ''}
    ${wanted ? `<div class="ondalo"><p>Ondalo asks for it: “${wanted.says}”</p>${knows ? '' : clueRow(id)}</div>` : ''}
    ${knows && deed ? '' : `<p class="where">${!knows ? whereToFind(id) : holds(bag, mixOf(id)) ? 'You have everything. Make it at a cooking station.' : 'Make it at a cooking station.'}</p>`}${knows && deed ? `<div class="deeds">${deed}</div>` : ''}</article>`;
}
/** shown: a dish, or 'how' for the page about how it all works, which also shows while nothing is chosen and there is room beside the list, unless Ondalo asks for something: then that does. */
export function cookingPage(bag: Readonly<Items>, shown: DishId | 'how' | null, cross: string, tick: string): string {
  const ids = [...DISH_IDS].sort((a, b) => Number(knowsDish(b)) - Number(knowsDish(a)));
  const pocket = (id: DishId) => {
    const knows = knowsDish(id);
    return `<button type="button" class="pocket ${knows ? holds(bag, mixOf(id)) ? 'ready' : '' : 'unknown'} ${shown === id ? 'picked' : ''}" data-at="dish-${id}" data-dish="${id}" aria-pressed="${shown === id}">${picture(id)}<span>${knows || wantedDish(id) ? ITEMS[id].name : '?'}</span>${wantedDish(id) ? '<em>Wanted</em>' : ''}</button>`;
  };
  const how = `<article class="makes ${shown ? '' : 'beside'}">${shown ? `<button type="button" class="back" data-at="back" data-back aria-label="Back to all dishes">${cross}</button>` : ''}<h3>How to grow and cook</h3><div class="tells">${howToCook()}</div></article>`;
  const list = sortedDishes(ids, pocket);
  return `<section class="recipes dishes whole-names ${shown ? 'opened' : ''}"><div class="top"><h2>Cooking</h2>${cookSign()}<div class="sorts">${sortBar()}</div></div><div class="pockets"><button type="button" class="pocket how ${list.startsWith('<h4') ? 'wide' : ''} ${shown === 'how' ? 'picked' : ''}" data-at="dish-how" data-dish="how" aria-pressed="${shown === 'how'}">${BOOK}<span>How to cook</span></button>${list}</div>${shown && shown !== 'how' ? dishDetails(shown, bag, cross, tick) : (!shown && asksInShort(bag)) || how}</section>`;
}
