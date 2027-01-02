// Asking the crow beside a puzzle for a hint: a bubble over it says so, and shows what it wants for one. A click on it, or E, does it. See rules/features/crow.ts.
// Where a hint means starting the puzzle over, it asks first, with one button for both: at a garden as soon as something is drawn. At the cairns it takes wrong moves back by itself.
// The first time that you find something it eats, a crow flies by and says what that is for.
import { TRY } from '../../address';
import { risesOn } from '../../../rules/cave';
import { beside, cairnsIn } from '../../../rules/features/cairns';
import { isHidden } from '../../../rules/features/views';
import { crowAt, FOOD, hasClue, hintFor, isFree, type CrowMet, type CrowNews } from '../../../rules/features/crow';
import { HINT_PLACES } from '../../../rules/features/hints-try';
import { FENCINGS } from '../../fencing';
import { fightOf } from '../../fight';
import { showing } from '../showing';
import { moments } from '../moments';
import { reachOf } from '../../../rules/features/puzzle-board';
import { itemInfo, type ItemId } from '../../../rules/items';
import { stacking, STACKINGS } from '../../stacking';
import { crows, visitor } from '../../view/features/crow';
import { picture } from '../pictures';
import './crow.css';
import type { StartScreen } from './screen';

/** In tiles: how close to a garden you see what the crow wants, and how high over the ground the bubble's tip is. */
const NEAR = 1.7, OVER = 1.2;
/** Nobody means to feed it twice this fast, in milliseconds. */
const PAUSE = 700;
/** So long after the question came nothing answers it yet, in milliseconds: the second half of a double click must not wipe a puzzle. */
const SETTLES = 450;
/** What it says about each of its foods, once, and for how long, in milliseconds. */
const TELLS: readonly { item: ItemId; words: string }[] = [{ item: FOOD.garden, words: 'Caw! I trade puzzle hints for these.' }, { item: FOOD.cairns, words: 'Caw! I trade hints at stacked stones for these.' }];
const TALKS = 6500;

