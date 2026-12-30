// Trading with Ondalo: a click or tap on it, or E next to it. It says hello in a bubble, and then its wares open. They close when you walk away.
// The rules are in rules/features/trader.ts, and the button that takes you home is in homeward.ts.
import { MOVES } from '../../../rules/features/homeward';
import { trial } from '../../skills';
import { deeper, DEEPER_GATHERING, gatherSpacesIn, holds, spacesIn, itemInfo, listItems, type ItemId, type Items } from '../../../rules/items';
import { LESSON_IDS, LESSONS, priceOf, WARES, type Lesson, type Ware } from '../../../rules/features/trader';
import { fightOf } from '../../fight';
import { hasMoonPiece, moonDoor } from '../../market';
import { hands } from '../../hands';
import { HOME } from '../../home';
import { traderIn } from '../../trader';
import { hasWaystones, priceOf as stonePrice, WAYSTONE_IDS, waystoneOf } from '../../../rules/waystones';
import { WAYSTONES_HEARD, waystonesOf } from '../../waystones';
import { PACK_IDS } from '../../../rules/furniture';
import { furnishing } from '../../furnishing';
import { ONDALO } from '../../view/ondalo';
import { askCards, asks, canBring, wishesNow } from '../asks';
import { windowed } from '../pane';
import { furnitureCards } from '../furniture-cards';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import { overWim } from './wim-bubble';
import './wim.css';
import './trader.css';

