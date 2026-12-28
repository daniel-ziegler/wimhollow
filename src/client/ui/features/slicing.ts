// Chopping at a table: you tap the berries, and the table itself (view/slicing/table.ts) shows and counts it. Here are the taps, the small panel under it and the card for the finished salad.
import { TRY } from '../../address';
import { FINE_SALAD, isShining, shining } from '../../../rules/dishes';
import { LONGER, stepOf } from '../../../rules/station';
import { farFrom } from '../../../rules/things';
import { NEEDS, TABLE_REACH, type SlicingNews } from '../../../rules/features/slicing';
import { shortOf } from '../item-effects';
import { isFood } from '../../../rules/food';
import { ITEMS } from '../../../rules/items';
import { boardAt } from '../../view/kitchen';
import { LEVELS, SIZE, type Table } from '../../view/slicing/table';
import { wake } from '../../view/slicing/sounds';
import { tableOf } from '../../view/features/slicing';
import { star } from '../leaves';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import './slicing.css';

const CROSS = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"><path d="m9 9 30 30M39 9 9 39"/></svg>';
const KNIVES = import.meta.glob('../knives/*.webp', { eager: true, import: 'default' });
/** The full bowl shines for this long before the card comes. */
const SHINE_MS = 1500;
const DOWN = Math.SQRT1_2, NEED = NEEDS.starberry;

