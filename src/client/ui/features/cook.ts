// The cook in the Mushroom Hollow: a click or tap on it, or E next to it. It says its riddle, and people put four things out of its larder into the pot, in order. The rules are in rules/features/cook.ts.
import type { CookNews } from '../../../rules/features/cook';
import { whereIs } from '../../goals';
import { breaks, LARDER, PLACES, RIDDLE, type FromLarder } from '../../../rules/cook';
import { itemInfo } from '../../../rules/items';
import { companionOf } from '../../companion';
import { cookIn, cookStageOf, hearCook, pour, POURS, setSmell, smellSince, smellsSoup, tastes } from '../../cook';
import { plop, wake } from '../../view/slicing/sounds';
import { spiritIn } from '../../stump-spirit';
import { fightOf } from '../../fight';
import { hasWonHere } from '../../goals';
import { COOK } from '../../view/mushroom-cook';
import { wimText } from '../../wim-lines';
import { moments } from '../moments';
import { picture } from '../pictures';
import { sizable } from '../sizable';
import { isCovered } from './companion';
import { showing } from '../showing';
import type { StartScreen } from './screen';
import { overWim } from './wim-bubble';
import './wim.css';
import './cook.css';

const HELLO = ['Ooh, a nose! And someone behind it.', 'My soup isn’t done. I have six things here, and it only wants four.'];
/** What it says to a mix that isn't it, one after the other. From the third on, a line of the riddle that the mix breaks is marked too. */
const WRONG = ['Hmm. No. That tastes of wet socks.', 'Pfff! Now it tastes of old boots.', 'Bleh! Look, that line up there. You forgot it.', 'My spoon is crying. Read that line again.'], HELPS_FROM = 3;
/** So long Wim has to be there in peace before it speaks of the soup, in milliseconds. */
const SNIFFS_MS = 1500;
const THANKS = ['Mmm! There it is. You listen well.', 'Take my little fire, and my book. I know it all by heart.', 'Dewberries grow right beside my pot. Three of them make a fine first dish.'], AGAIN = ['Stir, stir. Are you cooking yet?', 'Never trust a cook without a spot on the apron.', 'Glowcaps. Everybody tries the glowcaps first.'];
/** What it says of the soup that they have from it now, right after its thanks. Becca's idea: the two are old friends. Whoever runs off has the soup all the same (`giveSoup` in the rules), and the card of its gifts and the goal say what it is for. */
const FAVOR = ['Oh, one more thing! I have an old friend, Burlwick. He sleeps all day.', 'Follow the yellow leaves and you’ll find him. Take him this soup, while it’s warm.', 'And mind his temper.'];
/** In tiles: how close you can talk to it, how far you can go until it stops, and from where Wim sees the pot. */
/** How much farther away it counts for E once it has nothing new to say, in tiles. */
const STEPS_BACK = 2.5;
const REACH = 3.4, LEAVES = 5.5, SEES = 9;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
const readFor = (line: string) => 1500 + line.length * 40;
/** How long its hat stays up before it speaks, and when after that its gift is told, in milliseconds. */
const TASTES_MS = 1500, GIFT_MS = 2600;
/** Something this much higher looks like one tile farther up the ground. Down the screen, along the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };
const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';

export const cook: StartScreen = app => {
  const { game } = app, fight = fightOf(game), wim = companionOf(game), hud = document.getElementById('hud')!, bubble = document.createElement('div'), panel = document.createElement('section');
  /** What it still has to say, and since when it says the first of that. */
  let lines: string[] = [], since = 0, open = false, mix: (FromLarder | null)[] = Array(PLACES).fill(null), broken = -1, wrongs = 0, calm = 0, sent = false, says = '', chats = 0, gift = Infinity, seen = false, last = 0, wrongAt = Infinity;
  bubble.id = 'cook-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  panel.id = 'riddle'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'The cook’s riddle');
  hud.append(bubble, panel);
  sizable(panel, { name: 'riddle', least: { w: 21, h: 20 }, most: { w: 44, h: 42 } });

  const away = () => { const at = cookIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  // Wim's own words would stand half behind the cook's.
  function say(all: readonly string[], after = 0) { if (!wim.isAnswer) wim.hush(); lines = [...all]; since = performance.now() + after; bubble.innerHTML = `<h3>Mushroom cook</h3><p>${lines[0]}</p>`; }
  function goOn() {
    showing.after = 0;
    lines.shift();
    if (lines.length) say(lines); else { app.pin(bubble, null); if (cookStageOf(game) === 'met') show(); }
  }
  function close() { open = false; wrongAt = Infinity; showing.after = 0; panel.hidden = true; lines = []; sent = false; app.pin(bubble, null); }
  function show() { open = true; sent = false; says = ''; panel.hidden = false; draw(); }
  function talk() {
    if (open) { close(); return; }
    if (lines.length) { if (performance.now() > since) goOn(); return; }
    const stage = cookStageOf(game);
    if (stage === 'met') show(); else if (stage === 'done') say([AGAIN[chats++ % AGAIN.length]!]); else { app.ask('cook', { hear: true }); say(HELLO); }
  }
  function draw() {
    if (!open) return;
    const isFull = !mix.includes(null);
    const down = panel.querySelector('.in')?.scrollTop ?? 0;
    panel.innerHTML = `<button type="button" class="shut" aria-label="Close">${CROSS}</button><div class="in"><div class="asks"><h2>What goes in the pot?</h2><p>Four go in, in order. Two stay out.</p>
      <ol class="words">${RIDDLE.map((line, i) => `<li${i === broken ? ' class="broken"' : ''}>${line.says}</li>`).join('')}</ol></div>
      <div class="mix"><div class="pot${sent ? ' pours' : ''}" style="--every:${POURS.every}ms">${mix.map((item, i) => `<div>${item ? `<button type="button" data-out="${i}" aria-label="Take out the ${itemInfo(item).name}">${picture(item, false, true)}</button>` : '<i></i>'}<b>${i === 0 ? 'First' : i === PLACES - 1 ? 'Last' : i + 1}</b></div>`).join('')}</div>
      <p class="says" role="status">${sent ? 'In they go!' : says || (isFull && !sent ? 'Take one out to change it.' : '')}</p>
      <div class="larder">${LARDER.map(item => `<button type="button" data-in="${item}" ${mix.includes(item) ? `class="in-pot" aria-pressed="true"` : isFull ? 'disabled' : ''}>${picture(item, false, true)}<span>${itemInfo(item).name}</span></button>`).join('')}</div>
      <button type="button" class="stir" ${!isFull || sent ? 'disabled' : ''}>Put them in the pot</button></div></div>`;
    panel.querySelector('.in')!.scrollTop = down;
  }
  panel.addEventListener('click', e => {
    const on = e.target as Element, into = on.closest<HTMLElement>('[data-in]')?.dataset.in, out = on.closest<HTMLElement>('[data-out]')?.dataset.out, item = LARDER.find(id => id === into), free = mix.indexOf(null), held = item ? mix.indexOf(item) : -1;
    if (on.closest('.shut')) close();
    else if (held >= 0 && !sent) { mix[held] = null; draw(); }
    else if (item && free >= 0 && !sent) { mix[free] = item; says = ''; broken = -1; draw(); }
    else if (out && !sent) { mix[Number(out)] = null; draw(); }
    else if (on.closest('.stir') && free < 0 && !sent) {
      const all = mix.flatMap(food => food ?? []);
      // First they fly, because in a world of your own the answer is there at once.
      sent = true; pour(game, all); draw(); wake(); app.ask('cook', { mix });
      all.forEach((_, i) => setTimeout(() => plop(i * 2, false), POURS.every * i + POURS.flies));
    }
    // So that the keys reach the game again.
    (document.activeElement as HTMLElement | null)?.blur();
  });
  bubble.addEventListener('click', talk);

  /** A click on it or its pot, or on the ground right under it. */
  const click = (x: number, z: number) => {
    const at = cookIn(game);
    if (!at || away() > REACH || !game.land.reaches(game.position, at) || isBusy()) return false;
    if (![0, 0.6, 1.2, 1.8].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < COOK.wide)) return false;
    talk();
    return true;
  };
  return {
    welcome() { close(); mix.fill(null); broken = -1; calm = 0; setSmell(game, null); hearCook(game, null); gift = Infinity; seen = false; wrongs = 0; },
    news(news) {
      const now = news as CookNews;
      if ('wrong' in now) { wrongAt = tastes(game, false); return; }
      hearCook(game, now.stage);
      if (!now.now || now.stage !== 'done') return;
      close();
      const at = tastes(game, true), waits = at - performance.now() + TASTES_MS;
      say(spiritIn(game) ? [...THANKS, ...FAVOR] : THANKS, waits); gift = performance.now() + waits + GIFT_MS;
      // First the foods hop in, the hat goes up and it says that it was right. The card of the recipe used to cover all of that.
      showing.after = since + readFor(THANKS[0]!) + 200;
    },
    key(code) { if (!open || code !== 'Escape') return false; close(); return true; },
    frame(now) {
      const at = cookIn(game), passed = Math.min(100, now - last); last = now;
      // The card of its new recipes lay over its thanks, which were gone by the time that people had read it.
      if (now >= wrongAt) { wrongAt = Infinity; says = WRONG[Math.min(wrongs++, WRONG.length - 1)]!; broken = wrongs >= HELPS_FROM ? breaks(mix.filter(item => item !== null)) : -1; sent = false; draw(); }
      if (lines.length && showing.big && now >= showing.after) { since += passed; gift += passed; }
      if (now > gift) { gift = Infinity; moments.tell({ title: 'A gift from the cook', rows: [{ picture: picture('recipe_book'), name: itemInfo('recipe_book').name, text: 'It is in your bag, under Cooking' }, { picture: picture('cooking_fire'), name: itemInfo('cooking_fire').name, text: `It is in your ${whereIs(game, 'cooking_fire')}. Place it on the ground` }, ...(spiritIn(game) ? [{ picture: picture('heartbeet_soup'), name: 'Warm soup', text: 'For his old friend Burlwick. Follow the yellow leaves' }] : [])] }); }
      if (!at) return;
      // It says so first, and only then the smell shows. Once Wim has said it, `leadsIn` does nothing more.
      if (smellSince(game) === null && smellsSoup(game, hasWonHere(game))) {
        if (wim.hasSaid('new.soup')) setSmell(game, now);
        else if (!wim.here || wim.words || wim.settles || isCovered() || document.body.classList.contains('picking') || isBusy()) calm = now;
        else if (now - (calm ||= now) > SNIFFS_MS) wim.leadsIn('new.soup');
      }
      if (!seen && smellSince(game) !== null && away() < SEES && smellsSoup(game, hasWonHere(game)) && wim.here && !wim.words) { seen = true; wim.remarks({ text: wimText('soup.near'), needs: [] }); }
      if (!open && !lines.length) return;
      if (away() > LEAVES || fight.isDown) { close(); return; }
      if (!lines.length || now < since) return;
      if (now - since > readFor(lines[0]!)) goOn();
      if (lines.length) overWim(app, bubble, { x: at.x, y: COOK.tall + 0.4, z: at.z });
    },
    offer() {
      const at = cookIn(game), far = away();
      if (!at || far > REACH || isBusy()) return null;
      // Once it has given its fire away, whatever stands beside it comes first, such as that fire.
      return { word: open ? 'Close' : 'Talk', name: 'Mushroom cook', far: !open && cookStageOf(game) === 'done' ? far + STEPS_BACK : far, at: { x: at.x, y: COOK.tall + 0.4, z: at.z }, use: talk, ...(lines.length || open ? { sign: open ? panel : bubble } : {}) };
    },
    press: click,
    tap: click,
  };
};
