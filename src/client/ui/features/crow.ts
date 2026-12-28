// Asking the crow beside a puzzle for a hint: a bubble over it says so, and shows what it wants for one. A click on it, or E, does it. See rules/features/crow.ts.
// The first time that you find something it eats, a crow flies by and says what that is for.
import { TRY } from '../../address';
import { beside, cairnsIn } from '../../../rules/features/cairns';
import { isHidden } from '../../../rules/features/views';
import { CLUES, crowAt, FOOD, hintFor, isFree, type CrowMet, type CrowNews } from '../../../rules/features/crow';
import { HINT_PLACES } from '../../../rules/features/hints-try';
import { FENCINGS } from '../../fencing';
import { fightOf } from '../../fight';
import { showing } from '../showing';
import { moments } from '../moments';
import { reachOf } from '../../../rules/features/puzzle-board';
import { solve } from '../../../rules/features/cairn-stones';
import { itemInfo, type ItemId } from '../../../rules/items';
import { stacking } from '../../stacking';
import { crows, visitor } from '../../view/features/crow';
import { picture } from '../pictures';
import { heightAt } from '../../view/mountain/ground';
import './crow.css';
import type { StartScreen } from './screen';

/** In tiles: how close to a garden you see what the crow wants, and how high over the ground the bubble's tip is. */
const NEAR = 1.7, OVER = 1.2;
/** Nobody means to feed it twice this fast, in milliseconds. */
const PAUSE = 700;
/** What it says about each of its foods, once, and for how long, in milliseconds. */
const TELLS: readonly { item: ItemId; words: string }[] = [{ item: FOOD.garden, words: 'Caw! I trade puzzle hints for these.' }, { item: FOOD.cairns, words: 'Caw! I trade hints at stacked stones for these.' }];
const TALKS = 6500;
/** Undo jumps three times, each lower than the last. `translate`, because its slow glow already uses `scale`. */
const BOUNCE = [0, -1.5, 0, -0.9, 0, -0.4, 0].map((up, i) => ({ translate: `0 ${up}rem`, easing: i % 2 ? 'ease-in' : 'ease-out' })), BOUNCE_MS = 1100;

export const crow: StartScreen = app => {
  const { game } = app, bubble = document.createElement('button');
  let at: string | null = null, shows = '', fedAt = -1e9;
  /** The stones as they lay when the crow said that they are stuck. Until they can be won again, Undo stays lit. */
  let stuck = false;
  const says = document.createElement('div');
  /** What it has told you before, as the rules keep it. null: they haven't said. */
  let met: ItemId[] | null = null, talksUntil = 0, lookAt = 0;
  says.id = 'crow-says'; says.hidden = true; says.setAttribute('role', 'status');
  document.getElementById('hud')!.append(says);
  bubble.id = 'crow-wish'; bubble.type = 'button'; bubble.hidden = true;
  bubble.addEventListener('click', () => { bubble.blur(); feed(); });
  document.getElementById('hud')!.prepend(bubble);

  const garden = (id: string) => [...game.land.things.values()].find(t => t.kind === 'garden' && t.state.board === id);
  const cairns = () => cairnsIn(game.land.things.values(), stacking.place);
  const atStones = () => at === crowAt(stacking.place);
  const food = (): ItemId => (atStones() ? FOOD.cairns : FOOD.garden);
  const free = () => { const puzzle = at === null ? undefined : atStones() ? cairns() : garden(at); return puzzle !== undefined && isFree(puzzle.state); };
  const has = () => at !== null && (free() || (game.bag[food()] ?? 0) > 0);
  function feed() {
    const now = performance.now();
    if (at === null || !has() || crows.get(at)?.busy || now - fedAt < PAUSE) return;
    fedAt = now;
    if (!atStones()) { app.ask('crow', { garden: at, clues: garden(at)?.state.clues }); return; }
    stacking.lift(null);
    app.ask('crow', { place: stacking.place, made: stacking.count, way: solve(stacking.board, stacking.stones) });
  }
  /** Which crow you can feed from here, if it still has something to say. */
  function place(): string | null {
    const { x, z } = game.position;
    if (stacking.near && crows.has(crowAt(stacking.place))) return stacking.hasHints && stacking.ready && !stacking.tip ? crowAt(stacking.place) : null;
    // Only in the closer view.
    if (!document.body.classList.contains('at-garden')) return null;
    return FENCINGS.map(f => f.garden).find(g => crows.has(g.id) && Math.hypot(x - g.x, z - g.z) < reachOf(g) + NEAR && Number(garden(g.id)?.state.clues) < CLUES[g.id]!.order.length)?.id ?? null;
  }
  /** At every refusal, also when Undo is lit already. */
  function bounceUndo() {
    if (!stacking.hasHints || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelector('#cairn-buttons button')?.animate(BOUNCE, BOUNCE_MS);
  }
  /** A crow comes by about something new in your bag, once nothing else wants your attention. */
  function visits(now: number) {
    const { classList } = document.body, { x, z } = game.position;
    if (visitor.wants) {
      if (visitor.at && !talksUntil) talksUntil = now + TALKS;
      if (talksUntil && (now > talksUntil || fightOf(game).fighting(now))) { visitor.leaves = true; talksUntil = 0; app.pin(says, null); return; }
      app.pin(says, talksUntil && visitor.at ? { ...visitor.at, y: visitor.at.y + 0.75 } : null);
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
  const isStuck = () => stacking.hasHints && !stacking.solved && solve(stacking.board, stacking.stones) === null;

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
    welcome() { stuck = false; talksUntil = 0; app.pin(says, null); },
    news(news) { const said = news as CrowNews | CrowMet; if ('met' in said) met = said.met; else if ('stuck' in said) { stuck = true; stacking.stuck = true; bounceUndo(); } },
    changed() { if (stuck) { stuck = isStuck(); if (stuck) stacking.stuck = true; } },
    frame(now) {
      visits(now);
      stacking.tip = stacking.hasHints && stacking.ready ? hintFor(stacking.stones, cairns()?.state.hint) : null;
      at = place();
      const crow = at === null ? undefined : crows.get(at);
      app.pin(bubble, crow && !crow.busy ? { x: crow.x, y: atStones() ? heightAt(crow.x, crow.z) + 0.35 : OVER, z: crow.z } : null);
      if (!crow) return;
      const item = food(), isGift = free(), count = game.bag[item] ?? 0, text = `${item} ${isGift || count}`;
      if (text === shows) return;
      shows = text;
      bubble.innerHTML = `${isGift ? '' : picture(item)}<span>${isGift ? 'Free hint' : 'Hint'}</span><b>${isGift ? '' : count}</b><kbd aria-hidden="true">E</kbd>`;
      bubble.classList.toggle('none', !isGift && !count); bubble.classList.toggle('free', isGift); bubble.classList.toggle('beside', item === FOOD.cairns);
      bubble.ariaLabel = isGift ? 'Ask the crow for a free hint' : count ? `Give the crow a ${itemInfo(item).name.toLowerCase()}` : `The crow wants a ${itemInfo(item).name.toLowerCase()}`;
    },
    offer() {
      const crow = at === null ? undefined : crows.get(at);
      if (!crow || crow.busy || !has()) return null;
      // In the closer view E is for the crow, whatever else lies beside you.
      return { word: free() ? 'Ask' : 'Feed', name: 'Crow', far: 0, at: { x: crow.x, y: OVER, z: crow.z }, figure: crow.figure, use: feed, sign: bubble };
    },
  };
};
