// Which waystones shine for you and which you have bought, as the rules last told this browser (rules/features/waystones.ts). The map, Ondalo's wares and the picture ask here.
import type { WaystoneNews } from '../rules/features/waystones';
import type { WaystoneId } from '../rules/waystones';
import type { Game } from './game';

interface Told { readonly lit: ReadonlySet<WaystoneId>; readonly bought: ReadonlySet<WaystoneId>; /** You have run past them, so you can wake up there. */ readonly passed: ReadonlySet<WaystoneId>; readonly mountain: boolean; /** Ondalo has said how its own takes you back. */ readonly told: boolean }
const all = new WeakMap<Game, Told>(), NOTHING: Told = { lit: new Set(), bought: new Set(), passed: new Set(), mountain: false, told: true };
export const hearWaystones = (game: Game, news: Extract<WaystoneNews, { lit: unknown }>) => {
  const before = all.get(game);
  if (before) for (const id of news.passed) if (!before.passed.has(id)) sparklesIn(game).set(id, performance.now());
  all.set(game, { lit: new Set(news.lit), bought: new Set(news.bought), passed: new Set(news.passed), mountain: news.mountain, told: news.told });
  WAYSTONES_HEARD.now();
};
export const waystonesOf = (game: Game): Told => all.get(game) ?? NOTHING;
/** Those that sparkle because you have just run past them for the first time, and since when. */
const sparkles = new WeakMap<Game, Map<WaystoneId, number>>();
export const sparklesIn = (game: Game) => { let on = sparkles.get(game); if (!on) sparkles.set(game, on = new Map()); return on; };
/** Who is on the way to one and dissolves or comes together again, and since when. features/waystones.ts of the drawing shows it. */
const ways = new WeakMap<Game, Map<number, { arrives: boolean; at: number }>>();
export const travelsIn = (game: Game) => { let on = ways.get(game); if (!on) ways.set(game, on = new Map()); return on; };
/** Ondalo's list draws itself again then. */
export const WAYSTONES_HEARD: { now: () => void } = { now: () => {} };
/** What a click on one on the map does, set by ui/features/waystones.ts. */
export const TRAVEL: { to: (id: WaystoneId) => void } = { to: () => {} };
