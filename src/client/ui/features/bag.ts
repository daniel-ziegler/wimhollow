// The bar of nine items, the full-screen bag with its recipes, and the list of what you still gather for the recipes you chose.
import { TIPS } from '../tips';
import { byHand } from '../../../rules/features/crafting';
import { arrange, EMPTY_BAR, MOST_CHOSEN, SLOTS, type Bar, type Packed } from '../../../rules/features/bag';
import { isFood } from '../../../rules/food';
import { healthOf, OUTFITS } from '../../../rules/features/outfits';
import { canPutDown } from '../../../rules/features/storage';
import { GROUPS, holds, isItemId, isLoose, isRecipeId, itemInfo, ITEMS, listItems, RECIPES, recipesOf, SPACES, spacesUsed, STACK, type Group, type ItemId, type RecipeId } from '../../../rules/items';
import { Gift } from '../gift';
import { Leaves, star } from '../leaves';
import { byKind } from '../recipe-list';
import { isPatch, kindOf } from '../kinds';
import { looksNow, overlay, picture, SATCHEL, showKinds } from '../pictures';
import { RecipeCard, sign, spray } from '../recipe-card';
import { gearSlots, slotFor } from './gear';
import { canSew } from '../../sewing';
import { boardPage as anyBoard } from './patchwork';
import { HEART } from './reward';
import { statsFor } from '../stats';
import { nowText, Tip, tipText } from '../tip';
import { isVictory } from '../victory';
import './bag.css';
import { DEV, side, type StartScreen } from './screen';
import { studio, type Clothes, type Model } from '../../view/studio';

const line = (paths: string, width = 3.6) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const ICONS: Record<Group, string> = {
  plants: line('<path d="M24 44V22"/><path d="M24 26C10 27 5 18 5 8c12 0 19 6 19 18Z"/><path d="M24 32c0-11 7-16 19-16 0 11-7 17-19 16Z"/>'),
  gems: line('<path d="M14 7h20l9 12-19 23L5 19Z"/><path d="M5 19h38M17 19l7 23 7-23-7-12Z"/>'),
  weapons: line('<path d="M43 5 30 7 14 27l7 7L41 18Z"/><path d="m10 24 14 14M16 32 6 42"/>'),
  materials: line('<ellipse cx="35" cy="30" rx="8" ry="10"/><path d="M35 20H13c-5 0-8 5-8 10s3 10 8 10h22M35 27v6"/><path d="M20 20c0-7 3-11 10-12M12 28h9M10 34h7"/>'),
  tools: line('<path d="M8 16 20 5l14 3 7 8-6 6-6-5-4 4-7-7-5 6Z"/><path d="m21 20 5 5L13 43l-7-6Z"/>'),
};
const CROSS = line('<path d="m9 9 30 30M39 9 9 39"/>', 7), TICK = line('<path d="m8 26 11 11L40 11"/>', 8);
/** The tabs beside the items. In worlds with gear, patches have one of their own. */
type Tab = Group | 'patches';
const PATCHES = line('<path d="M8 8h32v32H8Z"/><path d="M15 15h18v18H15Z" stroke-dasharray="4 5.2" stroke-width="3"/>');
const PATCH_ORDER = ['charm', 'connector', 'heart'];
const isTab = (value: unknown): value is Tab => typeof value === 'string' && (value === 'patches' || Object.hasOwn(GROUPS, value));
/** Empty pockets fill this many rows, however wide the screen is, so that the bag looks like a bag. More things than that get more rows. */
const ROWS = 2;
/** Enough empty pockets for ROWS on the widest screen. trim() hides the rest. */
const POCKETS = 40, RECIPE_POCKETS = 10;
/** How far a press moves before it is a drag, in pixels. */
const DRAG = 7;
/** How long a chest gets to open before the card of its recipe comes up, and how long after closing something else, in milliseconds. */
const CARD_AFTER_MS = 1100, CARD_NEXT_MS = 350;
const HALO = `<svg class="halo" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(16, 98, 80)}" fill="#ffdf86" stroke="#1d1830" stroke-width="2.5" stroke-linejoin="round"/><polygon points="${star(16, 84, 69)}" fill="#fff3c0"/></svg>`;
const GLOW = `<svg class="glow" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 76)}" fill="#59b3a4"/></svg>`;

