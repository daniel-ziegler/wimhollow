// The workbench screen. It looks like the bag's recipes and uses the same styles, from bag.css.
import { switchOff } from '../over-windows';
import { enoughFor, needsFor, type CraftingNews } from '../../../rules/features/crafting';
import { LEAVE_REACH } from '../../../rules/config';
import { farToUse } from '../../../rules/things';
import { spelled } from '../spelled';
import { givesFor, isKeepsake, isRecipeId, itemInfo, ITEMS, listItems, RECIPES, replacedBy, toolSlotOf, wearOf, type ItemId, type Recipe, type RecipeId } from '../../../rules/items';
import { toCraft } from '../../goals';
import { AIM, inOrder, onShelves } from '../recipe-order';
import { madeRow, matching, recipeOf, searchField, wayBack } from '../recipe-needs';
import { kindLine, onlyOne, tipBody } from '../tip';
import { underlined } from '../words';
import { toolRow } from '../tool-row';
import '../lacking.css';
import { picture } from '../pictures';
import { Pane, windowed } from '../pane';
import { isStep, runsOff } from '../walks';
import { canSew } from '../../sewing';
import { soundFiles } from '../../sound-files';
import { isPatch } from '../kinds';
import { handOver } from './bag';
import { held, patchCrafted } from './craft-card';
import './bag.css';
import './crafting.css';
import type { StartScreen } from './screen';
import { hands } from '../../hands';

const line = (paths: string, width: number) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const CROSS = line('<path d="m9 9 30 30M39 9 9 39"/>', 7), TICK = line('<path d="m8 26 11 11L40 11"/>', 8);
const HAMMER = line('<path d="M10 8h20l8 7v5H10Z" fill="#7d748f"/><path d="M20 21h8v22h-8Z" fill="#dba468"/>', 4);
/** Empty pockets are drawn up to this many rows. */
const MOST_ROWS = 3;
/** The slider marks each amount with a dot, up to this many. */
const MOST_DOTS = 12;
/** From this many recipes on, a button shows only what people can make now. */
const MANY = 9;
const TOAST_MS = 2600, ANSWER_MS = 4000;

