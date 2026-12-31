// The shop of the old spirit on its stump (stump-spirit.ts opens it): the Spirit Mount, and the maps that lead to weapons. Its second page is what it knows, in riddles (ui/riddles.ts). On the test page of the maps, E or a click on their board opens it. Every area that you have been to shows its weapon with all that it does, and what the map to its recipe costs.
// The rules are in rules/features/weapon-maps.ts, and which weapon belongs where is in rules/weapon-maps.ts. The signs on the map are in map-places.ts.
import { KEY } from '../../keys';
import type { WeaponMapNews } from '../../../rules/features/weapon-maps';
import { holds, itemInfo, listItems, RECIPES, wearOf, type ItemId, type Items } from '../../../rules/items';
import { alongWith, WEAPON_MAPS, type MapId } from '../../../rules/weapon-maps';
import { fightOf } from '../../fight';
import { HOME } from '../../home';
import { standingOf } from '../../levels';
import { STEED_PRICE } from '../../../rules/steed';
import { isRiddleId, RIDDLE_IDS, RIDDLE_PRICE, type RiddleId } from '../../../rules/riddles';
import { firstRiddle, riddleDetails, riddlePocket } from '../riddles';
import { ownsSteed, steedName } from '../../steed/ride';
import { hands } from '../../hands';
import { handOver, spiritIn, spiritStageOf } from '../../stump-spirit';
import deer from './spirit-deer.webp';
import { BOSS_MAPS, hearWeaponMaps, mapmakerIn, mapsHere, markedOn, placeName, stepOf, type MapStep } from '../../weapon-maps';
import { drawnIn } from '../drawn';
import { hintOf } from '../item-effects';
import { picture } from '../pictures';
import { kindLine, tipBody } from '../tip';
import { withWords } from '../words';
import type { StartScreen } from './screen';
import './weapon-maps.css';

/** In tiles: how close you can look at it, how far you can go until it closes, and how near an angry enemy may be. */
const REACH = 2.6, LEAVES = 5, ANGRY = 5;
/** From the middle of its broad stump. */
const LEAVES_STUMP = 6.5;
/** How high the board is, and how wide a click may miss it. */
const TALL = 1.7, WIDE = 0.8;
/** Something this much higher looks like one tile farther up the ground. Down the screen, along the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };
const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>', ARROW = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M28 9 13 24l15 15M13 24h25"/></svg>', TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 5 5L19 7"/></svg>';
/** The parts of the list, from what you can do now to what is done. Each weapon is in one of them, so that its place alone says how far you are with it. */
const PARTS = [
  { id: 'sold', title: 'For sale', short: 'For sale', steps: ['sold'], sign: '<path d="M4 4h9l8 8-9 9-8-8z"/><circle cx="8.6" cy="8.6" r="1.2"/>' },
  { id: 'own', title: 'On your map', short: 'On map', steps: ['own'], sign: '<path d="M12 21.5c4.6-5 6.8-8.4 6.8-11.5a6.8 6.8 0 0 0-13.6 0c0 3.1 2.2 6.5 6.8 11.5z"/><circle cx="12" cy="10" r="2"/>' },
  { id: 'far', title: 'Not visited yet', short: 'Unknown', steps: ['far'], sign: '<path d="M8.5 9a3.6 3.6 0 1 1 5.6 3c-1.5 1-2.1 1.7-2.1 3.2M12 19.5v.1"/>' },
  { id: 'learned', title: 'Learned', short: 'Learned', steps: ['known', 'made'], sign: '<path d="m5 13 5 5L19 7"/>' },
] as const satisfies readonly { id: string; title: string; short: string; steps: readonly MapStep[]; sign: string }[];
/** What it is made out of that people wear, such as the Willow Bow of a finer bow. */
const buildsOn = (id: MapId): ItemId[] => listItems(RECIPES[id].needs).map(([item]) => item).filter(item => wearOf(item));

type ShopPage = 'things' | 'riddles';
const PAGES = { things: { tab: 'Things', title: 'The finest things', sub: 'A spirit to ride, and maps to where you learn to make weapons.' }, riddles: { tab: 'Knowledge', title: 'What he knows', sub: 'He knows where things are. He won’t make it easy.' } } as const;
/** For the old spirit, whose shop this is. at: who has it open. */
export const mapShop = { isOpen: false, at: null as 'spirit' | 'board' | null, box: null as HTMLElement | null, open(_page: ShopPage = 'things') {}, close() {}, draw() {} };

