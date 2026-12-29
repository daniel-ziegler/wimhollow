// Wim's memory of the market before it fell: whether it is still to come, and whether Wim waits for you with it in front of the round temple. The rules keep it for each person (rules/features/market.ts), and ui/features/memory.ts shows it.
import type { Game } from './game';
import { mendStageOf } from './mending';

const states = new WeakMap<Game, { toCome: boolean; waits: boolean; begins: (() => void) | null }>();
const stateOf = (game: Game) => { let state = states.get(game); if (!state) states.set(game, state = { toCome: false, waits: false, begins: null }); return state; };
export function hearMemory(game: Game, toCome: boolean) { const state = stateOf(game); state.toCome = toCome; if (!toCome) state.waits = false; }
/** You are in the market and haven't seen it. Whoever comes back with the power of the Tollstorm has something else to do there. */
export const remembersSoon = (game: Game) => stateOf(game).toCome && mendStageOf(game) === null && game.land.inMarket(game.position.x, game.position.z);
export const waitsToRemember = (game: Game) => stateOf(game).waits && remembersSoon(game);
/** begins: what talking to Wim does from now on. null: Wim no longer waits. */
export function waitWithMemory(game: Game, begins: (() => void) | null) { const state = stateOf(game); state.waits = begins !== null; state.begins = begins; }
/** You talked to Wim. Whether that began it. */
export function beginMemory(game: Game): boolean {
  if (!waitsToRemember(game)) return false;
  stateOf(game).begins?.();
  return true;
}