/** What it says when you first meet, one after the other. Becca's words. */
const MEETS = ['Oh, another being.', 'I’m Ondalo. I was born of a flower some years back.', 'I wander the world collecting trinkets. Come see them.'];
/** Before the last of those, once for everyone, also for whoever has met it before: Becca wants people to know that its waystone works from the start. */
const STONE_WORKS = () => `See the waystone over there? It’s already awake. ${hands.touch ? 'Open your map and tap it' : 'Press M and click it on your map'}, and you can always come back here.`;
export const ABOUT: Readonly<Record<Ware, string>> = { homeward_button: 'Takes you home from anywhere, if you stand still for a moment. It never wears out and takes no room.', get deeper_backpack() { return trial.on ? `Nine more spaces for everything you carry. With a gatherer’s bag it’s ${DEEPER_GATHERING} more in both.` : 'Nine more spaces for everything you carry.'; } };
/** Why it wants the rarest thing in a price. */
const WHY: { readonly [I in ItemId]?: string } = { beeswax: 'Wax keeps the rain out of my pack.', bell_petal: 'I woke up in a flower just like this one.', brook_flax: 'Brook flax makes the best bags. It grows right behind my gate.' };
const NTH = ['first', 'second', 'third'];
export const TEACHES: Readonly<Record<Lesson, string>> = { spirit_lamp: 'A lamp from the old city, to build at a workbench. Its light reaches far, and enemies do not spawn where it falls.' };
/** What it says once you have it. */
const YOURS: Readonly<Record<Ware, string>> = { get homeward_button() { return hands.touch ? 'Yours. Tap it beside your bag to go home.' : 'Yours. Press H to go home.'; }, deeper_backpack: 'All three are yours. Your bag can’t get any deeper.' };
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
  /** When it began to say this one of `lines`, and when its wares were last open. */
  let since: number | null = null, open = false, met = -Infinity, line = 0, drawn = '';
  /** Which of its pages is open, and what it says to what you just brought. */
  let page: 'trade' | 'asks' | 'who' = 'trade', thanks = '', brought = 0, shows = 0;
  /** Since when it gives you its gift, and whether you have that in your hands. The first time that you are done with its wares. */
  /** You pay for the Homeward Button. Then you choose your home on the map, the button flies to its place, and its wares come back: since when, and whether it has begun to fly. */
  let buying = false, bought = false, back: { since: number; flew: boolean } | null = null;
  let gives: number | null = null, given = false;
  bubble.id = 'trader-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  wares.id = 'wares'; wares.hidden = true; wares.setAttribute('role', 'dialog'); wares.setAttribute('aria-label', 'Ondalo’s wares');
  hud.append(bubble, wares);

  const away = () => { const at = traderIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  /** Whoever has met it before hears only the last line. */
  const isNew = () => met === -Infinity && !(moonDoor(game) && hasMoonPiece(game));
  const say = (at: number) => {
    line = at; bubble.innerHTML = `<h3>Ondalo</h3><p>${lines[at]}</p>`; since = performance.now();
    if (lines[at] === STONE_WORKS()) app.ask('waystones', { told: true });
  };
  const greet = () => { lines = [...(isNew() ? MEETS.slice(0, -1) : []), ...(waystonesOf(game).told ? [] : [STONE_WORKS()]), MEETS.at(-1)!]; say(0); };
  /** The next line, or its wares after the last one. */
  const goOn = () => { if (line < lines.length - 1) say(line + 1); else show(); };
  /** You are done with its wares. */
  function leave() {
    const gift = open && moonDoor(game) !== null && !hasMoonPiece(game) && gives === null && !fight.isDown;
    close();
    if (gift) { gives = performance.now() + PAUSE_MS; given = false; bubble.innerHTML = `<h3>Ondalo</h3><p>${GIFT}</p>`; }
  }
  function take() { if (!given) { given = true; app.ask('market', { gift: true }); } }
  function close() { gives = null; if (open) met = performance.now(); since = null; open = false; wares.hidden = true; drawn = ''; app.pin(bubble, null); }
  function show() {
    open = true; wares.hidden = false; thanks = '';
    page = canBring(game.bag) || (Object.keys(WARES) as Ware[]).every(ware => !priceOf(ware, game.bag, trial.on)) && LESSON_IDS.every(id => game.recipes.has(id)) && PACK_IDS.every(id => furnishing.has.packs.includes(id)) && (!hasWaystones(game.land.map) || WAYSTONE_IDS.every(id => waystoneOf(id).free || waystonesOf(game).bought.has(id))) ? 'asks' : 'trade';
    if (!asks.now) app.ask('requests', { hear: true });
    draw();
  }
  function talk() {
    if (gives !== null) { if (performance.now() > gives) { take(); close(); } return; }
    if (open) leave(); else if (since !== null) goOn(); else if (performance.now() - met < KNOWS_YOU_MS && waystonesOf(game).told) show(); else { gives = null; greet(); }
  }
  /** What something costs, how much of that you have, and the button for it. */
  const pay = (needs: Items, button: string, word = 'Trade') => `<div class="pay"><div>${listItems(needs).map(([item, of]) => `<span class="${(game.bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}" aria-label="${itemInfo(item).name}: ${game.bag[item] ?? 0} of ${of}">${picture(item, false, true)}${game.bag[item] ?? 0}/${of}</span>`).join('')}</div><button type="button" ${button} ${holds(game.bag, needs) ? '' : 'disabled'}>${word}</button></div>`;
  const lessonCards = () => LESSON_IDS.map(id => {
    const has = game.recipes.has(id);
    return `<article class="${has ? 'yours' : ''}"><div class="art">${picture(id, false, true)}</div><div><h3>Recipe: ${itemInfo(id).name}</h3><p>${has ? 'Yours. Build it at a workbench, as many as you like.' : TEACHES[id]}</p></div>${has ? '' : pay(LESSONS[id], `data-lesson="${id}"`)}</article>`;
  }).join('');
  /** The waystones, the cheapest first. Those on the mountain come once the mist before it is gone. */
  function stoneCards() {
    if (!hasWaystones(game.land.map)) return '';
    const { bought, mountain } = waystonesOf(game), cost = (id: (typeof WAYSTONE_IDS)[number]) => stonePrice(id).glow_gem! * 100 + stonePrice(id).glowcap!, press = hands.touch ? 'tap' : 'click';
    return WAYSTONE_IDS.filter(id => !waystoneOf(id).free && (mountain || !waystoneOf(id).mountain)).sort((a, b) => cost(a) - cost(b)).map(id => {
      const { name } = waystoneOf(id), has = bought.has(id);
      return `<article class="${has ? 'yours' : ''}"><div class="art">${STONE}</div><div><h3>Waystone: ${name}</h3><p>${has ? `Yours. Open the map and ${press} it to teleport there.` : `Unlocks teleporting to ${name}. Open the map and ${press} its waystone.`}</p></div>${has ? '' : pay(stonePrice(id), `data-stone="${id}"`)}</article>`;
    }).join('');
  }
  function draw() {
    if (!open) return;
    const { bag } = game, ready = canBring(bag), tab = (id: typeof page, name: string) => `<button type="button" data-page="${id}" aria-pressed="${page === id}">${name}</button>`, head = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"><h2>Ondalo</h2><div class="tabs">${tab('trade', 'Wares')}${tab('asks', `Requests${ready ? `<b aria-label="${ready} you can fill">${ready}</b>` : ''}`)}${tab('who', 'Story')}</div>`;
    const html = page === 'who' ? `${head}<div class="who">${WHO.map(line => `<p>${line}</p>`).join('')}</div></div>` : page === 'asks' ? `${head}${askCards(bag, thanks)}</div>` : `${head}<div class="all">${(Object.keys(WARES) as Ware[]).map(ware => {
      const needs = priceOf(ware, bag, trial.on), had = bag[ware] ?? 0, of = WARES[ware].length, why = needs && listItems(needs).map(([item]) => WHY[item]).findLast(line => line);
      return `<article class="${needs ? '' : 'yours'}"><div class="art">${picture(ware, false, true)}${ware === 'deeper_backpack' ? `<b>+${deeper(bag)}</b>` : ''}</div><div><h3>${itemInfo(ware).name}</h3><p>${needs ? ABOUT[ware] : YOURS[ware]}${needs || ware !== 'homeward_button' ? '' : HOME.at ? ' For this I help you move your home.' : ' You haven’t chosen your home yet.'}</p>${needs && of > 1 ? `<p class="nth"><span aria-hidden="true">${WARES[ware].map((_, i) => `<u class="${i < had ? 'on' : ''}"></u>`).join('')}</span>The ${NTH[had]} of three: ${spacesIn(bag)} spaces become ${spacesIn(bag) + deeper(bag)}${gatherSpacesIn(bag) ? `, and ${gatherSpacesIn(bag)} in your gatherer’s bag become ${gatherSpacesIn(bag) + DEEPER_GATHERING}` : ''}.</p>` : ''}</div>${needs ? `<div class="pay">${why ? `<q>${why}</q>` : ''}<div>${listItems(needs).map(([item, of]) => `<span class="${(bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}" aria-label="${itemInfo(item).name}: ${bag[item] ?? 0} of ${of}">${picture(item, false, true)}${bag[item] ?? 0}/${of}</span>`).join('')}</div><button type="button" data-ware="${ware}" ${holds(bag, needs) ? '' : 'disabled'}>Trade</button></div>` : ware === 'homeward_button' ? HOME.at ? pay(MOVES, 'data-home="moves"', 'Move home') : '<div class="pay"><button type="button" data-home="first">Choose home</button></div>' : ''}</article>`;
    }).join('')}${lessonCards()}${furnitureCards(pay)}${stoneCards()}</div></div>`;
    if (html === drawn) return;
    const top = wares.querySelector('.in')?.scrollTop ?? 0;
    wares.innerHTML = drawn = html;
    wares.querySelector('.in')!.scrollTop = top;
  }
  wares.addEventListener('click', e => {
    const on = e.target as Element, home = on.closest<HTMLElement>('[data-home]')?.dataset.home, ware = on.closest<HTMLElement>('[data-ware]')?.dataset.ware, lesson = on.closest<HTMLElement>('[data-lesson]')?.dataset.lesson, stone = on.closest<HTMLElement>('[data-stone]')?.dataset.stone, pack = on.closest<HTMLElement>('[data-pack]')?.dataset.pack, bring = on.closest<HTMLElement>('[data-bring]')?.dataset.bring, to = on.closest<HTMLElement>('[data-page]')?.dataset.page;
    if (on.closest('.shut')) leave(); else if (home) choose(home === 'moves' ? 'moves' : 'first'); else if (ware) { buying = ware === 'homeward_button'; if (e.detail < 2) app.ask('trader', { trade: ware, has: game.bag[ware as Ware] ?? 0 }); } else if (lesson) app.ask('trader', { learn: lesson }); else if (stone) app.ask('waystones', { buy: stone }); else if (pack) app.ask('furnishing', { buy: pack }); else if (bring) app.ask('requests', { bring }); else if (to) { page = to === 'asks' || to === 'who' ? to : 'trade'; thanks = ''; drawn = ''; draw(); wares.querySelector('.in')!.scrollTop = 0; }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  bubble.addEventListener('click', () => { if (gives !== null) { take(); close(); } else if (open) show(); else goOn(); });

  HOME.heard = draw;
  let chooses = false;
  const choose = (why: 'first' | 'moves') => { close(); chooses = true; HOME.begin(why); };
  HOME.ended = () => { if (chooses && away() < LEAVES) back = { since: performance.now(), flew: false }; chooses = false; };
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
    welcome() { close(); buying = bought = false; back = null; },
    changed() { if (buying && open && game.bag.homeward_button) { buying = false; bought = HOME.isNew = true; choose('first'); } else draw(); },
    key(code) { if ((!open && since === null) || code !== 'Escape') return false; leave(); return true; },
    frame(now) {
      comeBack(now);
      const at = traderIn(game);
      if (gives !== null) {
        const ms = now - gives;
        if (ms < 0) return;
        if (ms > HANDS_MS) take();
        if (!at || ms > GIVES_MS || away() > LEAVES + 2 || fight.isDown) close(); else overWim(app, bubble, { x: at.x, y: ONDALO.tall + 0.35, z: at.z });
        return;
      }
      if (open && page === 'asks' && wishesNow().length !== shows) { shows = wishesNow().length; draw(); }
      if (since === null && !open) return;
      if (!at || away() > LEAVES || fight.isDown) { leave(); return; }
      if (since !== null && !open && now - since > speaksFor(lines[line]!)) goOn();
      // Beside its wares there is only room for what it said on a larger screen.
      if (since !== null && (!open || windowed())) overWim(app, bubble, { x: at.x, y: ONDALO.tall + 0.35, z: at.z }); else app.pin(bubble, null);
    },
    offer() {
      const at = traderIn(game), far = away();
      if (at && far < REACH && !isBusy()) return { word: open ? 'Close' : 'Trade', name: 'Ondalo', far, at: { x: at.x, y: ONDALO.tall + 0.35, z: at.z }, use: talk, ...(since !== null || open ? { sign: open ? wares : bubble } : {}) };
      return null;
    },
    press: click,
    tap: click,
  };
};