export const crow: StartScreen = app => {
  const { game } = app, bubble = document.createElement('button'), question = document.createElement('div');
  /** What the question is about while it shows: which crow, how the puzzle was, and since when. */
  let asked: { at: string; was: string; since: number } | null = null;
  let at: string | null = null, shows = '', fedAt = -1e9;
  const says = document.createElement('div');
  /** What it has told you before, as the rules keep it. null: they haven't said. */
  let met: ItemId[] | null = null, talksUntil = 0, lookAt = 0;
  says.id = 'crow-says'; says.hidden = true; says.setAttribute('role', 'status');
  document.getElementById('hud')!.append(says);
  bubble.id = 'crow-wish'; bubble.type = 'button'; bubble.hidden = true;
  bubble.addEventListener('click', () => { bubble.blur(); feed(); });
  document.getElementById('hud')!.prepend(bubble);
  question.id = 'crow-asks'; question.hidden = true; question.setAttribute('role', 'dialog'); question.setAttribute('aria-labelledby', 'crow-asks-title');
  question.addEventListener('click', e => {
    const button = (e.target as Element).closest('button');
    if (!button) return;
    button.blur();
    if (button.classList.contains('go')) restart(); else keep();
  });
  document.getElementById('hud')!.append(question);
  // Whoever goes on with the puzzle has answered.
  window.addEventListener('pointerdown', e => { if (asked && !question.contains(e.target as Node)) keep(); }, true);

  const garden = (id: string) => { for (const t of game.land.ofKind('garden')) if (t.state.board === id) return t; return undefined; };
  const cairns = () => cairnsIn(game.land.ofKind('cairns'), stacking.place);
  const atStones = () => at === crowAt(stacking.place);
  const food = (): ItemId => (atStones() ? FOOD.cairns : FOOD.garden);
  const free = () => { const puzzle = at === null ? undefined : atStones() ? cairns() : garden(at); return puzzle !== undefined && isFree(puzzle.state); };
  /** Whether all that is left to ask for costs nothing: it takes the stones back, to where it has shown a move already or where Undo is lit for everyone. */
  const back = () => {
    if (!atStones() || !stacking.count || (!stacking.stuck && !cairns()?.state.hint)) return false;
    const good = stacking.lastGood;
    return good !== null && good.kept < stacking.count && (stacking.stuck || hintFor(stacking.stonesAfter(good.kept), cairns()?.state.hint) !== null);
  };
  const acorns = () => game.bag[food()] ?? 0;
  /** Going back is free, and only then a new hint may cost something. */
  const knows = () => back() && hintFor(stacking.stonesAfter(stacking.lastGood!.kept), cairns()?.state.hint) !== null;
  const has = () => at !== null && (free() || acorns() > 0 || back());
  function feed() {
    const now = performance.now();
    if (asked) { restart(); return; }
    if (at !== null && !has()) { app.say(`Caw! A hint here costs a ${itemInfo(food()).name.toLowerCase()}, and you have none.`); return; }
    if (at === null || !has() || crows.get(at)?.busy || now - fedAt < PAUSE) return;
    const fencing = atStones() ? undefined : fencingAt(at);
    if (fencing?.drawing) return;
    fedAt = now;
    if (fencing && fencing.fence.length > 1) { asks(now); return; }
    if (!atStones()) { app.ask('crow', { garden: at, clues: garden(at)?.state.clues }); return; }
    stacking.lift(null);
    const good = stacking.lastGood;
    if (good) app.ask('crow', { place: stacking.place, made: stacking.count, way: good.way, ...(good.kept < stacking.count && { back: good.kept }) });
  }
  const fencingAt = (id: string) => FENCINGS.find(f => f.garden.id === id);
  /** As long as this stays the same, so does the question. */
  const standing = () => (at === null ? '' : `${garden(at)?.state.clues} ${fencingAt(at)?.fence.join()}`);
  function asks(now: number) {
    asked = { at: at!, was: standing(), since: now };
    const item = food(), count = game.bag[item] ?? 0, name = itemInfo(item).name.toLowerCase();
    const cost = free() ? 'The first one is free.' : `${picture(item)}<span>Costs 1 ${name}. You have ${count}.</span>`;
    question.innerHTML = `<h2 id="crow-asks-title">Restart the puzzle for a hint?</h2><p>${cost}</p>
      <nav><button type="button" class="go"><kbd aria-hidden="true">E</kbd>Restart and get hint</button><button type="button"><kbd aria-hidden="true">Esc</kbd>Keep going</button></nav>`;
    question.hidden = false;
  }
  function keep() { asked = null; question.hidden = true; }
  function restart() {
    if (!asked || performance.now() - asked.since < SETTLES) return;
    const { at } = asked;
    keep(); fedAt = performance.now();
    app.ask('crow', { garden: at, clues: garden(at)?.state.clues, again: true });
  }
  /** Which crow you can feed from here, if it still has something to say. */
  function place(): string | null {
    const { x, z } = game.position;
    if (stacking.near && crows.has(crowAt(stacking.place))) return stacking.hasHints && stacking.ready && !stacking.tip && !stacking.goesBack ? crowAt(stacking.place) : null;
    // Only in the closer view.
    if (!document.body.classList.contains('at-garden')) return null;
    return FENCINGS.map(f => f.garden).find(g => crows.has(g.id) && Math.hypot(x - g.x, z - g.z) < reachOf(g) + NEAR && hasClue(g, garden(g.id)?.state.clues))?.id ?? null;
  }
  /** A crow comes by about something new in your bag, once nothing else wants your attention. */
  function visits(now: number) {
    const { classList } = document.body;
    if (visitor.wants) {
      if (visitor.at && !talksUntil) talksUntil = now + TALKS;
      if (talksUntil && (now > talksUntil || fightOf(game).inCombat)) { visitor.leaves = true; talksUntil = 0; app.pin(says, null); return; }
      app.pin(says, talksUntil && visitor.at ? { ...visitor.at, y: 0.75 } : null);
      return;
    }
    const news = met && !visitor.leaves && TELLS.find(t => (game.bag[t.item] ?? 0) > 0 && !met!.includes(t.item));
    if (!news || !game.me || moments.inFight(game, now) || showing.waits || moments.own || ['at-garden', 'at-cairns', 'reading', 'picking'].some(c => classList.contains(c)) || document.getElementById('waking')) return;
    if (now < lookAt) return;
    lookAt = now + 700;
    // To your left on the screen, or wherever there is room beside you and no tree in front of it. Under dense trees it waits until you are out of them.
    const spot = [1.5, 2.2].flatMap(far => [1, 0, 0.75, 0.25, 1.25, 1.75].map(a => beside(game.position, Math.cos(a * Math.PI) * far, Math.sin(a * Math.PI) * far))).find(s => game.land.isFree(s.x, s.z, 0.25) && !isHidden(game.land, s, 0.3));
    if (!spot) return;
    met = [...met!, news.item]; app.ask('crow', { met: news.item });
    says.innerHTML = `${picture(news.item)}<span>${news.words}</span>`;
    visitor.wants = spot;
  }

  // On a page made for trying the hints, buttons lead from one puzzle to the next.
  if (TRY.includes('show=hints')) {
    const row = document.createElement('div');
    row.id = 'hint-places';
    for (const [hints, name] of Object.entries(HINT_PLACES)) {
      const go = document.createElement('button');
      go.type = 'button'; go.textContent = name;
      go.addEventListener('click', () => { go.blur(); app.ask('testing', { hints }); });
      row.append(go);
    }
    document.getElementById('hud')!.append(row);
  }

  return {
    welcome() { keep(); talksUntil = 0; app.pin(says, null); },
    news(news) { const said = news as CrowNews | CrowMet; if ('met' in said) met = said.met; else if ('back' in said) for (const stones of Object.values(STACKINGS)) if (crowAt(stones.place) === said.at) stones.takesBack = true; },
    key(code) { if (!asked || (code !== 'Escape' && code !== 'KeyQ')) return false; keep(); return true; },
    frame(now) {
      visits(now);
      stacking.tip = stacking.hasHints && stacking.ready && !stacking.goesBack ? hintFor(stacking.stones, cairns()?.state.hint) : null;
      at = place();
      if (asked && (asked.at !== at || asked.was !== standing() || !has())) keep();
      const crow = at === null ? undefined : crows.get(at);
      app.pin(bubble, crow && !crow.busy && !asked ? { x: crow.x, y: atStones() ? 0.35 : OVER, z: crow.z } : null);
      if (!crow) return;
      const along = app.onScreen({ x: crow.x, y: OVER, z: crow.z }).x / innerWidth;
      bubble.classList.toggle('west', along < 0.35); bubble.classList.toggle('east', along > 0.65);
      const item = food(), isBack = !free() && (knows() || (!acorns() && back())), isGift = free() || isBack, count = acorns(), text = `${at} ${item} ${isBack ? 'back' : isGift || count}`;
      if (text === shows) return;
      shows = text;
      bubble.innerHTML = `${isGift ? '' : picture(item)}<span>${isBack ? 'Go back' : isGift ? 'Free hint' : 'Hint'}</span><b>${isGift ? '' : count}</b><kbd aria-hidden="true">E</kbd>`;
      bubble.classList.toggle('none', !isGift && !count); bubble.classList.toggle('free', isGift); bubble.classList.toggle('beside', atStones()); bubble.classList.toggle('right', atStones() && risesOn(game.land.map));
      bubble.ariaLabel = isBack ? 'Let the crow take back the wrong moves' : isGift ? 'Ask the crow for a free hint' : count ? `Give the crow a ${itemInfo(item).name.toLowerCase()}` : `The crow wants a ${itemInfo(item).name.toLowerCase()}`;
    },
    offer() {
      const crow = at === null ? undefined : crows.get(at);
      if (!crow || crow.busy || !has()) return null;
      // In the closer view E is for the crow, whatever else lies beside you.
      return { word: free() || knows() || !acorns() ? 'Ask' : 'Feed', name: 'Crow', far: 0, at: { x: crow.x, y: OVER, z: crow.z }, figure: crow.figure, use: feed, sign: bubble };
    },
  };
};
