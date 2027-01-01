// How far you are with the Mender, for her screen, the goals, Wim and the map. The rules are in rules/features/mender.ts.
import type { Object3D } from 'three';
import type { MenderNews } from '../rules/features/mender';
import { FAVOR, hasMender, MENDER_AT, statueSpot, YARN_AT } from '../rules/mender';
import { listItems } from '../rules/items';
import type { Game } from './game';
import { hasSeenMarket } from './market';
import { remembersSoon } from './memory';
import { mendStageOf } from './mending';

/** Her figure, for the line around her, and whether she is talking to you. */
const figures = new WeakMap<Game, Object3D>(), talking = new WeakSet<Game>();
export const showMender = (game: Game, figure: Object3D) => { figures.set(game, figure); };
export const figureOfMender = (game: Game) => figures.get(game) ?? null;
export const setTalking = (game: Game, is: boolean) => { if (is) talking.add(game); else talking.delete(game); };
export const isTalking = (game: Game) => talking.has(game);

const NOTHING: MenderNews = { stage: null, met: false, yarn: [] }, told = new WeakMap<Game, MenderNews>();
export const hearMender = (game: Game, news: MenderNews | null) => { if (news) told.set(game, news); else told.delete(game); };
export const menderOf = (game: Game): MenderNews => told.get(game) ?? NOTHING;
/** null on land without her. */
export const menderIn = (game: Game): { x: number; z: number } | null => (hasMender(game.land.map) ? MENDER_AT : null);
/** Whether Wim still has to find her statue: you have seen its memory of the market, and nothing came of it yet. */
export const seeksStatue = (game: Game) => hasMender(game.land.map) && told.get(game)?.stage === null && hasSeenMarket(game) && !remembersSoon(game) && mendStageOf(game) === null;
export const statueIn = (game: Game) => statueSpot(game.land.map);
/** Her yarn that you still have to find. */
export const yarnLeft = (game: Game) => (menderOf(game).stage === 'asked' ? YARN_AT.map((at, i) => ({ ...at, i })).filter(({ i }) => !menderOf(game).yarn.includes(i)) : []);
/** How much of her favor you have, out of how much, with the glowcaps that friends have picked near her. */
export function favorOf(game: Game): { have: number; of: number } {
  const needs = listItems(FAVOR), { yarn, caps = 0 } = menderOf(game);
  return { have: yarn.length + needs.reduce((sum, [item, of]) => sum + Math.min(of, (game.bag[item] ?? 0) + (item === 'glowcap' ? caps : 0)), 0), of: YARN_AT.length + needs.reduce((sum, [, of]) => sum + of, 0) };
}
/** Her place is circled on your map, from when Wim knows it until you have met her. */
export const circled = (game: Game) => (menderOf(game).stage === 'sent' ? menderIn(game) : null);
