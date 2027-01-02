// Where you will stand in a moment because something takes you there: home, to a waystone or to a camp that calls. The picture grows the land there meanwhile (view/view.ts), so that it is ready as you arrive.
import type { Spot } from '../rules/spots';
import type { Game } from './game';

/** In tiles: people arrive beside the place itself. */
const NEAR = 8;
const bound = new WeakMap<Game, Spot & { until: number }>();
/** ms: how long it takes to get there. Null when nothing comes of it. */
export function goesSoon(game: Game, to: Spot | null, ms = 0) { if (to) bound.set(game, { x: to.x, z: to.z, until: performance.now() + ms + 1500 }); else bound.delete(game); }
export function boundFor(game: Game): Spot | null { const to = bound.get(game); return to && performance.now() < to.until ? to : null; }

/** Whether light covers the whole screen on such a way, so that nobody sees a picture that takes longer. */
const veils = new WeakSet<Game>();
export function veil(game: Game, on: boolean) { if (on) veils.add(game); else veils.delete(game); }
export const isVeiled = (game: Game) => veils.has(game);

/** Where you stood in the last picture, and whether all land that shows there was made. */
const drawn = new WeakMap<Game, Spot & { whole: boolean }>();
export function drew(game: Game, { x, z }: Spot, whole: boolean) { drawn.set(game, { x, z, whole }); }
/** Calls `then` once two pictures in a row showed you at the end of the way with all its land, or after `most` milliseconds in any case. Opening the light any sooner would show the picture standing still, and the old place once more. What it gives ends the wait. */
export function onceThere(game: Game, most: number, then: () => void): () => void {
  const to = bound.get(game), from = drawn.get(game), began = performance.now();
  let good = 0, over = false;
  const look = () => {
    if (over) return;
    const at = drawn.get(game), far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
    // Whoever went nowhere, because home is right here, is there too.
    const there = !at || (to ? far(at, to) < NEAR : !from || far(at, from) > 2);
    good = there && at?.whole !== false ? good + 1 : 0;
    if (good >= 2 || performance.now() - began > most) { over = true; then(); } else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  return () => { over = true; };
}
