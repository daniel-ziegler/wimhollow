// What people have sent out ahead and can dash to, as this browser works it out (rules/features/sent.ts). Your own is there as soon as it leaves your hand. That of others comes with the news of its feature.
import type { Sent } from '../rules/features/sent';
import type { Game } from './game';

/** Each by whose it is, with times on the clock of this page. */
export type Out = Map<number, Sent>;
const all = new WeakMap<Game, Out>();
export const sentOf = (game: Game): Out => all.get(game) ?? all.set(game, new Map()).get(game)!;
