// How far you are with the cook in the Mushroom Hollow, for the goals, Wim, the mouse and its picture. The rules are in rules/features/cook.ts.
import type { Object3D } from 'three';
import type { FromLarder } from '../rules/cook';
import type { CookStage } from '../rules/features/cook-stage';
import type { Game } from './game';

const stages = new WeakMap<Game, CookStage | null>(), figures = new WeakMap<Game, Object3D>(), answers = new WeakMap<Game, { right: boolean; at: number }>(), smells = new WeakMap<Game, number>(), pours = new WeakMap<Game, Pour>();
/** Four foods on their way into its pot: since when, and from where somebody threw them. */
export interface Pour { mix: readonly FromLarder[]; at: number; from: { x: number; z: number } }
/** In milliseconds: one food after the other, how long each is in the air, and how long the cook tastes before it answers. */
export const POURS = { every: 190, flies: 430, tastes: 260 } as const;
export const pour = (game: Game, mix: readonly FromLarder[]) => { pours.set(game, { mix, at: performance.now(), from: { x: game.position.x, z: game.position.z } }); };
export const pourOf = (game: Game) => pours.get(game) ?? null;
export const hearCook = (game: Game, stage: CookStage | null) => { stages.set(game, stage); };
export const showCook = (game: Game, figure: Object3D) => { figures.set(game, figure); };
export const cookStageOf = (game: Game): CookStage | null => stages.get(game) ?? null;
/** What came of the last mix that you put in its pot, and when: only once all of it has landed in there. Returns that moment. */
export function tastes(game: Game, right: boolean): number {
  const now = performance.now(), last = pours.get(game), at = last ? Math.max(now, last.at + POURS.every * (last.mix.length - 1) + POURS.flies + POURS.tastes) : now;
  answers.set(game, { right, at });
  return at;
}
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
