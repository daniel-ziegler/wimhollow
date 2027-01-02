// Trading with Ondalo: a click or tap on it, or E next to it. It says hello in a bubble, and then its wares open. They close when you walk away.
// The rules are in rules/features/trader.ts, and those of the Spirit Mount in steed.ts. On older land it also sells the button that takes you home (homeward.ts), which elsewhere is the old spirit's (weapon-maps.ts).
import { OURS, query } from '../../address';
import { MOVES } from '../../../rules/features/homeward';
import { SLOTS } from '../../../rules/slots';
import { holds, PACK_ITEMS, packOf, spacesIn, itemInfo, listItems, type ItemId, type Items } from '../../../rules/items';
import { isLarger, LESSON_IDS, LESSONS, PACK_PRICES, priceOf, WARES, type Lesson, type Ware } from '../../../rules/features/trader';
import { campsGive, isTreasure, swapsFor, TREASURES, type Treasure } from '../../../rules/features/camp-grounds/treasures';
import { fightOf } from '../../fight';
import { STALL, STALL_IDS, type StallPatch } from '../../../rules/builds';
import { buildsNow } from '../../builds';
import { hasMoonPiece, isMarketEarly, moonDoor } from '../../market';
import { hands } from '../../hands';
import { HOME } from '../../home';
import { KEY } from '../../keys';
import { ownsSteed, steed, steedName } from '../../steed/ride';
import { drawWares, handOver, isTraderShut, MOUNT_BY, sawWares, traderIn } from '../../trader';
import { STEED_PRICE } from '../../../rules/steed';
import { hasSpirit } from '../../../rules/stump-spirit';
import { moments } from '../moments';
import { mountName } from './mount-name';
import deer from './spirit-deer.webp';
import { hasWaystones, priceOf as stonePrice, WAYSTONE_IDS, waystoneOf, type WaystoneId } from '../../../rules/waystones';
import { WAYSTONES_HEARD, waystonesOf } from '../../waystones';
import { PACK_IDS } from '../../../rules/furniture';
import { furnishing } from '../../furnishing';
import { ONDALO } from '../../view/ondalo';
import { askCards, asks, canBring, wishesNow } from '../asks';
import { windowed } from '../pane';
import { furnitureCards, packCard } from '../furniture-cards';
import { picture } from '../pictures';
import { showing } from '../showing';
import { sizable } from '../sizable';
import type { StartScreen } from './screen';
import { overWim } from './wim-bubble';
import './wim.css';
import './trader.css';

