// The shop of the old spirit on its stump (stump-spirit.ts opens it): the Homeward Button, for whoever has built a home, and the maps that lead to weapons. Its second page is what it knows, in riddles (ui/riddles.ts). On the test page of the maps, E or a click on their board opens it. Every area that you have been to shows its weapon with all that it does, and what the map to its recipe costs.
// The rules are in rules/features/weapon-maps.ts, and which weapon belongs where is in rules/weapon-maps.ts. The signs on the map are in map-places.ts.
import { KEY } from '../../keys';
import type { WeaponMapNews } from '../../../rules/features/weapon-maps';
import { holds, itemInfo, listItems, RECIPES, wearOf, type ItemId, type Items } from '../../../rules/items';
import { alongWith, BIOMES, opensAt, WEAPON_MAPS, type BiomeId, type MapId } from '../../../rules/weapon-maps';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { HOME } from '../../home';
import { standingOf } from '../../levels';
import { MOVES } from '../../../rules/features/homeward';
import { WARES } from '../../../rules/features/trader';
import { isRiddleId, RIDDLE_IDS, RIDDLE_PRICE, type RiddleId } from '../../../rules/riddles';
import { firstRiddle, riddleDetails, riddlePocket } from '../riddles';
import { firstShown, isShown, lessonDetails, patchDetails, patchList, TEACHER, type Shown } from '../patch-teacher';
import { isLesson, type Lesson } from '../../../rules/patch-ways';
import { teacherIn } from '../../patch-teacher';
import { hands } from '../../hands';
import { spiritIn, spiritStageOf } from '../../stump-spirit';
import { BOSS_MAPS, hearWeaponMaps, mapmakerIn, mapsHere, placeName, priceNow, stepOf, weaponMapsOf, type MapStep } from '../../weapon-maps';
import { drawnIn } from '../drawn';
import { hintOf } from '../item-effects';
import { mapPaper } from '../map-paper';
import { picture } from '../pictures';
import { kindLine, tipBody } from '../tip';
import { withWords } from '../words';
import type { StartScreen } from './screen';
import { sizable } from '../sizable';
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
/** The order of the list, from what you can do now to what is done. */
const ORDER: readonly MapStep[] = ['sold', 'own', 'far'];
/** The maps that somebody still has something to do with. What they have learned is gone from the list, because Tobias asked for that. The recipe book has it. */
const openMaps = (game: Game): MapId[] => mapsHere(game).filter(id => ORDER.includes(stepOf(game, id)) && !isLater(game, id));
/** Of the pendants that wait for a level, only the next one shows. */
const isLater = (game: Game, id: MapId) => { const at = opensAt(id); return at !== null && stepOf(game, id) === 'far' && mapsHere(game).some(other => { const from = opensAt(other); return from !== null && from < at && stepOf(game, other) === 'far'; }); };
/** The first place that somebody still has to visit before he sells this map, as it reads within a sentence. */
const visitFirst = (id: MapId, been: ReadonlySet<BiomeId>): string => { const place = WEAPON_MAPS[id].needs.find(one => !been.has(one)); return place ? BIOMES[place].replace(/^The /, 'the ').replace(/^Foot /, 'the Foot ') : 'its region'; };
/** What it is made out of that people wear, such as the Willow Bow of a finer bow. */
const buildsOn = (id: MapId): ItemId[] => listItems(RECIPES[id].needs).map(([item]) => item).filter(item => wearOf(item));

type ShopPage = 'things' | 'riddles';
const PAGES = { things: { tab: 'Things', title: 'The finest things', sub: 'A way home, and maps to where you learn to make weapons.' }, riddles: { tab: 'Knowledge', title: 'What he knows', sub: 'He knows where things are. He won’t make it easy.' } } as const;
/** For the old spirit, whose shop this is. at: who has it open. */
export const mapShop = { isOpen: false, at: null as 'spirit' | 'board' | 'teacher' | null, box: null as HTMLElement | null, open(_page: ShopPage = 'things') {}, /** The list of the teacher of patches, in the same window (ui/patch-teacher.ts). */ teaches() {}, /** Set by features/patch-teacher.ts: begins that lesson. */ learns(_lesson: Lesson) {}, /** A practice is open. */ practises: false, close() {}, draw() {} };