export const crafting: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!, bench = document.createElement('div');
  bench.id = 'bench'; bench.hidden = true; bench.tabIndex = -1;
  bench.setAttribute('role', 'dialog'); bench.setAttribute('aria-label', 'Workbench');
  bench.innerHTML = `<div class="tabs"><button type="button" tabindex="-1" aria-selected="true">Workbench</button></div>
    <button type="button" class="shut" aria-label="Leave the workbench">${CROSS}</button>
    <div class="lining"><div class="page">
      <section class="recipes whole-names"><div class="finder"><h2>Recipes</h2>${searchField('bench-filter', '', 'Search your recipes')}<button type="button" class="only" aria-pressed="false"></button></div><p class="unknown">You don’t know any recipes yet.</p><div class="pockets"></div><p class="made" role="status"></p></section>
      <article><div class="way"></div><header></header><div class="about"></div><div class="takes"><h4>What you need</h4><ul></ul></div>
        <div class="amount"><p><span>How many?</span><b></b></p>
          <button type="button" class="less" aria-label="One less">−</button>
          <div class="rail" role="slider" tabindex="0" aria-label="How many to craft"><s></s><s></s><div></div><strong></strong></div>
          <button type="button" class="more" aria-label="One more">+</button></div>
        <button type="button" class="go"></button></article>
    </div></div>`;
  hud.append(bench);
  const pane = new Pane(bench, { name: 'bench', least: { w: 560, h: 380 }, unit: { w: 1400, h: 960 }, home: ({ x, y, w, h }) => { const wide = Math.min(w, 1180), tall = Math.min(h, 780); return { x: x + (w - wide) / 2, y: y + (h - tall) / 2, w: wide, h: tall }; } });
  const get = <T extends HTMLElement = HTMLElement>(what: string) => bench.querySelector<T>(what)!;
  const pockets = get('.pockets'), card = get('article'), rail = get('.rail'), made = get('.made'), section = get('.recipes'), search = get<HTMLInputElement>('.search input');
  const less = get<HTMLButtonElement>('.less'), more = get<HTMLButtonElement>('.more'), go = get<HTMLButtonElement>('.go');

  /** The workbench you are at, while its screen is open. */
  let at: number | null = null, shown: RecipeId | null = null, count = 1, dragging: number | null = null;
  /** Until when to wait for the answer to the last craft, and how many it was. */
  let waiting = 0, asked = 0, toast = 0;
  /** What was just made and goes on the ground, so that it can be placed right away. */
  let ready: ItemId | null = null;

  /** How tall the card's header is in the card's own unit, as in crafting.css. */
  const HEADER = 134;
  const most = () => (shown ? enoughFor(game.bag, shown) : 0);
  const have = (recipe: RecipeId) => game.bag[RECIPES[recipe].makes] ?? 0;
  /** Recipes that nobody has looked at yet when this opened. They stay on top until it closes, and then go to their place. */
  let fresh: readonly RecipeId[] = [];
  /** Only what there was enough for while this was pressed, or null for every recipe. What runs out stays, so that nothing moves under the mouse. */
  let only: Set<RecipeId> | null = null;
  /** The recipes that someone came from, by clicking what each needs. */
  let trail: RecipeId[] = [];
  const drawn = new Map<HTMLElement, string>();
  /** Replaces what is inside, if it changed. */
  const put = (where: HTMLElement, html: string) => { if (drawn.get(where) !== html) { drawn.set(where, html); where.innerHTML = html; } };

  function draw() {
    if (at === null) return;
    const all = inOrder(game.recipes), ready = all.filter(id => enoughFor(game.bag, id) > 0);
    for (const id of only ? ready : []) only!.add(id);
    const known = only ? all.filter(id => only!.has(id)) : all;
    if (!shown || !game.recipes.has(shown)) shown = ready.find(id => fresh.includes(id)) ?? known.find(id => fresh.includes(id)) ?? ready.find(id => !have(id)) ?? known.find(id => !have(id)) ?? ready[0] ?? known[0] ?? null;
    const button = get<HTMLButtonElement>('.only');
    button.hidden = all.length < MANY; button.disabled = !only && !ready.length;
    button.setAttribute('aria-pressed', String(!!only));
    button.textContent = only ? 'Show all recipes' : ready.length ? `Can make now: ${ready.length}` : 'Nothing to make yet';
    get<HTMLElement>('.unknown').hidden = all.length > 0;
    card.hidden = !shown;
    if (shown) drawCard(shown);
    // After the card, because it takes its room first.
    const focused = pockets.contains(document.activeElement), aims = toCraft(game);
    const pocket = (id: RecipeId) => {
      const { makes } = RECIPES[id], enough = enoughFor(game.bag, id) > 0, mark = fresh.includes(id);
      return `<button type="button" class="pocket ${enough ? 'ready' : 'lacks'} ${id === shown ? 'chosen' : ''} ${mark ? 'new' : ''} ${aims.has(id) ? 'aim' : ''}" data-recipe="${id}" aria-pressed="${id === shown}">${picture(makes)}<span>${ITEMS[makes].name}</span>${mark ? '<em class="fresh">New!</em>' : ''}${aims.has(id) ? AIM : ''}</button>`;
    };
    put(pockets, search.value.trim() ? matching(all, search.value, pocket) : game.gear ? onShelves(known.filter(id => !fresh.includes(id)), pocket, { name: 'New', recipes: known.filter(id => fresh.includes(id)) }) : known.map(pocket).join('') + '<div class="pocket none"></div>'.repeat(room(known.length) - known.length));
    if (focused) pockets.querySelector<HTMLElement>('.chosen')?.focus({ preventScroll: true });
  }
  function drawCard(shown: RecipeId) {
    const max = most(), { makes } = RECIPES[shown];
    count = Math.max(1, Math.min(max, count));
    const needs = listItems(needsFor(shown, count)), short = needs.filter(([item, wanted]) => (game.bag[item] ?? 0) < wanted);
    put(get('header'), `${picture(makes)}<div><h2>${ITEMS[makes].name}${givesFor(shown) > 1 ? ` × ${givesFor(shown) * count}` : ''}</h2><p>${game.gear ? `${kindLine(makes)}<br>` : ''}You have ${have(shown)}${isPatch(makes) ? '' : ' in your bag'}</p></div>`);
    put(get('.way'), wayBack(trail.at(-1)));
    card.classList.toggle('with-about', game.gear);
    const rows = needs.length + ((RECIPES[shown] as Recipe).tool ? 1 : 0), whole = needs.filter(([item]) => recipeOf(item, game.recipes)).length;
    // The card shrinks to fit them all. pairs: how many there are with two side by side, where only what has a button of its own takes a whole row.
    for (const [name, value] of [['--rows', rows], ['--pairs', whole + Math.ceil((rows - whole) / 2)], ['--none', max ? 0 : 1]] as const) card.parentElement!.style.setProperty(name, String(value));
    get('.amount').classList.toggle('none', !max);
    // What it is for and its numbers, before anybody makes it. The card's size depends on how tall that is.
    const about = get('.about');
    put(about, game.gear ? `<div class="tip-text">${underlined(tipBody(makes, false))}</div>` : '');
    put(get('ul'), needs.map(([item, wanted]) => {
      const mine = game.bag[item] ?? 0, enough = mine >= wanted, own = recipeOf(item, game.recipes);
      if (own) return madeRow(own, wanted, game.bag, TICK, true);
      return `<li class="${enough ? 'enough' : ''}" ${game.gear ? `data-tip="${item}"` : ''}>${picture(item)}<span>${ITEMS[item].name}</span><b>${spelled(mine)}/${spelled(wanted)}</b><i>${enough ? TICK : ''}</i></li>`;
    }).join('') + toolRow(shown, game.bag, TICK));
    // A second patch of a kind, or a second tool, has no use, so it says so where people choose how many.
    const again = game.gear && !!toolSlotOf(makes) && have(shown) > 0, spare = game.gear && (onlyOne(makes) || toolSlotOf(makes) || itemInfo(makes).own) ? have(shown) ? 'You have one already' : count > 1 ? 'You can only use one' : null : null;
    get('.amount b').textContent = max ? spare ?? `Enough for ${max}` : !short.length ? 'You need an axe' : short.length === 1 ? `You need ${short[0]![1] - (game.bag[short[0]![0]] ?? 0)} more ${ITEMS[short[0]![0]].name}` : 'You need more resources';
    less.disabled = !max || count <= 1; more.disabled = count >= max;
    const part = (n: number) => (max > 1 ? (n - 1) / (max - 1) * 100 : 0);
    rail.style.setProperty('--at', `${part(count)}%`);
    rail.classList.toggle('none', !max);
    put(get('.rail div'), max > 1 && max <= MOST_DOTS ? Array.from({ length: max }, (_, i) => `<u style="left:${part(i + 1)}%"></u>`).join('') : '');
    get('strong').textContent = String(max ? count : 0);
    for (const [name, value] of [['min', max ? 1 : 0], ['max', max], ['now', max ? count : 0]] as const) rail.setAttribute(`aria-value${name}`, String(value));
    rail.setAttribute('aria-disabled', String(max < 2));
    put(go, `${HAMMER}<span>Craft${max && count > 1 ? ` ${count}` : again ? ' another' : ''}</span>`);
    go.disabled = !max;
    if (game.gear) fit();
  }
  /** Makes everything on the card smaller until it all shows. Smaller words can need fewer lines, so it looks again each time. */
  function fit() {
    const page = card.parentElement!, about = get('.about'), unit = () => get('header').offsetHeight / HEADER;
    let tall = 0;
    for (let i = 0; i < 4; i++) {
      page.style.setProperty('--about', String(tall = Math.ceil(Math.max(tall, about.offsetHeight / unit()))));
      const over = card.scrollHeight - card.clientHeight;
      if (over > 1) page.style.setProperty('--about', String(tall += Math.ceil(over / unit())));
    }
  }

  const set = (to: number) => { count = to; draw(); };
  function craft() { if (shown && most()) make(shown, asked = count); }
  function make(id: RecipeId, times: number) {
    if (performance.now() < waiting) return;
    waiting = performance.now() + ANSWER_MS;
    app.ask('crafting', { make: id, count: times });
  }
  /** Opens another recipe, also one that the list doesn't show right now. */
  function open(id: RecipeId) {
    shown = id; search.value = ''; only?.add(id); tell(''); ready = null; set(1);
    pockets.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' });
    bench.focus({ preventScroll: true });
  }
  /** stays: until something else is made or chosen, because there is something to press. */
  function tell(html: string, stays = false) {
    clearTimeout(toast);
    made.innerHTML = html;
    if (html && !stays) toast = window.setTimeout(() => { made.innerHTML = ''; }, TOAST_MS);
  }
  function show(id: number | null) {
    if (at === id) return;
    if (fresh.length) handOver.looked([...fresh]);
    fresh = id === null ? [] : handOver.fresh(); only = null;
    // Each visit begins with what is new or still missing. Left on the last recipe, people made a second axe instead of their pickaxe.
    shown = null; trail = []; search.value = '';
    at = id; dragging = null; waiting = 0; count = 1; tell(''); ready = null;
    bench.hidden = at === null;
    hud.classList.toggle('with-windows', at !== null && windowed());
    // Whoever walked here for one recipe finds it chosen.
    const { wants } = handOver;
    if (at !== null) { handOver.wants = null; if (wants && performance.now() < wants.until && game.recipes.has(wants.recipe)) shown = wants.recipe; pane.place(); }
    // Nothing behind the workbench can be reached with the Tab key.
    switchOff(hud, at !== null, other => other === bench || (windowed() && ['hotbar', 'worn', 'satchel'].includes(other.id)));
    if (at === null) { (document.activeElement as HTMLElement | null)?.blur(); return; }
    draw();
    // At the top, unless what is chosen would be out of sight.
    pockets.scrollTop = 0;
    pockets.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' });
    bench.focus({ preventScroll: true });
  }

  /** How many pockets to draw: full rows only, and as many as there is room for, so that no empty one is cut off. */
  function room(known: number) {
    const { columnGap, gridTemplateColumns, paddingTop, paddingBottom } = getComputedStyle(pockets), columns = gridTemplateColumns.split(' ').length;
    const gap = parseFloat(columnGap), size = parseFloat(gridTemplateColumns);
    const above = [...section.children].reduce((sum, e) => sum + (e === pockets || e === made ? 0 : (e as HTMLElement).offsetHeight), parseFloat(paddingTop) + parseFloat(paddingBottom));
    const fit = Math.floor((section.clientHeight - above + gap) / (size + gap));
    return columns * Math.max(Math.ceil(known / columns), Math.min(MOST_ROWS, fit), 1);
  }
  new ResizeObserver(draw).observe(section);

  // ---- doing ----
  get('.shut').addEventListener('click', () => show(null));
  document.addEventListener('leave-bench', () => show(null));
  made.addEventListener('click', e => { if ((e.target as Element).closest('button')) place(); });
  /** Leaves the workbench with what was just made in hand. */
  function place() { const item = ready; show(null); if (item && isPatch(item)) handOver.openBoard(); else if (item) handOver.takeUp(item); }
  pockets.addEventListener('click', e => {
    const id = (e.target as Element).closest<HTMLElement>('[data-recipe]')?.dataset.recipe as RecipeId | undefined;
    if (id && id !== shown) { shown = id; trail = []; tell(''); ready = null; set(1); }
  });
  card.addEventListener('click', e => {
    const { jump, quick, times, whence } = (e.target as Element).closest('button')?.dataset ?? {};
    // The same here, because the button stays for one more.
    if (isRecipeId(quick)) { if (e.detail < 2 || asked < 2) make(quick, asked = Number(times)); }
    else if (isRecipeId(jump) && shown) { trail.push(shown); open(jump); }
    else if (whence !== undefined) open(trail.pop()!);
  });
  // It looks through all of them, whatever the button beside it shows.
  search.addEventListener('input', () => { only = null; draw(); pockets.scrollTop = 0; });
  get('.only').addEventListener('click', () => { search.value = ''; only = only ? null : new Set(); draw(); pockets.scrollTop = 0; if (!only) pockets.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' }); });
  less.addEventListener('click', () => set(count - 1));
  more.addEventListener('click', () => set(count + 1));
  // A double click on "Craft 4" makes 4, and not one more.
  go.addEventListener('click', e => { if (e.detail < 2 || asked < 2) craft(); });
  const slide = (e: PointerEvent) => { const { left, width } = rail.getBoundingClientRect(); set(1 + Math.round((e.clientX - left) / width * (most() - 1))); };
  rail.addEventListener('pointerdown', e => {
    if (e.button !== 0 || dragging !== null || !most()) return;
    dragging = e.pointerId; rail.setPointerCapture(e.pointerId); slide(e);
  });
  rail.addEventListener('pointermove', e => { if (dragging === e.pointerId) slide(e); });
  for (const type of ['pointerup', 'pointercancel'] as const) rail.addEventListener(type, e => { if (dragging === e.pointerId) dragging = null; });
  // While this is open, no key reaches the world behind it, except those to walk.
  addEventListener('keydown', e => {
    if (at !== null && e.target === search) {
      e.stopImmediatePropagation();
      // Escape leaves it too, because W and the rest typed into it again. The next one closes the window.
      if (e.code === 'Escape' && search.value) { e.preventDefault(); search.value = ''; draw(); bench.focus({ preventScroll: true }); }
      else if (e.code === 'Escape' || e.code === 'Enter') { if (search.value.trim()) pockets.querySelector<HTMLElement>('[data-recipe]')?.click(); bench.focus({ preventScroll: true }); }
      return;
    }
    if (at === null || e.ctrlKey || e.metaKey || e.altKey) return;
    // A number takes that slot in hand, as it does anywhere, and leaves the workbench for it.
    if (/^Digit[0-9]$/.test(e.code) && !e.repeat) { show(null); return; }
    if (isStep(e)) return;
    if (runsOff(e)) { e.preventDefault(); show(null); return; }
    e.stopImmediatePropagation();
    const on = document.activeElement;
    if (e.code === 'KeyP' && ready && !e.repeat) place();
    else if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) show(null);
    else if (e.code === 'ArrowLeft') set(count - 1);
    else if (e.code === 'ArrowRight') set(count + 1);
    else if (e.code === 'Home' && on === rail) set(1);
    else if (e.code === 'End' && on === rail) set(most());
    else if (e.code === 'Enter' && !e.repeat && (on === bench || on === rail)) craft();
    else return;
    e.preventDefault();
  }, true);

  return {
    welcome() { show(null); },
    changed: draw,
    news(news) {
      const said = news as CraftingNews;
      if ('open' in said) { if (!handOver.atBench(said.open)) show(said.open); return; }
      if (patchCrafted(said.made)) { if (said.made) { soundFiles.play('craft'); handOver.openBoard(); held.take(RECIPES[said.made].makes); } return; }
      if (handOver.crafted(said.made, said.count)) return;
      waiting = 0;
      if (!said.made) { draw(); return; }
      soundFiles.play('craft');
      const { makes } = RECIPES[said.made];
      const tool = game.gear ? toolSlotOf(makes) : undefined, old = tool ? replacedBy(RECIPES[said.made].needs, makes) : null, sews = isPatch(makes) && canSew(game), now = sews ? 'Open it' : tool === 'wand' ? 'Build now' : itemInfo(makes).use ? `${itemInfo(makes).use} it now` : '';
      tell(`${picture(makes)}${said.count * givesFor(said.made) > 1 ? `${said.count * givesFor(said.made)} × ` : ''}${ITEMS[makes].name} ${sews ? 'is in your Patchwork' : old ? `replaces your ${ITEMS[old].name}` : tool ? 'is with your tools' : wearOf(makes) || isKeepsake(makes) || isPatch(makes) ? 'added to your bag' : 'is in your hand'}${now ? `<button type="button">${now}${hands.touch ? '' : ' <kbd>P</kbd>'}</button>` : ''}`, !!now);
      ready = now ? makes : null;
      // What the open recipe needs was crafted beside it, so that one stays as it was.
      const other = said.made !== shown, from = card.querySelector(`${other ? `[data-jump="${said.made}"]` : 'header'} > :is(img, .no-picture)`)?.getBoundingClientRect();
      if (from && windowed()) handOver.made(makes, from);
      set(other ? count : 1);
    },
    frame() {
      if (at === null) return;
      // Someone took the table away, or something carried you off.
      const table = game.land.things.get(at), { x, z } = game.position;
      if (!table || farToUse(table, { x, z }) > LEAVE_REACH || !game.land.reaches(game.position, table)) show(null);
    },
    still: () => at !== null && (windowed() ? 'near' : true),
    strays() { const table = at === null ? undefined : game.land.things.get(at); return table ? farToUse(table, game.position) : null; },
  };
};
