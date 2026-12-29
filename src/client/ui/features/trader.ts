// Trading with Ondalo: a click or tap on it, or E next to it. It says hello in a bubble, and then its wares open. They close when you walk away.
// Also the Homeward Button: with it in hand, E or the button over your head takes you home. The rules are in rules/features/trader.ts.
import { DEEPER, holds, spacesIn, itemInfo, listItems, type ItemId } from '../../../rules/items';
import { priceOf, WARES, type Ware } from '../../../rules/features/trader';
import { fightOf } from '../../fight';
import { hasMoonPiece, moonDoor } from '../../market';
import { traderIn } from '../../trader';
import { ONDALO } from '../../view/ondalo';
import { askCards, asks, canBring, wishesNow } from '../asks';
import { windowed } from '../pane';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import { overWim } from './wim-bubble';
import './wim.css';
import './trader.css';

const SAYS = 'Oh, it’s been a while since I’ve had someone to trade with. Come look at my wares.';
const ABOUT: Readonly<Record<Ware, string>> = { homeward_button: 'Press it anywhere, and it takes you home in a blink. It never wears out.', deeper_backpack: 'Nine more spaces for everything you carry.' };
/** Why it wants the rarest thing in a price. */
const WHY: { readonly [I in ItemId]?: string } = { beeswax: 'Wax keeps the rain out of my pack.', bell_petal: 'I woke up in a flower just like this one.' };
const NTH = ['first', 'second', 'third'];
/** What it says once you have it. */
const YOURS: Readonly<Record<Ware, string>> = { homeward_button: 'Yours. Take it in hand and press it to go home.', deeper_backpack: 'All three are yours. Your bag can’t get any deeper.' };
const GIFT = 'This is something I found in the forest. Not sure it has any use.';
/** Where it comes from, on a page of its own beside its wares. Becca's story. */
const WHO = ['I woke up in a flower, some decades ago. Nobody was there to say good morning.', 'So I started walking, and picked up whatever I found.', 'Now my bag is full, and I like company. So I trade.'];
/** For how long it speaks when it gives you something, and when in that the gift is in your hands, in milliseconds. */
const GIVES_MS = 6000, HANDS_MS = 1500;
/** What it says to what you bring, one after the other. */
const THANKS = ['Oh, that’s just right. Thank you!', 'You found it! I knew you would.', 'That makes the road a little shorter.'];
const PAGE = 'Here, a page out of my own cookbook.', SEED = 'And a seed that I’ve kept for someone like you.';
/** In tiles: how close you can talk to it, and how far you can go until its wares close. */
const REACH = 3, LEAVES = 5;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
/** How long it speaks before its wares open, and for how long it then doesn't say hello again, in milliseconds. */
const SPEAKS_MS = 2600, KNOWS_YOU_MS = 5 * 60_000;
/** How long the screen takes to close like an eye before you go, and how long until it opens in any case, in milliseconds. */
const SHUTS_MS = 200, OPENS_MS = 900;
/** So close to home nobody needs the button, in tiles. */
const AT_HOME = 10;
/** Something this much higher looks like one tile farther up the ground. Down the screen, along the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };

const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';

export const trader: StartScreen = app => {
  const { game } = app, fight = fightOf(game), hud = document.getElementById('hud')!, bubble = document.createElement('div'), wares = document.createElement('section'), blink = document.createElement('div');
  /** When it began to speak, and when its wares were last open. */
  let since: number | null = null, open = false, met = -Infinity, drawn = '', gone = 0;
  /** Which of its pages is open, and what it says to what you just brought. */
  let page: 'trade' | 'asks' | 'who' = 'trade', thanks = '', brought = 0, shows = 0;
  /** Since when it gives you its gift, and whether you have that in your hands. The first time that you are done with its wares. */
  let gives: number | null = null, given = false;
  /** Where the button last brought you. There it has nothing to offer. */
  let home: { x: number; z: number } | null = null;
  bubble.id = 'trader-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status'); bubble.innerHTML = `<h3>Ondalo</h3><p>${SAYS}</p>`;
  wares.id = 'wares'; wares.hidden = true; wares.setAttribute('role', 'dialog'); wares.setAttribute('aria-label', 'Ondalo’s wares');
  blink.id = 'blink'; blink.hidden = true;
  hud.prepend(blink); hud.append(bubble, wares);

  const away = () => { const at = traderIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  const hello = () => { bubble.innerHTML = `<h3>Ondalo</h3><p>${SAYS}</p>`; };
  /** You are done with its wares. */
  function leave() {
    const gift = open && moonDoor(game) !== null && !hasMoonPiece(game) && gives === null && !fight.isDown;
    close();
    if (gift) { gives = performance.now(); given = false; bubble.innerHTML = `<h3>Ondalo</h3><p>${GIFT}</p>`; }
  }
  function take() { if (!given) { given = true; app.ask('market', { gift: true }); } }
  function close() { gives = null; if (open) met = performance.now(); since = null; open = false; wares.hidden = true; drawn = ''; app.pin(bubble, null); }
  function show() {
    open = true; wares.hidden = false; thanks = '';
    page = canBring(game.bag) || (Object.keys(WARES) as Ware[]).every(ware => !priceOf(ware, game.bag)) ? 'asks' : 'trade';
    if (!asks.now) app.ask('requests', { hear: true });
    draw();
  }
  function talk() { if (open) leave(); else if (since !== null || performance.now() - met < KNOWS_YOU_MS) show(); else { gives = null; hello(); since = performance.now(); } }
  function draw() {
    if (!open) return;
    const { bag } = game, ready = canBring(bag), tab = (id: typeof page, name: string) => `<button type="button" data-page="${id}" aria-pressed="${page === id}">${name}</button>`, head = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"><h2>Ondalo</h2><div class="tabs">${tab('trade', 'Wares')}${tab('asks', `Requests${ready ? `<b aria-label="${ready} you can fill">${ready}</b>` : ''}`)}${tab('who', 'Story')}</div>`;
    const html = page === 'who' ? `${head}<div class="who">${WHO.map(line => `<p>${line}</p>`).join('')}</div></div>` : page === 'asks' ? `${head}${askCards(bag, thanks)}</div>` : `${head}<div class="all">${(Object.keys(WARES) as Ware[]).map(ware => {
      const needs = priceOf(ware, bag), had = bag[ware] ?? 0, of = WARES[ware].length, why = needs && listItems(needs).map(([item]) => WHY[item]).findLast(line => line);
      return `<article class="${needs ? '' : 'yours'}"><div class="art">${picture(ware, false, true)}${ware === 'deeper_backpack' ? `<b>+${DEEPER}</b>` : ''}</div><div><h3>${itemInfo(ware).name}</h3><p>${needs ? ABOUT[ware] : YOURS[ware]}</p>${needs && of > 1 ? `<p class="nth"><span aria-hidden="true">${WARES[ware].map((_, i) => `<u class="${i < had ? 'on' : ''}"></u>`).join('')}</span>The ${NTH[had]} of three: ${spacesIn(bag)} spaces become ${spacesIn(bag) + DEEPER}.</p>` : ''}</div>${needs ? `<div class="pay">${why ? `<q>${why}</q>` : ''}<div>${listItems(needs).map(([item, of]) => `<span class="${(bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}" aria-label="${itemInfo(item).name}: ${bag[item] ?? 0} of ${of}">${picture(item, false, true)}${bag[item] ?? 0}/${of}</span>`).join('')}</div><button type="button" data-ware="${ware}" ${holds(bag, needs) ? '' : 'disabled'}>Trade</button></div>` : ''}</article>`;
    }).join('')}</div></div>`;
    if (html === drawn) return;
    const top = wares.querySelector('.in')?.scrollTop ?? 0;
    wares.innerHTML = drawn = html;
    wares.querySelector('.in')!.scrollTop = top;
  }
  wares.addEventListener('click', e => {
    const on = e.target as Element, ware = on.closest<HTMLElement>('[data-ware]')?.dataset.ware, bring = on.closest<HTMLElement>('[data-bring]')?.dataset.bring, to = on.closest<HTMLElement>('[data-page]')?.dataset.page;
    if (on.closest('.shut')) leave(); else if (ware) { if (e.detail < 2) app.ask('trader', { trade: ware, has: game.bag[ware as Ware] ?? 0 }); } else if (bring) app.ask('requests', { bring }); else if (to) { page = to === 'asks' || to === 'who' ? to : 'trade'; thanks = ''; drawn = ''; draw(); wares.querySelector('.in')!.scrollTop = 0; }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  bubble.addEventListener('click', () => { if (gives === null) show(); else { take(); close(); } });

  asks.heard = draw;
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
        if (ms > HANDS_MS) take();
        if (!at || ms > GIVES_MS || away() > LEAVES + 2 || fight.isDown) close(); else overWim(app, bubble, { x: at.x, y: ONDALO.tall + 0.35, z: at.z });
        return;
      }
      if (open && page === 'asks' && wishesNow().length !== shows) { shows = wishesNow().length; draw(); }
      if (since === null && !open) return;
      if (!at || away() > LEAVES || fight.isDown) { leave(); return; }
      if (since !== null && !open && now - since > SPEAKS_MS) show();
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
