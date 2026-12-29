// Trading with Ondalo: a click or tap on it, or E next to it. It says hello in a bubble, and then its wares open. They close when you walk away.
// Also the Homeward Button: with it in hand, E or the button over your head takes you home. The rules are in rules/features/trader.ts.
import { hands } from '../../hands';
import { DEEPER, holds, itemInfo, listItems, type Items } from '../../../rules/items';
import { LESSON_IDS, LESSONS, WARES, type Lesson, type Ware } from '../../../rules/features/trader';
import { fightOf } from '../../fight';
import { hasMoonPiece, moonDoor } from '../../market';
import { traderIn } from '../../trader';
import { hasWaystones, priceOf, WAYSTONE_IDS, waystoneOf } from '../../../rules/waystones';
import { WAYSTONES_HEARD, waystonesOf } from '../../waystones';
import { ONDALO } from '../../view/ondalo';
import { askCards, asks, canBring, wishesNow } from '../asks';
import { windowed } from '../pane';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import { overWim } from './wim-bubble';
import './wim.css';
import './trader.css';

/** What it says when you first meet, one after the other. Becca's words. */
const MEETS = ['Oh, another being.', 'I’m Ondalo. I was born of a flower some years back.', 'I wander the world collecting trinkets. Come see them.'];
const ABOUT: Readonly<Record<Ware, string>> = { homeward_button: 'Press it anywhere, and it takes you home in a blink. It never wears out.', deeper_backpack: 'Nine more spaces for everything you carry.' };
const TEACHES: Readonly<Record<Lesson, string>> = { spirit_lamp: 'A lamp from the old city, to build at a workbench. Its light reaches far, and enemies do not spawn where it falls.' };
/** What it says once you have it. */
const YOURS: Readonly<Record<Ware, string>> = { homeward_button: 'Yours. Take it in hand and press it to go home.', deeper_backpack: 'Yours. Your bag has nine more spaces now.' };
const GIFT = 'This is something I found in the forest. Not sure it has any use.';
/** Where it comes from, on a page of its own beside its wares. Becca's story. */
const WHO = ['I woke up in a flower, some years back. Nobody was there to say good morning.', 'So I started walking, and picked up whatever I found.', 'Now my bag is full, and I like company. So I trade.'];
/** For how long it speaks when it gives you something, and when in that the gift is in your hands, in milliseconds. */
const GIVES_MS = 6000, HANDS_MS = 1500;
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
/** How long the screen takes to close like an eye before you go, and how long until it opens in any case, in milliseconds. */
const SHUTS_MS = 200, OPENS_MS = 900;
/** So close to home nobody needs the button, in tiles. */
const AT_HOME = 10;
/** Something this much higher looks like one tile farther up the ground. Down the screen, along the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };

const STONE = '<svg viewBox="-13 -13 26 26" aria-hidden="true" stroke="#1d1830" stroke-width="1.4" stroke-linejoin="round"><path d="M-3 9.5Q-11 7 -10.5 -1Q-10 -8 -4.5 -11Q-6.5 -5 -5.5 0Q-4.5 4 0 5.5Q4.5 4 5.5 0Q6.5 -5 4.5 -11Q10 -8 10.5 -1Q11 7 3 9.5Z" fill="#c9bda6"/><path d="M0 -8.5 3.8 -2.6 0 3.4-3.8 -2.6Z" fill="#5cb8ff"/><path d="M0 -8.5 3.8 -2.6 0 -1.4Z" fill="#e4f6ff" stroke="none"/></svg>';
const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';

export const trader: StartScreen = app => {
  const { game } = app, fight = fightOf(game), hud = document.getElementById('hud')!, bubble = document.createElement('div'), wares = document.createElement('section'), blink = document.createElement('div');
  /** When it began to say this line of `MEETS`, and when its wares were last open. */
  let since: number | null = null, open = false, met = -Infinity, line = 0, drawn = '', gone = 0;
  /** Which of its pages is open, and what it says to what you just brought. */
  let page: 'trade' | 'asks' | 'who' = 'trade', thanks = '', brought = 0, shows = 0;
  /** Since when it gives you its gift, and whether you have that in your hands. The first time that you are done with its wares. */
  let gives: number | null = null, given = false;
  /** Where the button last brought you. There it has nothing to offer. */
  let home: { x: number; z: number } | null = null;
  bubble.id = 'trader-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  wares.id = 'wares'; wares.hidden = true; wares.setAttribute('role', 'dialog'); wares.setAttribute('aria-label', 'Ondalo’s wares');
  blink.id = 'blink'; blink.hidden = true;
  hud.prepend(blink); hud.append(bubble, wares);

  const away = () => { const at = traderIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  /** Whoever has met it before hears only the last line. */
  const isNew = () => met === -Infinity && !(moonDoor(game) && hasMoonPiece(game));
  const say = (at: number) => { line = at; bubble.innerHTML = `<h3>Ondalo</h3><p>${MEETS[at]}</p>`; since = performance.now(); };
  /** The next line, or its wares after the last one. */
  const goOn = () => { if (line < MEETS.length - 1) say(line + 1); else show(); };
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
    page = canBring(game.bag) || (Object.keys(WARES) as Ware[]).every(ware => game.bag[ware]) && LESSON_IDS.every(id => game.recipes.has(id)) && (!hasWaystones(game.land.map) || WAYSTONE_IDS.every(id => waystoneOf(id).free || waystonesOf(game).bought.has(id))) ? 'asks' : 'trade';
    if (!asks.now) app.ask('requests', { hear: true });
    draw();
  }
  function talk() {
    if (gives !== null) { if (performance.now() > gives) { take(); close(); } return; }
    if (open) leave(); else if (since !== null) goOn(); else if (performance.now() - met < KNOWS_YOU_MS) show(); else { gives = null; say(isNew() ? 0 : MEETS.length - 1); }
  }
  /** What something costs, how much of that you have, and the button for it. */
  const pay = (needs: Items, button: string) => `<div class="pay">${listItems(needs).map(([item, of]) => `<span class="${(game.bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}" aria-label="${itemInfo(item).name}: ${game.bag[item] ?? 0} of ${of}">${picture(item, false, true)}${game.bag[item] ?? 0}/${of}</span>`).join('')}<button type="button" ${button} ${holds(game.bag, needs) ? '' : 'disabled'}>Trade</button></div>`;
  const lessonCards = () => LESSON_IDS.map(id => {
    const has = game.recipes.has(id);
    return `<article class="${has ? 'yours' : ''}"><div class="art">${picture(id, false, true)}</div><div><h3>Recipe: ${itemInfo(id).name}</h3><p>${has ? 'Yours. Build it at a workbench, as many as you like.' : TEACHES[id]}</p></div>${has ? '' : pay(LESSONS[id], `data-lesson="${id}"`)}</article>`;
  }).join('');
  /** The waystones, the cheapest first. Those on the mountain come once the mist before it is gone. */
  function stoneCards() {
    if (!hasWaystones(game.land.map)) return '';
    const { bought, mountain } = waystonesOf(game), cost = (id: (typeof WAYSTONE_IDS)[number]) => priceOf(id).glow_gem! * 100 + priceOf(id).glowcap!, press = hands.touch ? 'tap' : 'click';
    return WAYSTONE_IDS.filter(id => !waystoneOf(id).free && (mountain || !waystoneOf(id).mountain)).sort((a, b) => cost(a) - cost(b)).map(id => {
      const { name } = waystoneOf(id), has = bought.has(id);
      return `<article class="${has ? 'yours' : ''}"><div class="art">${STONE}</div><div><h3>Waystone: ${name}</h3><p>${has ? `Yours. Open the map and ${press} it to teleport there.` : `Unlocks teleporting to ${name}. Open the map and ${press} its waystone.`}</p></div>${has ? '' : pay(priceOf(id), `data-stone="${id}"`)}</article>`;
    }).join('');
  }
  function draw() {
    if (!open) return;
    const { bag } = game, ready = canBring(bag), tab = (id: typeof page, name: string) => `<button type="button" data-page="${id}" aria-pressed="${page === id}">${name}</button>`, head = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"><h2>Ondalo</h2><div class="tabs">${tab('trade', 'Wares')}${tab('asks', `Requests${ready ? `<b aria-label="${ready} you can fill">${ready}</b>` : ''}`)}${tab('who', 'Story')}</div>`;
    const html = page === 'who' ? `${head}<div class="who">${WHO.map(line => `<p>${line}</p>`).join('')}</div></div>` : page === 'asks' ? `${head}${askCards(bag, thanks)}</div>` : `${head}<div class="all">${(Object.keys(WARES) as Ware[]).map(ware => {
      const needs = WARES[ware], has = !!bag[ware];
      return `<article class="${has ? 'yours' : ''}"><div class="art">${picture(ware, false, true)}${ware === 'deeper_backpack' ? `<b>+${DEEPER}</b>` : ''}</div><div><h3>${itemInfo(ware).name}</h3><p>${has ? YOURS[ware] : ABOUT[ware]}</p></div>${has ? '' : pay(needs, `data-ware="${ware}"`)}</article>`;
    }).join('')}${lessonCards()}${stoneCards()}</div></div>`;
    if (html === drawn) return;
    const top = wares.querySelector('.in')?.scrollTop ?? 0;
    wares.innerHTML = drawn = html;
    wares.querySelector('.in')!.scrollTop = top;
  }
  wares.addEventListener('click', e => {
    const on = e.target as Element, ware = on.closest<HTMLElement>('[data-ware]')?.dataset.ware, lesson = on.closest<HTMLElement>('[data-lesson]')?.dataset.lesson, stone = on.closest<HTMLElement>('[data-stone]')?.dataset.stone, bring = on.closest<HTMLElement>('[data-bring]')?.dataset.bring, to = on.closest<HTMLElement>('[data-page]')?.dataset.page;
    if (on.closest('.shut')) leave(); else if (ware) app.ask('trader', { trade: ware }); else if (lesson) app.ask('trader', { learn: lesson }); else if (stone) app.ask('waystones', { buy: stone }); else if (bring) app.ask('requests', { bring }); else if (to) { page = to === 'asks' || to === 'who' ? to : 'trade'; thanks = ''; drawn = ''; draw(); wares.querySelector('.in')!.scrollTop = 0; }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  bubble.addEventListener('click', () => { if (gives !== null) { take(); close(); } else if (open) show(); else goOn(); });

  asks.heard = draw; // The waystones come with their own news, right after the bag has changed.
  WAYSTONES_HEARD.now = draw;
  asks.thank = ({ page: recipe, seed }) => { thanks = `${THANKS[brought++ % THANKS.length]}${recipe ? ` ${PAGE}` : seed ? ` ${SEED}` : ''}`; };

  /** A click on it, or on the ground right under it. */
  const click = (x: number, z: number) => {
    const at = traderIn(game);
    if (!at || away() > REACH || isBusy()) return false;
    // From its feet to the top of its pack.
    if (![0, 0.7, 1.4, 2.1].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < ONDALO.wide)) return false;
    talk();
    return true;
  };
  function goHome() {
    if (gone) return;
    close();
    blink.hidden = false; blink.classList.add('shuts');
    setTimeout(() => app.ask('trader', { home: true }), SHUTS_MS);
    gone = window.setTimeout(opens, OPENS_MS);
  }
  function opens() { clearTimeout(gone); gone = 0; blink.classList.remove('shuts'); }
  blink.addEventListener('transitionend', () => { if (!gone) blink.hidden = true; });

  return {
    welcome() { close(); home = null; },
    changed: draw,
    // You are home. A moment more, so that the land there is drawn.
    news(news) { if ((news as { home?: boolean }).home) setTimeout(() => { home = { ...game.position }; opens(); }, SHUTS_MS); },
    key(code) { if ((!open && since === null) || code !== 'Escape') return false; leave(); return true; },
    frame(now) {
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
      if (since !== null && !open && now - since > speaksFor(MEETS[line]!)) goOn();
      // Beside its wares there is only room for what it said on a larger screen.
      if (since !== null && (!open || windowed())) overWim(app, bubble, { x: at.x, y: ONDALO.tall + 0.35, z: at.z }); else app.pin(bubble, null);
    },
    offer() {
      const { x, z } = game.position, at = traderIn(game), far = away();
      // Whoever has it in hand wants to go, also right after they got it.
      if (app.held === 'homeward_button' && !open && since === null) return gone || fight.isDown || (home && Math.hypot(home.x - x, home.z - z) < AT_HOME) ? null : { word: 'Go home', name: 'Homeward Button', far: 0, at: { x, y: 1.75, z }, use: goHome };
      if (at && far < REACH && !isBusy()) return { word: open ? 'Close' : 'Trade', name: 'Ondalo', far, at: { x: at.x, y: ONDALO.tall + 0.35, z: at.z }, use: talk, ...(since !== null || open ? { sign: open ? wares : bubble } : {}) };
      return null;
    },
    press: click,
    tap: click,
  };
};