export const slicing: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const hud = document.getElementById('hud')!, area = document.createElement('div'), panel = document.createElement('div'), card = document.createElement('div');
  area.id = 'chop-area'; area.hidden = true;
  panel.id = 'chop'; panel.hidden = true; panel.tabIndex = -1; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Chopping table');
  panel.innerHTML = `<div class="left"></div><p class="says" role="status"></p><div class="beats" aria-hidden="true"></div><button type="button" class="again" hidden>Chop three berries</button><button type="button" class="shut" aria-label="Leave the table">${CROSS}</button>`;
  card.id = 'chopped'; card.hidden = true; card.tabIndex = -1; card.setAttribute('role', 'dialog');
  hud.append(area, panel, card);
  const get = <T extends HTMLElement = HTMLElement>(what: string) => panel.querySelector<T>(what)!;
  const says = get('.says'), beats = get('.beats'), again = get<HTMLButtonElement>('.again');

  let at: number | null = null, table: Table | null = null, won: Extract<SlicingNews, { done: unknown }>['done'] | null = null, cardAt = 0, level = 0;
  const berries = () => game.bag.starberry ?? 0;
  /** Asks for three berries out of the bag. The round starts when they come. */
  const begin = () => { if (at !== null && berries() >= NEED) app.ask('slicing', { begin: at }); };

  function draw() {
    if (at === null || !table) return;
    const { state } = table, { all, says: about } = LEVELS[level]!, enough = berries() >= NEED;
    get('.left').innerHTML = `${picture('starberry', false, true)}<b>${berries()}</b>`;
    again.hidden = state.busy || state.over || !enough;
    says.textContent = state.ghost ? !state.busy && !enough ? `${state.made ? `${count(state.made)} in your bag. ` : ''}The ghost is out of star berries.` : state.made ? `The haunted sword chops for you. ${count(state.made)} so far.` : about
      : state.over ? state.fine ? all === 1 ? 'One perfect slice!' : 'A lovely, even beat!' : 'All chopped.' : !state.busy && !enough ? `You need three star berries.` : about;
    beats.innerHTML = state.ghost ? '' : Array.from({ length: all }, (_, i) => `<i class="${i < state.beats.length ? state.beats[i] ? 'good' : 'plain' : ''}"></i>`).join('');
    for (const b of panel.querySelectorAll<HTMLElement>('[data-knife]')) b.setAttribute('aria-pressed', String(Number(b.dataset.knife) === level));
  }
  const count = (n: number) => `${n} ${n === 1 ? 'salad' : 'salads'}`;
  function view() {
    const thing = at === null ? undefined : game.land.things.get(at);
    if (!thing) { app.look(null); return; }
    // The panel is below, so the table goes a little above the middle. On a phone held sideways it is on the right.
    const ghost = LEVELS[level]!.id === 'ghost', flat = innerHeight <= 520, tall = innerHeight > innerWidth, down = flat ? (ghost ? -0.45 : 0) : tall ? (ghost ? 0.1 : 0.3) : ghost ? 0.3 : 0.55, aside = flat ? 0.7 : 0;
    const board = table?.group.position ?? thing;
    app.look({ x: board.x + (DOWN * (down + aside) - 0.2) * far, z: board.z + (DOWN * (down - aside) - 0.2) * far, wide: (ghost ? 2.9 : 2.5) * far, deep: (flat ? (ghost ? 2.7 : 2) : ghost ? 4.5 : 3.3) * far, alone: true });
  }
  function inert() { const top = !card.hidden ? card : at !== null ? panel : null; for (const other of hud.children) if (other instanceof HTMLElement) other.inert = top !== null && other !== top && !(top === panel && other === area); top?.focus({ preventScroll: true }); }
  function leave() {
    if (at === null) return;
    app.ask('slicing', { stop: true });
    table?.listen(null);
    at = null; table = null; won = null; cardAt = 0;
    area.hidden = panel.hidden = card.hidden = true;
    document.body.classList.remove('at-table');
    app.look(null); inert();
    (document.activeElement as HTMLElement | null)?.blur();
  }
  function open(id: number) {
    if (at === id) return;
    leave();
    table = tableOf(game, id) ?? null;
    if (!table) return;
    at = id;
    const thing = game.land.things.get(id)!, station = thing.kind === 'cooking_fire';
    const { size, rest } = station ? boardAt(stepOf(thing)) : { size: SIZE, rest: level };
    far = size / SIZE; level = rest;
    helps.hidden = !(station && LEVELS[rest]!.id === 'ghost');
    table.setLevel(level);
    table.listen({
      changed: draw,
      done(fine) { app.ask('slicing', { done: fine ? 'fine' : 'plain' }); cardAt = performance.now() + SHINE_MS; },
      hungry() { begin(); draw(); },
    });
    area.hidden = panel.hidden = false;
    document.body.classList.add('at-table');
    view(); draw(); inert(); begin();
  }
  /** How much closer the view is: the board of a station is smaller. */
  let far = 1;
  function hand(n: number) {
    if (!table || n === level) return;
    app.ask('slicing', { stop: true });
    level = n; won = null; table.clear(); table.setLevel(n); view(); begin(); draw();
  }
  function shows({ item, first }: NonNullable<typeof won>) {
    const boosted = isShining(item), fine = item === FINE_SALAD || item === shining(FINE_SALAD);
    card.classList.toggle('fine', fine || boosted);
    card.setAttribute('aria-label', ITEMS[item].name);
    card.innerHTML = `${first || boosted ? `<b class="new">${boosted ? 'Boosted!' : 'New dish!'}</b>` : ''}<div class="hero"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 76)}" fill="#ffdf86"/><polygon points="${star(14, 82, 65)}" fill="#fff8dc"/></svg>${picture(item, false, true)}</div><h2>${ITEMS[item].name}</h2>
      <p>${shortOf(item)}</p><p class="soft">${boosted ? `Lasts ${LONGER} times as long.` : first ? 'It’s in your recipe book now.' : fine ? 'Your even beat made it better.' : 'An even beat makes it better.'}</p><div class="do"><button type="button" data-do="eat">Eat now</button><button type="button" data-do="keep">Put in bag</button>${berries() >= NEED ? '<button type="button" data-do="more">Chop more</button>' : ''}</div>`;
    card.hidden = false; inert();
  }
  function choose(what: string) {
    const item = won?.item;
    card.hidden = true; won = null;
    if (what === 'more') { inert(); begin(); draw(); return; }
    leave();
    if (what === 'eat' && item && isFood(item)) app.ask('food', { eat: item });
  }

  /** The berry under a point on the screen: the nearest one from side to side, because you aim for its row and not for its middle. */
  function berryNear(x: number) {
    let best = -1, least = Infinity;
    for (let i = 0; i < NEED; i++) { const p = table?.berryAt(i); if (p) { const far = Math.abs(app.onScreen(p).x - x); if (far < least) { least = far; best = i; } } }
    return best;
  }
  const chop = (i: number) => { if (!table || !card.hidden) return; wake(); const { state } = table; if (state.ghost) table.greet(); else if (state.busy) table.chop(i); else if (!state.over) begin(); };
  area.addEventListener('pointerdown', e => {
    if (e.button || !table) return;
    e.preventDefault();
    if (table.state.ghost) { const p = app.onScreen(table.ghostAt()); if (Math.hypot(p.x - e.clientX, p.y - e.clientY) > innerHeight * 0.16) return; }
    chop(berryNear(e.clientX));
  });
  area.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') table?.point(berryNear(e.clientX)); });
  again.addEventListener('click', () => { wake(); begin(); });
  get('.shut').addEventListener('click', leave);
  card.addEventListener('click', e => { const what = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do; if (what) choose(what); });
  // While this is open, no key reaches the world behind it.
  addEventListener('keydown', e => {
    if (at === null || e.ctrlKey || e.metaKey || e.altKey) return;
    e.stopImmediatePropagation();
    const button = document.activeElement instanceof HTMLButtonElement;
    if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) leave();
    else if ((e.code === 'Space' || e.code === 'Enter') && !button) { if (!e.repeat) { if (card.hidden) chop([0, 1, 2].findIndex(i => table?.berryAt(i))); else choose('keep'); } }
    else return;
    e.preventDefault();
  }, true);
  addEventListener('resize', () => { if (at !== null) view(); });

  // At a haunted station you choose who chops.
  const helps = document.createElement('div');
  helps.className = 'knives helps'; helps.hidden = true; helps.setAttribute('role', 'group'); helps.setAttribute('aria-label', 'Who chops');
  helps.innerHTML = ([[4, 'The ghost chops'], [1, 'Chop yourself']] as const).map(([n, word]) => `<button type="button" data-knife="${n}"><img src="${KNIVES[`../knives/${LEVELS[n]!.id}.webp`] as string}" alt="" draggable="false">${word}</button>`).join('');
  helps.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-knife]'); if (b) { wake(); hand(Number(b.dataset.knife)); b.blur(); } });
  panel.append(helps);

  // Pages made to try cooking let you pick up every knife, because how people get them isn't decided.
  if (TRY.includes('show=cooking')) {
    const row = document.createElement('div');
    row.className = 'knives'; row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'Knives to try');
    row.innerHTML = LEVELS.map((l, i) => `<button type="button" data-knife="${i}"><img src="${KNIVES[`../knives/${l.id}.webp`] as string}" alt="" draggable="false">${l.name}</button>`).join('');
    row.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-knife]'); if (b) { wake(); hand(Number(b.dataset.knife)); b.blur(); } });
    panel.append(row);
  }

  return {
    welcome() { leave(); },
    changed: draw,
    news(news) {
      const now = news as SlicingNews;
      if ('open' in now) open(now.open);
      else if ('begin' in now) { if (now.begin === at && table) table.round(); else app.ask('slicing', { stop: true }); }
      else if (now.done.table === at && table && !table.state.ghost) won = now.done;
      else if (at === null) app.say(`${ITEMS[now.done.item].name} added to your bag`);
    },
    frame(now) {
      if (at === null || !table) return;
      const thing = game.land.things.get(at), { x, z } = game.position;
      if (!thing || farFrom(thing, { x, z }) > TABLE_REACH + 1 || tableOf(game, at) !== table) { leave(); return; }
      if (won && card.hidden && now > cardAt) shows(won);
      const { state } = table, next = beats.children[state.taps];
      next?.classList.toggle('now', state.onBeat);
    },
    still: () => at !== null,
  };
};
