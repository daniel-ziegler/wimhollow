// Where you will stand in a moment because something takes you there: home, to a waystone or to a camp that calls. The picture grows the land there meanwhile (view/view.ts), so that it is ready as you arrive.
import type { Spot } from '../rules/spots';
import type { Game } from './game';

const bound = new WeakMap<Game, Spot & { until: number }>();
/** ms: how long it takes to get there. Null when nothing comes of it. */
export function goesSoon(game: Game, to: Spot | null, ms = 0) { if (to) bound.set(game, { x: to.x, z: to.z, until: performance.now() + ms + 1500 }); else bound.delete(game); }
export function boundFor(game: Game): Spot | null { const to = bound.get(game); return to && performance.now() < to.until ? to : null; }