/** What it says when you first meet, one after the other. Becca's words. */
const MEETS = ['Oh, another being.', 'I’m Ondalo. I was born of a flower some years back.', 'I wander the world collecting trinkets. Come see them.'];
/** Before the last of those, once for everyone, also for whoever has met it before: Becca wants people to know that its waystone works from the start. */
const STONE_WORKS = () => `See the waystone over there? It’s already awake. ${hands.touch ? 'Open your map and tap it' : 'Press M and click it on your map'}, and you can always come back here.`;
/** Under its wares, while there are waystones that you haven't been to. */
const FARTHER = 'Found a waystone on your way? Come back, and I’ll help you wake it.';
export const ABOUT: Readonly<Record<Ware, string>> = { homeward_button: 'Takes you home from anywhere, if you stand still for a moment. It never wears out and takes no room.' };
/** On trial (`&stall`): what its patches do, and where it says their price is. */
const PATCHES: Readonly<Record<StallPatch, { gets: string; says: string }>> = {
  shadow_patch: { gets: 'Your hits put shadow on enemies.', says: 'It takes moon moss. That grows on the Shelf Stumps.' },
  wind_patch: { gets: 'Your hits put wind on enemies.', says: 'It takes a Whirligill’s feathers. Try the Puffball Field.' },
  lightning_patch: { gets: 'Your hits put lightning on enemies.', says: 'It takes amber. You can break it out of rocks.' },
};
/** The same for its other wares, in fewer words than usual, because it has only a few things out. */
const SHORT: { readonly [I in ItemId]?: { gets: string; says?: string } } = {
  homeward_button: { gets: 'Takes you home from anywhere.', says: 'Glowcaps, please! The Hollow is full of them.' },
  spirit_lamp: { gets: 'No enemies appear where its light falls.', says: 'It shines with glowcaps, from the Mushroom Hollow.' },
};
const CAPS = 'Glowcaps, please. The Mushroom Hollow is full of them.';
/** What it says as it takes something new out of its bag, one after the other. */
const DIGS = ['Wait, there’s something else in here.', 'Oh! I forgot that I had this.', 'And look what was right under it.'];
/** So many things it has out at a time, on trial. Each that you buy brings out the next of these, and then whatever else it has. */
const OUT = 3, FIRST_OUT = ['homeward_button', 'shadow_patch', 'spirit_lamp', 'wind_patch', 'hollow', 'leaf', 'lightning_patch', 'shelves', 'mush'];
export const TEACHES: Readonly<Record<Lesson, string>> = { spirit_lamp: 'A lamp from the old city, to build at a workbench. Its light reaches far, and enemies do not spawn where it falls.' };
/** What it says once you have it. */
const YOURS: Readonly<Record<Ware, string>> = { get homeward_button() { return hands.touch ? 'Yours. Tap it beside your bag to go home.' : 'Yours. Press H to go home.'; } };
const GIFT = 'This is something I found in the forest. Not sure it has any use.';
/** Where it comes from, on a page of its own beside its wares. Becca's story. */
const WHO = ['I woke up in a flower, some years back. Nobody was there to say good morning.', 'So I started walking, and picked up whatever I found.', 'Now my bag is full, and I like company. So I trade.'];
/** How long nothing shows after its wares close, before it speaks of the gift. Becca asked for half a second, so that people notice it. */
const PAUSE_MS = 500;
/** What it says to what you bring, one after the other. */
const THANKS = ['Oh, that’s just right. Thank you!', 'You found it! I knew you would.', 'That makes the road a little shorter.'];
const PAGE = 'Here, a page out of my own cookbook.', SEED = 'And a seed that I’ve kept for someone like you.';
/** In tiles: how close you can talk to it, and how far you can go until its wares close. */
const REACH = 3, LEAVES = 5;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
/** How long each line of it stays, a little longer the more there is to read, before the next one or its wares come, and for how long it then doesn't say hello again, in milliseconds. */
const speaksFor = (line: string) => 1500 + line.length * 38, KNOWS_YOU_MS = 5 * 60_000;
/** For how long it speaks when it gives you something, and when in that the gift is in your hands, in milliseconds. The card with the gift comes after it (market.ts). */
const GIVES_MS = speaksFor(GIFT), HANDS_MS = 1500;
/** Something this much higher looks like one tile farther up the ground. Down the screen, along the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };

export const STONE = '<svg viewBox="-13 -13 26 26" aria-hidden="true" stroke="#1d1830" stroke-width="1.4" stroke-linejoin="round"><path d="M-3 9.5Q-11 7 -10.5 -1Q-10 -8 -4.5 -11Q-6.5 -5 -5.5 0Q-4.5 4 0 5.5Q4.5 4 5.5 0Q6.5 -5 4.5 -11Q10 -8 10.5 -1Q11 7 3 9.5Z" fill="#c9bda6"/><path d="M0 -8.5 3.8 -2.6 0 3.4-3.8 -2.6Z" fill="#5cb8ff"/><path d="M0 -8.5 3.8 -2.6 0 -1.4Z" fill="#e4f6ff" stroke="none"/></svg>';
const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';

export const trader: StartScreen = app => {
  const { game } = app, fight = fightOf(game), hud = document.getElementById('hud')!, bubble = document.createElement('div'), wares = document.createElement('section');
  /** What it says this time, one after the other. */
  let lines: readonly string[] = [];
  /** What comes after the last of them, instead of its wares. */
  let after: (() => void) | null = null;
  /** The Spirit Mount and the swap with the old spirit are only on its land. */
  const isNewer = () => hasSpirit(game.land.map);
  /** When it began to say this one of `lines`, and when its wares were last open. */
  let asksShop = OURS && query.get('open') === 'shop';
  let since: number | null = null, open = false, met = -Infinity, line = 0, drawn = '';
  /** Which of its pages is open, and what it says to what you just brought. */
  let page: 'trade' | 'asks' | 'who' = 'trade', thanks = '', brought = 0, shows = 0;
  /** Since when it gives you its gift, and whether you have that in your hands. The first time that you are done with its wares. */
  /** You pay for the Homeward Button. Then you choose your home on the map, the button flies to its place, and its wares come back: since when, and whether it has begun to fly. */
  let buying = false, bought = false, back: { since: number; flew: boolean } | null = null;
  let gives: number | null = null, given = false;
  /** On trial: what it has out, what of that is new since you came, and what it said to that. */
  let out: string[] = [], fresh: string[] = [], digs = '', seen = '', dug = 0;
  bubble.id = 'trader-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  wares.id = 'wares'; wares.hidden = true; wares.setAttribute('role', 'dialog'); wares.setAttribute('aria-label', 'Ondalo’s wares');
  hud.append(bubble, wares);
  sizable(wares, { name: 'wares', least: { w: 24, h: 20 } });

  const away = () => { const at = traderIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  /** Also while it doesn't talk to you yet: then there is no button, and a click does what it does anywhere. */
  const isBusy = () => isTraderShut(game) || fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  /** Whoever has met it before hears only the last line. */
  const isNew = () => met === -Infinity && !(moonDoor(game) && hasMoonPiece(game));
  const say = (at: number) => {
    line = at; bubble.innerHTML = `<h3>Ondalo</h3><p>${lines[at]}</p>`; since = performance.now();
    if (lines[at] === STONE_WORKS()) app.ask('waystones', { told: true });
  };
  const greet = () => { after = null; lines = [...(isNew() ? MEETS.slice(0, -1) : []), ...(waystonesOf(game).told ? [] : [STONE_WORKS()]), MEETS.at(-1)!]; say(0); };
  /** The next line, or its wares after the last one. */
  const goOn = () => { if (line < lines.length - 1) say(line + 1); else if (after) { const next = after; after = null; since = null; app.pin(bubble, null); next(); } else show(); };
  /** You are done with its wares. */
  function leave() {
    const gift = open && moonDoor(game) !== null && !hasMoonPiece(game) && !isMarketEarly(game) && gives === null && !fight.isDown;
    close();
    if (gift) { gives = performance.now() + PAUSE_MS; given = false; bubble.innerHTML = `<h3>Ondalo</h3><p>${GIFT}</p>`; }
  }
  function take() { if (!given) { given = true; app.ask('market', { gift: true }); } }
  function close() { gives = null; after = null; showing.after = 0; naming.close(); if (open) met = performance.now(); since = null; open = false; wares.hidden = true; drawn = ''; app.pin(bubble, null); }
  /** The mount waits beside it until you have your own. */
  function calls() {
    const at = traderIn(game);
    if (at && isNewer() && !ownsSteed(game) && steed.mode !== 'shown') steed.show(game.land, at.x + DOWN.z * MOUNT_BY.right + DOWN.x * MOUNT_BY.down, at.z - DOWN.x * MOUNT_BY.right + DOWN.z * MOUNT_BY.down, 1.25);
  }
  const speak = (words: readonly string[], then: (() => void) | null) => { close(); lines = words; after = then; say(0); };
  const naming = mountName(app, name => { if (name) speak([`${name}? Oh, that’s lovely.`, hands.touch ? 'Off you go, then. Tap the whistle to call.' : `Off you go, then. Press ${KEY.mount} to blow the whistle.`], null); else show(); });
  handOver.begin = () => {
    speak(['All yours! This whistle calls your mount, wherever you are.', 'It has no name yet. What will you call it?'], () => naming.open());
    moments.got('spirit_whistle', 'It calls your mount');
    // The whistle comes up once people have read what it is, and not over those words.
    showing.after = performance.now() + speaksFor(lines[0]!) - 300;
  };
  handOver.renames = () => { close(); naming.open(); };
  function show() {
    calls(); sawWares(game); open = true; wares.hidden = false; thanks = ''; fresh = []; digs = '';
    page = canBring(game.bag) || sold().every(ware => !priceOf(ware, game.bag)) && packOf(game.bag) === PACK_ITEMS.at(-1) && LESSON_IDS.every(id => game.recipes.has(id)) && (!isNewer() || ownsSteed(game)) && PACK_IDS.every(id => furnishing.has.packs.includes(id)) && stones().every(id => waystonesOf(game).bought.has(id)) ? 'asks' : 'trade';
    if (!asks.now) app.ask('requests', { hear: true });
    draw();
  }
  function talk() {
    if (naming.isOpen) return;
    if (gives !== null) { if (performance.now() > gives) { take(); close(); } return; }
    if (open) leave(); else if (since !== null) goOn(); else if (performance.now() - met < KNOWS_YOU_MS && waystonesOf(game).told) show(); else { gives = null; greet(); }
  }
  /** What something costs, how much of that you have, and the button for it. */
  const pay = (needs: Items, button: string, word = 'Trade', says = '') => `<div class="pay">${says ? `<q>${says}</q>` : ''}<div>${listItems(needs).map(([item, of]) => `<span class="${(game.bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}" aria-label="${itemInfo(item).name}: ${game.bag[item] ?? 0} of ${of}">${picture(item, false, true)}${game.bag[item] ?? 0}/${of}</span>`).join('')}</div><button type="button" ${button} ${holds(game.bag, needs) ? '' : 'disabled'}>${word}</button></div>`;
  const lessonCard = (id: Lesson) => {
    const has = game.recipes.has(id);
    return `<article class="${has ? 'yours' : ''}"><div class="art">${picture(id, false, true)}</div><div><h3>Recipe: ${itemInfo(id).name}</h3><p>${has ? 'Yours. Build it at a workbench, as many as you like.' : buildsNow.stall && SHORT[id]?.gets || TEACHES[id]}</p></div>${has ? '' : pay(LESSONS[id], `data-lesson="${id}"`, 'Trade', buildsNow.stall ? SHORT[id]?.says : '')}</article>`;
  };
  /** Its three backpacks beside each other, with no words under the heading, for Tobias: people see at once what the best one is and what it takes. How many slots each gives counts the bar too, because it is one number for people. */
  function backpackCard(): string {
    const { bag } = game, mine = packOf(bag);
    const one = (id: (typeof PACK_ITEMS)[number]) => {
      const larger = isLarger(id, bag), price = PACK_PRICES[id], { name } = itemInfo(id);
      const needs = listItems(price).map(([item, of]) => `<span class="${(bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}" aria-label="${itemInfo(item).name}: ${bag[item] ?? 0} of ${of}">${picture(item, false, true)}${bag[item] ?? 0}/${of}</span>`).join('');
      return `<div class="pack ${id === mine ? 'mine' : larger ? '' : 'small'}"><div class="art">${picture(id, false, true)}</div><h4>${name}</h4><b class="slots">${SLOTS + spacesIn({ [id]: 1 })} slots</b>${larger ? `<div class="needs">${needs}</div><button type="button" data-backpack="${id}" ${holds(bag, price) ? '' : 'disabled'}>Trade</button>` : `<p>${id === mine ? 'Yours' : 'Yours is larger'}</p>`}</div>`;
    };
    return `<article class="packs"><h3>Backpacks</h3><div class="three">${PACK_ITEMS.map(one).join('')}</div></article>`;
  }
  /** Which treasure of the camps someone is looking at, which it swaps for others. */
  let wants: Treasure = TREASURES[0];
  function treasureCard(): string {
    const { bag } = game;
    if (!campsGive(game.land.map)) return '';
    return `<article class="swaps"><h3>Camp treasures</h3><p>Big enemy camps guard these. I swap them, too.</p><div class="picks">${TREASURES.map(id => `<button type="button" data-wants="${id}" aria-pressed="${id === wants}">${picture(id, false, true)}<span>${itemInfo(id).name}</span><small>You have ${bag[id] ?? 0}</small></button>`).join('')}</div>${swapsFor(wants).map((price, way) => pay(price, `data-swap="${way}"`, 'Swap')).join('')}</article>`;
  }
  /** What it sells that is worth the most, always in the same place. The second line is Becca's. */
  function steedCard(): string {
    if (!isNewer()) return '';
    const own = ownsSteed(game), name = own ? steedName(game) : null, how = hands.touch ? 'Tap the whistle' : `Press ${KEY.mount}`;
    return `<article class="mount ${own ? 'yours' : ''}"><div class="art"><img src="${deer}" alt=""></div><div><h3>${name ?? 'Spirit Mount'}</h3><p>${own ? `Yours. ${how} to call it and to get off.` : 'Carries you fast, over ponds too. A whistle calls it from anywhere, but not in a fight.'}</p></div>${own ? `<div class="pay"><button type="button" data-name>${name ? 'Change its name' : 'Give it a name'}</button></div>` : pay(STEED_PRICE, 'data-steed', 'Trade', 'This will cost you a pretty penny, though.')}</article>`;
  }
  const patchCard = (id: StallPatch) => `<article><div class="art">${picture(id, false, true)}</div><div><h3>${itemInfo(id).name}</h3><p>${PATCHES[id].gets}</p></div>${pay(STALL[id], `data-patch="${id}"`, 'Trade', PATCHES[id].says)}</article>`;
  /** The waystones that you have been to, the cheapest first. Tobias wanted nothing here that you can't use yet, so all others are only one line (`FARTHER`). Those on the mountain come once the mist before it is gone. */
  function stones() {
    if (!hasWaystones(game.land.map)) return [];
    const { mountain, lit, bought } = waystonesOf(game), cost = (id: WaystoneId) => stonePrice(id).glow_gem! * 100 + stonePrice(id).glowcap!;
    return WAYSTONE_IDS.filter(id => !waystoneOf(id).free && (bought.has(id) || lit.has(id) && (mountain || !waystoneOf(id).mountain))).sort((a, b) => cost(a) - cost(b));
  }
  const isFarther = () => hasWaystones(game.land.map) && WAYSTONE_IDS.some(id => !waystoneOf(id).free && !waystonesOf(game).lit.has(id) && !waystonesOf(game).bought.has(id));
  function stoneCard(id: WaystoneId) {
    const { name } = waystoneOf(id), has = waystonesOf(game).bought.has(id), press = hands.touch ? 'tap' : 'click';
    return `<article class="${has ? 'yours' : ''}"><div class="art">${STONE}</div><div><h3>Waystone: ${name}</h3><p>${has ? `Yours. Open the map and ${press} it to teleport there.` : `Unlocks teleporting to ${name}. Open the map and ${press} its waystone.`}</p></div>${has ? '' : pay(stonePrice(id), `data-stone="${id}"`, 'Trade', buildsNow.stall ? CAPS : '')}</article>`;
  }
  const sold = () => (Object.keys(WARES) as Ware[]).filter(ware => ware !== 'homeward_button' || !isNewer());
  /** On trial: what it could still take out of its bag, in its order. */
  function inBag(): { id: string; card: () => string }[] {
    const { bag } = game, all = [
      ...sold().filter(w => priceOf(w, bag)).map(w => ({ id: w, card: () => wareCard(w) })),
      ...STALL_IDS.filter(p => !bag[p]).map(p => ({ id: p, card: () => patchCard(p) })),
      ...LESSON_IDS.filter(r => !game.recipes.has(r)).map(r => ({ id: r, card: () => lessonCard(r) })),
      ...stones().filter(w => !waystonesOf(game).bought.has(w)).map(w => ({ id: w, card: () => stoneCard(w) })),
      ...PACK_IDS.filter(p => !furnishing.has.packs.includes(p)).map(p => ({ id: p, card: () => packCard(p, pay) })),
    ], at = (id: string) => { const i = FIRST_OUT.indexOf(id); return i < 0 ? FIRST_OUT.length : i; };
    return all.sort((a, b) => at(a.id) - at(b.id));
  }
  /** The few things that it has out. What you buy makes room, and what comes out of the bag for it lies on top. */
  function stall(): string {
    const has = inBag(), left = out.filter(id => has.some(h => h.id === id)), came = has.filter(h => !left.includes(h.id)).slice(0, OUT - left.length).map(h => h.id);
    if (out.length && left.length < out.length) { fresh = came; if (came.length) { digs = DIGS[dug++ % DIGS.length]!; bubble.innerHTML = `<h3>Ondalo</h3><p>${digs}</p>`; since ??= performance.now(); } }
    out = out.length ? [...came, ...left] : came;
    const cards = out.map(id => { const html = has.find(h => h.id === id)!.card(); return fresh.includes(id) ? html.replace('<article class="', '<article class="fresh ').replace('<article>', '<article class="fresh">') : html; });
    return `${digs && fresh.length && !windowed() ? `<p class="digs">${digs}</p>` : ''}<div class="all few">${steedCard()}${backpackCard()}${cards.join('')}${game.bag.homeward_button && !isNewer() ? wareCard('homeward_button') : ''}</div>`;
  }
  function wareCard(ware: Ware): string {
    const { bag } = game;
    const needs = priceOf(ware, bag), why = needs && buildsNow.stall && SHORT[ware]?.says;
    return `<article class="${needs ? '' : 'yours'}"><div class="art">${picture(ware, false, true)}</div><div><h3>${itemInfo(ware).name}</h3><p>${needs ? buildsNow.stall && SHORT[ware]?.gets || ABOUT[ware] : YOURS[ware]}${needs || ware !== 'homeward_button' ? '' : HOME.at ? ' For this I help you move your home.' : ' You haven’t chosen your home yet.'}</p></div>${needs ? `<div class="pay">${why ? `<q>${why}</q>` : ''}<div>${listItems(needs).map(([item, of]) => `<span class="${(bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}" aria-label="${itemInfo(item).name}: ${bag[item] ?? 0} of ${of}">${picture(item, false, true)}${bag[item] ?? 0}/${of}</span>`).join('')}</div><button type="button" data-ware="${ware}" ${holds(bag, needs) ? '' : 'disabled'}>Trade</button></div>` : ware === 'homeward_button' ? HOME.at ? pay(MOVES, 'data-home="moves"', 'Move home') : '<div class="pay"><button type="button" data-home="first">Choose home</button></div>' : ''}</article>`;
  }
  function draw() {
    if (!open) return;
    const { bag } = game, ready = canBring(bag), tab = (id: typeof page, name: string) => `<button type="button" data-page="${id}" aria-pressed="${page === id}">${name}</button>`, head = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"><h2>Ondalo</h2><div class="tabs">${tab('trade', 'Wares')}${tab('asks', `Requests${ready ? `<b aria-label="${ready} you can fill">${ready}</b>` : ''}`)}${tab('who', 'Story')}</div>`;
    const html = page === 'who' ? `${head}<div class="who">${WHO.map(line => `<p>${line}</p>`).join('')}</div></div>` : page === 'asks' ? `${head}${askCards(bag, thanks)}</div>` : `${head}${buildsNow.stall ? stall() : `<div class="all">${steedCard()}${backpackCard()}${treasureCard()}${sold().map(wareCard).join('')}${LESSON_IDS.map(lessonCard).join('')}${furnitureCards(pay)}${stones().map(stoneCard).join('')}</div>${isFarther() ? `<p class="farther"><q>${FARTHER}</q></p>` : ''}`}</div>`;
    if (html === drawn) return;
    const top = fresh.join() === seen ? wares.querySelector('.in')?.scrollTop ?? 0 : 0;
    seen = fresh.join();
    wares.innerHTML = drawn = html;
    wares.querySelector('.in')!.scrollTop = top;
  }
  wares.addEventListener('click', e => {
    const on = e.target as Element, home = on.closest<HTMLElement>('[data-home]')?.dataset.home, ware = on.closest<HTMLElement>('[data-ware]')?.dataset.ware, lesson = on.closest<HTMLElement>('[data-lesson]')?.dataset.lesson, stone = on.closest<HTMLElement>('[data-stone]')?.dataset.stone, pack = on.closest<HTMLElement>('[data-pack]')?.dataset.pack, patch = on.closest<HTMLElement>('[data-patch]')?.dataset.patch, bring = on.closest<HTMLElement>('[data-bring]')?.dataset.bring, to = on.closest<HTMLElement>('[data-page]')?.dataset.page;
    const want = on.closest<HTMLElement>('[data-wants]')?.dataset.wants, way = on.closest<HTMLElement>('[data-swap]')?.dataset.swap;
    if (isTreasure(want)) { wants = want; draw(); return; }
    if (way !== undefined) { app.ask('trader', { treasure: wants, way: Number(way) }); return; }
    const backpack = on.closest<HTMLElement>('[data-backpack]')?.dataset.backpack;
    if (on.closest('.shut')) leave(); else if (on.closest('[data-steed]')) { if (e.detail < 2) app.ask('steed', { buy: true }); } else if (on.closest('[data-name]')) handOver.renames(); else if (backpack) app.ask('trader', { backpack }); else if (home) choose(home === 'moves' ? 'moves' : 'first'); else if (ware) { buying = ware === 'homeward_button'; if (e.detail < 2) app.ask('trader', { trade: ware, has: game.bag[ware as Ware] ?? 0 }); } else if (lesson) app.ask('trader', { learn: lesson }); else if (stone) app.ask('waystones', { buy: stone }); else if (patch) app.ask('trader', { patch }); else if (pack) app.ask('furnishing', { buy: pack }); else if (bring) app.ask('requests', { bring }); else if (to) { page = to === 'asks' || to === 'who' ? to : 'trade'; thanks = ''; drawn = ''; draw(); wares.querySelector('.in')!.scrollTop = 0; }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  bubble.addEventListener('click', () => { if (gives !== null) { take(); close(); } else if (open) show(); else goOn(); });

  HOME.heard.push(() => draw()); drawWares.now = () => draw();
  let chooses = false;
  const choose = (why: 'first' | 'moves') => { close(); chooses = true; HOME.begin(why); };
  HOME.ended.push(() => { if (chooses && away() < LEAVES) back = { since: performance.now(), flew: false }; chooses = false; });
  /** Once the button has flown to its place its wares open again, where you were. */
  function comeBack(now: number) {
    if (!back) return;
    const flies = document.getElementById('gift')?.hidden === false;
    // A moment more, so that people see it light up there.
    if (flies) back = { since: now + 1600, flew: true };
    if (away() > LEAVES || fight.isDown || open || since !== null) back = null;
    else if (!flies && now - back.since > (back.flew ? 0 : bought ? 3000 : 400)) { back = null; bought = false; show(); page = 'trade'; draw(); }
  }

  asks.heard = draw; // The waystones come with their own news, right after the bag has changed.
  WAYSTONES_HEARD.now = draw; furnishing.heard = draw;
  asks.thank = ({ page: recipe, seed }) => { thanks = `${THANKS[brought++ % THANKS.length]}${recipe ? ` ${PAGE}` : seed ? ` ${SEED}` : ''}`; };

  /** A click on it, or on the ground right under it. */
  const click = (x: number, z: number) => {
    const at = traderIn(game);
    if (!at || away() > REACH || !game.land.reaches(game.position, at) || isBusy()) return false;
    // From its feet to the top of its pack.
    if (![0, 0.7, 1.4, 2.1].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < ONDALO.wide)) return false;
    talk();
    return true;
  };
  return {
    welcome() { close(); out = []; buying = bought = false; back = null; },
    changed() { if (buying && open && game.bag.homeward_button) { buying = false; bought = HOME.isNew = true; choose('first'); } else draw(); },
    key(code) { if ((!open && since === null) || code !== 'Escape') return false; leave(); return true; },
    frame(now) {
      comeBack(now);
      // One of the menus was opened by its key, which would lie behind the shop.
      if (open && document.getElementById('bag')?.hidden === false) leave();
      const at = traderIn(game);
      if (gives !== null) {
        const ms = now - gives;
        if (ms < 0) return;
        if (ms > HANDS_MS) take();
        if (!at || ms > GIVES_MS || away() > LEAVES + 2 || fight.isDown) close(); else overWim(app, bubble, { x: at.x, y: ONDALO.tall + 0.35, z: at.z });
        return;
      }
      if (open && page === 'asks' && wishesNow().length !== shows) { shows = wishesNow().length; draw(); }
      // ?open=shop begins with its wares (client/fresh-screens.ts).
      if (asksShop && at && !document.getElementById('loading')) { asksShop = false; if (away() <= REACH && !isTraderShut(game)) show(); }
      // It stays until it has its name.
      if (!open && since === null && !naming.isOpen) steed.hide();
      if (naming.isOpen && (away() > LEAVES || fight.isDown)) naming.close();
      if (since === null && !open) return;
      if (!at || away() > LEAVES || fight.isDown) { leave(); return; }
      // While a card lies over the middle it waits with the next line, and its bubble makes room.
      const covered = (showing.big && now >= showing.after) || document.getElementById('gift')?.hidden === false;
      if (since !== null && !open && now - since > speaksFor(lines[line]!) && !moments.own && !covered) goOn();
      // Beside its wares there is only room for what it said on a larger screen.
      if (since !== null && (!open || windowed()) && !covered) overWim(app, bubble, { x: at.x, y: ONDALO.tall + 0.35, z: at.z }); else app.pin(bubble, null);
    },
    offer() {
      const at = traderIn(game), far = away();
      if (at && far < REACH && !isBusy() && !naming.isOpen) return { word: open ? 'Close' : 'Trade', name: 'Ondalo', far, at: { x: at.x, y: ONDALO.tall + 0.35, z: at.z }, use: talk, ...(since !== null || open ? { sign: open ? wares : bubble } : {}) };
      return null;
    },
    press: click,
    tap: click,
  };
};