export const bag: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!;
  const make = (id: string, tag = 'div') => { const e = document.createElement(tag); e.id = id; hud.append(e); return e; };
  const worn = make('worn'), hotbar = make('hotbar'), satchel = make('satchel', 'button') as HTMLButtonElement, tracks = make('tracks'), gathering = document.createElement('div'), pack = make('bag'), split = make('split', 'form') as HTMLFormElement, ghost = make('dragged');
  // The goals go above it: see goals.ts.
  tracks.append(gathering);
  satchel.type = 'button'; satchel.setAttribute('aria-label', 'Open the bag');
  pack.hidden = split.hidden = ghost.hidden = true;
  split.setAttribute('role', 'dialog'); split.setAttribute('aria-label', 'How many to drop');
  split.innerHTML = `<div class="card"><button type="button" class="shut" aria-label="Don’t drop anything">${CROSS}</button><header></header>
    <div class="amount"><button type="button" class="less" aria-label="One less">−</button><input type="range" min="1" aria-label="How many to drop"><button type="button" class="more" aria-label="One more">+</button></div>
    <button class="go"></button></div>`;
  pack.setAttribute('role', 'dialog'); pack.setAttribute('aria-label', 'Your bag');

  // The bar takes the place of the tools for chopping and decorating, so those move to the side, in dev mode only.
  const tools = document.getElementById('tools')!, craft = document.createElement('button');
  craft.type = 'button'; craft.textContent = 'Chop and decorate'; craft.setAttribute('aria-expanded', 'false');
  tools.hidden = true; hud.classList.add('has-bar');
  craft.addEventListener('click', () => { tools.hidden = !tools.hidden; craft.setAttribute('aria-expanded', String(!tools.hidden)); craft.blur(); });
  if (DEV) side().append(craft, tools);

  let bar: Bar = EMPTY_BAR, chosen: readonly RecipeId[] = [], placed: readonly ItemId[] | null = null;
  /** The slot in hand. */
  let hand: number | null = null, told: ItemId | null = null;
  /** Tells everyone what you hold. */
  const tell = () => { const item = hand === null ? null : bar[hand] ?? null; if (item !== told) app.ask('bag', { hand: told = item }); app.hold(item); };
  let open = false, page: 'items' | 'board' | 'recipes' | 'outfits' = 'items', group: Tab = 'plants', shown: RecipeId | null = null, note = '';
  /** Tapped, and waiting for a tap on a slot. from is its slot if it came from the bar. */
  let picked: { item: ItemId; from: number | null } | null = null;
  let drag: { item: ItemId; from: number | null; id: number; x: number; y: number; /** How big its picture is where it comes from, in pixels. */ wide: number; moving: boolean } | null = null;
  /** Whether the new recipes were on screen since the bag opened, and whether it is opening on them right now. */
  let looked = false, arriving = false;
  /** How the items that change, like a pail, looked when this was last drawn. */
  let lookedLike = '';
  /** Whether you just got your needle and haven't opened the bag since. */
  let begins = false;
  /** The board, for whoever has a needle. */
  const boardPage = () => (canSew(game) ? anyBoard() : null);
  /** The stack that someone is dropping a part of, and how many. */
  let parting: { item: ItemId; some: number } | null = null;
  /** What was just dropped, and how many there were, until the rules have taken it. */
  let falling: { item: ItemId; had: number } | null = null;
  let touch = matchMedia('(pointer: coarse)').matches, swallow = false;

  // ---- new recipes ----
  /** The recipes you have looked at in the bag. null until the rules said which. */
  let old: ReadonlySet<RecipeId> | null = null;
  /** Every recipe that was known when this was last drawn, and the ones whose card still has to come up. */
  let known = new Set<RecipeId>(), cards: RecipeId[] = [], cardAt = 0;
  const leaves = new Leaves(), card = new RecipeCard(leaves, satchel, () => { satchel.classList.add('landed'); cardAt = performance.now() + CARD_NEXT_MS; draw(); });
  /** Things you were just given, which are shown before any card. */
  let gifts: ItemId[] = [], landed: ItemId | null = null;
  const slotOf = (item: ItemId) => (bar.includes(item) ? hotbar.querySelector(`[data-slot="${bar.indexOf(item)}"]`) : null);
  const gift = new Gift(leaves, item => slotOf(item) ?? satchel, item => { landed = item; cardAt = performance.now() + CARD_NEXT_MS; draw(); });
  /** Whether an item's slot still looks empty, because the item is on its way there. */
  const comes = (item: ItemId) => !open && (gift.item === item || gifts.includes(item)) && count(item) === 1;
  hud.append(gift.element, card.element, leaves.front);
  // It watches everything with a `data-tip` on the whole screen, not only the bag.
  showKinds(game.gear);
  statsFor(() => game);
  if (game.gear) new Tip(hud);
  /** Not the ones whose card is still to come. */
  const fresh = () => (old ? [...game.recipes].filter(id => !old!.has(id) && !cards.includes(id)) : []);
  /** Whether something else fills the screen. */
  const busy = () => open || document.body.matches('.at-garden:not(.between-stones)') || document.querySelector('#bench:not([hidden]), #reward:not([hidden])') !== null;
  const bringUp = (id: RecipeId, after: number) => { cards.push(id); cardAt = performance.now() + after; };
  if (DEV) {
    const again = document.createElement('button');
    let turn = 0;
    again.type = 'button'; again.textContent = 'Unlock a recipe';
    // One you know already is only shown as new again, in this browser.
    again.addEventListener('click', () => {
      const all = recipesOf(game.gear), id = all[turn++ % all.length]!;
      again.blur();
      if (card.open || cards.length) return;
      if (!game.recipes.has(id)) { app.ask('testing', { learn: id }); return; }
      old = new Set([...(old ?? [])].filter(other => other !== id));
      bringUp(id, 0); draw();
    });
    side().append(again);
  }

  // ---- drawing ----
  const drawn = new Map<HTMLElement, string>();
  /** Replaces what is inside, if it changed, and keeps the keyboard where it was. */
  const put = (where: HTMLElement, html: string) => {
    if (drawn.get(where) === html) return;
    drawn.set(where, html);
    const at = where.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.at : undefined;
    const scroll = where.querySelector('.pockets')?.scrollTop ?? 0;
    where.innerHTML = html;
    if (at) where.querySelector<HTMLElement>(`[data-at="${at}"]`)?.focus({ preventScroll: true });
    const pockets = where.querySelector('.pockets');
    if (pockets) pockets.scrollTop = scroll;
  };
  const count = (item: ItemId) => game.bag[item] ?? 0;
  /** The slot of something for the ground that you never put there yet, with a sign over it until you take it in hand. */
  const calling = () => (open || hand !== null || !placed ? -1 : bar.findIndex(item => item && itemInfo(item).use && count(item) && !comes(item) && !placed!.includes(item)));
  const call = (item: ItemId, i: number) => `<span class="call" style="--at: ${8 + i * 10.5}%"><kbd>${i + 1}</kbd>${itemInfo(item).use} your ${ITEMS[item].name.toLowerCase()}!</span>`;
  /** How many there are. One that shows something else about itself, such as its water, only says so from two up. */
  const many = (item: ItemId, n = count(item)) => `${overlay(item)}${overlay(item) && n < 2 ? '' : `<b class="count">${n}</b>`}`;
  /** Its tooltip in a slot: for everything in the open bag, and on the bar under a mouse for what changes, like a pail. */
  const tips = (item: ItemId | null) => (item && game.gear && (open || (!touch && nowText(item))) ? `data-tip="${item}"` : '');
  const slots = () => { const calls = calling(); return `<div class="strap">${bar.map((kept, i) => {
    const item = kept && comes(kept) ? null : kept, is = [!open && hand === i && 'on', item && !count(item) && 'out', picked && 'open-to', picked?.from === i && 'picked', item && landed === item && 'landed', calls === i && 'calls'].filter(Boolean).join(' ');
    return `<button type="button" class="slot ${is}" data-at="slot-${i}" data-slot="${i}" aria-label="${i + 1}: ${item ? `${ITEMS[item].name}, ${count(item)}` : 'empty'}" ${tips(item)} ${open ? '' : `aria-pressed="${hand === i}"`}><kbd>${i + 1}</kbd>${item ? `${picture(item)}${many(item)}` : ''}${item && calls === i ? call(item, i) : ''}</button>`;
  }).join('')}</div>`; };
  /** With `where`, what is still missing says where to get it. */
  const needs = (id: RecipeId, where = false) => listItems(RECIPES[id].needs).map(([item, wanted]) => {
    const enough = count(item) >= wanted;
    return `<li class="${enough ? 'enough' : ''}">${picture(item)}<span>${ITEMS[item].name}${where && !enough ? `<small>${TIPS[item].does[0] ?? ''}</small>` : ''}</span><b>${count(item)}/${wanted}</b><i>${enough ? TICK : ''}</i></li>`;
  }).join('');
  const empty = (have: number, all: number) => '<div class="pocket none"></div>'.repeat(Math.max(0, all - have));

  /** Whether this page's items take up spaces, as isLoose says. */
  const limited = () => group === 'plants' || group === 'gems' || group === 'materials';
  /** Leaves only as many empty pockets as ROWS need. How many fit in a row is up to the screen. */
  function trim() {
    // The pages of small finds show exactly the spaces there are.
    const pockets = page === 'items' && !limited() ? pack.querySelector<HTMLElement>('.pockets') : null;
    if (!pockets) return;
    const wide = getComputedStyle(pockets).gridTemplateColumns.split(' ').length, all = [...pockets.querySelectorAll<HTMLElement>('.pocket')];
    const full = all.filter(p => !p.classList.contains('none')).length, most = wide * Math.max(ROWS, Math.ceil(full / wide));
    all.forEach((p, i) => { p.hidden = i >= most; });
  }
  addEventListener('resize', () => { if (open) trim(); });
  function items() {
    const tabOf = (item: ItemId): Tab => (canSew(game) && isPatch(item) ? 'patches' : itemInfo(item).group), mine = listItems(game.bag).filter(([item]) => tabOf(item) === group);
    if (group === 'patches') mine.sort(([a], [b]) => PATCH_ORDER.indexOf(kindOf(a)) - PATCH_ORDER.indexOf(kindOf(b)));
    const tabs = Object.entries(GROUPS).flatMap(([id, name]) => [{ id, name, icon: ICONS[id as Group] }, ...(game.gear && canSew(game) && id === 'weapons' ? [{ id: 'patches', name: 'Patches', icon: PATCHES }] : [])]);
    const used = spacesUsed(game.bag), spaces = limited() ? `<small class="spaces ${used >= SPACES ? 'full' : ''}">${used} of ${SPACES} spaces full</small>` : '';
    // One pocket for each space that an item takes.
    const stacks = mine.flatMap(([item, n]) => (isLoose(item) ? Array.from({ length: Math.ceil(n / STACK) }, (_, i) => [item, Math.min(STACK, n - i * STACK), i] as const) : [[item, n, 0] as const]));
    return `<nav aria-label="Kinds of items">${tabs.map(({ id, name, icon }) => `<button type="button" data-at="group-${id}" data-group="${id}" aria-label="${name}" title="${name}" aria-pressed="${id === group}">${icon}</button>`).join('')}</nav>
      <section class="with-gear ${game.gear ? 'whole-names' : ''}"><h2>${tabs.find(tab => tab.id === group)?.name ?? ''}${spaces}</h2>${gearSlots(game.worn, picked?.item ?? null, undefined, game.gear)}<div class="pockets">${stacks.map(([item, n, nth]) => {
        const at = nth ? -1 : bar.indexOf(item);
        return `<button type="button" class="pocket ${picked?.item === item ? 'picked' : ''}" data-at="item-${item}${nth || ''}" data-item="${item}" data-tip="${item}">${picture(item)}${many(item, n)}<span>${ITEMS[item].name}</span>${at >= 0 ? `<kbd>${at + 1}</kbd>` : ''}${slotFor(item) && game.worn[slotFor(item)!] === item ? `<i class="worn" aria-label="Worn">${TICK}</i>` : ''}</button>`;
      }).join('')}${limited() ? empty(used, SPACES) : empty(mine.length, POCKETS)}</div></section>`;
  }
  /** The recipes that need no workbench, with a button to make them right here. First of all until you have put one down. */
  function handmade(pocket: (id: RecipeId) => string) {
    return [...game.recipes].filter(id => byHand(game.gear, id)).map(id => {
      const ready = holds(game.bag, RECIPES[id].needs), missing = listItems(RECIPES[id].needs).filter(([item, wanted]) => count(item) < wanted).map(([item, wanted]) => `${wanted - count(item)} × ${ITEMS[item].name}`);
      return `<h3>Craft it right here</h3><div class="by-hand">${pocket(id)}<div><p>Craft everything else at it.</p><ul>${needs(id, true)}</ul><button type="button" data-at="make" data-make="${id}" ${ready ? '' : 'disabled'}>${ready ? 'Craft' : `Still missing: ${missing.join(', ')}`}</button></div></div>`;
    }).join('');
  }
  /** Whether you have a workbench, or put one down before. */
  const hasBench = () => count('workbench') > 0 || (placed?.includes('workbench') ?? false);
  function recipes() {
    const isNew = fresh().filter(id => !byHand(game.gear, id)), rest = [...game.recipes].filter(id => !isNew.includes(id) && !byHand(game.gear, id)), known = [...isNew, ...rest];
    const pocket = (id: RecipeId) => {
      const { makes } = RECIPES[id], on = chosen.includes(id), mark = isNew.includes(id);
      return `<button type="button" class="pocket ${on ? 'chosen' : ''} ${mark ? 'new' : ''} ${mark && arriving ? 'arrives' : ''}" data-at="recipe-${id}" data-recipe="${id}" aria-pressed="${on}">${mark ? GLOW : ''}${picture(makes, true)}<span>${ITEMS[makes].name}</span>${mark ? `${spray('up')}${spray('down')}<em class="fresh">New!</em>` : ''}${on ? '<em>Selected</em>' : ''}</button>`;
    };
    return `<section class="recipes"><h2>Recipes</h2><div class="pockets">${game.gear && game.recipes.size ? `${hasBench() ? '' : handmade(pocket)}${byKind(rest, pocket, { name: 'New', recipes: isNew })}${hasBench() ? handmade(pocket) : ''}` : `${known.map(pocket).join('')}${empty(known.length, RECIPE_POCKETS)}`}</div></section>`;
  }
  /** The outfit that the big picture shows, how long it has shown it, and the small pictures, made again when your look changes. */
  let seen: Clothes = null, seenFor = 0;
  const model = (): Model => game.me ?? { look: 0 }, clad = () => game.me?.wears ?? null;
  const stills = new Map<string, string>(), still = (id: Clothes) => { const { look, outfit } = model(), key = `${id} ${look} ${JSON.stringify(outfit)}`; if (!stills.has(key)) stills.set(key, studio().still({ look, outfit }, id)); return stills.get(key)!; };
  function outfits() {
    const all: Clothes[] = [null, ...game.outfits], name = (id: Clothes) => (id ? OUTFITS[id].name : 'Your own cloak'), on = clad() === seen;
    return `<section class="outfits"><h2>Outfits</h2><div class="wearing"><div class="stage"><i></i><canvas></canvas></div><h3>${name(seen)}</h3><p>${seen ? `${HEART}+${healthOf(seen)} health` : 'No extra health'}</p><button type="button" data-at="put-on" data-puton ${on ? 'disabled' : ''}>${on ? 'Wearing it' : 'Wear'}</button></div>
      <div class="pockets">${all.map(id => `<button type="button" class="pocket" data-at="outfit-${id}" data-outfit="${id ?? ''}" aria-pressed="${seen === id}"><img src="${still(id)}" alt="" draggable="false"><span>${name(id)}</span>${clad() === id ? `<i class="worn" aria-label="Worn">${TICK}</i>` : ''}</button>`).join('')}${empty(all.length, 8)}</div></section>`;
  }
  const words = () => page === 'outfits' || page === 'board' ? '' : note || (picked ? slotFor(picked.item) ? `Choose the lit slot to wear the ${ITEMS[picked.item].name}.` : `Choose a slot for ${ITEMS[picked.item].name}.`
    : page === 'recipes' ? (game.recipes.size ? `${chosen.length} of ${MOST_CHOSEN} selected` : 'You don’t know any recipes yet.')
    : listItems(game.bag).length ? touch ? 'Tap an item to move or drop it.' : 'Drag an item to a slot, or right-click to drop it.' : 'Your bag is empty.');
  const hint = () => `<span>${words()}</span>${picked && game.gear && isFood(picked.item) && count(picked.item) ? `<button type="button" data-at="eat" data-eat="${picked.item}">Eat</button>` : ''}${picked && count(picked.item) ? `<button type="button" data-at="drop" data-drop="${picked.item}">Drop</button>` : ''}`;

  let showsBoard = false;
  const boards = anyBoard();
  if (boards) boards.heard = () => { if (open) draw(); };
  function draw() {
    if (drag?.moving) return; // The finger is on something that this would replace.
    put(hotbar, open ? '' : slots());
    put(worn, open ? '' : gearSlots(game.worn, null, 'Press to open the bag', game.gear, game.gear));
    const isNew = fresh().length;
    satchel.classList.toggle('has-new', isNew > 0);
    satchel.setAttribute('aria-label', isNew ? `Open the bag. New recipes: ${isNew}` : 'Open the bag');
    put(satchel, `${isNew ? HALO : ''}<img src="${SATCHEL}" alt="" draggable="false"><kbd>I</kbd>${isNew ? sign(isNew) : ''}`);
    put(gathering, chosen.filter(id => game.recipes.has(id)).map(id => `<section class="${holds(game.bag, RECIPES[id].needs) ? 'ready' : ''}"><h2>${picture(RECIPES[id].makes, true)}${ITEMS[RECIPES[id].makes].name}</h2><ul>${needs(id)}</ul></section>`).join(''));
    if (!open) return;
    if ((page === 'board' || group === 'patches') && !canSew(game)) { if (page === 'board') page = 'items'; if (group === 'patches') group = 'weapons'; }
    if (page === 'recipes') looked = true;
    // The board is a page of its own, only where there is gear.
    const board = boardPage(), waits = board?.waiting() ?? 0;
    put(pack, `<div class="tabs ${board ? 'four' : ''}" role="tablist">${(board ? ['items', 'board', 'recipes', 'outfits'] as const : ['items', 'recipes', 'outfits'] as const).map(id => `<button type="button" role="tab" data-at="page-${id}" data-page="${id}" aria-selected="${page === id}">${id === 'items' ? 'Items' : id === 'board' ? `Patchwork${waits ? sign(waits) : ''}` : id === 'outfits' ? 'Outfits' : `Recipes${isNew ? sign(isNew) : ''}`}</button>`).join('')}</div>
      <button type="button" class="shut" data-at="shut" data-shut aria-label="Close the bag">${CROSS}</button>
      <div class="lining ${page === 'board' ? 'has-board' : ''}">${page === 'board' ? '' : slots()}<div class="page">${page === 'items' ? items() : page === 'board' ? '' : page === 'recipes' ? recipes() : outfits()}<p class="hint" role="status">${hint()}</p></div></div><aside hidden></aside>`);
    trim();
    if (board) { const on = page === 'board', place = pack.querySelector('.page')!; if (on && board.element.parentElement !== place) place.prepend(board.element); if (on !== showsBoard) board.show(showsBoard = on); }
    point();
  }
  /** How many of a stack to drop. */
  function drawSplit() {
    if (parting && count(parting.item) < 1) parting = null;
    const had = split.hidden;
    split.hidden = !parting; pack.inert = parting !== null;
    if (!parting) return;
    const { item } = parting, all = count(item), some = parting.some = Math.max(1, Math.min(all, parting.some)), range = split.querySelector('input')!;
    put(split.querySelector('header')!, `${picture(item)}<div><h2>${ITEMS[item].name}</h2><p>${all > some ? `You keep ${all - some}` : 'You keep none'}</p></div>`);
    range.max = String(all); range.value = String(some);
    range.style.setProperty('--at', String(all > 1 ? (some - 1) / (all - 1) : 1));
    split.querySelector<HTMLButtonElement>('.less')!.disabled = some <= 1; split.querySelector<HTMLButtonElement>('.more')!.disabled = some >= all;
    const go = split.querySelector<HTMLButtonElement>('.go')!;
    go.textContent = `Drop ${some}`;
    if (had) go.focus({ preventScroll: true });
  }
  /** What the recipe under the pointer needs. */
  function point() {
    // Not part of the page's HTML, so that pointing at a recipe doesn't replace what you are about to click.
    for (const p of pack.querySelectorAll<HTMLElement>('[data-recipe]')) p.classList.toggle('shown', p.dataset.recipe === shown);
    const aside = pack.querySelector('aside'), pocket = shown && page === 'recipes' && !byHand(game.gear, shown) ? pack.querySelector(`[data-recipe="${shown}"]`) : null;
    if (!aside) return;
    aside.hidden = !pocket;
    if (!pocket || !shown) return;
    const on = chosen.includes(shown);
    aside.innerHTML = `${game.gear ? tipText(RECIPES[shown].makes) : `<h2>${ITEMS[RECIPES[shown].makes].name}</h2>`}<ul>${needs(shown, game.gear)}</ul>${touch ? `<button type="button" data-at="choose" data-choose="${shown}">${on ? 'Stop gathering' : 'Select'}</button>` : `<p>${on ? 'Selected. Click again to clear it.' : 'Click to select this recipe.'}</p>`}${game.gear ? '<p class="where">Craft it at a workbench.</p>' : ''}`;
    aside.classList.toggle('touch', touch);
    const at = pocket.getBoundingClientRect(), wide = aside.offsetWidth, tall = aside.offsetHeight, gap = pocket.classList.contains('new') ? 40 : 16;
    const right = at.right + gap + wide < innerWidth, left = at.left - gap - wide > 0;
    aside.classList.toggle('left', !right && left); aside.classList.toggle('below', !right && !left);
    aside.style.left = `${right ? at.right + gap : left ? at.left - gap - wide : (innerWidth - wide) / 2}px`;
    aside.style.top = `${Math.max(8, Math.min(right || left ? at.top : at.bottom + 8, innerHeight - tall - 12))}px`;
  }

  // ---- doing ----
  function show(value: boolean) {
    if (open === value) return;
    const isNew = fresh();
    if (!value && looked && isNew.length) { old = new Set([...old!, ...isNew]); app.ask('bag', { old: isNew }); }
    looked = false; arriving = value && isNew.length > 0;
    if (arriving) page = 'recipes';
    // A new needle: the bag opens at the board, once.
    if (value && begins && canSew(game)) { page = 'board'; arriving = begins = false; }
    satchel.classList.remove('landed');
    if (value) gift.hide();
    if (page === 'outfits') { seen = clad(); seenFor = 0; }
    open = value; landed = null; picked = null; shown = null; note = ''; parting = falling = null; drawSplit(); drop();
    pack.hidden = !open;
    if (!open && showsBoard) anyBoard()?.show(showsBoard = false);
    // Nothing behind the bag can be reached with the Tab key.
    for (const other of hud.children) if (other !== pack && other !== split && other !== ghost && other !== leaves.front) (other as HTMLElement).inert = open;
    draw();
    arriving = false;
    if (open) for (const pocket of pack.querySelectorAll('.pocket.new')) { const { left, top, width, height } = pocket.getBoundingClientRect(); leaves.burst(left + width / 2, top + height / 2, { count: 26, speed: 900, unit: width / 300, from: 110, seconds: 1.7 }); }
    if (open) pack.querySelector<HTMLElement>('.shut')!.focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur();
  }
  function move(item: ItemId | null, slot: number, swap = false) {
    if (item !== null && bar[slot] === item) return;
    const held = hand === null ? null : bar[hand];
    bar = arrange(bar, item, slot, swap);
    if (hand !== null && bar[hand] !== held) take(null);
    app.ask('bag', { item, slot, swap });
  }
  /** Puts an item on, if it belongs in that slot. */
  function wear(item: ItemId, slot: string) { if (slotFor(item) === slot) app.ask('gear', { wear: item }); }
  /** Drops one of an item in front of you at once, and asks how many of a stack. */
  function dropFrom(item: ItemId) {
    const all = count(item);
    picked = null; note = '';
    if (!canPutDown(item)) note = keeps(item); else if (all > 1) parting = { item, some: 1 }; else if (all) letGo(item, 1);
    draw(); drawSplit();
  }
  function letGo(item: ItemId, some: number) { falling = { item, had: count(item) }; app.ask('bag', { drop: item, count: some }); }
  /** Takes a slot in hand, or puts it away if it was in hand already. */
  function take(slot: number | null) {
    const item = slot === null ? null : bar[slot] ?? null;
    hand = item && slot !== hand && count(item) ? slot : null;
    tell();
    app.aim(hand !== null && item && itemInfo(item).use ? item : null); // This also draws.
  }
  function choose(id: RecipeId) {
    const on = !chosen.includes(id);
    if (on && chosen.length >= MOST_CHOSEN) { note = `You can select ${MOST_CHOSEN} recipes at most. Clear one first.`; draw(); return; }
    note = '';
    chosen = on ? [...chosen, id] : chosen.filter(other => other !== id);
    app.ask('bag', { recipe: id, on });
    draw();
  }

  // ---- pressing ----
  hotbar.addEventListener('click', e => {
    if (swallow) { swallow = false; return; }
    const slot = (e.target as Element).closest<HTMLElement>('[data-slot]');
    if (slot) { take(Number(slot.dataset.slot)); (document.activeElement as HTMLElement | null)?.blur(); }
  });
  satchel.addEventListener('click', () => show(true));
  // Everything you can wear is among the weapons.
  worn.addEventListener('click', e => { if ((e.target as Element).closest('[data-wear]')) { page = 'items'; group = 'weapons'; show(true); } });
  pack.addEventListener('click', e => {
    if (swallow) { swallow = false; return; }
    const button = (e.target as Element).closest('button'), data = button?.dataset ?? {};
    note = '';
    if (data.shut !== undefined) { show(false); return; }
    // Back to the world, to see what it does.
    if (isFood(data.eat)) { app.ask('food', { eat: data.eat }); show(false); return; }
    if (isItemId(data.drop)) { dropFrom(data.drop); return; }
    if (data.outfit !== undefined) { const next = game.outfits.find(id => id === data.outfit) ?? null; if (next !== seen) seenFor = 0; seen = next; }
    else if (data.puton !== undefined) { app.ask('outfits', { wear: seen }); seenFor = 0; }
    else if (data.page) { if (data.page === 'outfits') { seen = clad(); seenFor = 0; } page = data.page === 'recipes' || data.page === 'outfits' || data.page === 'board' ? data.page : 'items'; picked = null; shown = null; }
    else if (isTab(data.group)) { group = data.group; picked = null; }
    else if (isRecipeId(data.make)) { app.ask('crafting', { make: data.make, count: 1 }); return; }
    else if (isRecipeId(data.choose)) { choose(data.choose); return; }
    else if (isRecipeId(data.recipe)) { shown = data.recipe; if (!touch || byHand(game.gear, data.recipe)) { choose(data.recipe); return; } }
    else if (isItemId(data.item)) picked = picked?.item === data.item ? null : { item: data.item, from: null };
    else if (data.wear) {
      if (picked) wear(picked.item, data.wear); else if (Object.values(game.worn).some(item => item && slotFor(item) === data.wear)) app.ask('gear', { off: data.wear });
      picked = null;
    } else if (data.slot) {
      const slot = Number(data.slot), item = bar[slot] ?? null;
      if (picked) { move(picked.item, slot, picked.from !== null); picked = null; } else if (item) picked = { item, from: slot };
    } else { picked = null; if (touch) shown = null; }
    draw();
  });
  // A right click drops. A long press on a touch screen comes here too, but there it is the start of a drag.
  pack.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (touch || drag) return;
    const { item, slot, wear } = (e.target as Element).closest<HTMLElement>('[data-item], [data-slot], [data-wear]')?.dataset ?? {};
    const what = slot ? bar[Number(slot)] : wear ? game.worn[wear as keyof typeof game.worn] : item;
    if (isItemId(what) && count(what)) dropFrom(what);
  });
  const part = (some: number) => { if (parting) { parting.some = some; drawSplit(); } }, whole = () => { parting = null; drawSplit(); pack.querySelector<HTMLElement>('.shut')?.focus({ preventScroll: true }); };
  split.addEventListener('contextmenu', e => e.preventDefault());
  split.addEventListener('input', e => part(Number((e.target as HTMLInputElement).value)));
  split.addEventListener('click', e => {
    const on = e.target as Element;
    if (on === split || on.closest('.shut')) whole(); else if (parting && on.closest('.less')) part(parting.some - 1); else if (parting && on.closest('.more')) part(parting.some + 1);
  });
  split.addEventListener('submit', e => { e.preventDefault(); if (parting) letGo(parting.item, parting.some); whole(); });
  const over = (e: Event) => {
    if (page !== 'recipes' || (touch && e.type === 'pointerover')) return;
    const id = (e.target as Element).closest<HTMLElement>('[data-recipe]')?.dataset.recipe, now = isRecipeId(id) ? id : null;
    if (now !== shown) { shown = now; point(); }
  };
  pack.addEventListener('pointerover', over);
  pack.addEventListener('focusin', e => { if (!touch && (e.target as Element).matches(':focus-visible')) over(e); });
  addEventListener('resize', () => { if (open) point(); });

  // Dragging, for a mouse and a finger alike: in the open bag, and out of the bar into the world.
  const press = (e: PointerEvent) => {
    touch = e.pointerType !== 'mouse'; swallow = false;
    const place = (e.target as Element).closest<HTMLElement>('[data-item], [data-slot]'), data = place?.dataset;
    if (!data || e.button !== 0 || drag) return;
    const from = data.slot ? Number(data.slot) : null, item = from === null ? data.item : bar[from];
    if (isItemId(item)) drag = { item, from, id: e.pointerId, x: e.clientX, y: e.clientY, wide: place?.querySelector(':scope > :is(img, .no-picture)')?.getBoundingClientRect().width ?? 48, moving: false };
  };
  pack.addEventListener('pointerdown', press); hotbar.addEventListener('pointerdown', press);
  const slotAt = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(open ? '#bag :is([data-slot], [data-wear])' : '#hotbar [data-slot]') ?? null;
  /** Whether the pointer is over the world, with no button or panel in between. */
  const outside = (e: PointerEvent) => !open && document.elementFromPoint(e.clientX, e.clientY)?.id === 'view';
  const light = (slot: HTMLElement | null) => { for (const s of (open ? pack : hotbar).querySelectorAll('.slot')) s.classList.toggle('over', s === slot); };
  addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG) return;
      picked = null; note = ''; draw();
      drag.moving = true;
      const some = open ? 0 : count(drag.item);
      ghost.innerHTML = `${picture(drag.item)}${some > 1 ? `<b class="count">${some}</b>` : ''}${some ? '<em>Drop</em>' : ''}`; ghost.hidden = false;
      ghost.style.setProperty('--wide', `${drag.wide}px`);
      document.body.classList.add('dragging');
    }
    ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    ghost.classList.toggle('falls', outside(e));
    light(slotAt(e));
  });
  function drop() { drag = null; ghost.hidden = true; document.body.classList.remove('dragging'); light(null); }
  const keeps = (item: ItemId) => `Everyone has their own ${ITEMS[item].name}, so you keep yours.`;
  /** Puts all of an item on the ground, for whoever takes it. One that you ran out of only leaves the bar. */
  function putDown(item: ItemId, from: number, e: PointerEvent) {
    if (!count(item)) { move(null, from); return; }
    if (!canPutDown(item)) { app.say(keeps(item)); return; }
    const { x, z } = app.ground(e.clientX, e.clientY);
    app.ask('bag', { drop: item, x, z });
  }
  addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const { item, from, moving } = drag, slot = slotAt(e), falls = outside(e);
    drop();
    if (!moving) return;
    swallow = true; // The click that follows a drag means nothing.
    setTimeout(() => { swallow = false; });
    if (slot?.dataset.wear) wear(item, slot.dataset.wear); else if (slot) move(item, Number(slot.dataset.slot), from !== null); else if (from !== null) { if (open) move(null, from); else if (falls) putDown(item, from, e); }
    draw();
  });
  addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) { drop(); draw(); } });
  // While the bag is open, the keys for walking and fighting must not reach the world behind it.
  addEventListener('keydown', e => {
    if (open && page === 'board' && !(e.ctrlKey || e.metaKey || e.altKey) && boardPage()?.key(e.code, e.repeat)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (open && !/^(KeyI|Escape|Digit[1-9]|Tab)$/.test(e.code)) e.stopImmediatePropagation();
  }, true);

  return {
    welcome() { bar = EMPTY_BAR; chosen = []; placed = null; hand = told = null; old = null; known = new Set(game.recipes); cards = []; drop(); card.hide(); gifts = []; gift.hide(); landed = null; app.hold(null); show(false); },
    changed() {
      for (const id of game.recipes) if (!known.has(id)) { known.add(id); bringUp(id, CARD_AFTER_MS); }
      const item = hand === null ? null : bar[hand] ?? null;
      // Used up, or put away with Escape.
      if (!item || !count(item) || (itemInfo(item).use && app.aimed !== item)) hand = null;
      tell();
      if (picked && !count(picked.item) && picked.from === null) picked = null;
      if (falling && count(falling.item) < falling.had) { note = `You dropped ${falling.had - count(falling.item)} × ${ITEMS[falling.item].name}.`; falling = null; }
      drawSplit();
      draw();
    },
    news(news) {
      const { got, soon, made } = news as { got?: unknown; soon?: boolean; made?: boolean };
      if (isItemId(got)) {
        // Made in the bag: back to the world, where it goes.
        if (made) show(false);
        if (got === 'needle') { begins = true; anyBoard()?.begin(); }
        gifts.push(got); cardAt = performance.now() + (soon ? 0 : CARD_AFTER_MS); draw(); return; }
      // A page made for trying that begins at the board.
      if ((news as { opens?: unknown }).opens === 'board') { page = 'board'; show(true); return; }
      if (!('bar' in (news as object))) return;
      const packed = news as Packed;
      ({ bar, chosen, placed } = packed);
      old = new Set(packed.old);
      draw();
    },
    frame(now, elapsed) {
      const looks = looksNow();
      if (looks !== lookedLike) { lookedLike = looks; draw(); }
      const seconds = Math.min(0.05, elapsed / 1000);
      if ((gifts.length || cards.length) && !card.open && gift.item === null) {
        if (busy() || isVictory()) cardAt = Math.max(cardAt, now + CARD_NEXT_MS);
        else if (now >= cardAt) { if (gifts.length) gift.show(gifts.shift()!); else card.show(cards.splice(0, game.gear ? 6 : 1)); }
      }
      const stage = open && page === 'outfits' ? pack.querySelector<HTMLCanvasElement>('.wearing canvas') : null;
      if (stage) { // It turns around once when it comes up, and then only looks about.
        seenFor += seconds;
        const t = Math.min(1, seenFor / 1.7);
        studio().pose(model(), new Map([[seen, 0.12 + Math.sin(seenFor * 0.7) * 0.25 + (t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0)]]), seconds); studio().draw(seen, stage);
      }
      gift.frame(seconds); card.frame(seconds); leaves.frame(seconds);
    },
    key(code) {
      if (code === 'KeyI') { show(!open); return true; }
      if (code === 'Escape' && parting) { whole(); return true; }
      if (code === 'Escape' && open) { show(false); return true; }
      if (code === 'Escape' && hand !== null) { take(null); return true; }
      const slot = Number(/^Digit([1-9])$/.exec(code)?.[1] ?? 0) - 1;
      if (slot < 0 || slot >= SLOTS) return false;
      if (!open) take(slot); else if (picked) { move(picked.item, slot, picked.from !== null); picked = null; draw(); }
      return true;
    },
  };
};