export const weaponMaps: StartScreen = app => {
  const { game } = app, fight = fightOf(game), box = document.createElement('section');
  let open = false, level = 0, shown: MapId | 'deer' | null = null, page: ShopPage = 'things', riddle: RiddleId | null = null;
  box.id = 'weapon-maps'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Weapon maps');
  box.innerHTML = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"><h2></h2><p class="sub"></p><div class="tabs">${(Object.keys(PAGES) as ShopPage[]).map(id => `<button type="button" data-page="${id}">${PAGES[id].tab}</button>`).join('')}</div><div class="two"><div class="list"></div><div class="one"></div></div></div>`;
  document.getElementById('hud')!.append(box);
  const into = { list: drawnIn(box.querySelector('.list')!), one: drawnIn(box.querySelector('.one')!) };

  /** Whether this is the old spirit's shop, which has the deer too. */
  const sellsDeer = () => mapShop.at === 'spirit';
  const away = () => { const at = sellsDeer() ? spiritIn(game) : mapmakerIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  function show(to: boolean) {
    if (open === to) return;
    open = to; box.hidden = !to; mapShop.isOpen = to; if (!to) mapShop.at = null;
    // Each visit begins with the list on a phone, and beside it with the first one that can be bought.
    if (to) { turn(page); }
  }
  function turn(to: ShopPage) {
    page = to; shown = null; riddle = null;
    box.querySelector<HTMLElement>('.tabs')!.hidden = !sellsDeer();
    for (const tab of box.querySelectorAll<HTMLElement>('[data-page]')) tab.setAttribute('aria-pressed', String(tab.dataset.page === to));
    box.querySelector('h2')!.textContent = sellsDeer() ? PAGES[to].title : 'Weapon maps'; box.querySelector('.sub')!.textContent = sellsDeer() ? PAGES[to].sub : 'Each map marks the place where you learn the recipe.';
    // Which areas you have been to is only asked for here.
    if (to === 'riddles') app.ask('riddles', { open: true });
    draw();
    for (const part of box.querySelectorAll('.list, .tells')) part.scrollTop = 0;
  }
  Object.assign(mapShop, { box, draw, open(to: ShopPage = 'things') { if (open || spiritStageOf(game) !== 'done') return; mapShop.at = 'spirit'; page = to; show(true); }, close() { show(false); } });
  const first = () => (sellsDeer() ? 'deer' as const : firstMap());
  const firstMap = () => mapsHere(game).find(id => stepOf(game, id) === 'sold') ?? mapsHere(game).find(id => stepOf(game, id) !== 'far') ?? null;
  const pocket = (id: MapId, on: boolean) => {
    const step = stepOf(game, id), art = `<i class="art">${picture(id, false, true)}</i>`, { name } = itemInfo(id);
    // What people haven't found yet and what they are done with take less room, because there is nothing to do about them here.
    if (step === 'far') return `<div class="far" role="img" aria-label="Unknown weapon">${art}</div>`;
    const says = step === 'made' ? 'Made' : step === 'known' ? 'Not made yet' : step === 'own' ? 'Go there to learn it' : holds(game.bag, WEAPON_MAPS[id].price) ? 'You can buy this map' : 'Materials missing';
    return `<button type="button" class="${step}" data-map="${id}" aria-pressed="${on}">${art}<span>${step === 'own' || step === 'sold' ? `<small>${placeName(id)}</small>` : ''}<strong>${name}</strong><em class="${says === 'Materials missing' ? 'short' : ''}">${says}</em></span></button>`;
  };
  const signOf = (paths: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const inPart = (steps: readonly MapStep[]) => mapsHere(game).filter(id => steps.includes(stepOf(game, id)));
  /** All parts at a glance, which stays above the list. A press goes to that part. */
  const overview = () => `<nav class="glance">${PARTS.map(({ id, title, short, steps, sign }) => { const n = inPart(steps).length; return `<button type="button" class="${id}" data-part="${id}" aria-label="${title}: ${n}" ${n ? '' : 'disabled'}><span>${signOf(sign)}<b>${n}</b></span>${short}</button>`; }).join('')}</nav>`;
  /** Every part with what is in it. */
  const parts = (now: MapId | 'deer' | null) => PARTS.flatMap(({ id, title, steps, sign }) => {
    const all = inPart(steps);
    // What you can pay for comes first.
    if (id === 'sold') all.sort((a, b) => Number(holds(game.bag, WEAPON_MAPS[b].price)) - Number(holds(game.bag, WEAPON_MAPS[a].price)));
    return all.length ? [`<h3 class="part ${id}">${signOf(sign)}${title}</h3>`, ...(id === 'far' ? ['<p class="part-says">Explore new areas to see these.</p>'] : []), ...all.map(one => pocket(one, one === now))] : [];
  });
  const deerPocket = (on: boolean) => `<button type="button" class="deer ${ownsSteed(game) ? 'own' : 'sold'}" data-map="deer" aria-pressed="${on}"><i class="art"><img src="${deer}" alt="">${ownsSteed(game) ? `<b>${TICK}</b>` : ''}</i><span><small>${ownsSteed(game) && steedName(game) ? 'Spirit Mount' : 'His prize'}</small><strong>${(ownsSteed(game) && steedName(game)) || 'Spirit Mount'}</strong>${ownsSteed(game) ? '<em>Yours</em>' : holds(game.bag, STEED_PRICE) ? '<em class="can">You can buy it</em>' : ''}</span></button>`;
  function deerDetails() {
    const own = ownsSteed(game), how = hands.touch ? 'Tap the whistle' : `Press ${KEY.mount}`, name = own ? steedName(game) : null;
    return `<button type="button" class="back" data-back aria-label="Back to the list">${ARROW}</button><div class="tells mount"><img src="${deer}" alt=""><div><h3>${name ?? 'Spirit Mount'}</h3><p>Carries you fast, over ponds too. Comes with a whistle that calls it from anywhere. Stays away while you fight.</p></div></div><div class="foot">${own ? `<p>It is yours. ${how} to call it and to get off.</p><button type="button" class="buy" data-name>${name ? 'Change its name' : 'Give it a name'}</button>` : `<h4>What he wants for it</h4><ul class="pairs">${rows(STEED_PRICE)}</ul><button type="button" class="buy" data-deer ${holds(game.bag, STEED_PRICE) ? '' : 'disabled'}>Buy the Spirit Mount</button>`}</div>`;
  }
  /** asksHim: with a way to what he knows about it. The card of the mount has no room for that. */
  const rows = (needs: Items, asksHim = false) => listItems(needs).map(([item, of]) => {
    const has = game.bag[item] ?? 0, short = has < of, hint = short ? hintOf(item) : '', asks = short && asksHim && sellsDeer() && isRiddleId(item);
    return `<li class="${short ? 'short' : ''}">${picture(item, false, true)}<span>${itemInfo(item).name}${hint ? `<small>${hint}</small>` : ''}${asks ? `<button type="button" class="where" data-riddle="${item}">Ask him where to find it</button>` : ''}</span><b>${has}/${of}</b></li>`;
  }).join('');
  function details(id: MapId) {
    const step = stepOf(game, id), { boss, price, level } = WEAPON_MAPS[id], on = buildsOn(id), along = alongWith(id).filter(one => one !== id);
    const about = `<header>${picture(id, false, true)}<div><h3>${itemInfo(id).name}</h3><p>${kindLine(id)}</p>${on.length ? `<p>Builds on: ${on.map(item => itemInfo(item).name).join(', ')}</p>` : ''}</div></header>`, tells = `<div class="tip-text">${withWords(tipBody(id, false))}</div>`;
    const learned = step === 'known' || step === 'made', needs = learned ? `<h4>What the recipe needs</h4><ul>${rows(RECIPES[id].needs, true)}</ul>` : '';
    // Always in view below what scrolls, because it is what people came for.
    const foot = learned ? `<p>${step === 'made' ? 'You have made it.' : 'You know the recipe. Craft it at a workbench.'}</p>`
      : step === 'own' ? `<p>${boss ? `The place is marked on your map. ${BOSS_MAPS[boss].task}` : `The puzzle is marked with this picture on your map, in ${placeName(id).replace(/^The /, 'the ').replace(/^Foot /, 'the foot ')}. Solve it to learn the recipe.`}</p><button type="button" class="buy" data-opens-map="${id}">Show it on the map</button>`
      : `${along.length ? `<p>The same map leads to the ${along.map(one => itemInfo(one).name).join(', ')}.</p>` : ''}<h4>Price of the map</h4><ul>${rows(price, true)}</ul>${standingOf(game).level < level ? `<p class="danger">It’s dangerous there. Level ${level} would be about right.</p>` : ''}<button type="button" class="buy" data-buy="${id}" ${step === 'sold' && holds(game.bag, price) ? '' : 'disabled'}>Buy the map</button>`;
    return `<button type="button" class="back" data-back aria-label="Back to all maps">${ARROW}</button><div class="tells">${about}${needs}${tells}</div><div class="foot">${foot}</div>`;
  }
  function draw() {
    if (!open) return;
    if (page === 'riddles') {
      const now = riddle ?? firstRiddle(game);
      into.list.draw(RIDDLE_IDS.map(id => riddlePocket(game, id, id === now, TICK)));
      into.one.draw([`<article>${riddleDetails(game, now, `<button type="button" class="back" data-back aria-label="Back to the list">${ARROW}</button>`, rows(RIDDLE_PRICE))}</article>`]);
      box.classList.toggle('picked', riddle !== null);
      return;
    }
    const now = shown ?? first();
    into.list.draw([overview(), ...(sellsDeer() ? [deerPocket(now === 'deer')] : []), ...parts(now)]);
    into.one.draw([`<article>${now === 'deer' ? deerDetails() : now ? details(now) : '<p class="none">Explore beyond the start, and the weapon of every area that you visit shows here.</p>'}</article>`]);
    box.classList.toggle('picked', shown !== null);
  }
  box.addEventListener('click', e => {
    const on = e.target as Element, id = on.closest<HTMLElement>('[data-map]')?.dataset.map, buy = on.closest<HTMLElement>('[data-buy]')?.dataset.buy;
    const about = on.closest<HTMLElement>('[data-riddle]')?.dataset.riddle, asks = on.closest<HTMLElement>('[data-ask]')?.dataset.ask, tab = on.closest<HTMLElement>('[data-page]')?.dataset.page, part = on.closest<HTMLElement>('[data-part]')?.dataset.part;
    if (on.closest('.shut')) show(false);
    else if (part) { const list = box.querySelector<HTMLElement>('.list')!; list.scrollTop += list.querySelector(`.part.${part}`)!.getBoundingClientRect().top - list.querySelector('.glance')!.getBoundingClientRect().bottom - 6; }
    else if (tab) turn(tab as ShopPage);
    else if (isRiddleId(asks)) { riddle = asks; app.ask('riddles', { buy: asks }); }
    else if (isRiddleId(about)) { if (page !== 'riddles') turn('riddles'); riddle = about; draw(); }
    else if (on.closest('[data-deer]')) app.ask('steed', { buy: true });
    else if (on.closest('[data-name]')) handOver.renames();
    else if (buy) { shown = buy as MapId; app.ask('weaponMaps', { buy }); }
    else if (on.closest('[data-opens-map]')) { const to = on.closest<HTMLElement>('[data-opens-map]')!.dataset.opensMap as MapId, at = markedOn(game).find(m => m.all.includes(to)); show(false); HOME.map(true, at && { x: at.x, z: at.z, name: at.all.map(one => itemInfo(one).name).join(' and ') }); }
    else if (on.closest('[data-back]')) { shown = null; riddle = null; draw(); }
    else if (id) { shown = id as MapId | 'deer'; draw(); }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });

  const click = (x: number, z: number) => {
    const at = mapmakerIn(game);
    if (!at || sellsDeer() || away() > REACH || isBusy() || ![0, 0.6, 1.2, TALL].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < WIDE)) return false;
    page = 'things'; show(!open);
    return true;
  };
  return {
    welcome() { show(false); },
    changed: draw,
    news(news) {
      const was = shown && shown !== 'deer' ? stepOf(game, shown) : null;
      hearWeaponMaps(game, news as WeaponMapNews); draw();
      // A map that you have just bought moves to another part of the list, which then shows it there.
      if (open && shown && shown !== 'deer' && stepOf(game, shown) !== was) box.querySelector(`[data-map="${shown}"]`)?.scrollIntoView({ block: 'center' });
    },
    key(code) { if (!open || code !== 'Escape') return false; show(false); return true; },
    frame() {
      // One of the menus was opened by its key, which would lie behind the shop.
      if (open && document.getElementById('bag')?.hidden === false) show(false);
      // A new level comes with news of its own.
      if (open && level !== standingOf(game).level) { level = standingOf(game).level; draw(); }
      if (open && (away() > (sellsDeer() ? LEAVES_STUMP : LEAVES) || fight.isDown)) show(false);
    },
    offer() {
      const at = mapmakerIn(game), far = away();
      return at && !sellsDeer() && far < REACH && !isBusy() ? { word: open ? 'Close' : 'Look', name: 'Weapon maps', far, at: { x: at.x, y: TALL + 0.35, z: at.z }, use: () => { page = 'things'; show(!open); }, ...(open ? { sign: box } : {}) } : null;
    },
    press: click,
    tap: click,
  };
};