export const weaponMaps: StartScreen = app => {
  const { game } = app, fight = fightOf(game), box = document.createElement('section');
  let open = false, level = 0, shown: MapId | 'button' | null = null, page: ShopPage = 'things', riddle: RiddleId | null = null, patch: Shown | null = null;
  box.id = 'weapon-maps'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Weapon maps');
  box.innerHTML = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"><h2></h2><p class="sub"></p><div class="tabs">${(Object.keys(PAGES) as ShopPage[]).map(id => `<button type="button" data-page="${id}">${PAGES[id].tab}</button>`).join('')}</div><div class="two"><div class="list"></div><div class="one"></div></div></div>`;
  document.getElementById('hud')!.append(box);
  sizable(box, { name: 'maps', least: { w: 22, h: 24 } });
  const into = { list: drawnIn(box.querySelector('.list')!), one: drawnIn(box.querySelector('.one')!) };

  /** Whether this is the old spirit's shop, which has the Homeward Button too. */
  const sellsButton = () => mapShop.at === 'spirit', teaches = () => mapShop.at === 'teacher';
  const away = () => { const at = sellsButton() ? spiritIn(game) : teaches() ? teacherIn(game) : mapmakerIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  function show(to: boolean) {
    if (open === to) return;
    open = to; box.hidden = !to; mapShop.isOpen = to; if (!to) mapShop.at = null;
    // Each visit begins with the list on a phone, and beside it with the first one that can be bought.
    if (to) { turn(page); }
  }
  function turn(to: ShopPage) {
    page = to; shown = null; riddle = null; patch = null;
    box.querySelector<HTMLElement>('.tabs')!.hidden = !sellsButton();
    for (const tab of box.querySelectorAll<HTMLElement>('[data-page]')) tab.setAttribute('aria-pressed', String(tab.dataset.page === to));
    box.querySelector('h2')!.textContent = sellsButton() ? PAGES[to].title : 'Weapon maps'; box.querySelector('.sub')!.textContent = sellsButton() ? PAGES[to].sub : 'Each map marks the place where you learn the recipe.';
    if (teaches()) { box.querySelector('h2')!.textContent = TEACHER.title; box.querySelector('.sub')!.textContent = TEACHER.sub; }
    // Which areas you have been to is only asked for here.
    if (to === 'riddles') app.ask('riddles', { open: true });
    draw();
    for (const part of box.querySelectorAll('.list, .tells')) part.scrollTop = 0;
  }
  Object.assign(mapShop, { box, draw, open(to: ShopPage = 'things') { if (open || spiritStageOf(game) !== 'done') return; mapShop.at = 'spirit'; page = to; show(true); }, teaches() { if (open) return; mapShop.at = 'teacher'; page = 'things'; show(true); }, close() { show(false); } });
  const first = () => (sellsButton() && !game.bag.homeward_button ? 'button' as const : firstMap() ?? (sellsButton() ? 'button' as const : null));
  const firstMap = () => openMaps(game).find(id => stepOf(game, id) === 'sold') ?? openMaps(game).find(id => stepOf(game, id) === 'own') ?? null;
  const pocket = (id: MapId, on: boolean) => {
    const step = stepOf(game, id), art = `<i class="art">${mapPaper(id)}</i>`;
    // Every card has the same shape. How far you are with it shows in its colors and its last line.
    if (step === 'far' && opensAt(id) !== null) return `<button type="button" class="far" data-far="${id}" disabled>${art}<span><strong>${itemInfo(id).name}</strong><em>From level ${opensAt(id)}</em></span></button>`;
    if (step === 'far') return `<button type="button" class="far" data-far="${id}" disabled>${art}<span><strong>???</strong><em>Visit ${visitFirst(id, weaponMapsOf(game).been)} first</em></span></button>`;
    const says = step === 'own' ? 'On your map' : holds(game.bag, priceNow(game, id)) ? listItems(priceNow(game, id)).length ? 'You can buy this map' : 'Free for you' : 'Materials missing';
    return `<button type="button" class="${step}" data-map="${id}" aria-pressed="${on}">${art}<span><small>${placeName(id)}</small><strong>${itemInfo(id).name}</strong><em class="${says === 'Materials missing' ? 'short' : ''}">${says}</em></span></button>`;
  };
  /** All that are left, and of those for sale first what you can pay for. */
  const pockets = (now: MapId | 'button' | null) => {
    const rank = (id: MapId) => { const step = stepOf(game, id); return ORDER.indexOf(step) * 2 + Number(step === 'sold' && !holds(game.bag, priceNow(game, id))); };
    const left = openMaps(game).sort((a, b) => rank(a) - rank(b));
    return left.length ? left.map(id => pocket(id, id === now)) : ['<p class="none">“No maps left for you. You’ve learned them all. Hmph. Well done.”</p>'];
  };
  /** You pay for the Homeward Button. */
  let buying = false;
  const PRICE: Items = WARES.homeward_button[0], choose = (why: 'first' | 'moves') => { HOME.begin(why); show(false); };
  const hasHome = () => HOME.built;
  HOME.heard.push(() => draw());
  function buttonPocket(on: boolean) {
    const own = Boolean(game.bag.homeward_button), says = own ? '<em>Yours</em>' : !hasHome() ? '<em class="short">Build a home first</em>' : holds(game.bag, PRICE) ? '<em class="can">You can buy it</em>' : '<em class="short">Materials missing</em>';
    return `<button type="button" class="homes ${own ? 'own' : 'sold'}" data-map="button" aria-pressed="${on}"><i class="art">${picture('homeward_button', false, true)}${own ? `<b>${TICK}</b>` : ''}</i><span><strong>Homeward Button</strong>${says}</span></button>`;
  }
  function buttonDetails() {
    const own = Boolean(game.bag.homeward_button), how = hands.touch ? 'Tap it beside your bag' : `Press ${KEY.home}`;
    const foot = !own ? `${hasHome() ? '' : '<p class="first">First build a home: a floor, walls and a door.</p>'}<h4>What he wants for it</h4><ul class="pairs">${rows(PRICE)}</ul><button type="button" class="buy" data-button ${hasHome() && holds(game.bag, PRICE) ? '' : 'disabled'}>Buy the Homeward Button</button>`
      : HOME.at ? `<p>It is yours. ${how} to go home.</p><h4>What he wants for moving your home</h4><ul class="pairs">${rows(MOVES)}</ul><button type="button" class="buy" data-home="moves" ${holds(game.bag, MOVES) ? '' : 'disabled'}>Move home</button>`
      : `<p>It is yours. ${how} to go home.</p><button type="button" class="buy" data-home="first">Choose home</button>`;
    return `<button type="button" class="back" data-back aria-label="Back to the list">${ARROW}</button><div class="tells homes"><i>${picture('homeward_button', false, true)}</i><div><h3>Homeward Button</h3><p>Takes you home from anywhere, if you stand still for a moment. It never wears out and takes no room.</p></div></div><div class="foot">${foot}</div>`;
  }
  /** asksHim: with a way to what he knows about it. */
  const rows = (needs: Items, asksHim = false) => listItems(needs).map(([item, of]) => {
    const has = game.bag[item] ?? 0, short = has < of, hint = short ? hintOf(item) : '', asks = short && asksHim && sellsButton() && isRiddleId(item);
    return `<li class="${short ? 'short' : ''}">${picture(item, false, true)}<span>${itemInfo(item).name}${hint ? `<small>${hint}</small>` : ''}${asks ? `<button type="button" class="where" data-riddle="${item}">Ask him where to find it</button>` : ''}</span><b>${has}/${of}</b></li>`;
  }).join('');
  function details(id: MapId) {
    const step = stepOf(game, id), { boss, level } = WEAPON_MAPS[id], price = priceNow(game, id), on = buildsOn(id), along = alongWith(id).filter(one => one !== id);
    const about = `<header>${mapPaper(id)}<div><h3>Map to the ${itemInfo(id).name}</h3><div class="leads-to">${picture(id, false, true)}<div><p>${kindLine(id)}</p>${on.length ? `<p>Builds on: ${on.map(item => itemInfo(item).name).join(', ')}</p>` : ''}</div></div></div></header>`, tells = `<div class="tip-text">${withWords(tipBody(id, false))}</div>`;
    // Always in view below what scrolls, because it is what people came for.
    const foot = step === 'own' ? `<p>${boss ? `The place is marked on your map. ${BOSS_MAPS[boss].task}` : `The puzzle is marked with the weapon on your map, in ${placeName(id).replace(/^The /, 'the ').replace(/^Foot /, 'the foot ')}. Solve it to learn the recipe.`}</p><button type="button" class="buy" data-opens-map>Show it on the map</button>`
      : `${along.length ? `<p>The same map leads to the ${along.map(one => itemInfo(one).name).join(', ')}.</p>` : ''}${listItems(price).length ? `<h4>Price of the map</h4><ul>${rows(price, true)}</ul>` : '<p>“Your first pendant? Take the map. Just take it.” You pay nothing for this one.</p>'}${standingOf(game).level < level ? `<p class="danger">It’s dangerous there. Level ${level} would be about right.</p>` : ''}<button type="button" class="buy" data-buy="${id}" ${step === 'sold' && holds(game.bag, price) ? '' : 'disabled'}>${listItems(price).length ? 'Buy' : 'Take'} the map</button>`;
    return `<button type="button" class="back" data-back aria-label="Back to all maps">${ARROW}</button><div class="tells">${about}${tells}</div><div class="foot">${foot}</div>`;
  }
  function draw() {
    if (!open) return;
    if (teaches()) {
      const now = patch && isShown(game, patch) ? patch : firstShown(game), back = `<button type="button" class="back" data-back aria-label="Back to the list">${ARROW}</button>`;
      into.list.draw(patchList(game, now));
      into.one.draw([`<article>${isLesson(now) ? lessonDetails(game, now, back) : patchDetails(game, now, back, rows)}</article>`]);
      box.classList.toggle('picked', patch !== null && now === patch);
      return;
    }
    if (page === 'riddles') {
      const now = riddle ?? firstRiddle(game);
      into.list.draw(RIDDLE_IDS.map(id => riddlePocket(game, id, id === now, TICK)));
      into.one.draw([`<article>${riddleDetails(game, now, `<button type="button" class="back" data-back aria-label="Back to the list">${ARROW}</button>`, rows(RIDDLE_PRICE))}</article>`]);
      box.classList.toggle('picked', riddle !== null);
      return;
    }
    // Learned while the shop is open, it goes from the list too.
    if (shown && shown !== 'button' && !openMaps(game).includes(shown)) shown = null;
    const now = shown ?? first();
    into.list.draw([...(sellsButton() ? [buttonPocket(now === 'button')] : []), ...pockets(now)]);
    into.one.draw([`<article>${now === 'button' ? buttonDetails() : now ? details(now) : mapsHere(game).length && !openMaps(game).length ? '<p class="none">What you have learned is in your recipe book.</p>' : '<p class="none">Explore beyond the start, and the weapon of every area that you visit shows here.</p>'}</article>`]);
    box.classList.toggle('picked', shown !== null);
  }
  box.addEventListener('click', e => {
    const on = e.target as Element, id = on.closest<HTMLElement>('[data-map]')?.dataset.map, buy = on.closest<HTMLElement>('[data-buy]')?.dataset.buy;
    const about = on.closest<HTMLElement>('[data-riddle]')?.dataset.riddle, asks = on.closest<HTMLElement>('[data-ask]')?.dataset.ask, tab = on.closest<HTMLElement>('[data-page]')?.dataset.page;
    const moves = on.closest<HTMLElement>('[data-home]')?.dataset.home;
    const sews = on.closest<HTMLElement>('[data-sew]')?.dataset.sew, picks = on.closest<HTMLElement>('[data-patch]')?.dataset.patch, lesson = on.closest<HTMLElement>('[data-lesson]')?.dataset.lesson;
    if (on.closest('.shut')) show(false);
    else if (sews) app.ask('patchTeacher', { sew: sews });
    else if (picks) { patch = picks as Shown; draw(); }
    else if (isLesson(lesson)) mapShop.learns(lesson);
    else if (tab) turn(tab as ShopPage);
    else if (isRiddleId(asks)) { riddle = asks; app.ask('riddles', { buy: asks }); }
    else if (isRiddleId(about)) { if (page !== 'riddles') turn('riddles'); riddle = about; draw(); }
    else if (on.closest('[data-button]')) { buying = true; app.ask('trader', { trade: 'homeward_button', has: 0 }); }
    else if (moves) choose(moves === 'moves' ? 'moves' : 'first');
    else if (buy) { shown = buy as MapId; app.ask('weaponMaps', { buy }); }
    else if (on.closest('[data-opens-map]')) { show(false); HOME.map(true); }
    else if (on.closest('[data-back]')) { shown = null; riddle = null; patch = null; draw(); }
    else if (id) { shown = id as MapId | 'button'; draw(); }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });

  const click = (x: number, z: number) => {
    const at = mapmakerIn(game);
    if (!at || sellsButton() || away() > REACH || isBusy() || ![0, 0.6, 1.2, TALL].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < WIDE)) return false;
    page = 'things'; show(!open);
    return true;
  };
  return {
    welcome() { buying = false; show(false); },
    // Right after they pay they choose where it takes them, and then it flies to its place beside the bar.
    changed() { if (buying && open && game.bag.homeward_button) { buying = false; HOME.isNew = true; choose('first'); } else draw(); },
    news(news) {
      const was = shown && shown !== 'button' ? stepOf(game, shown) : null;
      hearWeaponMaps(game, news as WeaponMapNews); draw();
      // A map that you have just bought moves down in the list, which then shows it there.
      if (open && shown && shown !== 'button' && stepOf(game, shown) !== was) box.querySelector(`[data-map="${shown}"]`)?.scrollIntoView({ block: 'center' });
    },
    key(code) { if (!open || code !== 'Escape') return false; show(false); return true; },
    frame() {
      // One of the menus was opened by its key, which would lie behind the shop.
      if (open && document.getElementById('bag')?.hidden === false) show(false);
      // A new level comes with news of its own.
      if (open && level !== standingOf(game).level) { level = standingOf(game).level; draw(); }
      if (open && (away() > (sellsButton() ? LEAVES_STUMP : LEAVES) || fight.isDown)) show(false);
    },
    offer() {
      const at = mapmakerIn(game), far = away();
      return at && !sellsButton() && far < REACH && !isBusy() ? { word: open ? 'Close' : 'Look', name: 'Weapon maps', far, at: { x: at.x, y: TALL + 0.35, z: at.z }, use: () => { page = 'things'; show(!open); }, ...(open ? { sign: box } : {}) } : null;
    },
    press: click,
    tap: click,
  };
};
