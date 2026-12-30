// The page of the wish list, on trial in the lab: pick what you want, see what it takes and where that is. When a wish comes true, up to three things to want next show at the bottom, and nobody has to take one.
// What can be wished for is in client/wanted.ts. The button and page have the look of the page of builds (builds.css).
import { isSure, SURE, WHERE } from '../../../rules/builds';
import { ITEMS } from '../../../rules/items';
import { buildsNow } from '../../builds';
import { hasOf, isReady, offersAfter, wanted, wishesOf, type Wish } from '../../wanted';
import { drawnIn } from '../drawn';
import { kept } from '../pane';
import { picture } from '../pictures';
import { side, type App } from './screen';
import { STONE } from './trader';
import './builds.css';
import './wanted.css';

const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';
/** How long the offers stay for whoever doesn't look at them, in milliseconds. */
const OFFERS_MS = 30_000;
const TIMES = { birch: 'green trees', redwood: 'birches', oak: 'purple trees', stone: 'rocks', amber: 'amber rocks', dawnsilver: 'silver rocks', rose_quartz: 'rose quartz rocks', nightglass: 'nightglass rocks', golden: 'Golden Trees', moon: 'Moon Trees', ember: 'Ember Pines' } as const;

export function wishList({ game }: App) {
  const page = document.createElement('section'), way = document.createElement('button'), next = document.createElement('section'), hud = document.getElementById('hud')!;
  page.id = 'wishes'; page.className = 'wish-page'; page.hidden = true; page.setAttribute('role', 'dialog'); page.setAttribute('aria-label', 'Wish list');
  page.innerHTML = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"></div>`;
  next.id = 'wish-next'; next.hidden = true; next.setAttribute('aria-label', 'What next?');
  way.id = 'wishes-way'; way.type = 'button'; way.hidden = true; way.innerHTML = `${picture('deeper_backpack')}<span>Wish list</span>`;
  hud.append(page, next); side().append(way);
  const body = drawnIn(page.querySelector('.in')!);
  for (const id of kept.read<string[]>('wishes') ?? []) wanted.ids.add(id);
  /** What was picked and still open when last looked, by id. */
  let had = new Map<string, Wish>(), opened: string | null = null, hides = 0, began = false, looked = 0;
  /** What the offers on show are for, and which they are. */
  let shown: { readonly done: Wish | null; readonly ids: readonly string[] } = { done: null, ids: [] };

  const art = ({ item }: Wish) => (item ? picture(item) : STONE);
  const keep = () => kept.write('wishes', [...wanted.ids]);
  const needs = (wish: Wish) => `<ul>${wish.needs.map(([item, of]) => {
    const has = hasOf(game, item, of), left = isSure(item) && has < of ? buildsNow.left[item] : undefined;
    return `<li class="${has < of ? '' : 'has'}">${picture(item)}<b>${has}/${of}</b><span>${ITEMS[item].name}<small>${WHERE[item] ?? ''}${left && isSure(item) ? `<em>Sure after ${left} more ${TIMES[SURE[item].of]}</em>` : ''}</small></span></li>`;
  }).join('')}</ul>`;
  const card = (wish: Wish) => {
    const on = wanted.ids.has(wish.id), open = on || opened === wish.id, ready = isReady(game, wish), got = wish.needs.filter(([item, of]) => hasOf(game, item, of) === of).length;
    const state = wish.hint ? '' : ready ? `<em>${wish.from === 'ondalo' ? 'Ready at Ondalo' : 'Ready to craft'}</em>` : open ? '' : `<small>${got} of ${wish.needs.length}</small>`;
    return `<article class="${on ? 'on' : ''}${wish.hint ? ' unknown' : ''}"><button type="button" class="head" data-open="${wish.id}" aria-expanded="${open}"><span class="art">${art(wish)}</span><span class="what"><b>${wish.name}${state}</b><span>${wish.gets}</span></span></button>${open ? wish.hint ? `<p class="how">${wish.hint.text}</p>` : needs(wish) : ''}${open ? `<button type="button" class="pick" data-want="${wish.id}" aria-pressed="${on}">${on ? 'Take off my list' : 'I want this'}</button>` : ''}</article>`;
  };
  const draw = () => {
    const on = buildsNow.on && buildsNow.wishes;
    way.hidden = !on; if (!on) { page.hidden = true; next.hidden = true; }
    if (page.hidden) return;
    const all = wishesOf(game), mine = all.filter(w => wanted.ids.has(w.id)), rest = all.filter(w => !wanted.ids.has(w.id));
    body.draw(['<h2>Wish list</h2>', `<div class="list">${mine.length ? mine.map(card).join('') : '<p class="note">Pick something you want. Its next step goes on your goals and your map, and you can take it off at any time.</p>'}</div>`, `<h3>${mine.length ? 'More to wish for' : 'To wish for'}</h3>`, `<div class="list">${rest.map(card).join('')}</div>`]);
  };
  const open = (is: boolean) => { page.hidden = !is; if (is) next.hidden = true; way.setAttribute('aria-expanded', String(is)); draw(); };
  /** done: what came true, or null for whoever has just arrived and wants nothing yet. */
  const offer = (done: Wish | null) => {
    const offers = offersAfter(game, done?.id ?? null);
    if (!done && !offers.length) { next.hidden = true; return; }
    shown = { done, ids: offers.map(o => o.wish.id) };
    next.innerHTML = `<button type="button" class="shut" aria-label="Nothing for now">${CROSS}</button>${done ? `<p class="came">${art(done)}<span><b>${done.name}</b>is yours</span></p>` : ''}${offers.length ? `<h3>${done ? 'What next?' : 'What do you want?'}</h3><div>${offers.map(({ wish, why }) => `<button type="button" data-want="${wish.id}"><span class="art">${art(wish)}</span><b>${wish.name}</b><span>${why}</span></button>`).join('')}</div><button type="button" class="whole">Show me everything</button>` : ''}`;
    next.hidden = false; page.hidden = true; clearTimeout(hides); hides = window.setTimeout(() => { next.hidden = true; }, OFFERS_MS);
  };
  /** Whether a wish came true since the last look. */
  const look = () => {
    if (!buildsNow.on || !buildsNow.wishes) return;
    const all = new Map(wishesOf(game).map(w => [w.id, w])), came = [...had.values()].filter(w => !all.has(w.id));
    for (const { id } of came) wanted.ids.delete(id);
    had = new Map([...all].filter(([id]) => wanted.ids.has(id)));
    if (came.length) { keep(); offer(came[0]!); }
  };
  const pressed = (e: Event) => {
    const on = e.target as Element, want = on.closest<HTMLElement>('[data-want]')?.dataset.want, shows = on.closest<HTMLElement>('[data-open]')?.dataset.open;
    if (on.closest('.whole')) open(true);
    else if (on.closest('.shut')) { next.hidden = true; open(false); }
    else if (want) { if (!wanted.ids.delete(want)) wanted.ids.add(want); next.hidden = true; keep(); look(); draw(); }
    else if (shows && !wanted.ids.has(shows)) { opened = opened === shows ? null : shows; draw(); }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  };
  page.addEventListener('click', pressed); next.addEventListener('click', pressed);
  way.addEventListener('click', () => { open(page.hidden === true); way.blur(); });
  return {
    draw,
    changed() { look(); draw(); },
    /** Offers can go out of date while they show, such as when waystones turn out to be yours already. Then others take their place. */
    frame(now: number) {
      if (next.hidden || now - looked < 400) return;
      looked = now; const open = new Set(wishesOf(game).map(w => w.id));
      if (shown.ids.some(id => !open.has(id))) offer(shown.done);
    },
    heard() { if (buildsNow.wishes && !had.size) look(); if (buildsNow.wishes && !began) { began = true; if (!wanted.ids.size) offer(null); } draw(); },
    key(code: string) { if (code !== 'Escape' || page.hidden && next.hidden) return false; next.hidden = true; open(false); return true; },
  };
}
