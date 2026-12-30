// How far you are with the cook in the Mushroom Hollow, for the goals, Wim, the mouse and its picture. The rules are in rules/features/cook.ts.
import type { Object3D } from 'three';
import type { CookStage } from '../rules/features/cook-stage';
import type { Game } from './game';

const stages = new WeakMap<Game, CookStage | null>(), figures = new WeakMap<Game, Object3D>(), answers = new WeakMap<Game, { right: boolean; at: number }>(), smells = new WeakMap<Game, number>();
export const hearCook = (game: Game, stage: CookStage | null) => { stages.set(game, stage); };
export const showCook = (game: Game, figure: Object3D) => { figures.set(game, figure); };
export const cookStageOf = (game: Game): CookStage | null => stages.get(game) ?? null;
/** What came of the last mix that you put in its pot, and when. */
export const tastes = (game: Game, right: boolean) => { answers.set(game, { right, at: performance.now() }); };
export const tasteOf = (game: Game) => answers.get(game) ?? null;
/** null on land without it. */
export function cookIn(game: Game): { x: number; z: number; figure: Object3D | null } | null {
  for (const { x, z } of game.land.ofKind('mushroom_cook')) return { x, z, figure: figures.get(game) ?? null };
  return null;
}
/** Whether Wim smells the soup: you could wake the Wartlock, and haven't talked to the cook. */
export const smellsSoup = (game: Game, won: boolean) => cookIn(game) !== null && cookStageOf(game) === null && (won || Boolean(game.bag.waking_coal));
/** Since when its smell drifts through the Hollow. It begins only once Wim has said that it smells of soup, as Becca asked. null: not yet. */
export const smellSince = (game: Game) => smells.get(game) ?? null;
export const setSmell = (game: Game, since: number | null) => { if (since === null) smells.delete(game); else smells.set(game, since); };
