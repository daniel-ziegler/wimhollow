// Where Ondalo is and how it is drawn, for its screen and for the mouse.
import type { Object3D } from 'three';
import type { Game } from './game';

const shut = new WeakSet<Game>();
/** Whether Ondalo doesn't talk to you yet, because you haven't got a canoe (`isTraderOpen` in rules/features/meet-trader.ts). */
export const isTraderShut = (game: Game) => shut.has(game);
export const hearTrader = (game: Game, isShut: boolean) => { if (isShut) shut.add(game); else shut.delete(game); };
const traded = new WeakSet<Game>();
/** Whether you have seen its wares since the page opened. Its gift only comes once you are done with them, so until then the goal says that there is more (`traderGoal` in goals.ts). */
export const hasTraded = (game: Game) => traded.has(game);
export const sawWares = (game: Game) => { traded.add(game); };
const figures = new WeakMap<Game, Object3D>();
export const showTrader = (game: Game, figure: Object3D) => { figures.set(game, figure); };
export function traderIn(game: Game): { x: number; z: number; figure: Object3D | null } | null {
  for (const thing of game.land.ofKind('trader')) return { x: thing.x, z: thing.z, figure: figures.get(game) ?? null };
  return null;
}
/** For steed.ts: someone just paid for the mount, so Ondalo hands over the whistle and asks for a name. renames: only that. Set by ui/features/trader.ts. */
export const handOver = { begin() {}, renames() {} };
/** The mount waits beside Ondalo until you have bought it: where, from its middle, right and down on the screen. */
export const MOUNT_BY = { right: -3.2, down: 1.6 } as const;
/** Ondalo's wares draw themselves again, if they are open. Set there too. */
export const drawWares = { now() {} };
