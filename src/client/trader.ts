// Where Ondalo is and how it is drawn, for its screen and for the mouse.
import type { Object3D } from 'three';
import type { Game } from './game';

const figures = new WeakMap<Game, Object3D>();
export const showTrader = (game: Game, figure: Object3D) => { figures.set(game, figure); };
export function traderIn(game: Game): { x: number; z: number; figure: Object3D | null } | null {
  for (const thing of game.land.things.values()) if (thing.kind === 'trader') return { x: thing.x, z: thing.z, figure: figures.get(game) ?? null };
  return null;
}
