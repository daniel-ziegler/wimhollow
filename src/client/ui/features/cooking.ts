// Cooking at a fire: a small panel under a close view of the pot, and the recipe book, which fills up as people find mixes that work.
import { shortOf } from '../item-effects';
import { TRY } from '../../address';
import { COOK_MS, COOKING, DISH_IDS, DISHES, dishOf, EMPTY_BOOK, FINE_SALAD, INGREDIENTS, isDishId, isIngredient, isPart, isPlatter, isShining, mixKey, PLACES, plainPart, PLATTERS, POT, SEASONS, type Book, type DishId, type Ingredient, type PageFrom, type Part } from '../../../rules/dishes';
import { can, LONGER, MADE, SEASONS_FROM, SINCE, STATION, stepOf, type How } from '../../../rules/station';
import { farFrom } from '../../../rules/things';
import { listItems } from '../../../rules/items';
import { USE_REACH, USE_SLACK } from '../../../rules/config';
import { whyNotGrow, type CookingNews, type NotYet } from '../../../rules/features/cooking';
import { TABLE_REACH } from '../../../rules/features/slicing';
import { healsInAll, isFood } from '../../../rules/food';
import { ITEMS } from '../../../rules/items';
import { star } from '../leaves';
import { moments } from '../moments';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import './cooking.css';

const CROSS = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"><path d="m9 9 30 30M39 9 9 39"/></svg>';
const BOOK = '<svg viewBox="0 0 48 48" aria-hidden="true" stroke="#1d1830" stroke-width="3.5" stroke-linejoin="round"><path d="M24 12C18 7 10 7 4 9v29c6-2 14-2 20 3 6-5 14-5 20-3V9c-6-2-14-2-20 3Z" fill="#fbf3dc"/><path d="M24 12v29" fill="none"/><path d="M10 17c3-.6 6-.2 8 1M10 24c3-.6 6-.2 8 1M30 18c2-1.200 5-1.600 8-1M30 25c2-1.200 5-1.600 8-1" fill="none" stroke="#b98a58" stroke-width="3" stroke-linecap="round"/></svg>';
const STEPS = import.meta.glob('../station/*.webp', { eager: true, import: 'default' });
/** What the button says, by where the dish is made. */
const DO: Readonly<Record<How, string>> = { pot: 'Cook', pan: 'Fry', board: 'Chop', oven: 'Bake' };
const name = (id: Part) => ITEMS[id].name;
/** Pages made to try cooking also say what each dish could do later. */
const IDEAS = TRY.includes('show=cooking');
/** What a dish does, and while cooking is tried also what it might do one day. */
const dishText = (id: DishId) => `${shortOf(id)}${IDEAS && DISHES[id].idea ? `. Planned: ${DISHES[id].idea}` : ''}`;
/** On a phone a tip would cover the pot's three places right after a tap. */
const TOUCH = matchMedia('(pointer: coarse)').matches;
/** Where the view goes: how far down the screen the pot stands above the middle, so that the panel fits below. */
const DOWN = Math.SQRT1_2, TOAST_MS = 6000;

