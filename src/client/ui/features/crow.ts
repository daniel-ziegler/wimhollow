// Feeding the crow beside a puzzle: a bubble over it shows what it wants. A click on it, or E, gives it one. See rules/features/crow.ts.
import { TRY } from '../../address';
import { cairnsIn } from '../../../rules/features/cairns';
import { CLUES, FOOD, hintFor, type CrowNews } from '../../../rules/features/crow';
import { HINT_PLACES } from '../../../rules/features/hints-try';
import { FENCINGS } from '../../fencing';
import { reachOf } from '../../../rules/features/puzzle-board';
import { solve } from '../../../rules/features/cairn-stones';
import { itemInfo, type ItemId } from '../../../rules/items';
import { stacking } from '../../stacking';
import { crows } from '../../view/features/crow';
import { picture } from '../pictures';
import './crow.css';
import type { StartScreen } from './screen';

/** In tiles: how close to a garden you see what the crow wants, and how high over the ground the bubble's tip is. */
const NEAR = 1.7, OVER = 1.2;
/** Nobody means to feed it twice this fast, in milliseconds. */
const PAUSE = 700;
/** Undo jumps three times, each lower than the last. `translate`, because its slow glow already uses `scale`. */
const BOUNCE = [0, -1.5, 0, -0.9, 0, -0.4, 0].map((up, i) => ({ translate: `0 ${up}rem`, easing: i % 2 ? 'ease-in' : 'ease-out' })), BOUNCE_MS = 1100;

export const crow: StartScreen = app => {
  const { game } = app, bubble = document.createElement('button');
  let at: string | null = null, shows = '', fedAt = -1e9;
  /** The stones as they lay when the crow said that they are stuck. Until they can be won again, Undo stays lit. */
  let stuck = false;
  bubble.id = 'crow-wish'; bubble.type = 'button'; bubble.hidden = true;
  bubble.addEventListener('click', () => { bubble.blur(); feed(); });
  document.getElementById('hud')!.prepend(bubble);

  const garden = (id: string) => [...game.land.things.values()].find(t => t.kind === 'garden' && t.state.board === id);
  const cairns = () => cairnsIn(game.land.things.values());
  const food = (place: string): ItemId => (place === 'cairns' ? FOOD.cairns : FOOD.garden);
  const has = () => (at === null ? 0 : game.bag[food(at)] ?? 0);
  function feed() {
    const now = performance.now();
    if (at === null || !has() || crows.get(at)?.busy || now - fedAt < PAUSE) return;
    fedAt = now;
    if (at !== 'cairns') { app.ask('crow', { garden: at, clues: garden(at)?.state.clues }); return; }
    stacking.lift(null);
    app.ask('crow', { made: stacking.count, way: solve(stacking.board, stacking.stones) });
  }
  /** Which crow you can feed from here, if it still has something to say. */
  function place(): string | null {
    const { x, z } = game.position;
    if (stacking.near && stacking.place === 'cairns1' && crows.has('cairns')) return stacking.hasHints && stacking.ready && !stacking.tip ? 'cairns' : null;
    // Only in the closer view.
    if (!document.body.classList.contains('at-garden')) return null;
    return FENCINGS.map(f => f.garden).find(g => crows.has(g.id) && Math.hypot(x - g.x, z - g.z) < reachOf(g) + NEAR && Number(garden(g.id)?.state.clues) < CLUES[g.id]!.order.length)?.id ?? null;
  }
  /** At every refusal, also when Undo is lit already. */
  function bounceUndo() {
    if (!stacking.hasHints || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelector('#cairn-buttons button')?.animate(BOUNCE, BOUNCE_MS);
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
    welcome() { stuck = false; },
    news(news) { const said = news as CrowNews; if ('stuck' in said) { stuck = true; stacking.stuck = true; bounceUndo(); } },
    changed() { if (stuck) { stuck = isStuck(); if (stuck) stacking.stuck = true; } },
    frame() {
      stacking.tip = stacking.hasHints && stacking.ready ? hintFor(stacking.stones, cairns()?.state.hint) : null;
      at = place();
      const crow = at === null ? undefined : crows.get(at);
      app.pin(bubble, crow && !crow.busy ? { x: crow.x, y: at === 'cairns' ? 0.35 : OVER, z: crow.z } : null);
      if (!crow) return;
      const item = food(at!), count = has(), text = `${item} ${count}`;
      if (text === shows) return;
      shows = text;
      bubble.innerHTML = `${picture(item)}<b>${count}</b><kbd aria-hidden="true">E</kbd>`;
      bubble.classList.toggle('none', !count); bubble.classList.toggle('beside', item === FOOD.cairns);
      bubble.ariaLabel = count ? `Give the crow a ${itemInfo(item).name.toLowerCase()}` : `The crow wants a ${itemInfo(item).name.toLowerCase()}`;
    },
    offer() {
      const crow = at === null ? undefined : crows.get(at);
      if (!crow || crow.busy || !has()) return null;
      // In the closer view E is for the crow, whatever else lies beside you.
      return { word: 'Feed', name: 'Crow', far: 0, at: { x: crow.x, y: OVER, z: crow.z }, figure: crow.figure, use: feed, sign: bubble };
    },
  };
};
