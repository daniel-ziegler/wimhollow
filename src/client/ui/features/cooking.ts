// Cooking at a fire: a small panel under a close view of the pot, and the recipe book, which fills up as people find mixes that work.
import { shortOf } from '../item-effects';
import { BUFFS, chanceOf, COOK_NAMES, FINE, FINE_IDS, isSpice, isTrack, KIND_NAMES, KITCHEN, LEVELS, plateOf, SPICE_IDS, spicesIn, starsOf, TRACKS, type SpiceId, type Track } from '../../../rules/buffs';
import { TRY } from '../../address';
import { COOK_MS, COOKING, DISH_IDS, DISHES, dishOf, EMPTY_BOOK, FINE_SALAD, INGREDIENTS, isDishId, isIngredient, isPlatter, mixKey, PLACES, POT, type Book, type DishId, type Ingredient, type PageFrom } from '../../../rules/dishes';
import { USE_REACH, USE_SLACK } from '../../../rules/config';
import type { CookingNews } from '../../../rules/features/cooking';
import { TABLE_REACH } from '../../../rules/features/slicing';
import { healsInAll, isFood } from '../../../rules/food';
import { isItemId, ITEMS, listItems, type ItemId } from '../../../rules/items';
import { buffText, home } from './buffs';
import { star } from '../leaves';
import { moments } from '../moments';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import './cooking.css';

const CROSS = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"><path d="m9 9 30 30M39 9 9 39"/></svg>';
const BOOK = '<svg viewBox="0 0 48 48" aria-hidden="true" stroke="#1d1830" stroke-width="3.5" stroke-linejoin="round"><path d="M24 12C18 7 10 7 4 9v29c6-2 14-2 20 3 6-5 14-5 20-3V9c-6-2-14-2-20 3Z" fill="#fbf3dc"/><path d="M24 12v29" fill="none"/><path d="M10 17c3-.6 6-.2 8 1M10 24c3-.6 6-.2 8 1M30 18c2-1.200 5-1.600 8-1M30 25c2-1.200 5-1.600 8-1" fill="none" stroke="#b98a58" stroke-width="3" stroke-linecap="round"/></svg>';
const name = (id: ItemId) => ITEMS[id].name;
/** The plain ingredient that something counts as. */
const plain = (id: ItemId): Ingredient => FINE[id]?.as ?? id as Ingredient;
const STARS = (n: number) => '★'.repeat(n);
/** What a spice does, in a few words. */
const SPICE_TEXT: Record<SpiceId, string> = { beeswax: 'heals double', bell_petal: 'lasts 60% longer', edelweiss: '30% stronger', moon_moss: 'also for friends' };
/** Pages made to try cooking also say what each dish could do later. */
const IDEAS = TRY.includes('show=cooking');
/** What a dish does, and while cooking is tried also what it might do one day. */
const dishText = (id: DishId) => KITCHEN.on && BUFFS[id] ? `<b class="kind ${BUFFS[id].kind}">${KIND_NAMES[BUFFS[id].kind]}</b> ${buffText(id, plateOf([], [], home.level, true))}` : `${shortOf(id)}${IDEAS && DISHES[id].idea ? `. Planned: ${DISHES[id].idea}` : ''}`;
/** On a phone a tip would cover the pot's three places right after a tap. */
const TOUCH = matchMedia('(pointer: coarse)').matches;
/** Where the view goes: how far down the screen the pot stands above the middle, so that the panel fits below. */
const DOWN = Math.SQRT1_2, TOAST_MS = 6000;