export const cooking: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const hud = document.getElementById('hud')!, panel = document.createElement('div'), open = document.createElement('div'), won = document.createElement('div'), grow = document.createElement('div');
  panel.id = 'cook'; panel.hidden = true; panel.tabIndex = -1; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Cooking station');
  panel.innerHTML = `<p class="hint" role="status"></p><div class="row"><div class="slots"></div><button type="button" class="go"></button></div><div class="shelf"></div>
    <button type="button" class="book">${BOOK}<span>Recipe book</span><b></b></button><button type="button" class="grow">Upgrade</button><button type="button" class="shut" aria-label="Leave the fire">${CROSS}</button>`;
  open.id = 'cookbook'; open.hidden = true; open.tabIndex = -1; open.setAttribute('role', 'dialog'); open.setAttribute('aria-label', 'Recipe book');
  open.innerHTML = `<div class="cover"><div class="left"><h2>Recipe book</h2><p class="found"></p><div class="dishes"></div></div><div class="right"></div><button type="button" class="shut" aria-label="Close the book">${CROSS}</button></div>`;
  won.id = 'cooked'; won.hidden = true; won.setAttribute('role', 'dialog');
  grow.id = 'grow'; grow.hidden = true; grow.tabIndex = -1; grow.setAttribute('role', 'dialog'); grow.setAttribute('aria-label', 'Upgrade the station');
  hud.append(panel, open, won, grow);
  const get = <T extends HTMLElement = HTMLElement>(what: string, from: HTMLElement = panel) => from.querySelector<T>(what)!;
  const slots = get('.slots'), shelf = get('.shelf'), go = get<HTMLButtonElement>('.go'), hint = get('.hint'), dishes = get('.dishes', open), right = get('.right', open);

  let at: number | null = null, mix: Part[] = [], season: Ingredient | null = null, book: Book = EMPTY_BOOK, shown: DishId = DISH_IDS[0]!;
  /** Until when it cooks here, and until when the last words stay. */
  let busy = 0, words = '', said = 0;
  const known = (id: DishId) => book.made.includes(id) || book.pages.includes(id);
  const left = (id: Part) => (game.bag[id] ?? 0) - mix.filter(m => m === id).length - (season === id ? 1 : 0);
  const fireNow = () => (at === null ? undefined : game.land.things.get(at)), step = () => { const fire = fireNow(); return fire ? stepOf(fire) : 1; };
  /** The name of the step that brings what this dish is made in. */
  const bringer = (id: DishId) => STATION[SINCE[DISHES[id].how] - 1]!.name;
  const locked = (id: DishId) => !can(step(), DISHES[id].how) && !(DISHES[id].how === 'board' && tableNear() !== null);
  /** What goes into the pot as it is shown: once the oven is there, whole dishes that you have are on the shelf too. */
  const shelfNow = (): Part[] => [...INGREDIENTS, ...(can(step(), 'oven') ? PLATTERS.filter(id => (game.bag[id] ?? 0) > 0) : [])];
  const full = () => mix.length === POT && (step() < SEASONS_FROM || season !== null);
  const drawn = new Map<HTMLElement, string>(), put = (where: HTMLElement, html: string) => { if (drawn.get(where) !== html) { drawn.set(where, html); where.innerHTML = html; } };
  const need = (id: DishId) => { const count = new Map<Ingredient, number>(); for (const one of DISHES[id].mix) count.set(one, (count.get(one) ?? 0) + 1); return count; };
  /** The nearest chopping table that you can step over to from here. */
  const tableNear = () => { const { x, z } = game.position; let best: number | null = null, least = TABLE_REACH; for (const t of game.land.things.values()) { const far = Math.hypot(t.x - x, t.z - z); if (t.kind === 'chopping_table' && far <= least) { least = far; best = t.id; } } return best; };
  const enough = (id: DishId) => [...need(id)].every(([one, n]) => (game.bag[one] ?? 0) >= n);

  function draw() {
    get('.book b').textContent = `${book.made.length}/${DISH_IDS.length}`;
    if (!open.hidden) drawBook();
    if (!grow.hidden) drawGrow();
    if (at === null) return;
    const now = performance.now(), cooks = now < busy, dish = mix.length === POT ? dishOf(mix.map(plainPart)) : null, how = dish ? DISHES[dish].how : 'pot', waits = dish !== null && locked(dish), dud = mix.length === POT && book.tried.includes(mixKey(mix.map(plainPart)));
    // Whole dishes only go into the oven.
    const odd = mix.length === POT && !dud && !mix.every(isIngredient) && how !== 'oven', next = STATION[step()], ready = next !== undefined && notYet() === null;
    panel.classList.toggle('cooks', cooks); panel.classList.toggle('spiced', step() >= SEASONS_FROM);
    const slot = (one: Part | undefined | null, what: string, more = '') => `<button type="button" class="slot ${one ? 'full' : ''} ${more}" data-slot="${what}" ${one ? `aria-label="Take out ${name(one)}"` : `disabled aria-label="${more ? 'Seasoning' : 'Empty'}"`}>${one ? picture(one, false, true) : ''}${more ? '<em>Spice</em>' : ''}</button>`;
    put(slots, Array.from({ length: POT }, (_, i) => slot(mix[i], String(i))).join('<i>+</i>') + (step() >= SEASONS_FROM ? `<i>+</i>${slot(season, 'season', 'pinch')}` : ''));
    const shown = shelfNow();
    shelf.classList.toggle('many', shown.length > INGREDIENTS.length);
    put(shelf, shown.map(id => { const n = left(id); return `<button type="button" class="slot ${n > 0 ? '' : 'out'}" data-add="${id}" ${TOUCH ? '' : `data-tip="${id}"`} aria-label="Add ${name(id)}" ${n > 0 && !full() && !cooks ? '' : 'aria-disabled="true"'}>${picture(id, false, true)}<span class="count">${Math.max(0, n)}</span></button>`; }).join(''));
    put(go, dish && known(dish) ? `${picture(dish, false, true)}<span>${DO[how]}</span>` : `<span>${DO[how]}</span>`);
    go.disabled = cooks || mix.length < POT || dud || waits || odd;
    const upgrade = get<HTMLButtonElement>('.grow');
    upgrade.hidden = !next; upgrade.classList.toggle('ready', ready);
    const spice = season ? ` ${SEASONS[season].name}: ${SEASONS[season].does}` : '';
    hint.textContent = cooks ? { pot: 'Bubble, bubble…', pan: 'Sizzle, sizzle…', oven: 'It smells like pie…', board: '' }[how] : said ? words : dud ? 'You tried this one already. Swap something.'
      : odd ? 'A whole dish only goes into something you bake.' : waits ? `${known(dish!) ? `${ITEMS[dish!].name} is` : 'These want to be'} made ${MADE[how]}. Your station needs the ${bringer(dish!)} for that.`
      : how === 'board' ? known(dish!) ? `Chop these to make ${ITEMS[dish!].name}.` : 'These want to be chopped!'
      : spice ? spice.trim() : dish && known(dish) ? `This makes ${ITEMS[dish].name}.${step() >= SEASONS_FROM ? ' Add a spice, if you like.' : ''}` : mix.length === POT ? 'A new mix! What could it be?' : mix.length ? `Add ${POT - mix.length} more.` : 'Pick three things to cook.';
  }

  // ---- growing ----
  const notYet = (): NotYet | null => { const fire = fireNow(); return fire ? whyNotGrow(game.land, fire, game.bag, book.made.length) : 'grown'; };
  function drawGrow() {
    const n = step(), next = STATION[n];
    if (!next) { grow.hidden = true; inert(); return; }
    const why = notYet(), row = (enough: boolean, sign: string, text: string, have: number, want: number) => `<li class="${enough ? 'enough' : ''}">${sign}<span>${text}</span><b>${Math.min(have, want)}/${want}</b></li>`;
    const WHY: Record<NotYet, string> = { grown: '', dishes: `Make ${next.dishes - book.made.length} more different ${next.dishes - book.made.length === 1 ? 'dish' : 'dishes'} first.`, items: 'You still need some materials.', room: 'It gets wider. Pack it up and put it where there is more open ground.', busy: 'Wait until the dish is done.' };
    put(grow, `<div class="card"><img class="next" src="${STEPS[`../station/step-${n + 1}.webp`] as string}" alt="" draggable="false"><div class="words"><h2>${next.name}</h2>
      <ul class="brings">${[...next.brings, `${Math.round(next.boost * 100)} in 100 dishes come out boosted and last ${LONGER} times as long`].map(line => `<li>${line}</li>`).join('')}</ul>
      <ul class="needs">${listItems(next.needs).map(([item, want]) => row((game.bag[item] ?? 0) >= want, picture(item, false, true), ITEMS[item].name, game.bag[item] ?? 0, want)).join('')}${row(book.made.length >= next.dishes, BOOK, 'Different dishes made', book.made.length, next.dishes)}</ul>
      <button type="button" class="up" ${why ? 'disabled' : ''}>Upgrade</button><p class="soft">${why ? WHY[why] : ''}</p></div><button type="button" class="shut" aria-label="Close">${CROSS}</button></div>`);
  }
  function plan(on: boolean) { grow.hidden = !on; if (on) drawGrow(); draw(); inert(); }
  function drawBook() {
    put(get('.found', open), `${book.made.length} of ${DISH_IDS.length} dishes made`);
    put(dishes, DISH_IDS.map(id => `<button type="button" class="dish ${book.made.includes(id) ? 'made' : known(id) ? 'page' : 'unknown'} ${id === shown ? 'chosen' : ''}" data-dish="${id}" aria-pressed="${id === shown}" aria-label="${known(id) ? ITEMS[id].name : 'Unknown dish'}">${picture(id, false, true)}${known(id) ? '' : '<b>?</b>'}</button>`).join(''));
    const { page } = DISHES[shown], knows = known(shown), made = book.made.includes(shown);
    const where = isPlatter(shown) ? 'Three of the same thing.' : page ? `Its page may turn up ${page === 'forest' || page === 'hollow' ? `while you explore ${PLACES[page]}` : `after you beat ${PLACES[page]}`}. Or guess the mix yourself.` : 'No page tells of this one. Try things out!';
    const tried = book.tried.length ? `<details><summary>Mixes that didn’t work (${book.tried.length})</summary><div class="tried">${book.tried.map(key => `<span>${key.split(',').filter(isIngredient).map(one => picture(one, false, true)).join('')}</span>`).join('')}</div></details>` : '';
    put(right, `<div class="hero ${knows ? '' : 'unknown'}"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 78)}" fill="${knows ? '#ffdf86' : '#ead9b0'}"/></svg>${picture(shown, false, true)}</div>
      <h3>${knows ? ITEMS[shown].name : '? ? ?'}</h3>
      ${knows ? `<div class="mix">${DISHES[shown].mix.map(one => `<span>${picture(one, false, true)}${name(one)}</span>`).join('')}</div><p>${dishText(shown)}</p><p class="soft">Made ${MADE[DISHES[shown].how]}.${DISHES[shown].how === 'board' ? ` An even beat makes a finer one that heals ${healsInAll(FINE_SALAD)}.` : ''}</p>${made ? '' : '<p class="soft">You found this page, but nobody has made it yet.</p>'}` : `<p>${where}</p>`}
      ${knows && at !== null ? `<button type="button" class="use" ${enough(shown) && !locked(shown) ? '' : 'disabled'}>${locked(shown) ? `Needs the ${bringer(shown)}` : !enough(shown) ? 'You need more ingredients' : DISHES[shown].how === 'board' ? 'Chop these' : 'Take these'}</button>` : ''}${tried}`);
  }
  function view() {
    const fire = at === null ? undefined : game.land.things.get(at);
    if (!fire) { app.look(null); return; }
    // The more there is beside the pot, the further back the view goes.
    const tall = innerHeight > innerWidth, wide = [3.6, 4.9, 5.1, 5.4][step() - 1]!, down = (tall ? 0.75 : 0.95) + [0, 0.35, 0.25, 0.1][step() - 1]!;
    app.look({ x: fire.x + DOWN * down - 0.35, z: fire.z + DOWN * down - 0.35, wide, deep: [5.2, 6.2, 6.6, 7.6][step() - 1]! });
  }
  function inert() { const top = !won.hidden ? won : !grow.hidden ? grow : !open.hidden ? open : at !== null ? panel : null; for (const other of hud.children) if (other instanceof HTMLElement) other.inert = top !== null && other !== top && !(top === won && other === panel); top?.focus({ preventScroll: true }); }
  function show(id: number | null) {
    if (at === id) return;
    at = id; mix = []; season = null; busy = 0; said = 0;
    panel.hidden = id === null; won.hidden = true; open.hidden = true; grow.hidden = true;
    document.body.classList.toggle('at-pot', id !== null);
    view(); draw(); inert();
    if (id === null) (document.activeElement as HTMLElement | null)?.blur();
  }
  function turn(on: boolean) { open.hidden = !on; if (on) drawBook(); draw(); inert(); }
  const change = (to: Part[], spice = season) => { if (performance.now() < busy) return; mix = to; season = to.length === POT ? spice : null; said = 0; draw(); };
  const plus = (id: Part) => { if (full() || left(id) <= 0) return; if (mix.length < POT) change([...mix, id]); else if (isIngredient(id)) change(mix, id); };
  function chop() { const open = can(step(), 'board') ? at : tableNear(); if (open !== null) { show(null); app.ask('slicing', { open }); } }
  function cook() {
    if (at === null || go.disabled) return;
    const dish = dishOf(mix.map(plainPart));
    if (dish && DISHES[dish].how === 'board') { chop(); return; }
    busy = performance.now() + COOK_MS + 1500; said = 0;
    app.ask('cooking', { fire: at, mix, ...(season && { season }) }); draw();
  }
  function done({ dish, item, many, season: spice, first, pair }: Extract<CookingNews, { done: unknown }>['done']) {
    const last = mix;
    busy = 0; mix = []; season = null;
    if (!dish || !item) {
      // What went in is back in the bag. The pair that fits stays on the pot, for another try.
      mix = pair ?? []; said = performance.now() + TOAST_MS;
      words = pair ? `Not quite, and you got everything back. But ${pair[0] === pair[1] ? `two of ${name(pair[0]!)}` : `${name(pair[0]!)} and ${name(pair[1]!)}`} go well together!` : 'Those three don’t go together. You got everything back.';
      draw(); return;
    }
    shown = dish;
    const boosted = isShining(item), notes = [...(first ? ['It’s in your recipe book now.'] : []), ...(boosted ? [`Lasts ${LONGER} times as long.`] : []), ...(spice ? [`${SEASONS[spice].name}: ${SEASONS[spice].does}`] : []), ...(!first && !boosted && !spice && last.length && isPlatter(dish) ? ['Three of a kind makes it stronger.'] : [])];
    won.classList.toggle('fine', boosted);
    won.setAttribute('aria-label', ITEMS[item].name);
    won.innerHTML = `${first || boosted ? `<b class="new">${boosted ? 'Boosted!' : 'New dish!'}</b>` : ''}<div class="hero"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 76)}" fill="#ffdf86"/><polygon points="${star(14, 82, 65)}" fill="#fff8dc"/></svg>${picture(item, false, true)}</div><h2>${many > 1 ? `${many} × ` : ''}${ITEMS[item].name}</h2>
      <p>${shortOf(item)}${IDEAS && DISHES[dish].idea ? `. Planned: ${DISHES[dish].idea}` : ''}</p>${notes.map(line => `<p class="soft">${line}</p>`).join('')}<div class="do">${isFood(item) ? '<button type="button" data-do="eat">Eat now</button>' : ''}<button type="button" data-do="keep">Put in bag</button></div>`;
    won.dataset.dish = item; won.tabIndex = -1; won.hidden = false;
    draw(); inert();
  }
  function shut() { won.hidden = true; draw(); inert(); }

  shelf.addEventListener('click', e => { const id = (e.target as Element).closest<HTMLElement>('[data-add]')?.dataset.add; if (isPart(id)) plus(id); });
  slots.addEventListener('click', e => { const i = (e.target as Element).closest<HTMLElement>('[data-slot]')?.dataset.slot; if (i === 'season') change(mix, null); else if (i) change(mix.filter((_, k) => k !== Number(i))); });
  go.addEventListener('click', cook);
  get('.shut').addEventListener('click', () => show(null));
  get('.book').addEventListener('click', () => turn(true));
  get('.grow').addEventListener('click', () => plan(true));
  grow.addEventListener('click', e => { const on = e.target as Element; if (on === grow || on.closest('.shut')) plan(false); else if (on.closest('.up') && at !== null) app.ask('cooking', { grow: at }); });
  open.addEventListener('click', e => {
    const on = e.target as Element, dish = on.closest<HTMLElement>('[data-dish]')?.dataset.dish;
    if (on === open || on.closest('.shut')) turn(false);
    else if (isDishId(dish)) { shown = dish; drawBook(); }
    else if (on.closest('.use')) { if (DISHES[shown].how === 'board') chop(); else { change([...DISHES[shown].mix]); turn(false); } }
  });
  won.addEventListener('click', e => {
    const what = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (!what) return;
    if (what === 'eat') { app.ask('food', { eat: won.dataset.dish }); show(null); } else shut();
  });
  // While this is open, no key reaches the world behind it.
  addEventListener('keydown', e => {
    if (at === null || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    const digit = /^Digit([1-6])$/.exec(e.code), button = document.activeElement instanceof HTMLButtonElement;
    if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) { if (!won.hidden) shut(); else if (!grow.hidden) plan(false); else if (!open.hidden) turn(false); else if (performance.now() >= busy) show(null); }
    else if (won.hidden && open.hidden && grow.hidden && digit) plus(INGREDIENTS[Number(digit[1]) - 1]!);
    else if (won.hidden && open.hidden && grow.hidden && e.code === 'Backspace') season ? change(mix, null) : change(mix.slice(0, -1));
    else if (won.hidden && open.hidden && grow.hidden && e.code === 'Enter' && !button && !e.repeat) cook();
    else return;
    e.preventDefault();
  }, true);
  addEventListener('resize', () => { if (at !== null) view(); });

  // Pages made to try cooking hand out recipe pages, because no boss is around.
  if (TRY.includes('show=cooking')) {
    const tools = document.createElement('details');
    tools.id = 'find-pages'; tools.open = innerWidth > 700;
    tools.innerHTML = `<summary>Find a recipe page</summary>${(Object.keys(PLACES) as PageFrom[]).map(id => `<button type="button" data-page="${id}">${{ forest: 'Forest', hollow: 'Hollow', wartlock: 'Wartlock', seamantis: 'Seamantis', bellwether: 'Tollstorm' }[id]}</button>`).join('')}`;
    tools.addEventListener('click', e => { const button = (e.target as Element).closest<HTMLButtonElement>('[data-page]'); if (button) { app.ask('testing', { page: button.dataset.page }); button.disabled = true; button.blur(); } });
    hud.append(tools);
  }

  // A page to try growing it. Whoever plays has all the materials, and can also jump to any step.
  if (TRY.includes('show=station')) {
    const steps = document.createElement('details');
    let now = Number(/step=([1-4])/.exec(TRY)?.[1] ?? 1), lucky = false;
    steps.id = 'station-steps'; steps.open = innerWidth > 700;
    const row = document.createElement('div');
    const paint = () => { row.innerHTML = `${STATION.map(({ name }, i) => `<button type="button" data-step="${i + 1}" aria-pressed="${now === i + 1}">${i + 1}. ${name}</button>`).join('')}<button type="button" data-lucky aria-pressed="${lucky}">Every dish boosted</button><button type="button" data-fill>Fill my bag again</button>`; };
    steps.innerHTML = '<summary>Test tools: jump to a step</summary>'; steps.append(row);
    steps.addEventListener('click', e => { const button = (e.target as Element).closest<HTMLButtonElement>('button'); if (!button) return; if (button.dataset.step) { now = Number(button.dataset.step); app.ask('testing', { step: now }); app.ask('testing', { supplies: true }); } else if (button.dataset.fill !== undefined) app.ask('testing', { supplies: true }); else { lucky = !lucky; app.ask('testing', { lucky }); } paint(); });
    paint(); hud.append(steps);
  }

  return {
    welcome() { show(null); },
    changed: draw,
    news(news) {
      const now = news as CookingNews;
      if ('open' in now) show(now.open);
      else if ('book' in now) { book = now.book; draw(); }
      else if ('done' in now) { if (now.done.fire === at) done(now.done); else if (now.done.item) app.say(`${ITEMS[now.done.item].name} added to your bag`); }
      else if ('grown' in now) {
        const { fire, step } = now.grown;
        if (TRY.includes('show=station')) app.ask('testing', { supplies: true });
        if (fire === at) { plan(false); view(); said = performance.now() + TOAST_MS; words = `It’s a ${STATION[step - 1]!.name} now!`; draw(); }
        else app.say(`Your cooking station is a ${STATION[step - 1]!.name} now!`);
      }
      else {
        // Everyone hears of it, whoever found it.
        shown = now.page;
        moments.tell({ title: `Recipe page found: ${ITEMS[now.page].name}`, rows: [{ picture: picture(now.page, false, true), name: '' }], quiet: true });
      }
    },
    frame(now) {
      if (at === null) return;
      const fire = game.land.things.get(at), { x, z } = game.position;
      if (!fire || farFrom(fire, { x, z }) > USE_REACH + USE_SLACK) { show(null); return; }
      if (busy && now > busy) { busy = 0; draw(); }
      if (said && now > said) { said = 0; draw(); }
      panel.style.setProperty('--done', busy ? String(Math.min(1, Math.max(0, 1 - (busy - 1500 - COOKING.reveal - now) / (COOK_MS - COOKING.reveal)))) : '0');
    },
    still: () => at !== null,
  };
};
