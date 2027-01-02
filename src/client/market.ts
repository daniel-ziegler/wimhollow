// How far you are on the way to the ruined market, for the goals and Wim. The rules are in rules/features/market.ts.
import type { MarketStage } from '../rules/features/market';
import { ARRIVES, BEFORE_GATE, DOOR, fromMarket } from './market-place';
import type { Thing } from '../rules/things';
import { wayOffBeach } from './beach-gate';
import type { Game } from './game';
import { mendStageOf } from './mending';

const stages = new WeakMap<Game, MarketStage | null>(), early = new WeakSet<Game>();
export const hearMarket = (game: Game, stage: MarketStage | null, isEarly = false) => { stages.set(game, stage); if (isEarly) early.add(game); else early.delete(game); };
/** Whether you aren't that far in the story yet, whatever you have or have seen already. Then nothing leads you there, and Ondalo keeps its gift. */
export const isMarketEarly = (game: Game) => early.has(game);
/** Whether you have been to the ruined market, and the story has too. */
export const hasSeenMarket = (game: Game) => stages.get(game) === 'seen' && !isMarketEarly(game);
/** Whether Ondalo has given you its gift, or you have no need of it any more. */
export const hasMoonPiece = (game: Game) => Boolean(stages.get(game)) || Boolean(game.bag.moon_piece);
/** The door in the cliff, on land that has one. */
export function moonDoor(game: Game): Thing | null { for (const thing of game.land.ofKind('moon_door')) return thing; return null; }
/** Whether Wim wants to go back there, with the power of the Tollstorm. */
export const goesBack = (game: Game) => mendStageOf(game) === 'ready';
/** Where Wim leads you once you have the moon piece, and again once it wants to go back: off the beach while its gate is shut (`gate`), to the door, and through it once it is open. */
export function toMarket(game: Game): { x: number; z: number; open: boolean; gate?: true; /** Where all of it leads, also while the gate comes first. */ to: { x: number; z: number } } | null {
  const back = goesBack(game), door = back || (stages.get(game) === 'go' && !isMarketEarly(game)) ? moonDoor(game) : null;
  if (!door) return null;
  const open = door.state.open === true, off = wayOffBeach(game), to = open ? back ? BEFORE_GATE : fromMarket(ARRIVES.r, ARRIVES.u) : fromMarket(DOOR.r, DOOR.u + 1.3);
  return off ? { ...off, open, gate: true, to } : { ...to, open, to };
}
