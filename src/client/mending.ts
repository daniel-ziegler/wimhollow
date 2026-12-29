// How far you are with the half rebuilt city, and since when it rebuilds itself for you. The rules are in rules/features/mending.ts.
import { MENDED, type MendStage } from '../rules/features/mending';
import type { Game } from './game';

const stages = new WeakMap<Game, { stage: MendStage | null; began: number | null }>();
const of = (game: Game) => { let at = stages.get(game); if (!at) stages.set(game, at = { stage: null, began: null }); return at; };
export const hearMending = (game: Game, stage: MendStage | null) => { of(game).stage = stage; };
export const mendStageOf = (game: Game): MendStage | null => of(game).stage;
/** You see it from here on. since: it has gone on for so many milliseconds already. null: you don't. */
export const seeMending = (game: Game, since: number | null) => { of(game).began = since === null ? null : performance.now() - since; };
/** Whether half of the city stands again, for good. */
export function isMended(game: Game): boolean { for (const { state } of game.land.ofKind('old_city')) return state.done === true; return false; }
/** Milliseconds since it began, while you see it. null: it isn't rebuilding, or you came later. */
export const mendsFor = (game: Game, now = performance.now()): number | null => { const { began } = of(game); return began === null || now - began > MENDED + 1500 ? null : now - began; };