export const cooking: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const hud = document.getElementById('hud')!, panel = document.createElement('div'), open = document.createElement('div'), won = document.createElement('div');
  panel.id = 'cook'; panel.hidden = true; panel.tabIndex = -1; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Cooking pot');
  panel.innerHTML = `<p class="hint" role="status"></p><div class="row"><div class="slots"></div><button type="button" class="go"></button></div><div class="shelf"></div><div class="shelf fine" hidden></div><div class="season" hidden></div><p class="fate" hidden></p>
    <button type="button" class="book">${BOOK}<span>Recipe book</span><b></b></button>${KITCHEN.on ? '<button type="button" class="kitchen"><span></span></button>' : ''}<button type="button" class="shut" aria-label="Leave the fire">${CROSS}</button>`;
  open.id = 'cookbook'; open.hidden = true; open.tabIndex = -1; open.setAttribute('role', 'dialog'); open.setAttribute('aria-label', 'Recipe book');
  open.innerHTML = `<div class="cover"><div class="left"><h2>Recipe book</h2><p class="found"></p><div class="dishes"></div></div><div class="right"></div><button type="button" class="shut" aria-label="Close the book">${CROSS}</button></div>`;
  const kitchen = document.createElement('div');
  kitchen.id = 'kitchen'; kitchen.hidden = true; kitchen.tabIndex = -1; kitchen.setAttribute('role', 'dialog'); kitchen.setAttribute('aria-label', 'Your kitchen');
  won.id = 'cooked'; won.hidden = true; won.setAttribute('role', 'dialog');
  hud.append(panel, open, kitchen, won);
  const get = <T extends HTMLElement = HTMLElement>(what: string, from: HTMLElement = panel) => from.querySelector<T>(what)!;
  const slots = get('.slots'), shelf = get('.shelf'), go = get<HTMLButtonElement>('.go'), hint = get('.hint'), dishes = get('.dishes', open), right = get('.right', open);

  let at: number | null = null, mix: ItemId[] = [], spices: SpiceId[] = [], book: Book = EMPTY_BOOK, shown: DishId = DISH_IDS[0]!;
  /** Until when it cooks here, and until when the last words stay. */
  let busy = 0, words = '', said = 0;
  const known = (id: DishId) => book.made.includes(id) || book.pages.includes(id);
  const left = (id: ItemId) => (game.bag[id] ?? 0) - mix.filter(m => m === id).length;
  /** What the pot counts them as. */
  const base = () => mix.map(plain), dishNow = () => (mix.length === POT ? dishOf(base()) : null);
  const drawn = new Map<HTMLElement, string>(), put = (where: HTMLElement, html: string) => { if (drawn.get(where) !== html) { drawn.set(where, html); where.innerHTML = html; } };
  const need = (id: DishId) => { const count = new Map<Ingredient, number>(); for (const one of DISHES[id].mix) count.set(one, (count.get(one) ?? 0) + 1); return count; };
  /** The nearest chopping table that you can step over to from here. */
  const tableNear = () => { const { x, z } = game.position; let best: number | null = null, least = TABLE_REACH; for (const t of game.land.things.values()) { const far = Math.hypot(t.x - x, t.z - z); if (t.kind === 'chopping_table' && far <= least) { least = far; best = t.id; } } return best; };
  const enough = (id: DishId) => [...need(id)].every(([one, n]) => (game.bag[one] ?? 0) >= n);

  function draw() {
    get('.book b').textContent = `${book.made.length}/${DISH_IDS.length}`;
    if (!open.hidden) drawBook();
    if (!kitchen.hidden) drawKitchen();
    if (at === null) return;
    const now = performance.now(), cooks = now < busy, dish = dishNow(), chopped = dish !== null && DISHES[dish].chopped === true, dud = mix.length === POT && book.tried.includes(mixKey(base()));
    panel.classList.toggle('cooks', cooks);
    put(slots, Array.from({ length: POT }, (_, i) => { const one = mix[i]; return `<button type="button" class="slot ${one ? 'full' : ''}" data-slot="${i}" ${one ? `aria-label="Take out ${name(one)}"` : 'disabled aria-label="Empty"'}>${one ? `${picture(one, false, true)}${FINE[one] ? `<em>${STARS(FINE[one].stars)}</em>` : ''}` : ''}</button>`; }).join('<i>+</i>'));
    put(shelf, INGREDIENTS.map(id => { const n = left(id); return `<button type="button" class="slot ${n > 0 ? '' : 'out'}" data-add="${id}" ${TOUCH ? '' : `data-tip="${id}"`} aria-label="Add ${name(id)}" ${n > 0 && mix.length < POT && !cooks ? '' : 'aria-disabled="true"'}>${picture(id, false, true)}<span class="count">${Math.max(0, n)}</span></button>`; }).join(''));
    if (KITCHEN.on) drawSeason(dish, cooks, chopped);
    const what = chopped ? 'Chop' : 'Cook';
    put(go, dish && known(dish) ? `${picture(dish, false, true)}<span>${what}</span>` : `<span>${what}</span>`);
    go.disabled = cooks || mix.length < POT || dud || (chopped && tableNear() === null);
    hint.textContent = cooks ? 'Bubble, bubble…' : said ? words : dud ? 'You tried this one already. Swap something.' : chopped ? tableNear() === null ? 'These want to be chopped, not cooked. You need a chopping table.' : known(dish!) ? `Chop these to make ${ITEMS[dish!].name}.` : 'These want to be chopped, not cooked!' : dish && known(dish) ? `This makes ${ITEMS[dish].name}.` : mix.length === POT ? 'A new mix! What could it be?' : mix.length ? `Add ${POT - mix.length} more.` : 'Pick three things for the pot.';
  }
  /** Below the plain ingredients: the finer ones that you have, the spices, and what will come out. */
  function drawSeason(dish: DishId | null, cooks: boolean, chopped: boolean) {
    const fine = get('.fine'), season = get('.season'), fate = get('.fate'), room = spicesIn(home.kitchen), mine = FINE_IDS.filter(id => (game.bag[id] ?? 0) > 0);
    get('.kitchen span').textContent = `Cooking level ${home.level}`;
    fine.hidden = !mine.length;
    put(fine, mine.map(id => { const n = left(id); return `<button type="button" class="slot ${n > 0 ? '' : 'out'}" data-add="${id}" ${TOUCH ? '' : `data-tip="${id}"`} aria-label="Add ${name(id)}, counts as ${name(plain(id))}" ${n > 0 && mix.length < POT && !cooks ? '' : 'aria-disabled="true"'}>${picture(id, false, true)}<em>${STARS(FINE[id]!.stars)}</em><span class="count">${Math.max(0, n)}</span></button>`; }).join(''));
    if (chopped || spices.length > room) spices = spices.slice(0, chopped ? 0 : room);
    season.hidden = false;
    put(season, room ? `<span class="label">${room > 1 ? `Spices ${spices.length}/${room}` : 'Spice'}</span>${SPICE_IDS.map(id => { const n = game.bag[id] ?? 0, on = spices.includes(id), chance = chanceOf([id], home.level, home.kitchen); return `<button type="button" class="spice ${on ? 'on' : ''}" data-spice="${id}" aria-pressed="${on}" ${n > 0 && !cooks && !chopped ? '' : 'disabled'}>${picture(id, false, true)}<span>${SPICE_TEXT[id]}</span><small class="${chance < 1 ? 'risky' : ''}">${n ? chance < 1 ? `${Math.round(chance * 100)}% works` : `${n} left` : 'none left'}</small></button>`; }).join('')}` : `<span class="label">Build a ${TRACKS.station[1].name} to cook with spices.</span>`);
    const knows = dish !== null && known(dish) && !chopped, chance = chanceOf(spices, home.level, home.kitchen);
    fate.hidden = !knows && (chance === 1 || dish === null && mix.length < POT);
    if (!knows) put(fate, chance < 1 ? `<span class="risk">${Math.round((1 - chance) * 100)}% risk: too much spice, and it lasts half as long</span>` : ''); else put(fate, `${BUFFS[dish] ? `<b class="kind ${BUFFS[dish].kind}">${KIND_NAMES[BUFFS[dish].kind]}</b> ${buffText(dish, plateOf(mix, spices, home.level, true))}` : shortOf(dish)}${chance < 1 ? ` <span class="risk">${Math.round((1 - chance) * 100)}% risk: too much spice, and it lasts half as long</span>` : ''}`);
  }
  function drawKitchen() {
    const { level, skill } = home, from = LEVELS[level - 1]!, to = LEVELS[level], part = to === undefined ? 1 : (skill - from) / (to - from);
    const track = (id: Track, title: string) => {
      const rung = home.kitchen[id], steps = TRACKS[id], next = steps[rung + 1];
      return `<section><h3>${title}</h3><ol>${steps.map((s, i) => `<li class="${i < rung ? 'had' : i === rung ? 'now' : ''}"><b>${s.name}</b><span>${s.does}</span></li>`).join('')}</ol>${next ? `<div class="takes">${listItems(next.needs).map(([item, n]) => `<span class="${(game.bag[item] ?? 0) >= n ? '' : 'lacks'}">${picture(item, false, true)}${Math.min(n, game.bag[item] ?? 0)}/${n}</span>`).join('')}</div><button type="button" class="use" data-improve="${id}" ${listItems(next.needs).every(([item, n]) => (game.bag[item] ?? 0) >= n) ? '' : 'disabled'}>Build the ${next.name}</button>` : '<p class="soft">Nothing better than this.</p>'}</section>`;
    };
    put(kitchen, `<div class="card"><button type="button" class="shut" aria-label="Close">${CROSS}</button><h2>Cooking level ${level}: ${COOK_NAMES[level - 1]}</h2><div class="bar"><i style="width:${Math.round(part * 100)}%"></i><span>${to === undefined ? 'The highest level' : `${skill - from} / ${to - from}`}</span></div>
      <p class="soft">Every dish teaches you something, most of all a new one, and more with spices or finer ingredients. Each level makes buffs last 30 s longer.</p>
      <div class="tracks">${track('station', 'Station')}${track('tools', 'Tools')}</div><p class="soft">Everyone here shares the kitchen. Your cooking level is your own.</p></div>`);
  }
  function drawBook() {
    put(get('.found', open), `${book.made.length} of ${DISH_IDS.length} dishes made`);
    put(dishes, DISH_IDS.map(id => `<button type="button" class="dish ${book.made.includes(id) ? 'made' : known(id) ? 'page' : 'unknown'} ${id === shown ? 'chosen' : ''}" data-dish="${id}" aria-pressed="${id === shown}" aria-label="${known(id) ? ITEMS[id].name : 'Unknown dish'}">${picture(id, false, true)}${known(id) ? '' : '<b>?</b>'}</button>`).join(''));
    const { page } = DISHES[shown], knows = known(shown), made = book.made.includes(shown);
    const where = isPlatter(shown) ? 'Three of the same thing.' : page ? `Its page may turn up ${page === 'forest' || page === 'hollow' ? `while you explore ${PLACES[page]}` : `after you beat ${PLACES[page]}`}. Or guess the mix yourself.` : 'No page tells of this one. Try things out!';
    const tried = book.tried.length ? `<details><summary>Mixes that didn’t work (${book.tried.length})</summary><div class="tried">${book.tried.map(key => `<span>${key.split(',').filter(isIngredient).map(one => picture(one, false, true)).join('')}</span>`).join('')}</div></details>` : '';
    put(right, `<div class="hero ${knows ? '' : 'unknown'}"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 78)}" fill="${knows ? '#ffdf86' : '#ead9b0'}"/></svg>${picture(shown, false, true)}</div>
      <h3>${knows ? ITEMS[shown].name : '? ? ?'}</h3>
      ${knows ? `<div class="mix">${DISHES[shown].mix.map(one => `<span>${picture(one, false, true)}${name(one)}</span>`).join('')}</div><p>${dishText(shown)}</p>${DISHES[shown].chopped ? `<p class="soft">Made at a chopping table. An even beat makes a finer one that heals ${healsInAll(FINE_SALAD)}.</p>` : ''}${made ? '' : '<p class="soft">You found this page, but nobody has made it yet.</p>'}` : `<p>${where}</p>`}
      ${knows && at !== null ? `<button type="button" class="use" ${enough(shown) && (!DISHES[shown].chopped || tableNear() !== null) ? '' : 'disabled'}>${!enough(shown) ? 'You need more ingredients' : !DISHES[shown].chopped ? 'Put these in the pot' : tableNear() === null ? 'You need a chopping table' : 'Chop these'}</button>` : ''}${tried}`);
  }
  function view() {
    const fire = at === null ? undefined : game.land.things.get(at);
    if (!fire) { app.look(null); return; }
    const down = innerHeight > innerWidth ? 0.75 : 0.95;
    app.look({ x: fire.x + DOWN * down - 0.35, z: fire.z + DOWN * down - 0.35, wide: 3.6, deep: 5.2 });
  }
  function inert() { const top = !won.hidden ? won : !open.hidden ? open : !kitchen.hidden ? kitchen : at !== null ? panel : null; for (const other of hud.children) if (other instanceof HTMLElement) other.inert = top !== null && other !== top && !(top === won && other === panel); top?.focus({ preventScroll: true }); }
  function show(id: number | null) {
    if (at === id) return;
    at = id; mix = []; spices = []; busy = 0; said = 0; kitchen.hidden = true;
    panel.hidden = id === null; won.hidden = true; open.hidden = true;
    document.body.classList.toggle('at-pot', id !== null);
    view(); draw(); inert();
    if (id === null) (document.activeElement as HTMLElement | null)?.blur();
  }
  function enter(on: boolean) { kitchen.hidden = !on; draw(); inert(); }
  function turn(on: boolean) { open.hidden = !on; if (on) drawBook(); draw(); inert(); }
  const change = (to: ItemId[]) => { if (performance.now() < busy) return; mix = to; said = 0; draw(); };
  const season = (id: SpiceId) => { if (performance.now() < busy) return; spices = spices.includes(id) ? spices.filter(one => one !== id) : [...spices, id].slice(-spicesIn(home.kitchen)); draw(); };
  const plus = (id: ItemId) => { if (mix.length < POT && left(id) > 0) change([...mix, id]); };
  function chop() { const open = tableNear(); if (open !== null) { show(null); app.ask('slicing', { open }); } }
  function cook() {
    if (at === null || go.disabled) return;
    const dish = dishNow();
    if (dish && DISHES[dish].chopped) { chop(); return; }
    busy = performance.now() + COOK_MS + 1500; said = 0;
    app.ask('cooking', { fire: at, mix, ...(spices.length && { spices }) }); draw();
  }
  function done({ dish, first, pair, plate, many = 1, up }: Extract<CookingNews, { done: unknown }>['done']) {
    const last = mix;
    busy = 0; mix = [];
    if (!dish) {
      // What went in is back in the bag. The pair that fits stays on the pot, for another try.
      // Those that they really put in, which may be finer ones.
      const rest = [...last];
      mix = (pair ?? []).map(one => rest.splice(rest.findIndex(item => plain(item) === one), 1)[0] ?? one); said = performance.now() + TOAST_MS;
      words = pair ? `Not quite, and you got everything back. But ${pair[0] === pair[1] ? `two of ${name(pair[0]!)}` : `${name(pair[0]!)} and ${name(pair[1]!)}`} go well together!` : 'Those three don’t go together. You got everything back.';
      draw(); return;
    }
    shown = dish;
    const spoiled = plate?.spoiled, stars = starsOf(last), used = spices; spices = [];
    won.setAttribute('aria-label', ITEMS[dish].name);
    won.innerHTML = `${first ? '<b class="new">New dish!</b>' : spoiled ? '<b class="new bad">Too much spice!</b>' : ''}<div class="hero"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 76)}" fill="#ffdf86"/><polygon points="${star(14, 82, 65)}" fill="#fff8dc"/></svg>${picture(dish, false, true)}</div><h2>${ITEMS[dish].name}${many > 1 ? ` ×${many}` : ''}</h2>
      <p>${plate && BUFFS[dish] ? `<b class="kind ${BUFFS[dish].kind}">${KIND_NAMES[BUFFS[dish].kind]}</b> ${buffText(dish, plate)}` : dishText(dish)}</p><p class="soft">${plate ? [spoiled ? 'The spice did nothing, and it lasts half as long.' : used.map(id => `${name(id)}: ${SPICE_TEXT[id]}.`).join(' '), stars && `${STARS(stars)} finer ingredients: ${Math.round((plateOf(last, [], 1, true).power - 1) * 100)}% stronger.`, up && `You are now cooking level ${up}!`].filter(Boolean).join('<br>') : last.length && isPlatter(dish) ? 'Three of a kind makes it stronger.' : first ? 'It’s in your recipe book now.' : ''}</p><div class="do">${isFood(dish) ? '<button type="button" data-do="eat">Eat now</button>' : ''}<button type="button" data-do="keep">Put in bag</button></div>`;
    won.dataset.dish = dish; won.tabIndex = -1; won.hidden = false;
    draw(); inert();
  }
  function shut() { won.hidden = true; draw(); inert(); }

  for (const one of panel.querySelectorAll<HTMLElement>('.shelf')) one.addEventListener('click', e => { const id = (e.target as Element).closest<HTMLElement>('[data-add]')?.dataset.add; if (isIngredient(id) || isItemId(id) && FINE[id]) plus(id); });
  get('.season').addEventListener('click', e => { const id = (e.target as Element).closest<HTMLElement>('[data-spice]')?.dataset.spice; if (isSpice(id)) season(id); });
  panel.querySelector('.kitchen')?.addEventListener('click', () => enter(true));
  kitchen.addEventListener('click', e => { const on = e.target as Element, track = on.closest<HTMLElement>('[data-improve]')?.dataset.improve; if (on === kitchen || on.closest('.shut')) enter(false); else if (isTrack(track)) app.ask('cooking', { fire: at, improve: track }); });
  slots.addEventListener('click', e => { const i = (e.target as Element).closest<HTMLElement>('[data-slot]')?.dataset.slot; if (i) change(mix.filter((_, k) => k !== Number(i))); });
  go.addEventListener('click', cook);
  get('.shut').addEventListener('click', () => show(null));
  get('.book').addEventListener('click', () => turn(true));
  open.addEventListener('click', e => {
    const on = e.target as Element, dish = on.closest<HTMLElement>('[data-dish]')?.dataset.dish;
    if (on === open || on.closest('.shut')) turn(false);
    else if (isDishId(dish)) { shown = dish; drawBook(); }
    else if (on.closest('.use')) { if (DISHES[shown].chopped) chop(); else { change([...DISHES[shown].mix]); turn(false); } }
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
    if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) { if (!won.hidden) shut(); else if (!open.hidden) turn(false); else if (!kitchen.hidden) enter(false); else if (performance.now() >= busy) show(null); }
    else if (!kitchen.hidden) return;
    else if (won.hidden && open.hidden && digit) plus(INGREDIENTS[Number(digit[1]) - 1]!);
    else if (won.hidden && open.hidden && e.code === 'Backspace') change(mix.slice(0, -1));
    else if (won.hidden && open.hidden && e.code === 'Enter' && !button && !e.repeat) cook();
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

  return {
    welcome() { show(null); },
    changed: draw,
    news(news) {
      const now = news as CookingNews;
      if ('open' in now) show(now.open);
      else if ('book' in now) { book = now.book; draw(); }
      else if ('kitchen' in now) { home.kitchen = now.kitchen; draw(); }
      else if ('skill' in now) { home.skill = now.skill; draw(); }
      else if ('done' in now) { if (now.done.fire === at) done(now.done); else if (now.done.dish) app.say(`${ITEMS[now.done.dish].name} added to your bag`); }
      else {
        // Everyone hears of it, whoever found it.
        shown = now.page;
        moments.tell({ title: `Recipe page found: ${ITEMS[now.page].name}`, rows: [{ picture: picture(now.page, false, true), name: '' }], quiet: true });
      }
    },
    frame(now) {
      if (at === null) return;
      const fire = game.land.things.get(at), { x, z } = game.position;
      if (!fire || Math.hypot(fire.x - x, fire.z - z) > USE_REACH + USE_SLACK) { show(null); return; }
      if (busy && now > busy) { busy = 0; draw(); }
      if (said && now > said) { said = 0; draw(); }
      panel.style.setProperty('--done', busy ? String(Math.min(1, Math.max(0, 1 - (busy - 1500 - COOKING.reveal - now) / (COOK_MS - COOKING.reveal)))) : '0');
    },
    still: () => at !== null,
  };
};
